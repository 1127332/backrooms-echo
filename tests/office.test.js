import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../shared/config.js';
import { findPath, generateMap } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x13400) {
  const sent = [];
  const transport = {
    send(target, message) {
      sent.push({ target, message });
    },
  };
  return { room: new Room({ seed, code: 'OFFICE', transport }), sent };
}

test('v1.34 Stage A6 Level 4 Abandoned Office counts chairs, tables, coolers and books', () => {
  const config = LEVELS[4];
  assert.equal(config.name, '废弃办公室');
  assert.equal(config.subtitle, 'LEVEL 4 · ABANDONED OFFICE');
  assert.equal(config.theme, 'office');
  assert.equal(config.layout, 'officecount');
  assert.equal(config.noThemeProps, true);
  assert.equal(config.puzzle, 'keypad');
  assert.deepEqual(config.tasks, [{ type: 'officecode', count: 1 }]);

  const map = generateMap(424242, 4);
  assert.equal(map.size, 41);
  const meta = map.officeCount;
  assert.ok(meta);
  assert.deepEqual(meta.counts, { chairs: 6, tables: 7, waterCoolers: 3, books: 9 });
  assert.equal(meta.code, '6739');

  const counts = map.specialProps.reduce((result, prop) => {
    result[prop.type] = (result[prop.type] ?? 0) + 1;
    return result;
  }, {});
  assert.deepEqual(counts, { officeChair: 6, desk: 7, waterCooler: 3, bookStack: 9 });
  assert.equal(map.tasks.length, 1);
  assert.equal(map.tasks[0].type, 'officecode');
  assert.equal(map.tasks[0].puzzle.type, 'keypad');
  assert.equal(map.tasks[0].puzzle.answer, '6739');
  assert.match(map.tasks[0].puzzle.prompt, /计数房/);
  assert.deepEqual([map.tasks[0].cellX, map.tasks[0].cellZ], [17, 20]);
  assert.deepEqual([map.tasks[0].wallX, map.tasks[0].wallZ], [-1, 0]);

  const outer = meta.outer;
  for (let z = outer.z0; z <= outer.z1; z += 1) {
    for (const x of [outer.x0, outer.x1]) {
      const isDoor = z === meta.door.z && x >= meta.door.x0 && x <= meta.door.x1;
      if (!isDoor) assert.equal(map.grid[z][x], 1, 'counting-room side walls are sealed except the door');
    }
  }
  for (let x = outer.x0; x <= outer.x1; x += 1) {
    const isDoor = x >= meta.door.x0 && x <= meta.door.x1;
    assert.equal(map.grid[outer.z0][x], isDoor ? 0 : 1, 'counting-room north wall only opens at the door');
    assert.equal(map.grid[outer.z1][x], 1);
  }
  for (const cells of Object.values(meta.cells)) {
    for (const cell of cells) {
      assert.equal(map.grid[cell.z][cell.x], 0, 'every countable prop stands on its own floor cell');
      assert.ok(findPath(map.grid, 1, 1, cell.x, cell.z).length > 0, 'every countable prop is reachable');
    }
  }
  assert.ok(findPath(map.grid, 1, 1, map.exit.cellX, map.exit.cellZ).length > map.size);
});

test('v1.34 the Abandoned Office keypad rejects a wrong count and accepts 6739', () => {
  const { room } = makeRoom();
  room.addPlayer('p1', '测试员');
  room.start('p1', 4);
  const player = room.players.get('p1');
  const task = room.tasks.find((entry) => entry.type === 'officecode');
  assert.ok(task);
  const code = room.map.officeCount.code;
  assert.equal(code, '6739');
  assert.equal(room._taskLockReason(task), null);

  player.x = task.x;
  player.z = task.z;
  room.handle('p1', { t: 'solvePuzzle', taskId: task.id, answer: '6738' });
  assert.equal(task.done, false, 'an off-by-one count is rejected');
  assert.equal(room.objectives.powered, false);

  room.handle('p1', { t: 'solvePuzzle', taskId: task.id, answer: code });
  assert.equal(task.done, true);
  assert.equal(room.objectives.powered, true);
});
