import {
  CELL,
  CONTAINER_INFO,
  INVENTORY_TYPES,
  ITEM_CAP,
  ITEM_INFO,
  LEVELS,
  MAIN_LEVEL_INDICES,
  MAX_PARTY,
  MEG_FILES,
  PLAYER,
  TASK_INFO,
  levelSeed,
  nextMainLevelIndex,
} from './config.js';
import {
  cellToWorld,
  findPath,
  generateMap,
  hasLineOfSight,
  isWalkableWorld,
  mulberry32,
  randomSeed,
  worldToCell,
} from './mapgen.js';
import { checkPuzzle } from './puzzles.js';
import { portalContains } from './portal-geometry.js';

// Dynamic state (players / monsters) is broadcast at 20 Hz; the client buffers
// and interpolates it so a low update rate never becomes visible stepping.
export const SNAPSHOT_INTERVAL = 0.05;
// v1.47 — real hinged doors. Opening/closing is a short server state machine;
// the collision cell changes when the swing starts (open) or finishes (close).
export const SIDE_DOOR_OPEN_SECONDS = 0.55;
export const SIDE_DOOR_CLOSE_SECONDS = 0.55;

// v1.18 floor-fall adjustment: a run may drop the party into Level ! at most
// twice. After that the chance per 4 s fall attempt drops from 1.8% to 0.1%
// and every successful roll goes to Red Room (L0.1), never to Level ! again.
export const FLOOR_FALL_CHANCE = 0.018;
export const FLOOR_FALL_LIMITED_CHANCE = 0.001;
export const FLOOR_FALL_LEVEL_BANG_LIMIT = 2;
const RED_ROOM_INDEX = LEVELS.findIndex((level) => level.noEscape);
// Level 0's beams are visually narrow; the 2D collision grid is one cell wide.
// Keep the player's centre within this band of the rendered beam centreline.
const BALANCE_BEAM_HALF_WIDTH = 0.45;

export const PLAYER_COLORS = [
  '#f2c14e',
  '#6ed4df',
  '#ef7d6e',
  '#a9d36d',
  '#c7a4ff',
  '#f39ad8',
  '#8db8ff',
  '#ffd38a',
];

function emptyInventory() {
  return Object.fromEntries(INVENTORY_TYPES.map((type) => [type, 0]));
}

const HOUND_SIGHT = 9.5;
const HOUND_SIGHT_CROUCH = 5.6;
const HOUND_PATROL_SPEED = 1.65;
const HOUND_CHASE_SPEED = 4.55;
const SMILER_CHASE_SPEED = 2.95;
const SMILER_BURN_TIME = 1.55;
const SMILER_RETREAT_TIME = 18;
// v1.18 relentless pursuit. Ordinary hunters are slower than a sprinting
// player, so a straight run left the Level ! pack far behind and eventually
// out of chase range. Relentless pursuers (the opening Level ! horde and the
// red-X Smiler nest) are instead pulled toward the runner: they close fast
// when far behind and settle a few metres off the shoulder when close.
const RUN_CHASE_MAX_SPEED = 8.6;
const SMILER_RUN_CHASE_MAX_SPEED = 8.0;
const HORDE_SETTLE_GAP = 6.2;
const SMILER_RUN_SETTLE_GAP = 4.6;

// Per-entity stats. All except smiler / faceling move through the shared chaser
// state machine (_updateChaser, historically named _updateHound).
const MONSTER_PROFILES = {
  hound: { kind: 'hunter', sight: HOUND_SIGHT, sightCrouch: HOUND_SIGHT_CROUCH, patrolSpeed: HOUND_PATROL_SPEED, chaseSpeed: HOUND_CHASE_SPEED, attackRange: 1.4, damage: 24, sanity: 14, alertTime: 5.2, attackCd: 1.25, hears: true, noiseScale: 1 },
  partygoer: { kind: 'hunter', sight: 10.2, sightCrouch: 7.2, patrolSpeed: 1.05, chaseSpeed: 3.95, attackRange: 1.4, damage: 16, sanity: 10, alertTime: 6.2, attackCd: 1.1, hears: true, noiseScale: 0.9 },
  skinstealer: { kind: 'ambusher', sight: 6.6, sightCrouch: 5.2, patrolSpeed: 0, chaseSpeed: 5.08, attackRange: 1.45, damage: 30, sanity: 20, alertTime: 7.5, attackCd: 1.25, hears: false, noiseScale: 0 },
  bacteria: { kind: 'hunter', sight: 12.8, sightCrouch: 9.2, patrolSpeed: 1.3, chaseSpeed: 4.12, attackRange: 1.65, damage: 32, sanity: 20, alertTime: 9, attackCd: 1.5, hears: true, noiseScale: 1.35 },
  clump: { kind: 'relentless', sight: 20, sightCrouch: 16, patrolSpeed: 1.35, chaseSpeed: 5.18, attackRange: 1.8, damage: 45, sanity: 26, alertTime: 999, attackCd: 1.35, hears: true, noiseScale: 2.4, relentless: true },
  watcher: { kind: 'ambusher', sight: 8.4, sightCrouch: 6.8, patrolSpeed: 0, chaseSpeed: 5, attackRange: 1.5, damage: 34, sanity: 22, alertTime: 6.5, attackCd: 1.35, hears: false, noiseScale: 0 },
  scratcher: { kind: 'hunter', sight: 10.5, sightCrouch: 7.5, patrolSpeed: 1.85, chaseSpeed: 5.05, attackRange: 1.45, damage: 26, sanity: 18, alertTime: 6.5, attackCd: 1.1, hears: true, noiseScale: 1.3 },
  deathmoth: { kind: 'hunter', sight: 13.5, sightCrouch: 10.5, patrolSpeed: 1.9, chaseSpeed: 4.45, attackRange: 1.55, damage: 20, sanity: 16, alertTime: 7.5, attackCd: 1.2, hears: true, noiseScale: 0.7 },
  wretch: { kind: 'hunter', sight: 10.8, sightCrouch: 8, patrolSpeed: 1.1, chaseSpeed: 3.9, attackRange: 1.7, damage: 40, sanity: 28, alertTime: 8.5, attackCd: 1.8, hears: true, noiseScale: 1.5 },
  // v1.21 · video-roster entities.
  bone_thief: { kind: 'hunter', sight: 9.2, sightCrouch: 6.5, patrolSpeed: 1.4, chaseSpeed: 4.9, attackRange: 1.45, damage: 8, sanity: 18, alertTime: 6.5, attackCd: 1.8, hears: true, noiseScale: 1.1, steals: true },
  party_host: { kind: 'hunter', sight: 13, sightCrouch: 9.5, patrolSpeed: 1.15, chaseSpeed: 3.55, attackRange: 1.8, damage: 38, sanity: 28, alertTime: 10, attackCd: 1.9, hears: true, noiseScale: 1.5 },
  killjoy: { kind: 'hunter', sight: 9.8, sightCrouch: 7, patrolSpeed: 1.2, chaseSpeed: 3.75, attackRange: 1.55, damage: 22, sanity: 24, alertTime: 7, attackCd: 1.4, hears: true, noiseScale: 1 },
  kitty: { kind: 'ambusher', sight: 20, sightCrouch: 16, patrolSpeed: 0, chaseSpeed: 5.25, attackRange: 1.35, damage: 26, sanity: 20, alertTime: 999, attackCd: 1.1, hears: false, noiseScale: 0, relentless: true },
  jester: { kind: 'hunter', sight: 10.5, sightCrouch: 8, patrolSpeed: 1.35, chaseSpeed: 4.35, attackRange: 1.5, damage: 28, sanity: 22, alertTime: 6.5, attackCd: 1.2, hears: true, noiseScale: 1.1 },
  // v1.26 LEVEL 188 glass-gallery spider: crouching in map.spiderHide breaks
  // its lock so the lure/hide/wait/run tutorial loop is playable.
  spider: { kind: 'hunter', sight: 12, sightCrouch: 2.6, patrolSpeed: 1.35, chaseSpeed: 4.85, attackRange: 1.75, damage: 38, sanity: 24, alertTime: 4.4, attackCd: 1.35, hears: true, noiseScale: 1.15 },
};

function monsterProfile(type) {
  return MONSTER_PROFILES[type] ?? null;
}

function finiteNumber(value, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function sanitizeName(value) {
  const cleaned = String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 12);
  return cleaned || '无名流浪者';
}

export class Room {
  /**
   * Shared authoritative room simulation. Used by the WebSocket server for
   * multiplayer and directly in the browser for a zero-latency solo run.
   */
  constructor({ seed = randomSeed(), code = 'SOLO', transport = null } = {}) {
    this.seed = seed >>> 0;
    this.code = code;
    this.transport = transport;
    this.players = new Map();
    this.joinCounter = 0;
    this.hostId = null;
    this.phase = 'lobby';
    this.level = 0;
    this.map = null;
    this.items = [];
    this.monsters = [];
    this.objectives = null;
    this.elapsed = 0;
    this.snapAccum = 0;
    this.aiRand = Math.random;
    this.floorCells = [];
    this.slides = [];
    this.slideVotes = {};
    this.slidesUsed = false;
    this.slideTrapIndex = -1;
    this.sideDoors = [];
    this.restartTimer = 0;
    this.entryInfo = null;
    this.pendingEntry = null;
    this.noEscape = false;
    this.returnMainLevel = null;
    // v1.76 — persists across Hub ↔ Floor 4; reset only on a fresh run.
    this.hubGateCompleted = false;
    this.fallCooldown = 0;
    // M.E.G. documents are one-shot per run; pantry food may replenish when
    // the party re-enters the safe room, but a read document never does.
    this.megFilesTaken = [];
    // Counts floor-fall entries into Level ! in this run. Resets on a fresh
    // game start (and when a won run is started again), not on a level restart.
    this.floorFallLevelBangCount = 0;
    this._createdAt = Date.now();
    this._lastSnapAt = 0;
  }

