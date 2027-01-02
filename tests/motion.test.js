import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, nextMainLevelIndex } from '../shared/config.js';
import { findPath, generateMap } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x14100) {
  return new Room({ seed, code: 'MOTION', transport: { send() {} } });
}

test('v1.41 Stage B6 Level 94 Motion is an open yard with four cube switches and a King timer', () => {
  const config = LEVELS[27];
  assert.equal(config.name, 'Motion');
  assert.equal(config.displayIndex, '94');
  assert.equal(config.theme, 'courtyard');
  assert.equal(config.openYard, true);
  assert.equal(config.mapSize, 45);
  assert.equal(config.kingSurvival, 100);
  assert.equal(config.exitName, '城堡大门');
  assert.equal(config.puzzle, null);
  assert.deepEqual(config.tasks, [{ type: 'motioncube', count: 4 }]);
  assert.equal(nextMainLevelIndex(26), 27);
  assert.equal(nextMainLevelIndex(27), 6);

  const map = generateMap(424242, 27);
  assert.equal(map.size, 45);
  assert.equal(map.tasks.length, 4);
  assert.equal(map.tasks.every((task) => task.type === 'motioncube' && task.puzzle === null), true);
  assert.equal(map.monsters.filter((monster) => monster.type === 'hound').length, 1);
  assert.equal(map.monsters.filter((monster) => monster.type === 'smiler').length, 1);
  assert.ok(findPath(map.grid, 1, 1, map.exit.cellX, map.exit.cellZ).length > map.size);
  for (const task of map.tasks) {
    assert.ok(findPath(map.grid, 1, 1, task.cellX, task.cellZ).length > 0);
  }
});

test('v1.41 four cube switches start the 100s Animated King lock; the exit opens only when it reaches zero', () => {
  const room = makeRoom();
  room.addPlayer('p1', '测试员');
  room.start('p1', 27);
  const player = room.players.get('p1');
  player.spawnProtection = 9999;
  const tasks = room.tasks.filter((task) => task.type === 'motioncube');
  assert.equal(tasks.length, 4);
  assert.equal(room.objectives.powered, false);

  tasks.forEach((task, index) => {
    player.x = task.x;
    player.z = task.z;
    room.handle('p1', { t: 'interact', taskId: task.id });
    assert.equal(task.done, true, `cube switch ${index + 1} is a direct E interaction`);
    if (index < tasks.length - 1) assert.equal(room.objectives.kingStarted, false);
  });
  assert.equal(room.objectives.kingStarted, true, 'the fourth cube wakes the King timer');
  assert.equal(room.objectives.kingRemaining, 100);
  assert.equal(room.objectives.powered, false, 'the exit stays locked during the timer');

  room.objectives.kingRemaining = 0.05;
  room.update(0.1);
  assert.equal(room.objectives.kingRemaining, 0);
  assert.equal(room.objectives.powered, true, 'the exit powers when the King timer reaches zero');
});
