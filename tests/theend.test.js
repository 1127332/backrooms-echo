import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, nextMainLevelIndex } from '../shared/config.js';
import { findPath, generateMap } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x14000) {
  return new Room({ seed, code: 'THEEND', transport: { send() {} } });
}

test('v1.40 Stage B5 The End is a library with eight VHS cabinets and a front-desk task', () => {
  const config = LEVELS[26];
  assert.equal(config.name, '终章');
  assert.equal(config.displayIndex, 'END');
  assert.equal(config.subtitle, 'THE END · THE LIBRARY');
  assert.equal(config.theme, 'manila');
  assert.equal(config.layout, 'theend');
  assert.equal(config.mapSize, 39);
  assert.equal(config.vhsTapes, 48);
  assert.equal(config.vhsSolo, 24);
  assert.equal(config.vhsDuo, 32);
  assert.equal(config.vhsFull, 48);
  assert.equal(config.endBlackout, 90);
  assert.equal(config.puzzle, null);
  assert.equal(config.exitName, '图书馆正门');
  assert.deepEqual(config.tasks, [{ type: 'enddesk', count: 1 }]);
  assert.equal(nextMainLevelIndex(7), 26);
  assert.equal(nextMainLevelIndex(26), 27);
  assert.equal(nextMainLevelIndex(27), 6);

  const map = generateMap(424242, 26);
  assert.equal(map.size, 39);
  assert.equal(map.tasks.length, 1);
  assert.equal(map.tasks[0].type, 'enddesk');
  assert.deepEqual([map.tasks[0].cellX, map.tasks[0].cellZ], [19, 1]);
  assert.deepEqual([map.tasks[0].wallX, map.tasks[0].wallZ], [0, -1]);
  const tapes = map.items.filter((item) => item.type === 'vhs');
  assert.equal(tapes.length, 48);
  assert.equal(new Set(tapes.map((item) => `${item.cellX},${item.cellZ}`)).size, 48);
  assert.deepEqual([tapes[0].cellX, tapes[0].cellZ], [1, 4]);
  assert.deepEqual([tapes.at(-1).cellX, tapes.at(-1).cellZ], [37, 27]);
  assert.equal(tapes.every((item) => item.container?.style === 'cabinet'), true);
  for (const tape of tapes) {
    assert.ok(findPath(map.grid, 1, 1, tape.cellX, tape.cellZ).length > 0);
  }
  assert.ok(findPath(map.grid, 1, 1, map.exit.cellX, map.exit.cellZ).length > map.size);
  assert.equal(map.monsters.length, 0);
});

test('v1.57 a solo party collects 24 VHS tapes to unlock the front desk and blackout exit', () => {
  const room = makeRoom();
  room.addPlayer('p1', '测试员');
  room.start('p1', 26);
  const player = room.players.get('p1');
  const desk = room.tasks.find((task) => task.type === 'enddesk');
  assert.ok(desk);
  assert.equal(room._taskLockReason(desk), '前台还缺 24 盒录像带');
  assert.equal(room.objectives.powered, false);

  const tapes = room.items.filter((item) => item.type === 'vhs');
  assert.equal(tapes.length, 24);
  assert.equal(room.objectives.needVhsTapes, 24);
  tapes.forEach((item, index) => {
    player.x = item.x;
    player.z = item.z;
    room.handle('p1', { t: 'openContainer', itemId: item.id });
    room.handle('p1', { t: 'pickup', itemId: item.id });
    assert.equal(item.taken, true);
    assert.equal(room.objectives.vhsTapes, index + 1);
  });
  assert.equal(room.objectives.vhsTapes, 24);
  assert.equal(room._taskLockReason(desk), null);

  player.x = desk.x;
  player.z = desk.z;
  room.handle('p1', { t: 'interact', taskId: desk.id });
  assert.equal(desk.done, true);
  assert.equal(room.objectives.powered, false, 'archiving the tapes starts the blackout, not the exit');
  assert.equal(room.objectives.endBlackoutStarted, true);
  assert.equal(room.objectives.endBlackoutRemaining, 90);
  room.objectives.endBlackoutRemaining = 0.1;
  room.update(0.2);
  assert.equal(room.objectives.endBlackoutRemaining, 0);
  assert.equal(room.objectives.powered, true, 'exit powers after the 90-second blackout timer reaches zero');
});

test('v1.57 The End VHS count scales with party size (24/32/48, capped for 5-6)', () => {
  for (const [party, expected] of [[1, 24], [2, 32], [3, 48], [4, 48], [6, 48]]) {
    const room = makeRoom(0x15700 + party);
    for (let index = 0; index < party; index += 1) room.addPlayer(`p${index}`, `玩家${index}`);
    assert.equal(room.start('p0', 26), true);
    assert.equal(room.objectives.needVhsTapes, expected, `party of ${party}`);
    assert.equal(room.items.filter((item) => item.type === 'vhs').length, expected, `VHS cabinets for party of ${party}`);
  }
});
