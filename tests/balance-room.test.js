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

function enterBeam(room, player, x, z) {
  const pos = cellToWorld(x, z, room.map.size);
  player.x = pos.x;
  player.z = pos.z;
  room.update(0.1);
}

test('v1.70 Level 0 balance trap has a narrow beam lattice and a physical lower landing', () => {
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
  const central = room.beamCells.find((cell) => cell.x === 7 && cell.z === 21);
  assert.ok(central.v && !central.h, 'the central north/south run is a narrow vertical beam');
  const cross = room.beamCells.find((cell) => cell.x === 7 && cell.z === 22);
  assert.ok(cross.v && cross.h, 'beam intersections carry both strips');

  assert.ok(room.lower, 'the official second-layer landing exists');
  assert.deepEqual(room.lower.start, { x: 14, z: 27 });
  assert.deepEqual(room.lower.exit, { x: 19, z: 20 });
  assert.equal(room.lower.arrows.length, 7);
  assert.deepEqual(room.lower.arrows[0], { x: 14, z: 25, dx: 0, dz: -1 });
  assert.deepEqual(room.lower.arrows[2], { x: 14, z: 21, dx: 1, dz: 0 });
  assert.equal(room.lower.arrows.some((arrow) => arrow.x === 19 && arrow.z === 21 && arrow.dz === -1), true);
  assert.equal(map.grid[room.lower.start.z][room.lower.start.x], 0);
  assert.equal(map.grid[room.lower.exit.z][room.lower.exit.x], 0);
  assert.equal(map.grid[19][13], 1, 'the lower landing is sealed from the upper maze');
  assert.equal(map.grid[29][20], 1, 'the lower landing has a wall ring on the south');
  assert.equal(map.grid[20][21], 1, 'the lower landing has a wall ring on the east');
  const pitfalls = map.tasks.find((task) => task.type === 'pitfalls');
  assert.ok(pitfalls);
  assert.equal(pitfalls.puzzle, null);
  assert.deepEqual([pitfalls.cellX, pitfalls.cellZ], [7, 28]);
  assert.equal(TASK_INFO.pitfalls.puzzle, null);
  assert.equal(LEVELS[0].puzzle, 'balance');
});

test('v1.70 balance room: holding Q/E leans against the sway and completes the crossing', () => {
  const room = makeRoom();
  room.addPlayer('p1', 'balance tester');
  room.start('p1', 0);
  const player = room.players.get('p1');
  player.spawnProtection = 9999;
  collectLadder(room, player);
  const balance = room.map.balanceRoom;
  const pitfalls = room.tasks.find((task) => task.type === 'pitfalls');
  assert.equal(room._taskLockReason(pitfalls), null);

  enterBeam(room, player, balance.beamX, balance.z0);
  assert.equal(player.balanceActive, true, 'standing on the beam activates balance physics');

  // Holding Q is a continuous lean toward the left, not a one-off tap.
  room.handle('p1', { t: 'balance', key: 'Q', down: true });
  for (let i = 0; i < 20; i += 1) room.update(0.1);
  assert.ok(player.balanceTilt < -0.7, 'holding Q settles the lean on the left side');
  assert.equal(player.balanceActive, true, 'holding a corrective key does not fall');

  // Releasing lets the sway resume; holding again can stop it.
  room.handle('p1', { t: 'balance', key: 'Q', down: false });
  const releasedTilt = player.balanceTilt;
  for (let i = 0; i < 4; i += 1) room.update(0.1);
  assert.ok(player.balanceTilt > releasedTilt, 'released sway drifts back toward the unstable side');
  room.handle('p1', { t: 'balance', key: 'E', down: true });
  for (let i = 0; i < 16; i += 1) room.update(0.1);
  assert.ok(player.balanceTilt > 0.7, 'holding E settles the lean on the right side');

  // Switch to a steady left hold and walk the narrow central beam to the end.
  room.handle('p1', { t: 'balance', key: 'E', down: false });
  room.handle('p1', { t: 'balance', key: 'Q', down: true });
  for (let z = balance.z0; z <= balance.goalZ; z += 1) {
    const pos = cellToWorld(balance.beamX, z, room.map.size);
    player.x = pos.x;
    player.z = pos.z;
    room.update(0.1);
  }
  assert.equal(pitfalls.done, true, 'reaching the far end of the beam completes the room');
  assert.equal(room.objectives.tasks.byType.pitfalls.done, 1);
  assert.equal(room.objectives.powered, true);
  assert.equal(player.balanceActive, false);
});

test('v1.70 balance room: leaving the narrow strip or losing balance lands in the lower section, not at the entry', () => {
  const room = makeRoom(0x16451);
  room.addPlayer('p1', 'balance fall tester');
  room.start('p1', 0);
  const player = room.players.get('p1');
  player.spawnProtection = 9999;
  collectLadder(room, player);
  const balance = room.map.balanceRoom;
  const pitfalls = room.tasks.find((task) => task.type === 'pitfalls');

  // Stay in the beam cell but miss its 0.72 m-wide rendered strip.
  enterBeam(room, player, balance.beamX, balance.z0 + 1);
  assert.equal(player.balanceActive, true);
  const beamCenter = cellToWorld(balance.beamX, balance.z0 + 1, room.map.size);
  player.x = beamCenter.x + 1.0;
  room.update(0.1);
  let cell = worldToCell(player.x, player.z, room.map.size);
  assert.deepEqual([cell.x, cell.z], [balance.lower.start.x, balance.lower.start.z], 'off-strip fall lands in the lower section');
  assert.deepEqual([cell.x, cell.z], [14, 27]);
  assert.notDeepEqual([cell.x, cell.z], [7, 19], 'the player is not reset to the upper-room entry');
  assert.equal(pitfalls.done, false);

  // The lower section is a real route back: step on its stair cell.
  const stair = cellToWorld(balance.lower.exit.x, balance.lower.exit.z, room.map.size);
  player.x = stair.x;
  player.z = stair.z;
  room.update(0.1);
  cell = worldToCell(player.x, player.z, room.map.size);
  assert.deepEqual([cell.x, cell.z], [balance.beamX, balance.goalZ], 'the lower stair arrives on the vent side');
  assert.equal(pitfalls.done, true, 'the solo lower-layer route still completes the pitfalls task');

  // Ignoring Q/E on the beam eventually tumbles into the same lower landing.
  const second = makeRoom(0x16452);
  second.addPlayer('p1', 'no input tester');
  second.start('p1', 0);
  const p2 = second.players.get('p1');
  p2.spawnProtection = 9999;
  collectLadder(second, p2);
  const b2 = second.map.balanceRoom;
  enterBeam(second, p2, b2.beamX, b2.z0);
  for (let i = 0; i < 30; i += 1) second.update(0.1);
  const dropped = worldToCell(p2.x, p2.z, second.map.size);
  assert.deepEqual([dropped.x, dropped.z], [14, 27], 'unattended sway drops to the lower section');
  assert.equal(second.tasks.find((task) => task.type === 'pitfalls').done, false);
});
