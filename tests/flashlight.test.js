import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x16500) {
  return new Room({ seed, code: 'FLASH', transport: { send() {} } });
}

test('v1.66 Level 0 flashlight starts unavailable and is found in the white flashlight room', () => {
  const map = generateMap(424242, 0);
  assert.ok(map.flashlightRoom);
  assert.deepEqual(
    [map.flashlightRoom.x0, map.flashlightRoom.z0, map.flashlightRoom.x1, map.flashlightRoom.z1],
    [18, 5, 22, 11],
  );
  assert.equal(map.flashlightRoom.openings.west.includes(7), true);
  const item = map.items.find((entry) => entry.type === 'flashlight');
  assert.ok(item, 'Level 0 should carry one flashlight pickup');
  assert.equal(item.cellX, 22);
  assert.equal(item.cellZ, 7);
  assert.equal(item.container?.style, 'cabinet');

  const room = makeRoom();
  room.addPlayer('p1', 'flashlight tester');
  room.start('p1', 0);
  const player = room.players.get('p1');
  const roomItem = room.items.find((entry) => entry.type === 'flashlight');
  assert.ok(roomItem);
  assert.equal(player.hasFlashlight, false, 'a fresh Level 0 run has no flashlight');
  const pos = { x: player.x, z: player.z };
  room.handle('p1', { t: 'state', level: 0, x: pos.x, z: pos.z, flash: true });
  assert.equal(player.wantFlash, false, 'F cannot enable the flashlight before it is found');
  room.update(0.05);
  assert.equal(player.flash, false);

  player.x = roomItem.x;
  player.z = roomItem.z;
  room.handle('p1', { t: 'openContainer', itemId: roomItem.id });
  room.handle('p1', { t: 'pickup', itemId: roomItem.id });
  assert.equal(roomItem.taken, true);
  assert.equal(player.hasFlashlight, true);
  room.handle('p1', { t: 'state', level: 0, x: roomItem.x, z: roomItem.z, flash: true });
  assert.equal(player.wantFlash, true, 'after pickup the flashlight can be switched on');
  room.update(0.05);
  assert.equal(player.flash, true);
  assert.ok(player.battery < 100);
});

test('v1.65 later levels start with the flashlight available', () => {
  const room = makeRoom(0x16501);
  room.addPlayer('p1', 'later level tester');
  room.start('p1', 1);
  assert.equal(room.players.get('p1').hasFlashlight, true);
});
