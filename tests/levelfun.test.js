import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../shared/config.js';
import { findPath, generateMap } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x13700) {
  return new Room({ seed, code: 'FUN', transport: { send() {} } });
}

test('v1.37 Stage B2 Level Fun has a table-cover arena, four Partygoers and a slide exit', () => {
  const config = LEVELS[5];
  assert.equal(config.name, '享乐层');
  assert.equal(config.theme, 'fun');
  assert.equal(config.layout, 'levelfun');
  assert.equal(config.mapSize, 37);
  assert.equal(config.noThemeProps, true);
  assert.equal(config.autoPowered, true);
  assert.equal(config.exitKind, 'slide');
  assert.equal(config.exitName, '彩色滑梯');
  assert.deepEqual(config.tasks, []);
  assert.equal(config.puzzle, null);
  assert.equal(config.partygoers, 4);
  assert.equal(config.hounds, 0);
  assert.equal(config.smilers, 0);

  const map = generateMap(424242, 5);
  assert.equal(map.size, 37);
  assert.equal(map.levelFun.tableCells.length, 16);
  assert.equal(map.tableHides.length, 16);
  assert.equal(map.specialProps.filter((prop) => prop.type === 'cakeTable').length, 16);
  assert.equal(map.specialProps.filter((prop) => prop.type === 'balloon').length, 5);
  assert.equal(map.specialProps.filter((prop) => prop.type === 'gift').length, 3);
  assert.deepEqual([map.exit.cellX, map.exit.cellZ], [34, 34]);
  assert.ok(findPath(map.grid, 1, 1, map.exit.cellX, map.exit.cellZ).length > map.size);
  assert.equal(map.monsters.filter((monster) => monster.type === 'partygoer').length, 4);
  assert.equal(map.tasks.length, 0);
  for (const table of map.tableHides) {
    assert.ok(findPath(map.grid, 1, 1, Math.floor(table.x / 4 + map.size / 2), Math.floor(table.z / 4 + map.size / 2)).length > 0);
  }
});

test('v1.37 crouching under a cake table clears a Partygoer target; standing up exposes the player again', () => {
  const room = makeRoom();
  room.addPlayer('p1', '测试员');
  room.start('p1', 5);
  const player = room.players.get('p1');
  const party = room.monsters.find((monster) => monster.type === 'partygoer');
  assert.ok(party);
  assert.equal(room.objectives.powered, true, 'the slide exit is open without a puzzle task');
  assert.equal(room.tasks.length, 0);
  assert.match(room._objectiveLabel(), /蛋糕桌下/);

  const table = room.map.tableHides[0];
  player.x = table.x;
  player.z = table.z;
  player.spawnProtection = 0;
  player.hp = 100;
  player.alive = true;
  player.crouching = true;
  assert.equal(room._inTableHide(player), true);
  party.x = table.x + 1.2;
  party.z = table.z;
  party.mode = 'patrol';
  party.targetId = null;
  party.alert = 0;
  party.path = [];
  room._updateHound(party, 0.1);
  assert.equal(party.targetId, null, 'a hidden crouching player is not detected under a table');
  assert.equal(party.mode, 'patrol');

  player.crouching = false;
  party.mode = 'patrol';
  party.targetId = null;
  party.alert = 0;
  party.path = [];
  room._updateHound(party, 0.1);
  assert.equal(party.targetId, 'p1', 'standing beside the table exposes the player');
  assert.equal(party.mode, 'chase');

  player.crouching = true;
  room._updateHound(party, 0.1);
  assert.equal(party.targetId, null, 'ducking under the table clears an existing chase target');
  assert.equal(party.mode, 'patrol');
});
