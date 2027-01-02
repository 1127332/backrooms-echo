import test from 'node:test';
import assert from 'node:assert/strict';
import { cellToWorld, worldToCell } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x17170) {
  return new Room({ seed, code: 'ROPE', transport: { send() {} } });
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

test('v1.71 Level 0 rope: a far-side player lowers it, a lower teammate climbs back', () => {
  const room = makeRoom();
  room.addPlayer('p1', '绳上的甲');
  room.addPlayer('p2', '坑里的乙');
  room.start('p1', 0);
  const host = room.players.get('p1');
  const guest = room.players.get('p2');
  assert.ok(host && guest);
  host.spawnProtection = 9999;
  guest.spawnProtection = 9999;
  collectLadder(room, host);

  const balance = room.map.balanceRoom;
  const goal = cellToWorld(balance.beamX, balance.goalZ, room.map.size);
  host.x = goal.x;
  host.z = goal.z;
  room.update(0.1);
  const pitfalls = room.tasks.find((task) => task.type === 'pitfalls');
  assert.equal(pitfalls.done, true, 'the far-side player completes the crossing first');

  const landing = cellToWorld(balance.lower.start.x, balance.lower.start.z, room.map.size);
  guest.x = landing.x;
  guest.z = landing.z;
  assert.equal(room.objectives.pitRopeLowered, false);
  assert.equal(room._balanceRopeState(host).nearTop, true, 'the far-side player owns the rope anchor');
  assert.equal(room._balanceRopeState(guest).atLower, true, 'the fallen teammate is on the lower landing');

  room.handle('p2', { t: 'interact', rope: true });
  let guestCell = worldToCell(guest.x, guest.z, room.map.size);
  assert.deepEqual([guestCell.x, guestCell.z], [14, 27], 'no rope means no climb yet');

  room.handle('p1', { t: 'interact', rope: true });
  assert.equal(room.objectives.pitRopeLowered, true, 'the far-side player can lower the rope');
  room.handle('p2', { t: 'interact', rope: true });
  guestCell = worldToCell(guest.x, guest.z, room.map.size);
  assert.deepEqual([guestCell.x, guestCell.z], [balance.beamX, balance.goalZ], 'the lower teammate climbs to the vent side');
  assert.equal(guest.alive, true);
  assert.equal(pitfalls.done, true);

  // The rope can be reeled back in and lowered again independently of the task.
  room.handle('p1', { t: 'interact', rope: true });
  assert.equal(room.objectives.pitRopeLowered, false);
  room.handle('p1', { t: 'interact', rope: true });
  assert.equal(room.objectives.pitRopeLowered, true);
});

test('v1.71 Level 0 rope is available only after the far-side crossing and is Level 0 specific', () => {
  const room = makeRoom(0x17171);
  room.addPlayer('p1', 'rope gate tester');
  room.start('p1', 0);
  const player = room.players.get('p1');
  player.spawnProtection = 9999;
  const balance = room.map.balanceRoom;
  const goal = cellToWorld(balance.beamX, balance.goalZ, room.map.size);
  player.x = goal.x;
  player.z = goal.z;
  const beforeTask = room._balanceRopeState(player);
  assert.equal(beforeTask.nearTop, false, 'rope cannot be lowered before pitfalls is completed');
  // A generated Level 0 map has the rope anchor; other levels do not get this hint.
  const levelZeroRoom = makeRoom(0x17172);
  levelZeroRoom.addPlayer('p1', 'level0');
  levelZeroRoom.start('p1', 0);
  const zeroPlayer = levelZeroRoom.players.get('p1');
  zeroPlayer.spawnProtection = 9999;
  const zeroBalance = levelZeroRoom.map.balanceRoom;
  const zeroGoal = cellToWorld(zeroBalance.beamX, zeroBalance.goalZ, levelZeroRoom.map.size);
  levelZeroRoom._dropToPitLower(zeroPlayer, zeroBalance, 'test');
  const lowerState = levelZeroRoom._balanceRopeState(zeroPlayer);
  assert.equal(lowerState.atLower, true);
  const savedLevel = levelZeroRoom.level;
  levelZeroRoom.level = savedLevel + 1;
  assert.equal(levelZeroRoom._balanceRopeState(zeroPlayer).atLower, false, 'rope is only offered on Level 0');
});
