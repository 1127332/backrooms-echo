import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../shared/config.js';
import { findPath, generateMap, worldToCell } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x13300) {
  const sent = [];
  const transport = {
    send(target, message) {
      sent.push({ target, message });
    },
  };
  return { room: new Room({ seed, code: 'ELEC', transport }), sent };
}

test('v1.33 Stage A5 Level 3 Electrical Station has three zones and nine wall breakers', () => {
  const config = LEVELS[3];
  assert.equal(config.name, '电力站');
  assert.equal(config.subtitle, 'LEVEL 3 · ELECTRICAL STATION');
  assert.equal(config.theme, 'power');
  assert.equal(config.layout, 'electrical');
  assert.equal(config.exitKind, 'door');
  assert.equal(config.houndLightRepel, true);
  assert.equal(config.puzzle, null);
  assert.deepEqual(config.tasks, [{ type: 'breaker', count: 9 }]);

  const map = generateMap(424242, 3);
  assert.equal(map.size, 45);
  const meta = map.electrical;
  assert.ok(meta);
  assert.equal(meta.zones.length, 3);
  assert.deepEqual(meta.zones.map((zone) => zone.breakers.length), [3, 3, 3]);
  assert.equal(new Set(meta.breakerCells.map((cell) => `${cell.x},${cell.z}`)).size, 9);
  for (const wallX of [meta.wallA, meta.wallB]) {
    for (let z = 1; z <= map.size - 2; z += 1) {
      const isDoor = meta.doors.some((door) => door.x === wallX && z >= door.z0 && z <= door.z1);
      assert.equal(map.grid[z][wallX], isDoor ? 0 : 1, `wall ${wallX} must only open at doors`);
    }
  }
  for (const cell of meta.breakerCells) {
    assert.equal(
      [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => map.grid[cell.z + dz]?.[cell.x + dx] === 1),
      true,
      `breaker cell ${cell.x},${cell.z} must touch a wall`,
    );
  }

  assert.equal(map.tasks.length, 9);
  assert.equal(map.tasks.every((task) => task.type === 'breaker' && task.puzzle === null), true);
  assert.deepEqual(
    map.tasks.map((task) => [task.cellX, task.cellZ]),
    meta.breakerCells.map((cell) => [cell.x, cell.z]),
    'tasks follow the fixed zone cells in west → center → east order',
  );
  assert.equal(map.monsters.filter((monster) => monster.type === 'hound').length, 2);
  assert.equal(map.monsters.filter((monster) => monster.type === 'smiler').length, 0);
  const exitPath = findPath(map.grid, 1, 1, map.exit.cellX, map.exit.cellZ);
  assert.ok(exitPath.length > map.size);
  assert.equal(worldToCell(map.start.x, map.start.z, map.size).x, 1);
});

test('v1.33 Level 3 breakers unlock the exit and a flashlight pins a Hound in place', () => {
  const { room } = makeRoom();
  room.addPlayer('p1', '测试员');
  room.start('p1', 3);
  const player = room.players.get('p1');
  assert.equal(room.tasks.length, 9);
  assert.equal(room.tasks.every((task) => task.type === 'breaker' && room._taskLockReason(task) === null), true);
  assert.equal(room.objectives.powered, false);

  for (const task of room.tasks) {
    player.x = task.x;
    player.z = task.z;
    room.handle('p1', { t: 'interact', taskId: task.id });
    assert.equal(task.done, true, 'each breaker is a direct E interaction');
  }
  assert.equal(room.objectives.tasks.done, 9);
  assert.equal(room.objectives.powered, true, 'all nine breakers power the exit');

  const hound = room.monsters.find((monster) => monster.type === 'hound');
  assert.ok(hound);
  player.x = room.map.start.x;
  player.z = room.map.start.z;
  player.spawnProtection = 0;
  player.lookX = 1;
  player.lookZ = 0;
  player.flash = true;
  player.battery = 100;
  hound.x = player.x + 5;
  hound.z = player.z;
  hound.mode = 'chase';
  hound.targetId = 'p1';
  hound.alert = 99;
  const before = hound.x;
  room._updateHound(hound, 0.1);
  assert.equal(hound.lit, true, 'a Hound caught in the flashlight beam is lit');
  assert.equal(hound.x, before, 'a lit Hound is pinned while the beam stays on it');

  player.flash = false;
  room._updateHound(hound, 0.1);
  assert.equal(hound.lit, false, 'looking away releases the Hound');
  assert.ok(hound.x < before, 'the released Hound resumes moving toward the player');
});
