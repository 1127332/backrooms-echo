import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, nextMainLevelIndex } from '../shared/config.js';
import { findPath, generateMap } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x14300) {
  return new Room({ seed, code: 'REMODEL', transport: { send() {} } });
}

test('v1.43 Level 0.2 Remodeled Mess is a five-switch lobby maze between 3999 and 6.1', () => {
  const config = LEVELS[30];
  assert.equal(config.name, '重塑混乱');
  assert.equal(config.displayIndex, '0.2');
  assert.equal(config.subtitle, 'LEVEL 0.2 · REMODELED MESS');
  assert.equal(config.theme, 'lobby');
  assert.equal(config.layout, 'maze');
  assert.equal(config.mapSize, 35);
  assert.equal(config.exitKind, 'elevator');
  assert.equal(config.exitName, '翻新电梯');
  assert.deepEqual(config.tasks, [{ type: 'remodel', count: 5 }]);
  assert.equal(config.puzzle, null);
  assert.equal(config.bone_thieves, 1);
  assert.equal(nextMainLevelIndex(28), 30);
  assert.equal(nextMainLevelIndex(30), 29);
  assert.equal(nextMainLevelIndex(29), 11);

  const map = generateMap(424242, 30);
  assert.equal(map.size, 35);
  assert.equal(map.tasks.length, 5);
  assert.equal(map.tasks.every((task) => task.type === 'remodel' && task.puzzle === null), true);
  assert.equal(map.monsters.filter((monster) => monster.type === 'bone_thief').length, 1);
  assert.ok(findPath(map.grid, 1, 1, map.exit.cellX, map.exit.cellZ).length > map.size);
  for (const task of map.tasks) {
    assert.ok(findPath(map.grid, 1, 1, task.cellX, task.cellZ).length > 0);
  }
});

test('v1.43 all five remodel switches power the elevator and advance to Snackrooms', () => {
  const room = makeRoom();
  room.addPlayer('p1', '测试员');
  room.start('p1', 30);
  const player = room.players.get('p1');
  player.spawnProtection = 9999;
  const tasks = room.tasks.filter((task) => task.type === 'remodel');
  assert.equal(tasks.length, 5);
  assert.equal(room.objectives.powered, false);
  for (const task of tasks) {
    player.x = task.x;
    player.z = task.z;
    room.handle('p1', { t: 'interact', taskId: task.id });
    assert.equal(task.done, true);
  }
  assert.equal(room.objectives.powered, true);
  player.x = room.map.exit.x;
  player.z = room.map.exit.z;
  room.handle('p1', { t: 'interact' });
  assert.equal(room.level, 29, 'Level 0.2 advances to Level 6.1 Snackrooms');
});
