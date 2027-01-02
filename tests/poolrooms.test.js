import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, nextMainLevelIndex } from '../shared/config.js';
import { findPath, generateMap } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x13800) {
  return new Room({ seed, code: 'POOL37', transport: { send() {} } });
}

test('v1.38 Stage B3 Level 37 Poolrooms is a calm flooded maze with a named red-corridor exit', () => {
  const config = LEVELS[25];
  assert.equal(config.name, '泳池层');
  assert.equal(config.displayIndex, '37');
  assert.equal(config.subtitle, 'LEVEL 37 · THE POOLROOMS');
  assert.equal(config.theme, 'pool');
  assert.equal(config.layout, 'maze');
  assert.equal(config.mapSize, 41);
  assert.equal(config.autoPowered, true);
  assert.equal(config.exitKind, 'door');
  assert.equal(config.exitName, '红色短廊');
  assert.deepEqual(config.tasks, []);
  assert.equal(config.puzzle, null);
  assert.equal(config.hounds, 0);
  assert.equal(config.smilers, 0);

  const map = generateMap(424242, 25);
  assert.equal(map.size, 41);
  assert.equal(map.tasks.length, 0);
  assert.equal(map.monsters.length, 0);
  assert.ok(findPath(map.grid, 1, 1, map.exit.cellX, map.exit.cellZ).length > map.size);
  assert.equal(nextMainLevelIndex(5), 25);
  assert.equal(nextMainLevelIndex(25), 7);
});

test('v1.38 Level 37 opens without tasks and its red corridor leads to Level 6', () => {
  const room = makeRoom();
  room.addPlayer('p1', '测试员');
  room.start('p1', 25);
  const player = room.players.get('p1');
  assert.equal(room.tasks.length, 0);
  assert.equal(room.monsters.length, 0);
  assert.equal(room.objectives.powered, true, 'the red corridor is usable immediately');
  player.x = room.map.exit.x;
  player.z = room.map.exit.z;
  room.handle('p1', { t: 'interact' });
  assert.equal(room.level, 7, 'Level 37 now leads into mainline Level !');
});
