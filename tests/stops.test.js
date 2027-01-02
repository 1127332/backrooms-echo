import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, nextMainLevelIndex } from '../shared/config.js';
import { findPath, generateMap } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed) {
  return new Room({ seed, code: 'STOPS', transport: { send() {} } });
}

test('v1.42 Arcade and Snackrooms are no-monster keypad stops after Level 10', () => {
  const arcade = LEVELS[28];
  assert.equal(arcade.name, '街机厅');
  assert.equal(arcade.displayIndex, '3999');
  assert.equal(arcade.exitKind, 'elevator');
  assert.equal(arcade.hounds, 0);
  assert.equal(arcade.smilers, 0);
  assert.deepEqual(arcade.tasks, [{ type: 'arcadepad', count: 1 }]);

  const snack = LEVELS[29];
  assert.equal(snack.name, '零食间');
  assert.equal(snack.displayIndex, '6.1');
  assert.equal(snack.exitKind, 'door');
  assert.equal(snack.hounds, 0);
  assert.equal(snack.smilers, 0);
  assert.deepEqual(snack.tasks, [{ type: 'typewriter', count: 1 }]);

  assert.equal(nextMainLevelIndex(10), 28);
  assert.equal(nextMainLevelIndex(28), 30);
  assert.equal(nextMainLevelIndex(30), 29);
  assert.equal(nextMainLevelIndex(29), 11);

  const arcadeMap = generateMap(424242, 28);
  assert.equal(arcadeMap.tasks.length, 1);
  assert.equal(arcadeMap.tasks[0].type, 'arcadepad');
  assert.equal(arcadeMap.tasks[0].puzzle.type, 'keypad');
  assert.equal(arcadeMap.tasks[0].puzzle.answer, '931');
  assert.equal(arcadeMap.monsters.length, 0);
  assert.ok(findPath(arcadeMap.grid, 1, 1, arcadeMap.exit.cellX, arcadeMap.exit.cellZ).length > arcadeMap.size);

  const snackMap = generateMap(424242, 29);
  assert.equal(snackMap.tasks.length, 1);
  assert.equal(snackMap.tasks[0].type, 'typewriter');
  assert.equal(snackMap.tasks[0].puzzle.type, 'keypad');
  assert.equal(snackMap.tasks[0].puzzle.answer, '3752');
  assert.equal(snackMap.monsters.length, 0);
  assert.ok(findPath(snackMap.grid, 1, 1, snackMap.exit.cellX, snackMap.exit.cellZ).length > snackMap.size);
});

test('v1.42 Arcade 931 and Snackrooms 3752 keypads reject wrong codes and power their exits', () => {
  for (const [level, code] of [[28, '931'], [29, '3752']]) {
    const room = makeRoom(0x14200 + level);
    room.addPlayer('p1', '测试员');
    room.start('p1', level);
    const player = room.players.get('p1');
    const task = room.tasks[0];
    assert.equal(room._taskLockReason(task), null);
    player.x = task.x;
    player.z = task.z;
    room.handle('p1', { t: 'solvePuzzle', taskId: task.id, answer: '0000' });
    assert.equal(task.done, false, 'wrong keypad code is rejected');
    assert.equal(room.objectives.powered, false);
    room.handle('p1', { t: 'solvePuzzle', taskId: task.id, answer: code });
    assert.equal(task.done, true);
    assert.equal(room.objectives.powered, true);
  }
});
