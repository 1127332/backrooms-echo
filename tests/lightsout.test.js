import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../shared/config.js';
import { findPath, generateMap } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x13900) {
  return new Room({ seed, code: 'DARK6', transport: { send() {} } });
}

test('v1.39 Stage B4 Level 6 Lights Out is a dark LiDAR maze with one blind Wretch', () => {
  const config = LEVELS[6];
  assert.equal(config.name, '熄灯层');
  assert.equal(config.subtitle, 'LEVEL 6 · LIGHTS OUT');
  assert.equal(config.theme, 'lightsout');
  assert.equal(config.layout, 'maze');
  assert.equal(config.mapSize, 47);
  assert.equal(config.autoPowered, true);
  assert.equal(config.exitKind, 'door');
  assert.equal(config.exitName, '亮灯走廊');
  assert.equal(config.wretchBlind, true);
  assert.equal(config.lidarReveal, 7);
  assert.equal(config.puzzle, null);
  assert.deepEqual(config.tasks, []);
  assert.equal(config.wretches, 1);
  assert.equal(config.hounds, 0);
  assert.equal(config.smilers, 0);

  const map = generateMap(424242, 6);
  assert.equal(map.size, 47);
  assert.equal(map.tasks.length, 0);
  assert.deepEqual(map.monsters.map((monster) => monster.type), ['wretch']);
  assert.ok(findPath(map.grid, 1, 1, map.exit.cellX, map.exit.cellZ).length > map.size);
});

test('v1.39 a crouching player is invisible to the blind Wretch; standing up lets it hear and chase', () => {
  const room = makeRoom();
  room.addPlayer('p1', '测试员');
  room.start('p1', 6);
  const player = room.players.get('p1');
  const wretch = room.monsters.find((monster) => monster.type === 'wretch');
  assert.ok(wretch);
  assert.equal(room.objectives.powered, true, 'the lit corridor is usable without a puzzle');
  assert.equal(room.tasks.length, 0);
  assert.match(room._objectiveLabel(), /LiDAR/);

  player.x = wretch.x + 2;
  player.z = wretch.z;
  player.spawnProtection = 0;
  player.hp = 100;
  player.alive = true;
  player.crouching = true;
  player.moving = false;
  wretch.mode = 'patrol';
  wretch.targetId = null;
  wretch.alert = 0;
  wretch.path = [];
  room._updateHound(wretch, 0.1);
  assert.equal(wretch.targetId, null, 'a still crouching player is not detected by the blind Wretch');
  assert.equal(wretch.mode, 'patrol');

  player.crouching = false;
  player.moving = true;
  wretch.mode = 'patrol';
  wretch.targetId = null;
  wretch.alert = 0;
  wretch.path = [];
  room._updateHound(wretch, 0.1);
  assert.equal(wretch.targetId, 'p1', 'walking upright makes enough noise to be heard');
  assert.equal(wretch.mode, 'chase');

  player.crouching = true;
  player.moving = false;
  room._updateHound(wretch, 0.1);
  assert.equal(wretch.targetId, null, 'crouching again clears the Wretch target');
  assert.equal(wretch.mode, 'patrol');
});
