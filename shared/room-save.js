// v1.19: complete room snapshots for auto-save (online server) and the solo
// local save. The map itself is JSON data, so the whole live room (items,
// puzzles, doors, monsters, players, inventories, RNG-independent flags) can
// be restored exactly rather than replaying the level from its seed.
import { Room } from './room.js';
import { mulberry32 } from './mapgen.js';

export const ROOM_SAVE_FORMAT = 'backrooms-echo-room';
export const ROOM_SAVE_VERSION = 1;

const ROOM_FIELDS = [
  'seed',
  'code',
  'phase',
  'level',
  'hostId',
  'joinCounter',
  'elapsed',
  'snapAccum',
  'restartTimer',
  'escapeRun',
  'noEscape',
  'returnMainLevel',
  'hubGateCompleted',
  'fallCooldown',
  'floorFallLevelBangCount',
  'megFilesTaken',
  'objectives',
  'items',
  'tasks',
  'sideDoors',
  'slides',
  'slideVotes',
  'slidesUsed',
  'slideTrapIndex',
  'monsters',
  'entryInfo',
  'pendingEntry',
  'map',
];

function clone(value) {
  return value === undefined || value === null ? value ?? null : JSON.parse(JSON.stringify(value));
}

/**
 * Build a JSON-serialisable snapshot. Large sub-objects are referenced, not
 * cloned, so callers must stringify or otherwise consume the result right
 * away (the server and solo auto-save both do).
 */
export function serializeRoom(room, { savedAt = Date.now(), reservedPlayers = [] } = {}) {
  const state = {};
  for (const field of ROOM_FIELDS) state[field] = room[field] ?? null;
  state.players = [...room.players.values()];
  return {
    format: ROOM_SAVE_FORMAT,
    version: ROOM_SAVE_VERSION,
    savedAt,
    room: state,
    reservedPlayers,
  };
}

export function isRoomSave(record) {
  return Boolean(
    record &&
      typeof record === 'object' &&
      record.format === ROOM_SAVE_FORMAT &&
      record.version === ROOM_SAVE_VERSION &&
      record.room &&
      record.room.map &&
      Array.isArray(record.room.map.grid) &&
      Array.isArray(record.room.players),
  );
}

/**
 * Rebuild a live Room from a save. `transport` is required for online rooms;
 * the solo LocalSession passes its queued transport as well.
 */
export function restoreRoom(record, transport = null) {
  if (!isRoomSave(record)) throw new Error('unsupported room save');
  const state = clone(record.room);
  const room = new Room({ seed: state.seed, code: state.code, transport });
  for (const field of ROOM_FIELDS) {
    if (field === 'map') continue;
    if (field in state) room[field] = state[field];
  }
  room.seed = state.seed >>> 0;
  room.map = state.map;
  room.players = new Map();
  for (const player of state.players ?? []) {
    if (player && player.id) room.players.set(player.id, player);
  }
  room.floorCells = [];
  if (room.map?.grid) {
    const size = room.map.size;
    for (let z = 1; z < size - 1; z += 1) {
      for (let x = 1; x < size - 1; x += 1) {
        if (room.map.grid[z]?.[x] === 0) room.floorCells.push({ x, z });
      }
    }
    room.aiRand = mulberry32(((room.map.seed ?? room.seed) ^ 0x51ed270b) >>> 0);
  }
  room._createdAt = Date.now();
  return room;
}

export function reservedPlayersFromSave(record) {
  return Array.isArray(record?.reservedPlayers) ? record.reservedPlayers : [];
}

/**
 * Move every reference to a player id after that player's connection id
 * changes (a reconnect gets a fresh WebSocket id).
 */
export function remapPlayerId(room, oldId, newId) {
  if (!oldId || !newId || oldId === newId) return;
  if (room.hostId === oldId) room.hostId = newId;
  for (const monster of room.monsters ?? []) {
    if (monster.targetId === oldId) monster.targetId = newId;
  }
  for (const item of room.items ?? []) {
    if (item.takenBy === oldId) item.takenBy = newId;
    if (item.container?.openedBy === oldId) item.container.openedBy = newId;
  }
  for (const task of room.tasks ?? []) {
    if (task.doneBy === oldId) task.doneBy = newId;
  }
  if (room.slideVotes && Object.prototype.hasOwnProperty.call(room.slideVotes, oldId)) {
    room.slideVotes[newId] = room.slideVotes[oldId];
    delete room.slideVotes[oldId];
  }
  if (room.entryInfo?.by === oldId) room.entryInfo.by = newId;
  if (room.pendingEntry?.by === oldId) room.pendingEntry.by = newId;
  const player = room.players.get(oldId);
  if (player) {
    room.players.delete(oldId);
    player.id = newId;
    room.players.set(newId, player);
  }
}
