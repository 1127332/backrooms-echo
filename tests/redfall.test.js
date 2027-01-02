import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap, cellToWorld } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

test('v1.64 Red Room has no red-door portal and is entered by a collapsing floor', () => {
  const map = generateMap(424242, 0);
  assert.ok(map.redFall, 'Level 0 should expose a colloquial red-floor fall cell');
  assert.equal(map.portals.some((portal) => portal.id === 'red-door'), false, 'the red door portal is gone');
  assert.equal(map.grid[map.redFall.z][map.redFall.x], 0, 'the fall cell is a real floor cell');
  const room = new Room({ seed: 0x16400, code: 'REDFALL', transport: { send() {} } });
  room.addPlayer('p1', 'red fall tester');
  room.start('p1', 0);
  const player = room.players.get('p1');
  const pos = cellToWorld(map.redFall.x, map.redFall.z, map.size);
  player.x = pos.x;
  player.z = pos.z;
  room.update(0.1);
  assert.equal(room.level, 14, 'stepping on the pocket drops the party into the Red Room');
  assert.equal(room.returnMainLevel, 0, 'the Red Room remembers the main level to return to after death');
});
