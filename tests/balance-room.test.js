import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, TASK_INFO } from '../shared/config.js';
import { cellToWorld, generateMap, worldToCell } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x16450) {
  return new Room({ seed, code: 'BALANCE', transport: { send() {} } });
}

function collectLadder(room, player) {
  for (const item of room.items.filter((entry) => entry.type === 'ladder_part' && !entry.taken)) {
    player.x = item.x;
    player.z = item.z;
    if (item.container && !item.container.opened) {
      room.handle('p1', { t: 'openContainer', itemId: item.id });
    }
    room.handle('p1', { t: 'pickup', itemId: item.id });
  }
  const ladder = room.tasks.find((task) => task.type === 'ladder');
  player.x = ladder.x;
  player.z = ladder.z;
  room.handle('p1', { t: 'interact', taskId: ladder.id });
  assert.equal(ladder.done, true);
}

test('v1.64 Level 0 balance trap is a real room with a beam lattice, not a modal puzzle', () => {
  const map = generateMap(424242, 0);
  const room = map.balanceRoom;
  assert.ok(room);
  assert.equal(room.x0, 3);
  assert.equal(room.z0, 20);
  assert.equal(room.x1, 11);
  assert.equal(room.z1, 28);
  assert.equal(room.beamX, 7);
  assert.equal(room.entryZ, 19);
  assert.equal(room.goalZ, 28);
  assert.deepEqual(room.startCell, { x: 7, z: 19 });
  assert.equal(room.beamCells.length, 65, 'beam lattice has 65 beam cells around 16 square holes');
  assert.equal(room.beamCells.some((cell) => cell.x === 4 && cell.z === 21), false, 'square hole cell is not a beam');
  assert.equal(room.beamCells.some((cell) => cell.x === 7 && cell.z === 21), true, 'central beam column is walkable');
  const pitfalls = map.tasks.find((task) => task.type === 'pitfalls');
  assert.ok(pitfalls);
  assert.equal(pitfalls.puzzle, null);
  assert.deepEqual([pitfalls.cellX, pitfalls.cellZ], [7, 28]);
  assert.equal(TASK_INFO.pitfalls.puzzle, null);
  assert.equal(LEVELS[0].puzzle, 'balance');
});

test('v1.64 balance room: walking the beam with Q/E correction completes it', () => {
  const room = makeRoom();
  room.addPlayer('p1', 'balance tester');
  room.start('p1', 0);
  const player = room.players.get('p1');
  player.spawnProtection = 9999;
  collectLadder(room, player);
  const balance = room.map.balanceRoom;
  const pitfalls = room.tasks.find((task) => task.type === 'pitfalls');
  assert.equal(room._taskLockReason(pitfalls), null);

  const start = cellToWorld(balance.beamX, balance.z0, room.map.size);
  player.x = start.x;
  player.z = start.z;
  room.update(0.1);
  assert.equal(player.balanceActive, true, 'standing on the beam activates balance physics');
  const tiltBefore = player.balanceTilt;
  room.handle('p1', { t: 'balance', key: 'Q' });
  assert.ok(player.balanceTilt < tiltBefore, 'Q pushes the beam left');
  room.handle('p1', { t: 'balance', key: 'E' });
  room.handle('p1', { t: 'balance', key: 'E' });
  assert.ok(player.balanceTilt > tiltBefore, 'E pushes the beam right');
  room.handle('p1', { t: 'balance', key: 'Q' });
  room.handle('p1', { t: 'balance', key: 'Q' });

  for (let z = balance.z0 + 1; z <= balance.goalZ; z += 1) {
    const pos = cellToWorld(balance.beamX, z, room.map.size);
    player.x = pos.x;
    player.z = pos.z;
    room.update(0.1);
    if (Math.abs(player.balanceTilt) > 0.45) {
      room.handle('p1', { t: 'balance', key: player.balanceTilt > 0 ? 'Q' : 'E' });
    }
  }
  assert.equal(pitfalls.done, true, 'reaching the far end of the beam completes the room');
  assert.equal(room.objectives.tasks.byType.pitfalls.done, 1);
  assert.equal(room.objectives.powered, true);
});

test('v1.64 balance room: stepping off the beam or losing balance resets to the entry', () => {
  const room = makeRoom(0x16451);
  room.addPlayer('p1', 'balance fall tester');
  room.start('p1', 0);
  const player = room.players.get('p1');
  player.spawnProtection = 9999;
  collectLadder(room, player);
  const balance = room.map.balanceRoom;
  const pitfalls = room.tasks.find((task) => task.type === 'pitfalls');

  const start = cellToWorld(balance.beamX, balance.z0, room.map.size);
  player.x = start.x;
  player.z = start.z;
  room.update(0.1);
  assert.equal(player.balanceActive, true);
  const off = cellToWorld(balance.x0 + 1, balance.z0 + 1, room.map.size);
  player.x = off.x;
  player.z = off.z;
  room.update(0.1);
  const resetCell = worldToCell(player.x, player.z, room.map.size);
  assert.deepEqual([resetCell.x, resetCell.z], [7, 19], 'off-beam falls return to the room entry');
  assert.equal(pitfalls.done, false);

  const again = cellToWorld(balance.beamX, balance.z0, room.map.size);
  player.x = again.x;
  player.z = again.z;
  for (let i = 0; i < 40; i += 1) room.update(0.1);
  const after = worldToCell(player.x, player.z, room.map.size);
  assert.notDeepEqual([after.x, after.z], [balance.beamX, balance.z0], 'ignoring Q/E eventually overflows the tilt and resets');
  assert.equal(pitfalls.done, false, 'a fall never completes the balance room');
});