  getRoomInfo() {
    return {
      t: 'room',
      code: this.code,
      phase: this.phase,
      level: this.level,
      hostId: this.hostId,
      maxPlayers: MAX_PARTY,
      elapsed: Math.round(this.elapsed),
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        isHost: p.id === this.hostId,
      })),
    };
  }

  _send(playerId, message) {
    this.transport?.send(playerId, message);
  }

  _broadcast(message) {
    this.transport?.send(null, message);
  }

  _broadcastRoom() {
    this._broadcast(this.getRoomInfo());
  }

  _toast(playerId, text, tone = 'info') {
    this._send(playerId, { t: 'toast', text, tone });
  }

  _toastAll(text, tone = 'info') {
    this._broadcast({ t: 'toast', text, tone });
  }

  _event(payload) {
    this._broadcast({ t: 'event', ...payload });
  }

  addPlayer(id, name, resumeKey = '') {
    if (this.players.has(id)) return this.players.get(id);
    if (this.phase !== 'lobby') return null;
    if (this.players.size >= MAX_PARTY) return null;
    const player = {
      id,
      name: sanitizeName(name),
      // Browser-local identity used only to reclaim this seat after a
      // disconnect. It is never included in public snapshots.
      resumeKey: String(resumeKey ?? ''),
      color: PLAYER_COLORS[this.joinCounter % PLAYER_COLORS.length],
      joinOrder: this.joinCounter,
      x: 0,
      z: 0,
      yaw: 0,
      pitch: 0,
      lookX: 0,
      lookZ: 1,
      moving: false,
      sprinting: false,
      crouching: false,
      wantFlash: false,
      flash: false,
      hp: 100,
      sanity: 100,
      battery: 100,
      hasFlashlight: true,
      alive: true,
      inv: emptyInventory(),
      spawnProtection: 2,
      windowWatch: {},
      portalCooldown: 0,
      gravityFlipped: false,
      _threat: false,
    };
    this.joinCounter += 1;
    this.players.set(id, player);
    if (!this.hostId) this.hostId = id;
    this._broadcastRoom();
    return player;
  }

  removePlayer(id) {
    const player = this.players.get(id);
    if (!player) return;
    this.players.delete(id);
    if (this.hostId === id) {
      this.hostId = this.players.keys().next().value ?? null;
    }
    if (!this.players.size) {
      this.phase = 'closed';
      return;
    }
    if (this.phase !== 'lobby') {
      this._event({ kind: 'playerLeft', playerId: id, playerName: player.name });
      this._toastAll(`${player.name} 离开了房间`, 'muted');
    }
    this._broadcastRoom();
    if (this.phase === 'playing') {
      this._sendSnapshots();
      // If the departing player was the last one alive, the remaining
      // spectators should now be able to restart the level.
      this._checkPartyState();
    }
  }

  /**
   * v1.19: take a player out of the live simulation but keep the room alive.
   * Used by the server when a saved online room loses a player: their complete
   * state is stored as a resume slot, while the rest of the party keeps playing.
   * Unlike removePlayer() an empty room does not become phase='closed', so the
   * save can be resumed later.
   */
  detachPlayer(id) {
    const player = this.players.get(id);
    if (!player) return null;
    this.players.delete(id);
    if (this.hostId === id) this.hostId = this.players.keys().next().value ?? null;
    // Monsters must forget a departed target until that player comes back.
    for (const monster of this.monsters) {
      if (monster.targetId !== id) continue;
      monster.targetId = null;
      monster.lastSeenX = player.x;
      monster.lastSeenZ = player.z;
      monster.path = [];
      monster.repath = 0;
    }
    this._broadcastRoom();
    if (this.phase === 'playing') {
      this._sendSnapshots();
      this._checkPartyState();
    }
    return player;
  }

  start(playerId, startLevel = 0) {
    if (playerId !== this.hostId) {
      this._toast(playerId, '只有房主可以开始探索', 'warn');
      return false;
    }
    if (this.phase !== 'lobby') return false;
    this.level = Math.max(0, Math.min(LEVELS.length - 1, Number.isInteger(startLevel) ? startLevel : 0));
    this.seed = randomSeed();
    this.slidesUsed = false;
    this.entryInfo = null;
    this.pendingEntry = null;
    this.returnMainLevel = null;
    this.hubGateCompleted = false;
    this.fallCooldown = 0;
    this.floorFallLevelBangCount = 0;
    this._loadLevel(true);
    return true;
  }

  _loadLevel(resetInventory = false, options = {}) {
    const config = LEVELS[this.level] ?? LEVELS[0];
    // Portal travel keeps the party's current health, battery and inventory;
    // an ordinary level transition still starts everyone fresh as before.
    const preserved = options.preserveVitals
      ? new Map([...this.players.values()].map((player) => [player.id, {
          hp: player.hp,
          sanity: player.sanity,
          battery: player.battery,
          alive: player.alive,
          inv: { ...player.inv },
          flash: player.flash,
          wantFlash: player.wantFlash,
          pitch: player.pitch ?? 0,
          yaw: player.yaw ?? 0,
          lookX: player.lookX ?? 0,
          lookZ: player.lookZ ?? 1,
          y: player.y ?? 0,
          vy: player.vy ?? 0,
          grounded: player.grounded !== false,
          moving: Boolean(player.moving),
          sprinting: Boolean(player.sprinting),
          crouching: Boolean(player.crouching),
        }]))
      : null;
    this.escapeRun = Boolean(config.escapeRun);
    this.chaseRun = Boolean(config.chaseRun);
    this.houndLightRepel = Boolean(config.houndLightRepel);
    this.wretchBlind = Boolean(config.wretchBlind);
    this.noEscape = Boolean(config.noEscape);
    const map = generateMap(this.seed, this.level);
    this.map = map;
    const spawnPortal = options.spawnPortalId
      ? (map.portals ?? []).find((portal) => portal.id === options.spawnPortalId)
      : null;
    this.aiRand = mulberry32((map.seed ^ 0x51ed270b) >>> 0);
    this.floorCells = [];
    for (let z = 1; z < map.size - 1; z += 1) {
      for (let x = 1; x < map.size - 1; x += 1) {
        if (map.grid[z][x] === 0) this.floorCells.push({ x, z });
      }
    }
    const takenMegFiles = new Set(this.megFilesTaken ?? []);
    this.items = map.items
      .filter((item) => item.type !== 'megfile' || !takenMegFiles.has(item.docId ?? 0))
      .map((item) => ({
        ...item,
        taken: false,
        takenBy: null,
        container: item.container ? { ...item.container, opened: false } : null,
      }));
    // v1.57 — The End VHS count by party size: 24 solo, 32 duo, 48 for 3+
    // players. The map authors 48 cabinets; trim the rest for smaller parties.
    this.vhsNeed = 0;
    if (config.vhsTapes) {
      const party = this.players?.size ?? 1;
      this.vhsNeed = party <= 1
        ? (config.vhsSolo ?? 24)
        : party === 2
          ? (config.vhsDuo ?? 32)
          : (config.vhsFull ?? config.vhsTapes ?? 48);
      let keptVhs = 0;
      this.items = this.items.filter((item) => item.type !== 'vhs' || keptVhs++ < this.vhsNeed);
    }
    // The red trap deliberately has no supplies: the only way out is death.
    if (config.redTrap || config.removeSupplies || config.cheatRoom) this.items = [];
    this.tasks = (map.tasks ?? []).map((task) => ({ ...task, done: false, doneBy: null }));
    this.sideDoors = map.sideDoors ?? [];
    for (const door of this.sideDoors) {
      door.state = door.opened ? 'open' : 'closed';
      door.progress = door.opened ? 1 : 0;
    }
    this.slides = [];
    this.slideVotes = {};
    this.restartTimer = 0;
    this.monsters = map.monsters.map((spawn, index) => this._createMonster(spawn, index));
    this.objectives = {
      fuses: 0,
      needFuses: config.fuses,
      tvs: 0,
      needTvs: config.crtTvs ?? 0,
      ladderParts: 0,
      needLadderParts: config.ladderParts ?? 0,
      elevatorKeys: 0,
      needElevatorKeys: config.elevatorKeys ?? 0,
    mothJellies: 0,
    needMothJellies: config.mothJellies ?? 0,
    hotelLetters: 0,
    hotelLookUp: false,
      hasHotelKey: false,
    vhsTapes: 0,
    needVhsTapes: this.vhsNeed || config.vhsTapes || 0,
    endBlackoutNeed: config.endBlackout ?? 0,
    endBlackoutRemaining: config.endBlackout ?? 0,
    endBlackoutStarted: false,
      kingNeed: config.kingSurvival ?? 0,
      kingRemaining: config.kingSurvival ?? 0,
      kingStarted: false,
      hasKeycard: !config.keycard,
      needKeycard: Boolean(config.keycard),
      pitRopeLowered: false,
      powered: Boolean(config.escapeRun || config.chaseRun || config.autoPowered),
      tasks: this._taskSummary(),
    };
    this.elapsed = 0;
    this.snapAccum = 0;
    this.phase = 'playing';

    const members = [...this.players.values()];
    const radius = members.length > 1 ? 0.62 : 0;
    members.forEach((player, index) => {
      let spawnX;
      let spawnZ;
      let spawnYaw;
      if (spawnPortal) {
        // Spread a party sideways across the arrival line, never along it, so
        // nobody is pushed back into the portal's trigger radius.
        spawnYaw = spawnPortal.arriveYaw ?? ((spawnPortal.yaw + Math.PI) % (Math.PI * 2));
        const lateral = (index - (members.length - 1) / 2) * 0.9;
        spawnX = spawnPortal.arriveX + Math.cos(spawnYaw) * lateral;
        spawnZ = spawnPortal.arriveZ - Math.sin(spawnYaw) * lateral;
        if (!isWalkableWorld(map.grid, spawnX, spawnZ, PLAYER.RADIUS * 0.8)) {
          spawnX = spawnPortal.arriveX;
          spawnZ = spawnPortal.arriveZ;
        }
      } else {
        const angle = (index / Math.max(1, members.length)) * Math.PI * 2;
        spawnX = map.start.x + Math.sin(angle) * radius;
        spawnZ = map.start.z + Math.cos(angle) * radius;
        spawnYaw = map.start.yaw;
      }
      player.x = spawnX;
      player.z = spawnZ;
      player.yaw = spawnYaw;
      player.pitch = 0;
      player.y = 0;
      player.lookX = Math.sin(player.yaw);
      player.lookZ = Math.cos(player.yaw);
      player.moving = false;
      player.sprinting = false;
      player.crouching = false;
      player.wantFlash = false;
      player.flash = false;
      player.hp = 100;
      player.sanity = 100;
      player.battery = 100;
      player.alive = true;
      player.spawnProtection = 2.2;
      player.phaseCooldown = 0;
      player.hallucinationTimer = 7;
      player.windowWatch = {};
      player.portalCooldown = spawnPortal ? this.elapsed + 1.35 : 0;
      player.gravityFlipped = spawnPortal ? Boolean(options.gravity) : false;
      player._threat = false;
      if (resetInventory) {
        player.inv = emptyInventory();
        player.hasFlashlight = this.level !== 0;
      }
      if (this.level !== 0) player.hasFlashlight = true;
    });

    if (preserved) {
      for (const player of members) {
        const previous = preserved.get(player.id);
        if (!previous) continue;
        player.hp = previous.hp;
        player.sanity = previous.sanity;
        player.battery = previous.battery;
        player.alive = previous.alive;
        player.inv = previous.inv;
        player.flash = previous.flash;
        player.wantFlash = previous.wantFlash;
        // Seam travel must not snap the camera back to level pitch or freeze
        // the held movement keys for a tick.
        player.pitch = previous.pitch ?? 0;
        if (options.seamless) {
          player.moving = previous.moving;
          player.sprinting = previous.sprinting;
          player.crouching = previous.crouching;
          if (!options.gravity) {
            player.y = previous.y ?? 0;
            player.vy = previous.vy ?? 0;
            player.grounded = previous.grounded !== false;
          }
        }
        if (options.seamless && options.preserveHeading) {
          player.yaw = previous.yaw ?? player.yaw;
          player.lookX = previous.lookX ?? Math.sin(player.yaw);
          player.lookZ = previous.lookZ ?? Math.cos(player.yaw);
        }
      }
    }

    if (config.chaseRun && map.pipeDreams) {
      // v1.32 Stage A4: Pipe Dreams starts the party partway down the entry
      // shaft with a relentless Smiler behind them. The exit is already open;
      // the North-side branch near the east end is the station opening.
      const chase = map.pipeDreams;
      const count = Math.max(1, members.length);
      members.forEach((player, index) => {
        const lateral = (index - (count - 1) / 2) * 0.55;
        player.x = chase.spawn.x + lateral;
        player.z = chase.spawn.z;
        player.yaw = chase.spawn.yaw;
        player.lookX = Math.sin(player.yaw);
        player.lookZ = Math.cos(player.yaw);
      });
      const smiler = this.monsters.find((monster) => monster.type === 'smiler');
      if (smiler) {
        const pos = cellToWorld(chase.smilerCell.x, chase.smilerCell.z, map.size);
        smiler.x = pos.x;
        smiler.z = pos.z;
        smiler.homeX = pos.x;
        smiler.homeZ = pos.z;
        smiler.patrolX = pos.x;
        smiler.patrolZ = pos.z;
        smiler.mode = 'chase';
        smiler.targetId = members[0]?.id ?? null;
        smiler.lastSeenX = members[0]?.x ?? pos.x;
        smiler.lastSeenZ = members[0]?.z ?? pos.z;
        smiler.alert = 999;
        smiler.repath = 0;
        smiler.wait = 0;
        smiler.runChaser = true;
        smiler.horde = false;
      }
    }

    if (config.escapeRun) {
      // No puzzle, no fuse boxes: the only way is forward. The entire horde
      // (hounds, partygoers, a skin-stealer and a relentless Clump) is packed
      // behind the spawn point and already hunting. Smilers keep their map
      // ambush positions farther along the U-shaped corridor.
      let hordeSerial = 0;
      // v1.13: the long, straight three-lane corridor with barricades. Runners
      // start 24 m ahead of the horde, centered in the middle lane; the exit
      // door is at the far east wall.
      const escapeSpawn = map.escapeSpawn ?? { x: map.start.x + 24, z: map.start.z + 4, yaw: Math.PI / 2 };
      for (const [index, player] of members.entries()) {
        const column = members.length > 1 ? Math.floor(index / 2) : 0;
        const row = members.length > 1 ? (index % 2 === 0 ? -0.65 : 0.65) : 0;
        player.x = escapeSpawn.x - column * 0.9;
        player.z = escapeSpawn.z + row;
        player.yaw = escapeSpawn.yaw;
        player.lookX = Math.sin(player.yaw);
        player.lookZ = Math.cos(player.yaw);
      }
      for (const monster of this.monsters) {
        const profile = monsterProfile(monster.type);
        if (!profile) continue;
        const column = hordeSerial % 3;
        const row = Math.floor(hordeSerial / 3) % 4;
        monster.x = escapeSpawn.x - 24 - 1.55 + column * 0.62;
        monster.z = escapeSpawn.z - 1.25 + row * 0.82;
        monster.homeX = monster.x;
        monster.homeZ = monster.z;
        monster.patrolX = monster.x;
        monster.patrolZ = monster.z;
        monster.mode = 'chase';
        monster.targetId = members[0]?.id ?? null;
        monster.lastSeenX = members[0]?.x ?? escapeSpawn.x;
        monster.lastSeenZ = members[0]?.z ?? escapeSpawn.z;
        monster.alert = profile.relentless ? 999 : profile.alertTime;
        monster.repath = 0;
        monster.wait = 0;
        monster.runChaser = true;
        monster.horde = true;
        hordeSerial += 1;
      }
    }

    this._spawnSlidesIfNeeded();
    this.entryInfo = this.pendingEntry
      ? {
          ...this.pendingEntry,
          level: this.level,
          x: members[0]?.x ?? map.start.x,
          z: members[0]?.z ?? map.start.z,
          yaw: members[0]?.yaw ?? map.start.yaw,
        }
      : null;
    this.pendingEntry = null;

    this._broadcast({ t: 'level', ...this._buildLevelMessage() });
    this._broadcastRoom();
    this._sendSnapshots();
    if (config.escapeRun) {
      // The horde is already in chase mode from the first frame, so the normal
      // "patrol → chase" roar would never fire. Send one initial cue per
      // pursuer (client-side AudioEngine.entityCue gives each type its own
      // signature) so the opening moment is not silent.
      for (const monster of this.monsters) {
        if (monster.mode !== 'chase') continue;
        this._event({
          kind: 'roar',
          monsterId: monster.id,
          monsterType: monster.type,
          initial: true,
          x: monster.x,
          z: monster.z,
        });
      }
    }
    // Hidden seam transitions are silent and immediate: no "entered level"
    // toast, no title card, no apparent door. Ordinary exits keep the toast.
    if (!this.entryInfo?.seamless) {
      members.forEach((player) => {
        this._toast(
          player.id,
          `进入 ${config.subtitle} · ${this._objectiveLabel()}`,
          'objective',
        );
      });
    }
  }

  /**
   * The payload the client needs to (re)build its view of the current level.
   * _loadLevel() broadcasts it after a transition; the server also sends it to
   * a single player who reconnects to a saved, in-progress room.
   */
  _buildLevelMessage() {
    const config = LEVELS[this.level] ?? LEVELS[0];
    const map = this.map;
    const members = [...this.players.values()];
    return {
      level: this.level,
      info: config,
      seed: map.seed,
      map,
      items: this.items.map((item) => this._publicItem(item)),
      tasks: this.tasks.map((task) => this._publicTask(task)),
      monsters: this.monsters.map((monster) => this._publicMonster(monster)),
      objectives: { ...this.objectives },
      slides: this.slides.map((slide) => ({ ...slide })),
      slideVotes: { ...this.slideVotes },
      entry: this.entryInfo,
      elapsed: this.elapsed,
      worldSeed: this.seed,
      spawns: Object.fromEntries(
        members.map((player) => [player.id, {
          x: player.x,
          z: player.z,
          yaw: player.yaw,
          pitch: player.pitch ?? 0,
          gravityFlipped: Boolean(player.gravityFlipped),
        }]),
      ),
    };
  }

  _createMonster(spawn, index) {
    return {
      id: spawn.id ?? `m${index}`,
      type: spawn.type,
      // runChaser: never loses the target because of range/LOS/alert decay.
      // horde: one of the Level ! pack drawn as the single all-entity picture.
      runChaser: Boolean(spawn.runChaser),
      horde: Boolean(spawn.horde),
      x: spawn.x,
      z: spawn.z,
      yaw: spawn.yaw,
      homeX: spawn.x,
      homeZ: spawn.z,
      mode:
        spawn.type === 'window'
          ? 'wall'
          : spawn.type === 'skinstealer' || spawn.type === 'watcher'
            ? 'disguised'
            : spawn.type === 'smiler'
              ? 'idle'
              : 'patrol',
      targetId: null,
      lastSeenX: spawn.x,
      lastSeenZ: spawn.z,
      alert: 0,
      path: [],
      repath: 0,
      goalCellX: -1,
      goalCellZ: -1,
      patrolX: spawn.x,
      patrolZ: spawn.z,
      wait: 0.4,
      attackCd: 0,
      burn: 0,
      retreat: 0,
      lit: false,
      animatedStep: 0,
      // v1.21 per-entity timers (all serialisable so saves keep working).
      flee: 0,
      hostBuff: 0,
      blinkCd: 3 + (index % 3) * 0.7,
      kittyNotice: 0,
      growlCd: 2.6 + (index % 4) * 0.8,
      surge: 0,
      surgeCd: 4.5 + (index % 3) * 1.4,
    };
  }

  _publicItem(item) {
    return {
      id: item.id,
      type: item.type,
      x: item.x,
      z: item.z,
      taken: item.taken,
      container: item.container ? { ...item.container, opened: Boolean(item.container.opened) } : null,
    };
  }

  _taskSummary() {
    const byType = {};
    let done = 0;
    for (const task of this.tasks ?? []) {
      const info = TASK_INFO[task.type] ?? {};
      if (!byType[task.type]) {
        byType[task.type] = {
          done: 0,
          need: 0,
          name: info.name ?? task.type,
          action: info.action ?? '完成目标',
          color: info.color ?? '#ffd166',
        };
      }
      byType[task.type].need += 1;
      if (task.done) {
        byType[task.type].done += 1;
        done += 1;
      }
    }
    return { total: this.tasks?.length ?? 0, done, byType };
  }

  _taskLockReason(task) {
    if (task.type === 'tvwall') {
      const need = this.objectives?.needTvs ?? 0;
      const have = this.objectives?.tvs ?? 0;
      if (have < need) return `电视墙还缺 ${need - have} 台 CRT 电视机`;
    }
    if (task.type === 'ladder') {
      const need = this.objectives?.needLadderParts ?? 0;
      const have = this.objectives?.ladderParts ?? 0;
      if (have < need) return `还缺 ${need - have} 块梯子零件`;
    }
    if (task.type === 'pitfalls') {
      const ladder = (this.tasks ?? []).find((entry) => entry.type === 'ladder');
      if (ladder && !ladder.done) return '先搭好梯子并拿到钥匙，再过平衡陷阱';
    }
    if (task.type === 'elevator') {
      const need = this.objectives?.needElevatorKeys ?? 0;
      const have = this.objectives?.elevatorKeys ?? 0;
      if (have < need) return `电梯还缺 ${need - have} 把钥匙`;
    }
    if (task.type === 'hubpower') {
      const done = (this.tasks ?? []).filter((entry) => entry.type === 'hubterminal' && entry.done).length;
      if (done < 3) return `先完成三台校准终端（${done}/3）打开前哨基地`;
    }
    if (task.type === 'hubcomputer') {
      const done = (this.tasks ?? []).filter((entry) => entry.type === 'hubterminal' && entry.done).length;
      if (done < 3) return `枢纽校准终端还差 ${3 - done} 台`;
      const powerTasks = (this.tasks ?? []).filter((entry) => entry.type === 'hubpower');
      const powerDone = powerTasks.filter((entry) => entry.done).length;
      if (powerTasks.length && powerDone < powerTasks.length) {
        return `先合上前哨基地配电闸（${powerDone}/${powerTasks.length}）`;
      }
    }
    if (task.type === 'hubgate') {
      const computer = (this.tasks ?? []).find((entry) => entry.type === 'hubcomputer');
      if (computer && !computer.done) return '先登录 M.E.G. 电脑，才能运行 Gate.exe';
    }
    if (task.type === 'huboverride') {
      if (!this.hubGateCompleted) return '先去 The Hub 运行 Gate.exe，才能按下 Floor 4 门禁拨片';
    }
    if (task.type === 'hoteltrade') {
      const need = this.objectives?.needMothJellies ?? 0;
      const have = this.objectives?.mothJellies ?? 0;
      if (have < need) return `旅馆柜台还需要 ${need - have} 份飞蛾果冻`;
    }
    if (task.type === 'boilervalve') {
      if (!this.objectives?.hasHotelKey) return '先用 3 份飞蛾果冻在柜台换锅炉房钥匙';
    }
    if (task.type === 'hotelcode') {
      const trade = (this.tasks ?? []).find((entry) => entry.type === 'hoteltrade');
      if (trade && !trade.done) return '先在旅馆柜台用 3 份飞蛾果冻换锅炉房钥匙';
      const mailboxes = (this.tasks ?? []).filter((entry) => entry.type === 'hotelmailbox');
      if (mailboxes.some((entry) => !entry.done)) return '先从大堂 6 个邮箱拼出 LOOK UP 线索';
      const codes = (this.tasks ?? []).filter((entry) => entry.type === 'hotelcode');
      const index = codes.indexOf(task);
      if (index > 0 && !codes[index - 1].done) return '先输入上一道旅馆门码';
    }
    if (task.type === 'enddesk') {
      const need = this.objectives?.needVhsTapes ?? 0;
      const have = this.objectives?.vhsTapes ?? 0;
      if (have < need) return `前台还缺 ${need - have} 盒录像带`;
    }
    return null;
  }

  _publicTask(task) {
    const reason = this._taskLockReason(task);
    return {
      id: task.id,
      type: task.type,
      x: task.x,
      z: task.z,
      wallX: task.wallX ?? 0,
      wallZ: task.wallZ ?? -1,
      puzzle: task.puzzle ?? null,
      done: task.done,
      locked: Boolean(reason),
      lockReason: reason,
    };
  }

  _objectiveLabel() {
    if (this.escapeRun) return '一路狂奔，别回头';
    if (this.chaseRun) return '沿笔直管道一直向东跑 · 出口在走廊东端 · 别停步';
    const config = LEVELS[this.level] ?? LEVELS[0];
    if (config.layout === 'levelfun') return '蹲到蛋糕桌下躲派对客 · 找到白瓷砖房的彩色滑梯';
    if (config.wretchBlind) return '按 M 看 LiDAR 雷达 · 蹲行避开盲眼 Wretch · 找到亮灯走廊';
    if (config.safeRoom) return '安全屋 · 在这里喘口气，读一读 M.E.G. 文件';
    if (config.portalComplex) return '找到回环中段的侧门与镜像房的出口';
    if (config.cheatRoom) return '无路可逃 · 这里只有无限重复的白色房间';
    if (this.noEscape) return config.redTrap ? '无路可逃 · 红室死区' : '无路可逃';
    const parts = [];
    for (const [type, stat] of Object.entries(this.objectives?.tasks?.byType ?? {})) {
      parts.push(`${TASK_INFO[type]?.action ?? stat.action} ×${stat.need}`);
    }
    if (this.objectives?.needFuses > 0) parts.push(`找到保险丝 ×${this.objectives.needFuses}`);
    if (this.objectives?.needTvs > 0) parts.push(`搬运 CRT 电视机 ×${this.objectives.needTvs}`);
    if (this.objectives?.needLadderParts > 0) parts.push(`收集梯子零件 ×${this.objectives.needLadderParts}`);
    if (this.objectives?.needElevatorKeys > 0) parts.push(`找到电梯钥匙 ×${this.objectives.needElevatorKeys}`);
    if (this.objectives?.needMothJellies > 0) parts.push(`找到飞蛾果冻 ×${this.objectives.needMothJellies}`);
    if (this.objectives?.needVhsTapes > 0) parts.push(`找到录像带 ×${this.objectives.needVhsTapes}`);
    if (this.objectives?.needKeycard) parts.push('找到门禁卡');
    return parts.join('、') || '寻找出口';
  }

  _missingObjectives() {
    const missing = [];
    for (const [type, stat] of Object.entries(this.objectives?.tasks?.byType ?? {})) {
      const left = stat.need - stat.done;
      if (left > 0) missing.push(`${TASK_INFO[type]?.action ?? stat.action} ×${left}`);
    }
    const fusesLeft = (this.objectives?.needFuses ?? 0) - (this.objectives?.fuses ?? 0);
    if (fusesLeft > 0) missing.push(`保险丝 ×${fusesLeft}`);
    const tvsLeft = (this.objectives?.needTvs ?? 0) - (this.objectives?.tvs ?? 0);
    if (tvsLeft > 0) missing.push(`CRT 电视机 ×${tvsLeft}`);
    const ladderLeft = (this.objectives?.needLadderParts ?? 0) - (this.objectives?.ladderParts ?? 0);
    if (ladderLeft > 0) missing.push(`梯子零件 ×${ladderLeft}`);
    const elevatorLeft = (this.objectives?.needElevatorKeys ?? 0) - (this.objectives?.elevatorKeys ?? 0);
    if (elevatorLeft > 0) missing.push(`电梯钥匙 ×${elevatorLeft}`);
    const jellyLeft = (this.objectives?.needMothJellies ?? 0) - (this.objectives?.mothJellies ?? 0);
    if (jellyLeft > 0) missing.push(`飞蛾果冻 ×${jellyLeft}`);
    const vhsLeft = (this.objectives?.needVhsTapes ?? 0) - (this.objectives?.vhsTapes ?? 0);
    if (vhsLeft > 0) missing.push(`录像带 ×${vhsLeft}`);
    if (this.objectives?.needKeycard && !this.objectives.hasKeycard) missing.push('门禁卡');
    return missing;
  }

  _checkPower(emit = true) {
    if (this.noEscape) return false;
    const objectives = this.objectives;
    const tasksReady = (objectives.tasks?.done ?? 0) >= (objectives.tasks?.total ?? 0);
    const tvsReady = (objectives.tvs ?? 0) >= (objectives.needTvs ?? 0);
    const ready =
      objectives.fuses >= objectives.needFuses &&
      tvsReady &&
      (!objectives.needKeycard || objectives.hasKeycard) &&
      tasksReady;
    if (!ready || objectives.powered) return false;
    if ((objectives.kingNeed ?? 0) > 0) {
      if (!objectives.kingStarted) {
        objectives.kingStarted = true;
        objectives.kingRemaining = objectives.kingNeed;
        this._toastAll(`Animated King 苏醒 · 撑过 ${objectives.kingRemaining} 秒`, 'danger');
        this._sendSnapshots();
      }
      if ((objectives.kingRemaining ?? 0) > 0) return false;
    }
    if ((objectives.endBlackoutNeed ?? 0) > 0) {
      if (!objectives.endBlackoutStarted) {
        objectives.endBlackoutStarted = true;
        objectives.endBlackoutRemaining = objectives.endBlackoutNeed;
        this._toastAll(`灯光熄灭 · 在黑暗中撑过 ${objectives.endBlackoutRemaining} 秒，图书馆出口才会解锁`, 'danger');
        this._sendSnapshots();
      }
      if ((objectives.endBlackoutRemaining ?? 0) > 0) return false;
    }
    objectives.powered = true;
    if (emit) {
      this._event({ kind: 'doorOpen', x: this.map.exit.x, z: this.map.exit.z });
      this._toastAll('出口门已解锁 · 跟随绿色信号前往撤离点', 'objective');
    }
    return true;
  }

  _publicMonster(monster) {
    return {
      id: monster.id,
      type: monster.type,
      x: monster.x,
      z: monster.z,
      yaw: monster.yaw,
      mode: monster.mode,
      lit: monster.lit,
      hidden: monster.type === 'smiler' && monster.retreat > 0,
      stunned: monster.type === 'smiler' && monster.lit,
      disguised: monster.type === 'skinstealer' && monster.mode === 'disguised',
      horde: Boolean(monster.horde),
      runChaser: Boolean(monster.runChaser),
    };
  }

  _sendSnapshots() {
    if (!this.map) return;
    const snap = {
      t: 'snap',
      serverTime: Date.now(),
      elapsed: this.elapsed,
      phase: this.phase,
      level: this.level,
      hostId: this.hostId,
      objectives: { ...this.objectives },
      players: [...this.players.values()].map((player) => ({
        id: player.id,
        name: player.name,
        color: player.color,
        x: player.x,
        z: player.z,
        y: player.y ?? 0,
        yaw: player.yaw,
        pitch: player.pitch,
        alive: player.alive,
        moving: player.moving,
        sprinting: player.sprinting,
        crouching: player.crouching,
        flash: player.flash,
        gravityFlipped: Boolean(player.gravityFlipped),
      })),
      items: this.items.map((item) => this._publicItem(item)),
      tasks: this.tasks?.map((task) => this._publicTask(task)) ?? [],
      monsters: this.monsters.map((monster) => this._publicMonster(monster)),
      slides: this.slides.map((slide) => ({ ...slide })),
      slideVotes: { ...this.slideVotes },
      sideDoors: (this.sideDoors ?? []).map((door) => ({
        id: door.id,
        opened: door.opened,
        state: door.state ?? (door.opened ? 'open' : 'closed'),
        progress: door.progress ?? (door.opened ? 1 : 0),
        locked: Boolean(door.locked),
      })),
    };
    this._broadcast(snap);
    for (const player of this.players.values()) {
      const rope = this._balanceRopeState(player);
      this._send(player.id, {
        t: 'you',
        hp: player.hp,
        sanity: player.sanity,
        battery: player.battery,
        alive: player.alive,
        flash: player.flash,
        inv: { ...player.inv },
        x: player.x,
        z: player.z,
        yaw: player.yaw,
        pitch: player.pitch,
        level: this.level,
        windowBack: Math.max(0, ...Object.values(player.windowWatch ?? {}).map((entry) => entry?.back ?? 0)),
        gravityFlipped: Boolean(player.gravityFlipped),
        redTrap: Boolean(LEVELS[this.level]?.redTrap),
        hasFlashlight: Boolean(player.hasFlashlight),
        balanceActive: Boolean(player.balanceActive),
        balanceTilt: Number.isFinite(player.balanceTilt) ? player.balanceTilt : 0,
        ropeCanLower: rope.nearTop,
        ropeCanClimb: rope.atLower && Boolean(this.objectives.pitRopeLowered),
        ropeLowered: Boolean(this.objectives.pitRopeLowered),
      });
    }
    this._lastSnapAt = Date.now();
  }

  handle(playerId, rawMessage) {
    const player = this.players.get(playerId);
    if (!player || !rawMessage || typeof rawMessage !== 'object') return;
    const message = rawMessage;

    if (message.t === 'start') {
      this.start(playerId);
      return;
    }
    if (message.t === 'restart') {
      if (playerId !== this.hostId) {
        this._toast(playerId, '只有房主可以重新开始', 'warn');
        return;
      }
      if (this.phase === 'failed') {
        this._loadLevel(true);
      } else if (this.phase === 'won') {
        this.seed = randomSeed();
        this.level = 0;
        this.slidesUsed = false;
        this.entryInfo = null;
        this.pendingEntry = null;
        this.returnMainLevel = null;
        this.floorFallLevelBangCount = 0;
        this._loadLevel(true);
      }
      return;
    }
    if (message.t === 'restartLevel') {
      if (playerId !== this.hostId) {
        this._toast(playerId, '只有房主可以重启层级', 'warn');
        return;
      }
      if (this.phase === 'playing' || this.phase === 'failed') {
        this.pendingEntry = null;
        this._loadLevel(true);
        this._toastAll(`${player.name} 重启了本层：所有人复活，物资与实体刷新，随身物资清空。`, 'warn');
      }
      return;
    }
    if (this.phase !== 'playing') return;

    if (message.t === 'state') {
      if (message.level !== this.level || !player.alive) return;
      const x = finiteNumber(message.x, NaN);
      const z = finiteNumber(message.z, NaN);
      if (!Number.isFinite(x) || !Number.isFinite(z)) return;
      if (Math.hypot(x - player.x, z - player.z) > 4.5) return;
      if (!isWalkableWorld(this.map.grid, x, z, PLAYER.RADIUS * 0.6)) return;
      player.x = x;
      player.z = z;
      player.y = clamp(finiteNumber(message.y, 0), 0, 0.95);
      player.yaw = finiteNumber(message.yaw, player.yaw);
      player.pitch = clamp(finiteNumber(message.pitch, 0), -1.25, 1.25);
      const lookLength = Math.hypot(finiteNumber(message.lookX, 0), finiteNumber(message.lookZ, 1));
      if (lookLength > 0.01) {
        player.lookX = finiteNumber(message.lookX, 0) / lookLength;
        player.lookZ = finiteNumber(message.lookZ, 1) / lookLength;
      }
      player.moving = Boolean(message.moving);
      player.crouching = Boolean(message.crouching);
      player.sprinting = Boolean(message.sprinting) && !player.crouching;
      player.wantFlash = Boolean(message.flash) && Boolean(player.hasFlashlight);
      return;
    }
    // Same-level loop portals are predicted by the client so entering a corner
    // does not wait one RTT for the server. The server still validates that the
    // sender was actually in that portal's trigger before performing the same
    // departure. The following state packet (already at the arrival point) is
    // then accepted normally.
    if (message.t === 'portal') {
      if (message.level !== this.level) return;
      const portal = (this.map.portals ?? []).find((entry) => entry.id === message.portalId);
      if (!portal || portal.kind !== 'loop' || portal.gravity) return;
      if (Number.isInteger(portal.targetLevel) || !portal.targetPortal) return;
      if (!portalContains(portal, player.x, player.z, 2.8)) return;
      this._usePortal(player, portal);
      return;
    }

    if (message.t === 'openContainer') {
      this._openContainer(player, message.itemId);
      return;
    }
    if (message.t === 'pickup') {
      this._tryPickup(player, message.itemId);
      return;
    }
    if (message.t === 'use') {
      this._useItem(player, message.item);
      return;
    }
    if (message.t === 'interact') {
      this._tryInteract(player, message.taskId ?? null, message.doorId ?? null, message.rope === true);
      return;
    }
    if (message.t === 'balance') {
      this._balanceInput(player, message.key, message.down);
      return;
    }
    if (message.t === 'slide') {
      this._voteSlide(player, message.slideId);
      return;
    }
    if (message.t === 'phase') {
      this._tryPhaseWall(player);
      return;
    }
    if (message.t === 'fall') {
      this._triggerFall(player);
      return;
    }
    if (message.t === 'solvePuzzle') {
      this._trySolvePuzzle(player, message.taskId, message.answer);
    }
  }

  _tryPickup(player, itemId) {
    if (!player.alive) return;
    const item = this.items.find((entry) => entry.id === itemId);
    if (!item || item.taken) return;
    const distance = Math.hypot(player.x - item.x, player.z - item.z);
    if (distance > PLAYER.INTERACT_RANGE) {
      this._toast(player.id, '再靠近一点', 'muted');
      return;
    }
    if (item.container && !item.container.opened) {
      const containerInfo = CONTAINER_INFO[item.container.style] ?? CONTAINER_INFO.cabinet;
      this._toast(player.id, `先${containerInfo.verb}`, 'warn');
      return;
    }
    const info = ITEM_INFO[item.type];
    if (!info) return;
    if (!info.objective && !info.instant && player.inv[item.type] >= ITEM_CAP) {
      this._toast(player.id, `${info.name}最多携带 ${ITEM_CAP} 个`, 'warn');
      return;
    }
    item.taken = true;
    item.takenBy = player.id;
    if (info.instant && info.megfile) {
      const doc = MEG_FILES[(item.docId ?? 0) % MEG_FILES.length];
      if (!this.megFilesTaken.includes(item.docId ?? 0)) this.megFilesTaken.push(item.docId ?? 0);
      this._send(player.id, {
        t: 'event',
        kind: 'megfile',
        playerId: player.id,
        itemId: item.id,
        title: doc.title,
        body: doc.body,
      });
    } else if (info.instant) {
      if (info.restoreHp) player.hp = Math.min(100, player.hp + info.restoreHp);
      if (info.restoreSanity) player.sanity = Math.min(100, player.sanity + info.restoreSanity);
    } else if (item.type === 'crt') {
      this.objectives.tvs = Math.min(this.objectives.needTvs, (this.objectives.tvs ?? 0) + 1);
    } else if (item.type === 'ladder_part') {
      this.objectives.ladderParts = Math.min(this.objectives.needLadderParts, (this.objectives.ladderParts ?? 0) + 1);
    } else if (item.type === 'elevator_key') {
      this.objectives.elevatorKeys = Math.min(this.objectives.needElevatorKeys, (this.objectives.elevatorKeys ?? 0) + 1);
    } else if (item.type === 'moth_jelly') {
      this.objectives.mothJellies = Math.min(this.objectives.needMothJellies, (this.objectives.mothJellies ?? 0) + 1);
    } else if (item.type === 'vhs') {
      this.objectives.vhsTapes = Math.min(this.objectives.needVhsTapes, (this.objectives.vhsTapes ?? 0) + 1);
    } else if (item.type === 'fuse') {
      this.objectives.fuses += 1;
    } else if (item.type === 'keycard') {
      this.objectives.hasKeycard = true;
    } else if (item.type === 'flashlight') {
      player.hasFlashlight = true;
    } else {
      player.inv[item.type] += 1;
    }
    const becamePowered = this._checkPower(true);
    this._event({
      kind: 'pickup',
      playerId: player.id,
      playerName: player.name,
      itemId: item.id,
      itemType: item.type,
      x: item.x,
      z: item.z,
    });
    let suffix = '';
    if (item.type === 'fuse') suffix = `（${this.objectives.fuses}/${this.objectives.needFuses}）`;
    if (item.type === 'keycard') suffix = '（门禁已解除）';
    if (item.type === 'crt') suffix = `（CRT ${this.objectives.tvs}/${this.objectives.needTvs}）`;
    if (item.type === 'ladder_part') suffix = `（梯子零件 ${this.objectives.ladderParts}/${this.objectives.needLadderParts}）`;
    if (item.type === 'elevator_key') suffix = `（电梯钥匙 ${this.objectives.elevatorKeys}/${this.objectives.needElevatorKeys}）`;
    if (item.type === 'moth_jelly') suffix = `（飞蛾果冻 ${this.objectives.mothJellies}/${this.objectives.needMothJellies}）`;
    if (item.type === 'vhs') suffix = `（录像带 ${this.objectives.vhsTapes}/${this.objectives.needVhsTapes}）`;
    if (item.type === 'flashlight') suffix = '（按 F 开关手电）';
    const pickupText = info.megfile
      ? `拿走了 ${info.name} · 内容已经记下`
      : info.instant
        ? `吃掉 ${info.name} · 生命与理智已恢复`
        : `获得 ${info.name}${suffix}`;
    this._toast(player.id, pickupText, info.objective ? 'objective' : 'good');
    void becamePowered;
    this._sendSnapshots();
  }

  _openContainer(player, itemId) {
    if (!player.alive) return;
    const item = this.items.find((entry) => entry.id === itemId);
    if (!item || item.taken || !item.container || item.container.opened) return;
    const distance = Math.hypot(player.x - item.x, player.z - item.z);
    if (distance > PLAYER.INTERACT_RANGE) {
      this._toast(player.id, '再靠近一点', 'muted');
      return;
    }
    item.container.opened = true;
    this._event({
      kind: 'containerOpen',
      playerId: player.id,
      playerName: player.name,
      itemId: item.id,
      itemType: item.type,
      container: item.container.style,
      x: item.container.x,
      z: item.container.z,
    });
    this._sendSnapshots();
  }

  _useItem(player, itemType) {
    if (!player.alive) return;
    if (!INVENTORY_TYPES.includes(itemType)) return;
    if ((player.inv[itemType] ?? 0) <= 0) {
      this._toast(player.id, `没有${ITEM_INFO[itemType].name}了`, 'warn');
      return;
    }
    if (itemType === 'almond') {
      if (player.hp >= 100 && player.sanity >= 100) {
        this._toast(player.id, '状态良好，不需要饮用杏仁水', 'muted');
        return;
      }
      player.inv.almond -= 1;
      player.sanity = Math.min(100, player.sanity + 45);
      player.hp = Math.min(100, player.hp + 15);
    } else if (itemType === 'battery') {
      if (player.battery >= 99) {
        this._toast(player.id, '手电筒电量充足，不需要更换电池', 'muted');
        return;
      }
      player.inv.battery -= 1;
      player.battery = Math.min(100, player.battery + 45);
    } else if (itemType === 'bandage') {
      if (player.hp >= 100) {
        this._toast(player.id, '没有伤口需要包扎', 'muted');
        return;
      }
      player.inv.bandage -= 1;
      player.hp = Math.min(100, player.hp + 35);
    } else if (itemType === 'sedative') {
      if (player.sanity >= 100) {
        this._toast(player.id, '神志清醒，不需要镇静剂', 'muted');
        return;
      }
      player.inv.sedative -= 1;
      player.sanity = Math.min(100, player.sanity + 40);
    } else if (itemType === 'energy') {
      player.inv.energy -= 1;
    }
    this._event({ kind: 'use', playerId: player.id, itemType });
    this._send(player.id, {
      t: 'you',
      hp: player.hp,
      sanity: player.sanity,
      battery: player.battery,
      alive: player.alive,
      flash: player.flash,
      inv: { ...player.inv },
      x: player.x,
      z: player.z,
      level: this.level,
    });
  }

  _tryInteract(player, taskId = null, doorId = null, rope = false) {
    if (!player.alive) return;
    if (rope && !taskId && !doorId) {
      if (this._tryBalanceRope(player)) return;
    }
    // v1.46: real side doors exist beyond Level ! now (Terror Hotel guest
    // rooms), so E must try a nearby door on every level before falling back
    // to exit interaction.
    if (!taskId) {
      // Prefer the door the client aimed at, but verify reach server-side so a
      // crafted packet cannot open a door from across the map.
      if (doorId) {
        const aimed = (this.sideDoors ?? []).find((entry) =>
          entry.id === doorId && entry.state !== 'opening' && entry.state !== 'closing');
        if (aimed) {
          const panelX = Number.isFinite(aimed.panelX)
            ? aimed.panelX
            : aimed.x - (aimed.wallX ?? 0) * 1.992;
          const panelZ = Number.isFinite(aimed.panelZ)
            ? aimed.panelZ
            : aimed.z - (aimed.wallZ ?? 0) * 1.992;
          if (Math.hypot(player.x - panelX, player.z - panelZ) <= PLAYER.INTERACT_RANGE + 0.8) {
            this._toggleSideDoor(player, aimed);
            return;
          }
        }
      }
      const door = this._nearbySideDoor(player);
      if (door) {
        this._toggleSideDoor(player, door);
        return;
      }
    }
    if (taskId) {
      const task = this.tasks?.find((entry) => entry.id === taskId);
      if (!task || task.done) return;
      const distance = Math.hypot(player.x - task.x, player.z - task.z);
      if (distance > PLAYER.INTERACT_RANGE + 0.35) {
        this._toast(player.id, '再靠近一点', 'muted');
        return;
      }
      const lockReason = this._taskLockReason(task);
      if (lockReason) {
        this._toast(player.id, lockReason, 'warn');
        return;
      }
      if (task.type === 'keyturn') {
        // v1.53 — rapid E presses turn the key; a pause longer than 1.2 s
        // resets the sequence. Six quick turns open the white key room lock.
        const need = 6;
        const now = this.elapsed;
        if (!Number.isFinite(task.turnProgress) || now - (task.turnLastAt ?? -99) > 1.2) {
          task.turnProgress = 0;
        }
        task.turnProgress = (task.turnProgress ?? 0) + 1;
        task.turnLastAt = now;
        this._event({ kind: 'keyturn', taskId: task.id, progress: task.turnProgress, need });
        this._toast(player.id, `转动钥匙 ${task.turnProgress}/${need}`, 'info');
        if (task.turnProgress >= need) this._completeTask(player, task);
        else this._sendSnapshots();
        return;
      }
      if (task.puzzle) {
        this._toast(player.id, '这台终端需要解开谜题 · 靠近后按 E 打开谜题面板', 'muted');
        return;
      }
      this._completeTask(player, task);
      return;
    }
    const exit = this.map.exit;
    const distance = Math.hypot(player.x - exit.x, player.z - exit.z);
    if (distance > PLAYER.INTERACT_RANGE + 0.35) {
      this._toast(player.id, '这里没有可以交互的东西', 'muted');
      return;
    }
    if (this.noEscape) {
      this._toast(player.id, '无路可逃。红室没有出口——找墙穿过去，或等下一次地板裂开。', 'warn');
      return;
    }
    if (!this.objectives.powered) {
      this._toast(player.id, `出口仍被锁住：还需要 ${this._missingObjectives().join('、')}`, 'warn');
      return;
    }
    this._advanceLevel('exit', player.id);
  }

  _nearbySideDoor(player) {
    let best = null;
    let bestDistance = PLAYER.INTERACT_RANGE + 0.8;
    for (const door of this.sideDoors ?? []) {
      // Open doors are still interactable (to close for cover); only locked
      // mid-swing doors are ignored.
      if (door.state === 'opening' || door.state === 'closing') continue;
      // Measure to the corridor-facing panel, not the wall-cell center. Hotel
      // room doors stand in x-normal walls too, so a z-only approximation
      // would make some rooms unreachable with E.
      const panelX = Number.isFinite(door.panelX)
        ? door.panelX
        : door.x - (door.wallX ?? 0) * 1.992;
      const panelZ = Number.isFinite(door.panelZ)
        ? door.panelZ
        : door.z - (door.wallZ ?? 0) * 1.992;
      const distance = Math.hypot(player.x - panelX, player.z - panelZ);
      if (distance <= bestDistance) {
        bestDistance = distance;
        best = door;
      }
    }
    return best;
  }

  _openSideDoor(player, door) {
    if (!door || door.opened) return;
    if (door.locked) {
      if (player) this._toast(player.id, door.lockMessage ?? `${door.label ?? '这扇门'}被挂锁锁住了 · 先输入旅馆门码`, 'warn');
      return;
    }
    if (door.state === 'opening' || door.state === 'open' || door.state === 'closing') return;
    door.opened = true;
    door.state = 'opening';
    door.progress = 0;
    this.map.grid[door.cellZ][door.cellX] = 0;
    let smilerCount = 0;
    if (door.marked) {
      const size = this.map.size;
      for (let index = 0; index < 6; index += 1) {
        const cx = door.room.x + 1 + (index % 2) + (index % 3 === 0 ? 0.0 : 0);
        const cz = door.room.z + 1 + Math.floor(index / 2);
        const world = cellToWorld(Math.min(size - 2, cx), Math.min(size - 2, cz), size);
        this.monsters.push(
          this._createMonster(
            {
              id: `trap-${door.id}-${index}`,
              type: 'smiler',
              x: world.x + 0.3 * (index % 2 ? 1 : -1),
              z: world.z,
              yaw: 0,
              runChaser: true,
            },
            1000 + this.monsters.length,
          ),
        );
        smilerCount += 1;
      }
    }
    this._event({
      kind: 'sideDoor',
      doorId: door.id,
      cellX: door.cellX,
      cellZ: door.cellZ,
      marked: Boolean(door.marked),
      smilerCount,
      playerId: player.id,
      playerName: player.name,
      x: door.x,
      z: door.z,
      label: door.label ?? null,
    });
    this._event({
      kind: 'sideDoorOpened',
      doorId: door.id,
      cellX: door.cellX,
      cellZ: door.cellZ,
      marked: Boolean(door.marked),
      label: door.label ?? null,
    });
    this._toastAll(
      door.marked
        ? `${player.name} 打开了画着红叉的门……里面挤满了 ${smilerCount} 只笑魇！`
        : (door.label
          ? (door.kind === 'whiteRoom' || door.kind === 'keyRoom'
            ? `${player.name} 推开了 ${door.label}，门后是一间白色的房间。`
            : door.kind === 'boilerDoor'
              ? `${player.name} 推开了 ${door.label}，门后是一间暗色的锅炉房。`
              : `${player.name} 推开了 ${door.label}，门后是一间客房。`)
          : `${player.name} 打开了一扇走廊侧门，里面是一间空的储物室。`),
      door.marked ? 'danger' : 'info',
    );
    this._sendSnapshots();
  }

  // v1.47 — doors can be shut again. The collision cell stays open until the
  // end of the closing swing; the final check refuses to seal anyone (player
  // or monster) inside the doorway. This is what lets a closed hotel door
  // actually block monster pathfinding / line of sight and serve as cover.
  _doorEntityInWay(door) {
    if (!door || !this.map) return false;
    const size = this.map.size;
    const minX = (door.cellX - size / 2) * CELL;
    const maxX = minX + CELL;
    const minZ = (door.cellZ - size / 2) * CELL;
    const maxZ = minZ + CELL;
    const margin = 0.35;
    const overlaps = (entity, radius = 0) => entity
      && entity.alive !== false
      && entity.x >= minX - margin - radius
      && entity.x <= maxX + margin + radius
      && entity.z >= minZ - margin - radius
      && entity.z <= maxZ + margin + radius;
    for (const player of this.players.values()) {
      if (overlaps(player, PLAYER.RADIUS * 0.5)) return true;
    }
    for (const monster of this.monsters ?? []) {
      if (overlaps(monster, 0.4)) return true;
    }
    return false;
  }

  _toggleSideDoor(player, door) {
    if (!door) return;
    if (door.locked) {
      if (player) this._toast(player.id, door.lockMessage ?? `${door.label ?? '这扇门'}被挂锁锁住了 · 先输入旅馆门码`, 'warn');
      return;
    }
    if (door.state === 'opening' || door.state === 'closing') return;
    if (door.opened || door.state === 'open') this._closeSideDoor(player, door);
    else this._openSideDoor(player, door);
  }

  _closeSideDoor(player, door) {
    if (!door || !door.opened) return false;
    if (door.state === 'closing' || door.state === 'closed') return false;
    if (this._doorEntityInWay(door)) {
      if (player) this._toast(player.id, '门口被挡住了：先让开再关门', 'warn');
      return false;
    }
    door.state = 'closing';
    door.progress = 1;
    if (player) this._toastAll(`${player.name} 正在关上 ${door.label ?? '一扇门'}`, 'info');
    this._event({
      kind: 'sideDoorClosing',
      doorId: door.id,
      cellX: door.cellX,
      cellZ: door.cellZ,
      label: door.label ?? null,
    });
    this._sendSnapshots();
    return true;
  }

  _updateSideDoors(dt) {
    let changed = false;
    for (const door of this.sideDoors ?? []) {
      if (door.state === 'opening') {
        door.progress = Math.min(1, (door.progress ?? 0) + dt / SIDE_DOOR_OPEN_SECONDS);
        if (door.progress >= 1) {
          door.progress = 1;
          door.state = 'open';
          changed = true;
        }
      } else if (door.state === 'closing') {
        door.progress = Math.max(0, (door.progress ?? 1) - dt / SIDE_DOOR_CLOSE_SECONDS);
        if (door.progress <= 0) {
          if (this._doorEntityInWay(door)) {
            // Someone stepped into the doorway during the swing: refuse to
            // seal them in and swing the leaf back open.
            door.progress = 1;
            door.state = 'open';
            door.opened = true;
            changed = true;
            this._toastAll('门口有人挡住了，门没能关上', 'muted');
          } else {
            door.progress = 0;
            door.state = 'closed';
            door.opened = false;
            this.map.grid[door.cellZ][door.cellX] = 1;
            this._event({
              kind: 'sideDoorClosed',
              doorId: door.id,
              cellX: door.cellX,
              cellZ: door.cellZ,
              label: door.label ?? null,
            });
            changed = true;
          }
        }
      }
    }
    if (changed) this._sendSnapshots();
  }

  // v1.55 — Level 2 steam vents: 1.5 s hot window every 5 s; a two-cell-wide
  // corridor lets the player sidestep onto the other lane.
  _updateSteamVents() {
    const vents = this.map?.pipeDreams?.steamVents;
    if (!vents?.length) return;
    if ((this.elapsed % 5) >= 1.5) return;
    for (const player of this.players.values()) {
      if (!player.alive || player.spawnProtection > 0) continue;
      const cell = worldToCell(player.x, player.z, this.map.size);
      if (!vents.some((vent) => vent.x === cell.x && vent.z === cell.z)) continue;
      if (this.elapsed - (player.lastSteamHitAt ?? -99) < 0.65) continue;
      player.lastSteamHitAt = this.elapsed;
      this._damagePlayer(player, 6, 4, 'steam');
      this._event({ kind: 'steamVent', x: player.x, z: player.z, hp: player.hp });
      this._toast(player.id, '蒸汽喷口喷出高温蒸汽！绕到另一条管道通道', 'warn');
    }
  }

  _tryPhaseWall(player) {
    if (this.phase !== 'playing' || !player.alive) return;
    if (this.elapsed < (player.phaseCooldown ?? 0)) return;
    player.phaseCooldown = this.elapsed + 3.2;
    const dx = player.lookX || Math.sin(player.yaw);
    const dz = player.lookZ || Math.cos(player.yaw);
    const radius = PLAYER.RADIUS * 0.6;
    const blocked =
      !isWalkableWorld(this.map.grid, player.x + dx * 1.05, player.z + dz * 1.05, radius) ||
      !isWalkableWorld(this.map.grid, player.x + dx * 1.6, player.z + dz * 1.6, radius);
    if (!blocked) return;
    // Deliberately low: one push attempt per 3.2 s has only a 2.5% chance.
    if (this.aiRand() > 0.025) return;
    this._toastAll(`${player.name} 竟然挤进墙里，穿越到了下一层！`, 'objective');
    this._advanceLevel('wall', player.id);
  }

  _advanceLevel(source = 'exit', playerId = null) {
    const actor = playerId ? this.players.get(playerId) : null;
    const fromLevel = this.level;
    const current = LEVELS[this.level];
    this.pendingEntry = {
      by: actor?.id ?? null,
      byName: actor?.name ?? '队伍',
      source,
      fromLevel,
    };
    let target = null;
    if (current?.special) {
      // Level !'s elevator (or a noclip out of a special layer) returns to the
      // main chapter the team fell from; a developer-started special falls
      // back to a random main chapter. Red Room cannot use its exit at all.
      target = this.returnMainLevel;
      if (!Number.isInteger(target) || LEVELS[target]?.special) {
        target = MAIN_LEVEL_INDICES[Math.floor(this.aiRand() * MAIN_LEVEL_INDICES.length)];
      }
      this.returnMainLevel = null;
    } else {
      // v1.76 — official Level 1 route: L1 -> Floor 4 -> Hub -> Floor 4 -> L2.
      // `nextMainLevelIndex` stays the static main-chapter list; Floor 4 is a
      // transit floor played twice.
      if (this.level === 1) target = 31;
      else if (this.level === 31) target = 2;
      else if (this.level === 22 && this.hubGateCompleted) target = 31;
      else target = nextMainLevelIndex(this.level);
    }
    if (target === null || target === undefined) {
      this.pendingEntry = null;
      this.level = LEVELS.length;
      this.phase = 'won';
      this._event({ kind: 'won', elapsed: this.elapsed });
      this._toastAll('你推开那扇门，潮湿的空气终于停在了身后。', 'objective');
      this._broadcastRoom();
      this._sendSnapshots();
      return;
    }
    this.level = target;
    this._loadLevel(false);
  }

  _enterSpecialLevel(dangerIndex, source, playerId = null) {
    const actor = playerId ? this.players.get(playerId) : null;
    const fromLevel = this.level;
    if (LEVELS[fromLevel] && !LEVELS[fromLevel].special) this.returnMainLevel = fromLevel;
    this.pendingEntry = {
      by: actor?.id ?? null,
      byName: actor?.name ?? '地板',
      source,
      fromLevel,
    };
    this.level = dangerIndex;
    this._loadLevel(false);
  }

  _triggerFall(player) {
    if (this.phase !== 'playing' || !player.alive) return;
    if (LEVELS[this.level]?.special) return;
    if (this.elapsed < (this.fallCooldown ?? 0)) return;
    this.fallCooldown = this.elapsed + 4.0;
    // Low chance while walking: one attempt per 4 s. Normally 1.8%; after two
    // unexpected falls it becomes 0.1%. v1.70: Red Room (L0.1) is NEVER a
    // random fall destination — only the authored redFall floor pocket enters
    // it (see _checkRedFall). If no other eligible special layer exists, the
    // roll simply does nothing.
    const limited = this.floorFallLevelBangCount >= FLOOR_FALL_LEVEL_BANG_LIMIT;
    const chance = limited ? FLOOR_FALL_LIMITED_CHANCE : FLOOR_FALL_CHANCE;
    const dangers = LEVELS.filter((level) =>
      level.special
      && level.index !== RED_ROOM_INDEX
      && !level.excludeFromFalls
      && !level.safeRoom
      && !level.portalComplex)
      .map((level) => level.index);
    if (!dangers.length) return;
    if (this.aiRand() > chance) return;
    const dangerIndex = dangers[Math.floor(this.aiRand() * dangers.length)];
    this._event({ kind: 'floorFall', playerId: player.id, playerName: player.name, toLevel: dangerIndex });
    this._toastAll(`${player.name} 一脚踩空了地板——所有人一起掉进了 ${LEVELS[dangerIndex].subtitle}……`, 'danger');
    this._enterSpecialLevel(dangerIndex, 'fall', player.id);
  }

  // v1.64 — Red Room is no longer reached through a door portal. Step onto the
  // collapsing floor pocket in Level 0 and the whole party drops into L0.1.
  _checkRedFall() {
    const fall = this.map?.redFall;
    if (!fall || this.phase !== 'playing') return;
    if (this.elapsed < (this.redFallCooldown ?? -99)) return;
    for (const player of this.players.values()) {
      if (!player.alive) continue;
      const cell = worldToCell(player.x, player.z, this.map.size);
      if (cell.x !== fall.x || cell.z !== fall.z) continue;
      this.redFallCooldown = this.elapsed + 3;
      this._event({
        kind: 'floorFall',
        playerId: player.id,
        playerName: player.name,
        toLevel: RED_ROOM_INDEX,
      });
      this._toastAll(`${player.name} 脚下的地板塌落——掉进了红室……`, 'danger');
      this._enterSpecialLevel(RED_ROOM_INDEX, 'redfloor', player.id);
      return;
    }
  }

  // v1.70 — Q/E are held lean controls from the reference video, not tap
  // impulses. The client sends down/up edges; the last state is authoritative.
  _balanceInput(player, key, down = true) {
    if (!player?.alive || !player.balanceActive) return;
    if (key !== 'Q' && key !== 'E') return;
    player.balanceHeld ??= { Q: false, E: false };
    player.balanceHeld[key] = down !== false;
    this._event({
      kind: 'balanceInput',
      playerId: player.id,
      key,
      down: down !== false,
      tilt: player.balanceTilt,
    });
  }

  _clearBalanceHeld(player) {
    player.balanceHeld = { Q: false, E: false };
  }

  _onBalanceStrip(room, cell, player) {
    const beam = (room.beamCells ?? []).find((entry) => entry.x === cell.x && entry.z === cell.z);
    if (!beam) return false;
    // Backwards compatibility for hand-built test rooms with plain beam cells.
    if (beam.h === undefined && beam.v === undefined) return true;
    const center = cellToWorld(cell.x, cell.z, this.map.size);
    const dx = Math.abs(player.x - center.x);
    const dz = Math.abs(player.z - center.z);
    return (Boolean(beam.h) && dz <= BALANCE_BEAM_HALF_WIDTH)
      || (Boolean(beam.v) && dx <= BALANCE_BEAM_HALF_WIDTH);
  }

  _dropToPitLower(player, room, message) {
    const lower = room.lower;
    // A generated Level 0 map always carries the lower landing. Keep a safe
    // fallback for old saved maps that predate it, but never use it in play.
    const target = lower?.start ?? room.startCell ?? { x: room.beamX, z: room.entryZ };
    const start = cellToWorld(target.x, target.z, this.map.size);
    player.x = start.x;
    player.z = start.z;
    player.balanceActive = false;
    player.balanceTilt = 0;
    this._clearBalanceHeld(player);
    if (lower) {
      player.yaw = lower.arriveYaw ?? Math.PI / 2;
      player.lookX = Math.sin(player.yaw);
      player.lookZ = Math.cos(player.yaw);
    }
    this._event({
      kind: 'balanceFall',
      playerId: player.id,
      toLower: Boolean(lower),
      x: start.x,
      z: start.z,
    });
    this._toast(player.id, message, 'danger');
  }

  // v1.71 — the far side of the official Level 0 pitfalls room has a rope.
  // The player who crossed can lower it; a teammate on the lower landing can
  // press E to climb back to the vent side. The rope is optional (the stair
  // route from v1.70 still works), but it is the co-op rescue shown in P1.
  _balanceRopeState(player) {
    const room = this.map?.balanceRoom;
    const lower = room?.lower;
    if (!lower || this.level !== 0 || !player?.alive) return { nearTop: false, atLower: false };
    const size = this.map.size;
    const goal = cellToWorld(room.beamX, room.goalZ, size);
    const cell = worldToCell(player.x, player.z, size);
    const inLower = cell.x >= lower.x0 && cell.x <= lower.x1
      && cell.z >= lower.z0 && cell.z <= lower.z1;
    const landing = cellToWorld(lower.start.x, lower.start.z, size);
    const taskDone = Boolean((this.tasks ?? []).find((entry) => entry.type === 'pitfalls')?.done);
    return {
      nearTop: taskDone && Math.hypot(player.x - goal.x, player.z - goal.z) <= 2.4,
      atLower: inLower && Math.hypot(player.x - landing.x, player.z - landing.z) <= 2.4,
    };
  }

  _tryBalanceRope(player) {
    const room = this.map?.balanceRoom;
    const lower = room?.lower;
    if (!lower) return false;
    const state = this._balanceRopeState(player);
    if (state.nearTop) {
      const lowered = !this.objectives.pitRopeLowered;
      this.objectives.pitRopeLowered = lowered;
      this._event({ kind: 'pitRope', playerId: player.id, lowered });
      this._toastAll(
        lowered
          ? `${player.name} 把绳子放到坑里 · 掉下去的队友可按 E 顺着绳子爬上来`
          : `${player.name} 把绳子收了回来`,
        lowered ? 'good' : 'info',
      );
      this._sendSnapshots();
      return true;
    }
    if (!state.atLower) return false;
    if (!this.objectives.pitRopeLowered) {
      this._toast(player.id, '绳梯还没放下来 · 等上面的队友放绳，或走楼梯回到通风管一侧', 'warn');
      return true;
    }
    const size = this.map.size;
    const goal = cellToWorld(room.beamX, room.goalZ, size);
    player.x = goal.x;
    player.z = goal.z;
    player.balanceActive = false;
    player.balanceTilt = 0;
    this._clearBalanceHeld(player);
    this._event({ kind: 'pitRopeClimb', playerId: player.id });
    const task = (this.tasks ?? []).find((entry) => entry.type === 'pitfalls');
    const ladder = (this.tasks ?? []).find((entry) => entry.type === 'ladder');
    if (ladder?.done && task && !task.done) this._completeTask(player, task);
    else this._sendSnapshots();
    this._toastAll(`${player.name} 抓住绳子爬回了通风管一侧`, 'good');
    return true;
  }

  _updateBalanceRoom(dt) {
    const room = this.map?.balanceRoom;
    if (!room) return;
    const task = (this.tasks ?? []).find((entry) => entry.type === 'pitfalls');
    const ladder = (this.tasks ?? []).find((entry) => entry.type === 'ladder');
    if (!task) return;
    const lower = room.lower;
    for (const player of this.players.values()) {
      if (!player.alive) {
        player.balanceActive = false;
        this._clearBalanceHeld(player);
        continue;
      }
      const cell = worldToCell(player.x, player.z, this.map.size);
      if (lower
        && cell.x >= lower.x0 && cell.x <= lower.x1
        && cell.z >= lower.z0 && cell.z <= lower.z1) {
        player.balanceActive = false;
        this._clearBalanceHeld(player);
        if (cell.x === lower.exit.x && cell.z === lower.exit.z) {
          // The lower section's staircase comes up on the vent side of the
          // beams. This is the solo route shown in the reference video.
          const goal = cellToWorld(room.beamX, room.goalZ, this.map.size);
          player.x = goal.x;
          player.z = goal.z;
          player.balanceTilt = 0;
          this._event({ kind: 'balanceClimb', playerId: player.id, x: goal.x, z: goal.z });
          if (ladder?.done && !task.done) this._completeTask(player, task);
          else this._sendSnapshots();
          return;
        }
        continue;
      }
      const inRoom = cell.x >= room.x0 && cell.x <= room.x1
        && cell.z >= room.z0 && cell.z <= room.z1;
      if (!inRoom) {
        player.balanceActive = false;
        player.balanceTilt = 0;
        this._clearBalanceHeld(player);
        continue;
      }
      const onBeam = Array.isArray(room.beamCells)
        ? this._onBalanceStrip(room, cell, player)
        : cell.x === room.beamX;
      if (!onBeam) {
        this._dropToPitLower(player, room, '从平衡梁上摔了下去 · 落进下层，沿楼梯回到通风管一侧');
        this._sendSnapshots();
        continue;
      }
      if (!player.balanceActive) {
        player.balanceActive = true;
        player.balanceTilt = 0;
        this._clearBalanceHeld(player);
      }
      if (cell.z >= room.goalZ) {
        player.balanceActive = false;
        player.balanceTilt = 0;
        this._clearBalanceHeld(player);
        if (ladder?.done) this._completeTask(player, task);
        return;
      }
      // The reference uses Q/E as held lean inputs: hold Q to lean left or E
      // to lean right and stop the beam's unstable sway. Releasing both lets
      // the sway build until the player falls. Holding both is not a stabiliser.
      player.balanceHeld ??= { Q: false, E: false };
      const q = Boolean(player.balanceHeld.Q);
      const e = Boolean(player.balanceHeld.E);
      if (q !== e) {
        const target = e ? 0.78 : -0.78;
        const delta = target - (player.balanceTilt ?? 0);
        const step = Math.sign(delta) * Math.min(Math.abs(delta), 4.2 * dt);
        player.balanceTilt = clamp((player.balanceTilt ?? 0) + step, -1.2, 1.2);
      } else {
        const swayDirection = (player.joinOrder ?? 0) % 2 === 0 ? 1 : -1;
        player.balanceTilt = clamp((player.balanceTilt ?? 0) + swayDirection * 0.48 * dt, -1.2, 1.2);
      }
      if (Math.abs(player.balanceTilt) > 1.0) {
        this._dropToPitLower(player, room, '失去平衡 · 按 Q 向左 / E 向右按住校正；已落进下层');
        this._sendSnapshots();
        continue;
      }
    }
  }

  _spawnSlidesIfNeeded() {
    this.slides = [];
    this.slideVotes = {};
    this.slideTrapIndex = -1;
    if (this.slidesUsed) return;
    if (this.level !== 1 && this.level !== 2) return;
    const size = this.map.size;
    const blocked = new Set();
    for (const item of this.items) blocked.add(`${Math.floor(item.x / CELL + size / 2)},${Math.floor(item.z / CELL + size / 2)}`);
    for (const task of this.tasks ?? []) blocked.add(`${Math.floor(task.x / CELL + size / 2)},${Math.floor(task.z / CELL + size / 2)}`);
    const exitCell = worldToCell(this.map.exit.x, this.map.exit.z, size);
    const candidates = [];
    for (const cell of this.floorCells) {
      if (Math.abs(cell.x - 1) + Math.abs(cell.z - 1) < Math.floor(size * 0.3)) continue;
      if (Math.abs(cell.x - exitCell.x) + Math.abs(cell.z - exitCell.z) < 5) continue;
      if (blocked.has(`${cell.x},${cell.z}`)) continue;
      candidates.push(cell);
    }
    for (let index = candidates.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(this.aiRand() * (index + 1));
      [candidates[index], candidates[swap]] = [candidates[swap], candidates[index]];
    }
    const colors = ['#ff6b9d', '#4de3ff', '#ffd23f'];
    const chosenCells = [];
    for (const cell of candidates) {
      if (this.slides.length >= 3) break;
      if (chosenCells.some((other) => Math.abs(other.x - cell.x) + Math.abs(other.z - cell.z) < 7)) continue;
      chosenCells.push(cell);
      const world = cellToWorld(cell.x, cell.z, size);
      this.slides.push({ id: `slide-${this.slides.length}`, x: world.x, z: world.z, color: colors[this.slides.length % colors.length] });
    }
    if (this.slides.length) {
      this.slidesUsed = true;
      this.slideTrapIndex = Math.floor(this.aiRand() * this.slides.length);
      this._toastAll('本层出现了一次性的滑梯：全队必须共同选择同一个。选错会死人，也会被传送到别的层级。', 'objective');
    }
  }

  _voteSlide(player, slideId) {
    if (!player.alive || this.phase !== 'playing') return;
    if (!this.slides.length) {
      this._toast(player.id, '本层的滑梯已经消失，不会再刷新', 'muted');
      return;
    }
    const slide = this.slides.find((entry) => entry.id === slideId);
    if (!slide) return;
    if (Math.hypot(player.x - slide.x, player.z - slide.z) > PLAYER.INTERACT_RANGE + 1.2) {
      this._toast(player.id, '走到滑梯旁边再选择', 'muted');
      return;
    }
    this.slideVotes[player.id] = slideId;
    const alive = [...this.players.values()].filter((entry) => entry.alive);
    const unanimous = alive.length > 0 && alive.every((entry) => this.slideVotes[entry.id] === slideId);
    if (!unanimous) {
      const count = alive.filter((entry) => this.slideVotes[entry.id] === slideId).length;
      this._toastAll(`${player.name} 选择了 ${slide.id.replace('slide-', '')} 号滑梯（${count}/${alive.length}）· 全队必须选择同一个滑梯`, 'warn');
      this._sendSnapshots();
      return;
    }
    this._resolveSlide(slideId);
  }

  _resolveSlide(slideId) {
    const chosenIndex = this.slides.findIndex((entry) => entry.id === slideId);
    const chosen = this.slides[chosenIndex];
    const trap = chosenIndex === this.slideTrapIndex;
    this.slides = [];
    this.slideVotes = {};
    this.slideTrapIndex = -1;
    this._event({
      kind: 'slide',
      outcome: trap ? 'death' : 'teleport',
      slideId,
      index: chosenIndex,
      marked: trap,
    });
    if (trap) {
      this._toastAll(`滑梯 ${chosenIndex + 1} 号在笑声中塌陷——全队被吞没。正在重启本层。`, 'danger');
      for (const player of [...this.players.values()]) {
        if (player.alive) {
          player.sanity = 0;
          this._killPlayer(player, 'slide');
        }
      }
      return;
    }
    let destination = this.level;
    let guard = 0;
    while (destination === this.level && guard < 12) {
      destination = MAIN_LEVEL_INDICES[Math.floor(this.aiRand() * MAIN_LEVEL_INDICES.length)];
      guard += 1;
    }
    void chosen;
    this._toastAll(`滑梯 ${chosenIndex + 1} 号是安全的——全队被甩进了 LEVEL ${destination}。滑梯不会再刷新。`, 'objective');
    this.pendingEntry = { by: null, byName: '滑梯', source: 'slide', fromLevel: this.level };
    this.level = destination;
    this._loadLevel(false);
  }

  _completeTask(player, task) {
    if (!task || task.done) return;
    task.done = true;
    task.doneBy = player.id;
    if (task.type === 'hubgate') this.hubGateCompleted = true;
    // v1.62 — any locked side door can name the task type that unlocks it
    // (hotelcode for Room 235, hoteltrade for the boiler-room entrance).
    let unlockedAny = false;
    for (const door of this.sideDoors ?? []) {
      if (door.locked && door.unlockTaskType === task.type) {
        door.locked = false;
        unlockedAny = true;
        this._event({
          kind: 'doorUnlocked',
          doorId: door.id,
          cellX: door.cellX,
          cellZ: door.cellZ,
          label: door.label ?? null,
        });
        this._toastAll(`${door.label ?? '房门'} 的挂锁已打开`, 'good');
      }
    }
    if (unlockedAny) this._sendSnapshots();
    if (task.type === 'keyturn') {
      const keyDoor = (this.sideDoors ?? []).find((door) => door.id === 'keyturn-door');
      if (keyDoor && !keyDoor.locked && !keyDoor.opened) {
        // v1.72 — the sixth quick turn opens the white-annex door, as in the
        // Level 1 reference. No separate door E press is required.
        this._openSideDoor(player, keyDoor);
      }
    }
    if (task.type === 'hotelmailbox') {
      const mailboxes = (this.tasks ?? []).filter((entry) => entry.type === 'hotelmailbox');
      const doneMailboxes = mailboxes.filter((entry) => entry.done);
      this.objectives.hotelLetters = doneMailboxes.length;
      this._toastAll(`邮箱纸条：${task.letter ?? '?'}（${doneMailboxes.length}/${mailboxes.length}）`, 'info');
      if (mailboxes.length && doneMailboxes.length === mailboxes.length) {
        this.objectives.hotelLookUp = true;
        this._toastAll(
          `六张纸条拼出 LOOK UP · 天花板上的 235 房挂锁门码是 ${this.map.hotel?.lockCode ?? '???'} — 去 235 门旁输入`,
          'good',
        );
      }
    }
  if (task.type === 'ladder') {
    this.objectives.hasKeycard = true;
    this._toastAll('梯子已经搭好，你从顶端拿到了出口钥匙', 'good');
  }
  if (task.type === 'hoteltrade') {
    this.objectives.hasHotelKey = true;
    this._toastAll('三份飞蛾果冻换到了锅炉房钥匙', 'good');
  }
      this.objectives.tasks = this._taskSummary();
      const info = TASK_INFO[task.type] ?? {};
      this._event({
        kind: 'task',
        taskId: task.id,
        taskType: task.type,
        x: task.x,
        z: task.z,
        playerId: player.id,
        playerName: player.name,
      });
      this._toastAll(
        `${player.name} ${info.action ?? '完成了一项目标'} · 团队目标 ${this.objectives.tasks.done}/${this.objectives.tasks.total}`,
        'objective',
      );
      this._checkPower(true);
      this._sendSnapshots();
  }

  _trySolvePuzzle(player, taskId, answer) {
    if (!player.alive) return;
    const task = this.tasks?.find((entry) => entry.id === taskId);
    if (!task || task.done || !task.puzzle) return;
    const lockReason = this._taskLockReason(task);
    if (lockReason) {
      this._toast(player.id, lockReason, 'warn');
      return;
    }
    const distance = Math.hypot(player.x - task.x, player.z - task.z);
    if (distance > PLAYER.INTERACT_RANGE + 2.4) {
      this._toast(player.id, '回到谜题终端前再提交答案', 'muted');
      return;
    }
    let accepted = false;
    try {
      accepted = checkPuzzle(task.puzzle, answer);
    } catch {
      accepted = false;
    }
    if (!accepted) {
      this._send(player.id, { t: 'puzzleReject', taskId: task.id });
      this._toast(player.id, '还不对 · 再检查一下线索与规则', 'warn');
      return;
    }
    this._completeTask(player, task);
  }

  update(deltaSeconds) {
    if (this.phase === 'failed') {
      if (this.restartTimer > 0) {
        this.restartTimer -= clamp(finiteNumber(deltaSeconds, 0), 0, 0.25);
        if (this.restartTimer <= 0) {
          this.restartTimer = 0;
          // Death is the only way out of the red room; wake up back in the
          // main level the party entered from instead of reloading the trap.
          if (LEVELS[this.level]?.redTrap && Number.isInteger(this.returnMainLevel)) {
            const target = this.returnMainLevel;
            this.returnMainLevel = null;
            this.pendingEntry = {
              by: null,
              byName: '红室',
              source: 'redRestart',
              fromLevel: this.level,
            };
            this.level = target;
          }
          this._loadLevel(true);
        }
      }
      return;
    }
    if (this.phase !== 'playing' || !this.map) return;
    const dt = clamp(finiteNumber(deltaSeconds, 0), 0, 0.25);
  if (dt <= 0) return;
  this.elapsed += dt;
  this.snapAccum += dt;
  this._updateSideDoors(dt);
  this._updateSteamVents();
  this._checkRedFall();
  this._updateBalanceRoom(dt);
  if (this.objectives?.kingStarted && !this.objectives.powered && (this.objectives.kingRemaining ?? 0) > 0) {
    this.objectives.kingRemaining = Math.max(0, this.objectives.kingRemaining - dt);
    if (this.objectives.kingRemaining <= 0) {
      this._checkPower(true);
      this._sendSnapshots();
    }
  }
  if (this.objectives?.endBlackoutStarted && !this.objectives.powered
    && (this.objectives.endBlackoutRemaining ?? 0) > 0) {
    this.objectives.endBlackoutRemaining = Math.max(0, this.objectives.endBlackoutRemaining - dt);
    if (this.objectives.endBlackoutRemaining <= 0) {
      this._checkPower(true);
      this._sendSnapshots();
    }
  }

    for (const player of this.players.values()) {
      player._threat = false;
      if (!player.alive) continue;
      player.spawnProtection = Math.max(0, player.spawnProtection - dt);
      if (!player.hasFlashlight) {
        player.wantFlash = false;
        player.flash = false;
      }
      if (player.wantFlash && player.battery > 0) {
        player.flash = true;
        player.battery = Math.max(0, player.battery - 0.36 * dt);
        if (player.battery <= 0) {
          player.flash = false;
          player.wantFlash = false;
          player.battery = 0;
          this._toast(player.id, '手电筒电量耗尽 · 按 R 更换电池', 'warn');
        }
      } else {
        player.flash = false;
      }
      // v1.13 sanity rework: low sanity no longer directly burns HP. Below 25
      // the player enters the "崩溃" band and receives periodic hallucinations
      // (whispers, false footsteps, a phantom silhouette) instead; this is a
      // perceptual penalty, not hidden health drain.
      if (player.sanity < 25) {
        player.hallucinationTimer = (player.hallucinationTimer ?? 7) - dt;
        if (player.hallucinationTimer <= 0) {
          player.hallucinationTimer = 7 + this.aiRand() * 4;
          this._event({
            kind: 'hallucination',
            playerId: player.id,
            variant: Math.floor(this.aiRand() * 3),
            x: player.x,
            z: player.z,
          });
        }
      } else {
        player.hallucinationTimer = Math.max(player.hallucinationTimer ?? 7, 6);
      }
      const levelConfig = LEVELS[this.level] ?? LEVELS[0];
      if (levelConfig.redTrap) {
        // One-way red room: no supplies, no exit. Hunger and exhaustion drain
        // both bars until death returns the whole party to the main level.
        player._threat = true;
        player.hp = Math.max(0, player.hp - 2.4 * dt);
        player.sanity = Math.max(0, player.sanity - 4.2 * dt);
        if (player.hp <= 0) {
          this._killPlayer(player, 'redtrap');
          continue;
        }
      } else if (levelConfig.safeRoom || this._inManilaRoom(player)) {
        // The physical Level 0 Manila chamber is a safe pocket inside the
        // normal lobby: slow recovery, no hostile spawns or detection.
        player.hp = Math.min(100, player.hp + 1.2 * dt);
        player.sanity = Math.min(100, player.sanity + 2.2 * dt);
      }
      if (this._inManilaRoom(player)) {
        if (!player.manilaAnnounced) {
          player.manilaAnnounced = true;
          this._toast(player.id, '马尼拉房间 · 这里没有实体，生命与理智会缓慢恢复', 'good');
        }
      } else {
        player.manilaAnnounced = false;
      }
    }

    // A portal can replace this.map/this.level mid-tick. If it crossed levels,
    // _loadLevel already produced fresh snapshots, so stop this update here.
    if (this._updatePortals()) return;

    for (const monster of this.monsters) {
      if (monster.type === 'smiler') this._updateSmiler(monster, dt);
      else if (monster.type === 'faceling') this._updateFaceling(monster, dt);
      else if (monster.type === 'window') this._updateWindow(monster, dt);
      else if (monster.type === 'kitty') this._updateKitty(monster, dt);
      else if (monster.type === 'party_host') this._updatePartyHost(monster, dt);
      else if (monster.type === 'killjoy') this._updateKilljoy(monster, dt);
      else if (monsterProfile(monster.type)) this._updateHound(monster, dt);
    }

    for (const player of this.players.values()) {
      if (!player.alive) continue;
      if (!player._threat && player.sanity < 100 && player.hp > 0) {
        // Grounding: steady recovery in safety, faster with the flashlight on.
        player.sanity = Math.min(100, player.sanity + (player.flash ? 1.15 : 0.6) * dt);
      }
    }

    this._checkPartyState();
    if (this.snapAccum >= SNAPSHOT_INTERVAL * 0.9) {
      this.snapAccum = 0;
      this._sendSnapshots();
    }
  }

  /**
   * v1.23 immersive portals. Every player is tested independently for standing
   * on a gate; same-level travel moves only that player, while cross-level
   * travel (Level 0 <-> Manila Room <-> gallery, Level 0 -> Red Room) takes the
   * whole party, matching how every other level transition works.
   * Returns true only when the map was replaced this tick.
   */
  _updatePortals() {
    if (!this.map) return false;
    const portals = this.map.portals ?? [];
    if (!portals.length) return false;
    for (const player of [...this.players.values()]) {
      if (!player.alive) continue;
      if (this.elapsed < (player.portalCooldown ?? 0)) continue;
      for (const portal of portals) {
        if (!portalContains(portal, player.x, player.z)) continue;
        if (this._usePortal(player, portal) === 'level') return true;
        break;
      }
    }
    return false;
  }

  _usePortal(player, portal, bypassCooldown = false) {
    if (!player?.alive || !portal) return 'none';
    if (!bypassCooldown && this.elapsed < (player.portalCooldown ?? 0)) return 'none';
    const targetLevel = portal.targetLevel;
    const crossLevel = Number.isInteger(targetLevel) && targetLevel !== this.level;
    const fromLevel = this.level;
    if (crossLevel) {
      const targetConfig = LEVELS[targetLevel] ?? null;
      if (!LEVELS[fromLevel]?.special && targetConfig?.special) this.returnMainLevel = fromLevel;
      if (targetLevel === 0 || (targetConfig && !targetConfig.special)) this.returnMainLevel = null;
      this.pendingEntry = {
        by: player.id,
        byName: player.name,
        source: 'seam',
        portalKind: portal.kind,
        fromLevel,
        seamless: true,
        preserveHeading: Boolean(portal.preserveHeading),
      };
      this.level = targetLevel;
      this._loadLevel(false, {
        preserveVitals: true,
        spawnPortalId: portal.targetPortal,
        gravity: portal.gravity,
        seamless: true,
        preserveHeading: Boolean(portal.preserveHeading),
      });
      return 'level';
    }

    const target = (this.map.portals ?? []).find((entry) => entry.id === portal.targetPortal);
    if (!target) return 'none';
    player.x = target.arriveX;
    player.z = target.arriveZ;
    // Generated corridor pairs are pure translations: keep the source heading,
    // pitch and vertical motion so crossing does not snap the camera. Designed
    // loops/doorways still use the target's authored heading.
    if (!portal.preserveHeading || portal.gravity) {
      player.yaw = target.arriveYaw ?? ((target.yaw + Math.PI) % (Math.PI * 2));
      player.lookX = Math.sin(player.yaw);
      player.lookZ = Math.cos(player.yaw);
    }
    if (portal.gravity) {
      player.pitch = 0;
      player.y = 0;
      player.vy = 0;
    }
    if (typeof portal.gravity === 'boolean') player.gravityFlipped = portal.gravity;
    player.portalCooldown = this.elapsed + 1.35;
    // No event, toast, sound or screen tear: a same-level seam is meant to be
    // indistinguishable from walking around a corner.
    this._sendSnapshots();
    return 'same';
  }

  _checkPartyState() {
    if (this.phase !== 'playing') return;
    const members = [...this.players.values()];
    if (!members.length) return;
    if (members.some((player) => player.alive)) return;
    this.phase = 'failed';
    this.restartTimer = 2.4;
    this._event({ kind: 'failed', level: this.level, autoRestartIn: this.restartTimer });
    this._broadcastRoom();
  }

  _killPlayer(player, cause) {
    if (!player.alive) return;
    player.alive = false;
    player.hp = 0;
    player.flash = false;
    player.wantFlash = false;
    player.moving = false;
    player.sprinting = false;
    // Tell the dead client authoritatively whether it still has someone to
    // spectate. The client's team list comes from the last 20 Hz snapshot and
    // can be one frame stale (or empty right after a level change/reconnect),
    // which previously made the host fall into the dead-end overlay while a
    // guest was still alive.
    const othersAlive = [...this.players.values()].some((entry) => entry.id !== player.id && entry.alive);
    this._event({ kind: 'death', targetId: player.id, playerName: player.name, cause, othersAlive });
    const causeTexts = {
      hound: '被潜行者拖入了黑暗',
      smiler: '在笑魇的凝视中失去了意识',
      partygoer: '被派对客的“热情”撕碎了',
      skinstealer: '被剥皮者披上了自己的脸',
      bacteria: '被菌形巨怪的线状触须缠住了',
      clump: '被肢丛整个吞了进去',
      watcher: '被窗灵从黑暗里扑倒',
      scratcher: '被抓挠者的长爪撕开',
      deathmoth: '被死亡飞蛾扑住了脸',
      wretch: '被悲尸按倒吞没',
      bone_thief: '被骨盗掏空了最后一瓶补给',
      party_host: '被派对之主拉进了永夜的舞池',
      killjoy: '被扫兴客吹熄了最后一点光',
      kitty: '被猫灵 Kitty 从背后扑倒',
      jester: '在镜厅里被小丑逗笑到最后一刻',
      window: '背对百叶窗太久，被窗户里的脸贴了上来',
      spider: '被玻璃长廊顶上的蜘蛛扑倒',
      redtrap: '在红室里被饥饿与衰竭耗尽了最后一丝生命',
      slide: '在滑梯的笑声里被集体吞没',
    };
    const causeText = causeTexts[cause] ?? '因理智崩溃而倒下';
    this._toastAll(`${player.name} ${causeText}`, 'danger');
    this._checkPartyState();
  }

  _damagePlayer(player, hpLoss, sanityLoss, cause) {
    if (!player.alive || player.spawnProtection > 0) return false;
    player.hp = Math.max(0, player.hp - hpLoss);
    player.sanity = Math.max(0, player.sanity - sanityLoss);
    player._threat = true;
    if (player.hp <= 0) this._killPlayer(player, cause);
    return true;
  }

  _randomFloorCell(minDistanceFromStart = 5, avoidX = null, avoidZ = null) {
    if (!this.floorCells.length) return null;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const cell = this.floorCells[Math.floor(this.aiRand() * this.floorCells.length)];
      const fromStart = Math.abs(cell.x - 1) + Math.abs(cell.z - 1);
      if (fromStart < minDistanceFromStart) continue;
      if (avoidX !== null) {
        const avoidCell = worldToCell(avoidX, avoidZ, this.map.size);
        const d = Math.abs(cell.x - avoidCell.x) + Math.abs(cell.z - avoidCell.z);
        if (d < 3) continue;
      }
      return cell;
    }
    return this.floorCells[Math.floor(this.aiRand() * this.floorCells.length)];
  }

  _inSpiderHide(player) {
    const hide = this.map?.spiderHide;
    if (!hide || !this.map) return false;
    const cell = worldToCell(player.x, player.z, this.map.size);
    return cell.x >= hide.x0 && cell.x <= hide.x1 && cell.z >= hide.z0 && cell.z <= hide.z1;
  }

  _inTableHide(player) {
    for (const table of this.map?.tableHides ?? []) {
      if (Math.hypot(player.x - table.x, player.z - table.z) <= table.r) return true;
    }
    return false;
  }

  _inManilaRoom(player) {
    const room = this.map?.manilaRoom;
    if (!room || !this.map) return false;
    const cell = worldToCell(player.x, player.z, this.map.size);
    return cell.x >= room.x0 && cell.x <= room.x1 && cell.z >= room.z0 && cell.z <= room.z1;
  }

  _randomSpiderPatrolCell(monster) {
    const zone = this.map?.spiderZone;
    if (!zone || !this.map) return this._randomFloorCell(4, monster.x, monster.z);
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const x = zone.x0 + Math.floor(this.aiRand() * (zone.x1 - zone.x0 + 1));
      const z = zone.z0 + Math.floor(this.aiRand() * (zone.z1 - zone.z0 + 1));
      if (this.map.grid[z]?.[x] !== 0) continue;
      const pos = cellToWorld(x, z, this.map.size);
      if (Math.hypot(pos.x - monster.x, pos.z - monster.z) < 1.6) continue;
      return { x, z };
    }
    return null;
  }

  _moveMonsterToward(monster, targetX, targetZ, speed, dt, repathInterval = 0.45) {
    const grid = this.map.grid;
    const size = this.map.size;
    const from = worldToCell(monster.x, monster.z, size);
    const to = worldToCell(targetX, targetZ, size);
    const directDistance = Math.hypot(targetX - monster.x, targetZ - monster.z);
    if (directDistance < 0.02) return;

    // Once in the same open cell with clear line of sight, close the final gap.
    if (
      from.x === to.x &&
      from.z === to.z &&
      monster.path.length === 0 &&
      hasLineOfSight(grid, monster.x, monster.z, targetX, targetZ)
    ) {
      const step = Math.min(speed * dt, directDistance);
      const dx = (targetX - monster.x) / directDistance;
      const dz = (targetZ - monster.z) / directDistance;
      monster.x += dx * step;
      monster.z += dz * step;
      monster.yaw = Math.atan2(dx, dz);
      return;
    }

    monster.repath -= dt;
    const goalChanged = monster.goalCellX !== to.x || monster.goalCellZ !== to.z;
    if (monster.repath <= 0 || goalChanged || monster.path.length === 0) {
      monster.path = findPath(grid, from.x, from.z, to.x, to.z);
      monster.repath = repathInterval;
      monster.goalCellX = to.x;
      monster.goalCellZ = to.z;
    }
    if (!monster.path.length) return;

    // Aim at the center of the next cell. When the target's cell is the last
    // waypoint, the direct branch above takes over on the following tick.
    let waypoint = monster.path[0];
    let wx = cellToWorld(waypoint.x, waypoint.z, size).x;
    let wz = cellToWorld(waypoint.x, waypoint.z, size).z;
    const distance = Math.hypot(wx - monster.x, wz - monster.z);
    if (distance < 0.24) {
      monster.path.shift();
      if (!monster.path.length) return;
      waypoint = monster.path[0];
      wx = cellToWorld(waypoint.x, waypoint.z, size).x;
      wz = cellToWorld(waypoint.x, waypoint.z, size).z;
    }
    const dx = wx - monster.x;
    const dz = wz - monster.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.0001) return;
    const step = Math.min(speed * dt, len);
    monster.x += (dx / len) * step;
    monster.z += (dz / len) * step;
    monster.yaw = Math.atan2(dx, dz);
  }

  // Relentless pursuers only. Normal hunters keep their profile speeds and
  // detection rules; this pacing applies to the Level ! pack and the red-X
  // Smiler nest so they cannot be outrun forever.
  _runChaserSpeed(monster, targetX, targetZ) {
    const gap = Math.hypot(targetX - monster.x, targetZ - monster.z);
    if (monster.type === 'smiler') {
      const speed = PLAYER.SPRINT_SPEED + (gap - SMILER_RUN_SETTLE_GAP) * 0.8;
      return clamp(speed, SMILER_CHASE_SPEED, SMILER_RUN_CHASE_MAX_SPEED);
    }
    const speed = PLAYER.SPRINT_SPEED + (gap - HORDE_SETTLE_GAP) * 0.6;
    return clamp(speed, 0, RUN_CHASE_MAX_SPEED);
  }

  _updateHound(hound, dt) {
    const profile = monsterProfile(hound.type) ?? MONSTER_PROFILES.hound;
    hound.attackCd = Math.max(0, hound.attackCd - dt);
    hound.hostBuff = Math.max(0, (hound.hostBuff ?? 0) - dt);
    hound.growlCd = Math.max(0, (hound.growlCd ?? 3) - dt);
    hound.surge = Math.max(0, (hound.surge ?? 0) - dt);
    hound.surgeCd = Math.max(0, (hound.surgeCd ?? 6) - dt);
    if (this.houndLightRepel) {
      // v1.33 Stage A5: a flashlight aimed straight at a Hound pins it in
      // place. The beam must stay on it; looking away lets the hunt resume.
      let litBy = null;
      for (const player of this.players.values()) {
        if (!player.alive || player.spawnProtection > 0) continue;
        const dx = hound.x - player.x;
        const dz = hound.z - player.z;
        const distance = Math.hypot(dx, dz);
        if (distance > 14 || !hasLineOfSight(this.map.grid, player.x, player.z, hound.x, hound.z)) continue;
        const dot = (player.lookX * dx + player.lookZ * dz) / Math.max(0.001, distance);
        if (player.flash && player.battery > 0 && dot > 0.9) {
          litBy = player;
          break;
        }
      }
      hound.lit = Boolean(litBy);
      if (litBy) {
        litBy._threat = true;
        return;
      }
    }
    if (hound.targetId) {
      const target = this.players.get(hound.targetId);
      if (target && this._inManilaRoom(target)) {
        hound.targetId = null;
        hound.mode = 'patrol';
        hound.alert = 0;
        hound.path = [];
        hound.repath = 0;
      }
    }
    if (hound.type === 'partygoer' && hound.targetId) {
      const target = this.players.get(hound.targetId);
      if (target?.crouching && this._inTableHide(target)) {
        hound.targetId = null;
        hound.mode = 'patrol';
        hound.alert = 0;
        hound.path = [];
        hound.repath = 0;
      }
    }
    if (this.wretchBlind && hound.type === 'wretch' && hound.targetId) {
      const target = this.players.get(hound.targetId);
      if (target?.crouching) {
        hound.targetId = null;
        hound.mode = 'patrol';
        hound.alert = 0;
        hound.path = [];
        hound.repath = 0;
      }
    }
    // The bone thief grabs one supply and instantly bolts for the dark instead
    // of continuing to fight. It cannot be caught while fleeing.
    if (hound.type === 'bone_thief' && (hound.flee ?? 0) > 0) {
      hound.flee = Math.max(0, hound.flee - dt);
      hound.mode = 'flee';
      hound.targetId = null;
      hound.alert = 0;
      this._moveMonsterToward(hound, hound.patrolX, hound.patrolZ, 5.5, dt, 0.35);
      if (hound.flee <= 0) {
        hound.mode = 'patrol';
        hound.path = [];
        hound.repath = 0;
        hound.wait = 0.4;
      }
      return;
    }
    let detected = null;
    let bestDistance = Infinity;
    for (const player of this.players.values()) {
      if (!player.alive) continue;
      if (this._inManilaRoom(player)) continue;
      if (hound.runChaser) {
        // Relentless: always knows where the nearest survivor is, even around
        // a corner and after the ordinary alert window has expired.
        const distance = Math.hypot(player.x - hound.x, player.z - hound.z);
        if (distance < bestDistance) {
          bestDistance = distance;
          detected = player;
        }
        continue;
      }
      if (player.spawnProtection > 0) continue;
      if (hound.type === 'spider' && player.crouching && this._inSpiderHide(player)) continue;
      if (hound.type === 'partygoer' && player.crouching && this._inTableHide(player)) continue;
      if (this.wretchBlind && hound.type === 'wretch' && player.crouching) continue;
      const distance = Math.hypot(player.x - hound.x, player.z - hound.z);
      const los = hasLineOfSight(this.map.grid, hound.x, hound.z, player.x, player.z);
      let noise = 0.5 * profile.noiseScale;
      if (player.moving) noise = (player.crouching ? 1.25 : player.sprinting ? 9.2 : 4.3) * profile.noiseScale;
      if (player.flash) noise += 2.2 * profile.noiseScale;
      let sightRange = player.crouching ? profile.sightCrouch : profile.sight;
      if (this.wretchBlind && hound.type === 'wretch') sightRange = 0;
      // The Deathmoth is drawn to torchlight, as its dossier tip says.
      if (hound.type === 'deathmoth' && player.flash) sightRange *= 1.35;
      const sees = distance < sightRange && los;
      const hears = profile.hears && distance < noise;
      if ((sees || hears) && distance < bestDistance) {
        bestDistance = distance;
        detected = player;
      }
    }

    if (detected) {
      if (hound.mode !== 'chase') {
        this._event({ kind: 'roar', monsterId: hound.id, monsterType: hound.type, x: hound.x, z: hound.z });
        // Pack alert: nearby hunters investigate the same noise. They get a
        // short alert window (not omniscience) so groups converge and the
        // corridors feel actively hunted rather than politely patrolled.
        this._alertPack(hound, detected);
      }
      if (hound.targetId !== detected.id) {
        hound.repath = 0;
        hound.path = [];
      }
      hound.mode = 'chase';
      hound.targetId = detected.id;
      hound.lastSeenX = detected.x;
      hound.lastSeenZ = detected.z;
      hound.alert = profile.alertTime;
      detected._threat = true;
      if (bestDistance < 10) detected._threat = true;
    } else if (hound.mode === 'chase') {
      if (!profile.relentless) hound.alert -= dt;
      if (hound.alert <= 0) {
        hound.mode = profile.kind === 'ambusher' ? 'disguised' : 'patrol';
        hound.targetId = null;
        hound.path = [];
        hound.repath = 0;
        hound.wait = 0.5;
      }
    }

    if (hound.mode === 'chase') {
      let targetX = hound.lastSeenX;
      let targetZ = hound.lastSeenZ;
      const targetPlayer = detected ?? (hound.targetId ? this.players.get(hound.targetId) : null);
      if (targetPlayer?.alive) {
        targetX = targetPlayer.x;
        targetZ = targetPlayer.z;
        const distance = Math.hypot(targetX - hound.x, targetZ - hound.z);
        // The Jester blinks to a non-visible floor position near its target
        // when it has not landed a hit for a few seconds.
        if (hound.type === 'jester') {
          hound.blinkCd = (hound.blinkCd ?? 3) - dt;
          if (hound.blinkCd <= 0 && distance > 4.2) {
            const cell = this._findBlinkCell(targetPlayer, 2, 4);
            if (cell) {
              const pos = cellToWorld(cell.x, cell.z, this.map.size);
              hound.x = pos.x;
              hound.z = pos.z;
              hound.path = [];
              hound.repath = 0;
              hound.goalCellX = -1;
              hound.goalCellZ = -1;
              hound.blinkCd = 4.8 + this.aiRand() * 2.4;
              this._event({ kind: 'blink', monsterId: hound.id, monsterType: 'jester', x: hound.x, z: hound.z });
              return;
            }
            hound.blinkCd = 1.2;
          }
        }
        if (distance < profile.attackRange && hound.attackCd <= 0) {
          if (hasLineOfSight(this.map.grid, hound.x, hound.z, targetX, targetZ)) {
            const hit = this._damagePlayer(targetPlayer, profile.damage, profile.sanity, hound.type);
            if (hit) {
              hound.attackCd = profile.attackCd;
              this._event({
                kind: 'attack',
                monsterId: hound.id,
                monsterType: hound.type,
                targetId: targetPlayer.id,
                damage: profile.damage,
                x: hound.x,
                z: hound.z,
              });
              if (hound.type === 'bone_thief') this._boneTheftEscape(hound, targetPlayer);
            }
          }
          return;
        }
      }
      if (hound.runChaser && targetPlayer?.alive) {
        // Hold at striking distance while the attack cooldown runs down
        // instead of walking through the player.
        const distance = Math.hypot(targetX - hound.x, targetZ - hound.z);
        if (distance < profile.attackRange) return;
      }
      const gap = Math.hypot(targetX - hound.x, targetZ - hound.z);
      // v1.21 pressure: a hunter that stays on the trail for a while gets a
      // short second wind. A straight-line sprinter can no longer jog away
      // forever; corners, doors and breaking line of sight remain the answer.
      if (!hound.runChaser && !hound.horde && hound.growlCd <= 0 && gap > profile.attackRange + 0.5 && gap < 16) {
        hound.growlCd = 3.4 + this.aiRand() * 2.8;
        this._event({ kind: 'roar', monsterId: hound.id, monsterType: hound.type, x: hound.x, z: hound.z });
      }
      const surgeEligible = !hound.runChaser && !hound.horde && profile.kind === 'hunter' && profile.chaseSpeed >= 4;
      if (surgeEligible && hound.surgeCd <= 0 && gap > profile.attackRange + 0.6 && gap < 15) {
        hound.surge = 1.0;
        hound.surgeCd = 7.5 + this.aiRand() * 3.2;
        this._event({ kind: 'roar', monsterId: hound.id, monsterType: hound.type, x: hound.x, z: hound.z });
      }
      const baseSpeed = hound.runChaser
        ? this._runChaserSpeed(hound, targetX, targetZ)
        : profile.chaseSpeed * (hound.type === 'partygoer' && hound.hostBuff > 0 ? 1.28 : 1);
      const speed = !hound.runChaser && hound.surge > 0
        ? Math.max(baseSpeed, PLAYER.SPRINT_SPEED + 0.45)
        : baseSpeed;
      this._moveMonsterToward(hound, targetX, targetZ, speed, dt, 0.35);
      return;
    }

    // Patrol: walk between random far cells and linger briefly on arrival.
    if (profile.kind === 'ambusher') {
      hound.mode = 'disguised';
      return;
    }
    hound.wait = Math.max(0, hound.wait - dt);
    const toTarget = Math.hypot(hound.patrolX - hound.x, hound.patrolZ - hound.z);
    if (toTarget < 0.6) {
      if (hound.wait <= 0) {
        const cell = hound.type === 'spider'
          ? this._randomSpiderPatrolCell(hound)
          : this._randomFloorCell(Math.floor(this.map.size * 0.8), hound.x, hound.z);
        if (cell) {
          const pos = cellToWorld(cell.x, cell.z, this.map.size);
          hound.patrolX = pos.x;
          hound.patrolZ = pos.z;
          hound.repath = 0;
          hound.path = [];
        }
        hound.wait = 1.4 + this.aiRand() * 2.2;
      }
      return;
    }
    this._moveMonsterToward(
      hound,
      hound.patrolX,
      hound.patrolZ,
      profile.patrolSpeed * (hound.type === 'partygoer' && hound.hostBuff > 0 ? 1.2 : 1),
      dt,
      0.7,
    );
  }

  _alertPack(source, target) {
    for (const ally of this.monsters) {
      if (ally === source) continue;
      const profile = monsterProfile(ally.type);
      if (!profile) continue;
      // Smilers, Facelings, the Kitty and disguising ambushers do not join a
      // pack chase; every ordinary hunter does.
      if (['smiler', 'faceling', 'kitty', 'skinstealer', 'watcher'].includes(ally.type)) continue;
      if (ally.runChaser) continue;
      const distance = Math.hypot(ally.x - source.x, ally.z - source.z);
      if (distance > 14) continue;
      if (ally.mode === 'chase') {
        ally.alert = Math.max(ally.alert, 1.8);
        continue;
      }
      ally.mode = 'chase';
      ally.targetId = target.id;
      ally.lastSeenX = source.lastSeenX;
      ally.lastSeenZ = source.lastSeenZ;
      ally.alert = Math.min(profile.alertTime ?? 4, 2.4);
      ally.path = [];
      ally.repath = 0;
    }
  }

  _findBlinkCell(target, minCells = 2, maxCells = 4) {
    const size = this.map.size;
    const cell = worldToCell(target.x, target.z, size);
    const candidates = [];
    for (const candidate of this.floorCells) {
      const distance = Math.hypot(candidate.x - cell.x, candidate.z - cell.z);
      if (distance < minCells || distance > maxCells) continue;
      const pos = cellToWorld(candidate.x, candidate.z, size);
      if (hasLineOfSight(this.map.grid, pos.x, pos.z, target.x, target.z)) continue;
      let crowded = false;
      for (const player of this.players.values()) {
        if (!player.alive) continue;
        if (Math.hypot(player.x - pos.x, player.z - pos.z) < 3.2) {
          crowded = true;
          break;
        }
      }
      if (!crowded) candidates.push(pos);
    }
    if (!candidates.length) return null;
    return candidates[Math.floor(this.aiRand() * candidates.length)];
  }

  _boneTheftEscape(hound, targetPlayer) {
    if (targetPlayer.alive) {
      const types = ['almond', 'battery', 'bandage', 'sedative', 'energy']
        .filter((type) => (targetPlayer.inv?.[type] ?? 0) > 0);
      if (types.length) {
        const type = types[Math.floor(this.aiRand() * types.length)];
        targetPlayer.inv[type] -= 1;
        const label = ITEM_INFO[type]?.name ?? type;
        this._toast(targetPlayer.id, `骨盗抢走了你的${label}，抱着它钻进了黑暗`, 'danger');
        this._event({ kind: 'steal', targetId: targetPlayer.id, itemType: type, x: hound.x, z: hound.z });
      }
    }
    const cell = this._randomFloorCell(Math.floor(this.map.size * 0.6), targetPlayer.x, targetPlayer.z);
    if (cell) {
      const pos = cellToWorld(cell.x, cell.z, this.map.size);
      hound.patrolX = pos.x;
      hound.patrolZ = pos.z;
    }
    hound.flee = 5.5;
    hound.mode = 'flee';
    hound.targetId = null;
    hound.alert = 0;
    hound.path = [];
    hound.repath = 0;
    hound.wait = 0;
  }

  _updatePartyHost(host, dt) {
    for (const ally of this.monsters) {
      if (ally === host || ally.type !== 'partygoer') continue;
      if (Math.hypot(ally.x - host.x, ally.z - host.z) > 14) continue;
      ally.hostBuff = Math.max(ally.hostBuff ?? 0, 2.4);
    }
    this._updateHound(host, dt);
  }

  _updateKilljoy(killjoy, dt) {
    for (const player of this.players.values()) {
      if (!player.alive) continue;
      const distance = Math.hypot(player.x - killjoy.x, player.z - killjoy.z);
      if (distance > 9.5) continue;
      if (!hasLineOfSight(this.map.grid, killjoy.x, killjoy.z, player.x, player.z)) continue;
      player._threat = true;
      player.sanity = Math.max(0, player.sanity - 2.4 * dt);
      const doused = player.flash;
      player.flash = false;
      if (doused && this.elapsed - (player._killjoyToastAt ?? -99) > 6) {
        player._killjoyToastAt = this.elapsed;
        this._toast(player.id, '扫兴客吹熄了你的手电 · 离它远一点', 'warn');
      }
    }
    this._updateHound(killjoy, dt);
  }

  _isKittyObserved(kitty) {
    for (const player of this.players.values()) {
      if (!player.alive) continue;
      const dx = kitty.x - player.x;
      const dz = kitty.z - player.z;
      const distance = Math.hypot(dx, dz);
      if (distance > (player.flash ? 20 : 18)) continue;
      if (!hasLineOfSight(this.map.grid, player.x, player.z, kitty.x, kitty.z)) continue;
      const dot = (player.lookX * dx + player.lookZ * dz) / Math.max(0.001, distance);
      if (dot > (player.flash ? 0.15 : 0.45)) return true;
    }
    return false;
  }

  /**
   * LEVEL 188 · 窗户. A wall-mounted watcher that never chases. Each living
   * player in the same open space (LOS) is tracked separately:
   *   - looking straight at it resets the timer but drains sanity;
   *   - looking away accumulates "back time"; at 10 s it opens the blinds,
   *     appears in the player's face and kills instantly;
   *   - leaving the room (LOS broken) clears the timer.
   */
  _updateWindow(windowMonster, dt) {
    let anyLooking = false;
    let maxBack = 0;
    let killed = false;
    for (const player of this.players.values()) {
      if (!player.alive) continue;
      if (!player.windowWatch) player.windowWatch = {};
      const dx = windowMonster.x - player.x;
      const dz = windowMonster.z - player.z;
      const distance = Math.hypot(dx, dz);
      const key = windowMonster.id;
      const canSee = distance <= 28 && hasLineOfSight(this.map.grid, player.x, player.z, windowMonster.x, windowMonster.z);
      if (!canSee || player.spawnProtection > 0) {
        delete player.windowWatch[key];
        continue;
      }
      const lookX = player.lookX ?? Math.sin(player.yaw);
      const lookZ = player.lookZ ?? Math.cos(player.yaw);
      const dot = (lookX * dx + lookZ * dz) / Math.max(0.001, distance);
      if (dot > 0.55) {
        anyLooking = true;
        player._threat = true;
        player.sanity = Math.max(0, player.sanity - 3.2 * dt);
        delete player.windowWatch[key];
        continue;
      }
      const record = player.windowWatch[key] ?? { back: 0, warned6: false, warned9: false };
      record.back += dt;
      player.windowWatch[key] = record;
      maxBack = Math.max(maxBack, record.back);
      if (!record.warned6 && record.back >= 6) {
        record.warned6 = true;
        this._toast(player.id, '背后有点冷……那扇窗在等你回头', 'warn');
      }
      if (!record.warned9 && record.back >= 9) {
        record.warned9 = true;
        this._toast(player.id, '百叶窗正在自己打开——快回头！', 'danger');
      }
      if (record.back >= 10) {
        windowMonster.mode = 'attack';
        delete player.windowWatch[key];
        this._killPlayer(player, 'window');
        killed = true;
      }
    }
    windowMonster.whisperCd = Math.max(0, (windowMonster.whisperCd ?? 0) - dt);
    if (!killed) windowMonster.mode = maxBack > 5.5 ? 'wake' : anyLooking ? 'stare' : 'wall';
    if ((anyLooking || maxBack > 2) && windowMonster.whisperCd <= 0) {
      windowMonster.whisperCd = 4.5 + this.aiRand() * 2.5;
      this._event({
        kind: 'roar',
        monsterId: windowMonster.id,
        monsterType: 'window',
        x: windowMonster.x,
        z: windowMonster.z,
      });
    }
  }

  _updateKitty(kitty, dt) {
    const profile = MONSTER_PROFILES.kitty;
    kitty.attackCd = Math.max(0, kitty.attackCd - dt);
    // It only moves while nobody is looking at it. Keep the gaze on it and it
    // freezes mid-step; look away and it closes the gap in a hurry.
    if (this._isKittyObserved(kitty)) {
      kitty.mode = 'frozen';
      kitty.path = [];
      return;
    }
    let nearest = null;
    let nearestDistance = Infinity;
    for (const player of this.players.values()) {
      if (!player.alive || player.spawnProtection > 0 || this._inManilaRoom(player)) continue;
      const distance = Math.hypot(player.x - kitty.x, player.z - kitty.z);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = player;
      }
    }
    if (!nearest) return;
    if (kitty.mode !== 'chase' || kitty.targetId !== nearest.id) {
      kitty.mode = 'chase';
      kitty.targetId = nearest.id;
      kitty.path = [];
      kitty.repath = 0;
      kitty.targetId = nearest.id;
      this._event({ kind: 'roar', monsterId: kitty.id, monsterType: 'kitty', x: kitty.x, z: kitty.z });
    }
    kitty.lastSeenX = nearest.x;
    kitty.lastSeenZ = nearest.z;
    if (nearestDistance < 12) nearest._threat = true;
    if (
      nearestDistance < profile.attackRange &&
      kitty.attackCd <= 0 &&
      hasLineOfSight(this.map.grid, kitty.x, kitty.z, nearest.x, nearest.z)
    ) {
      const hit = this._damagePlayer(nearest, profile.damage, profile.sanity, 'kitty');
      if (hit) {
        kitty.attackCd = profile.attackCd;
        this._event({
          kind: 'attack',
          monsterId: kitty.id,
          monsterType: 'kitty',
          targetId: nearest.id,
          damage: profile.damage,
          x: kitty.x,
          z: kitty.z,
        });
      }
      return;
    }
    this._moveMonsterToward(kitty, nearest.x, nearest.z, profile.chaseSpeed, dt, 0.35);
  }

  _updateFaceling(faceling, dt) {
    faceling.attackCd = Math.max(0, faceling.attackCd - dt);
    let nearest = null;
    let nearestDistance = Infinity;
    for (const player of this.players.values()) {
      if (!player.alive || player.spawnProtection > 0) continue;
      const distance = Math.hypot(player.x - faceling.x, player.z - faceling.z);
      if (distance > 10 || !hasLineOfSight(this.map.grid, faceling.x, faceling.z, player.x, player.z)) continue;
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = player;
      }
    }

    if (nearest) {
      if (faceling.mode !== 'stare') {
        faceling.path = [];
        this._event({
          kind: 'roar',
          monsterId: faceling.id,
          monsterType: 'faceling',
          x: faceling.x,
          z: faceling.z,
        });
      }
      faceling.mode = 'stare';
      faceling.targetId = nearest.id;
      faceling.lastSeenX = nearest.x;
      faceling.lastSeenZ = nearest.z;
      if (nearestDistance > 2.7) this._moveMonsterToward(faceling, nearest.x, nearest.z, 2.05, dt, 0.55);
      // Facelings never lay a hand on you; their silent stare eats sanity.
      for (const player of this.players.values()) {
        if (!player.alive || player.spawnProtection > 0 || this._inManilaRoom(player)) continue;
        const distance = Math.hypot(player.x - faceling.x, player.z - faceling.z);
        if (distance > 6.5) continue;
        if (!hasLineOfSight(this.map.grid, faceling.x, faceling.z, player.x, player.z)) continue;
        player.sanity = Math.max(0, player.sanity - 3.1 * dt);
        player._threat = true;
      }
      return;
    }

    faceling.mode = 'patrol';
    faceling.targetId = null;
    faceling.wait = Math.max(0, faceling.wait - dt);
    const toTarget = Math.hypot(faceling.patrolX - faceling.x, faceling.patrolZ - faceling.z);
    if (toTarget < 0.6) {
      if (faceling.wait <= 0) {
        const cell = this._randomFloorCell(Math.floor(this.map.size * 0.75), faceling.x, faceling.z);
        if (cell) {
          const pos = cellToWorld(cell.x, cell.z, this.map.size);
          faceling.patrolX = pos.x;
          faceling.patrolZ = pos.z;
          faceling.repath = 0;
          faceling.path = [];
        }
        faceling.wait = 2.6 + this.aiRand() * 2.6;
      }
      return;
    }
    this._moveMonsterToward(faceling, faceling.patrolX, faceling.patrolZ, 1.15, dt, 0.7);
  }

  _updateSmiler(smiler, dt) {
    smiler.attackCd = Math.max(0, smiler.attackCd - dt);
    if (smiler.retreat > 0) {
      smiler.retreat = Math.max(0, smiler.retreat - dt);
      smiler.lit = false;
      smiler.burn = 0;
      if (smiler.retreat <= 0) {
        smiler.mode = 'idle';
        smiler.targetId = null;
        smiler.alert = 0;
      }
      return;
    }

    let litBy = null;
    let nearest = null;
    let nearestDistance = Infinity;
    for (const player of this.players.values()) {
      if (!player.alive || this._inManilaRoom(player)) continue;
      const dx = smiler.x - player.x;
      const dz = smiler.z - player.z;
      const distance = Math.hypot(dx, dz);
      if (player.spawnProtection <= 0 && distance <= 16) {
        const los = hasLineOfSight(this.map.grid, player.x, player.z, smiler.x, smiler.z);
        if (los) {
          const dot = (player.lookX * dx + player.lookZ * dz) / Math.max(0.001, distance);
          if (player.flash && player.battery > 0 && dot > 0.92 && !litBy) {
            litBy = player;
          }
          if (!smiler.runChaser) {
            const detectionRange = player.sanity < 45 ? 11 : 8.2;
            if (distance < detectionRange && distance < nearestDistance) {
              nearest = player;
              nearestDistance = distance;
            }
          }
        }
      }
      // The red-X nest never "loses" the player: it keeps tracking the nearest
      // survivor regardless of range, line of sight or sanity.
      if (smiler.runChaser && distance < nearestDistance) {
        nearest = player;
        nearestDistance = distance;
      }
    }

    smiler.lit = Boolean(litBy);
    if (litBy) {
      smiler.burn += dt;
      if (smiler.burn >= SMILER_BURN_TIME) {
        smiler.retreat = SMILER_RETREAT_TIME;
        smiler.burn = 0;
        smiler.lit = false;
        smiler.mode = 'retreat';
        smiler.path = [];
        smiler.targetId = null;
        smiler.alert = 0;
        this._event({ kind: 'smilerStun', monsterId: smiler.id, by: litBy.id, x: smiler.x, z: smiler.z });
        this._toast(litBy.id, '强光刺穿了它的笑容 · 笑魇暂时退散了', 'good');
        return;
      }
      litBy._threat = true;
      // Light pins the entity in place, so the player must keep the beam on it.
      return;
    }
    smiler.burn = Math.max(0, smiler.burn - dt * 0.75);

    if (nearest && (smiler.mode !== 'chase' || smiler.targetId !== nearest.id)) {
      smiler.mode = 'chase';
      smiler.targetId = nearest.id;
      smiler.path = [];
      smiler.repath = 0;
      this._event({ kind: 'smilerWake', monsterId: smiler.id, x: smiler.x, z: smiler.z });
    }
    if (nearest) {
      smiler.alert = 4.2;
      smiler.lastSeenX = nearest.x;
      smiler.lastSeenZ = nearest.z;
      if (smiler.runChaser) nearest._threat = true;
    } else if (smiler.mode === 'chase') {
      smiler.alert -= dt;
      if (smiler.alert <= 0) {
        smiler.mode = 'idle';
        smiler.targetId = null;
        smiler.path = [];
        smiler.alert = 0;
      }
    }

    if (smiler.mode !== 'chase') return;

    // Aura: being near an unlit Smiler eats away at sanity even before it strikes.
    for (const player of this.players.values()) {
      if (!player.alive) continue;
      const distance = Math.hypot(player.x - smiler.x, player.z - smiler.z);
      if (distance < 6.2) {
        player._threat = true;
        if (player.spawnProtection <= 0) {
          player.sanity = Math.max(0, player.sanity - 4.2 * dt);
        }
      }
    }

    const target = (nearest && smiler.targetId === nearest.id ? nearest : null) ??
      (smiler.targetId ? this.players.get(smiler.targetId) : null);
    const actualX = nearest && smiler.targetId === nearest.id ? nearest.x : smiler.lastSeenX;
    const actualZ = nearest && smiler.targetId === nearest.id ? nearest.z : smiler.lastSeenZ;
    if (smiler.runChaser && target?.alive && nearest && smiler.targetId === nearest.id) {
      const distance = Math.hypot(target.x - smiler.x, target.z - smiler.z);
      if (distance < 2.05) {
        if (smiler.attackCd <= 0 && hasLineOfSight(this.map.grid, smiler.x, smiler.z, target.x, target.z)) {
          const hit = this._damagePlayer(target, 16, 22, 'smiler');
          if (hit) {
            smiler.attackCd = 1.55;
            this._event({
              kind: 'attack',
              monsterId: smiler.id,
              monsterType: 'smiler',
              targetId: target.id,
              damage: 16,
              x: smiler.x,
              z: smiler.z,
            });
          }
        }
        return;
      }
    }
    if (target?.alive && nearest && smiler.targetId === nearest.id) {
      const distance = Math.hypot(target.x - smiler.x, target.z - smiler.z);
      if (distance < 2.05 && smiler.attackCd <= 0) {
        if (hasLineOfSight(this.map.grid, smiler.x, smiler.z, target.x, target.z)) {
          const hit = this._damagePlayer(target, 16, 22, 'smiler');
          if (hit) {
            smiler.attackCd = 1.55;
            this._event({
              kind: 'attack',
              monsterId: smiler.id,
              monsterType: 'smiler',
              targetId: target.id,
              damage: 16,
              x: smiler.x,
              z: smiler.z,
            });
          }
        }
        return;
      }
    }
    const speed = smiler.runChaser
      ? this._runChaserSpeed(smiler, actualX, actualZ)
      : SMILER_CHASE_SPEED;
    this._moveMonsterToward(smiler, actualX, actualZ, speed, dt, 0.5);
  }
}

export function createRoomCode(existingCodes = new Set()) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 50; attempt += 1) {
    let code = '';
    for (let i = 0; i < 4; i += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

export { CELL, levelSeed };
