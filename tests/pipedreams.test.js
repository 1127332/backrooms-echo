import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../shared/config.js';
import { cellToWorld, findPath, generateMap, worldToCell } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x13200) {
  const sent = [];
  const transport = {
    send(target, message) {
      sent.push({ target, message });
    },
  };
  return { room: new Room({ seed, code: 'PIPETEST', transport }), sent };
}

test('v1.32 Stage A4 Level 2 Pipe Dreams is a long corridor with a side exit and a dead end', () => {
  const config = LEVELS[2];
  assert.equal(config.name, '管道梦');
  assert.equal(config.subtitle, 'LEVEL 2 · PIPE DREAMS');
  assert.equal(config.theme, 'power');
  assert.equal(config.layout, 'pipedreams');
  assert.equal(config.chaseRun, true);
  assert.equal(config.exitKind, 'door');
  assert.deepEqual(config.tasks, []);
  assert.equal(config.puzzle, null);

  const map = generateMap(424242, 2);
  assert.equal(map.size, 55);
  const meta = map.pipeDreams;
  assert.ok(meta);
  assert.deepEqual([meta.spawnCell.x, meta.spawnCell.z], [1, 17]);
  assert.deepEqual([meta.exitCell.x, meta.exitCell.z], [40, 22]);
  assert.equal(map.tasks.length, 0);
  assert.equal(map.monsters.length, 1);
  assert.equal(map.monsters[0].type, 'smiler');
  assert.deepEqual([map.exit.cellX, map.exit.cellZ], [meta.exitCell.x, meta.exitCell.z]);

  const exitPath = findPath(map.grid, 1, 1, map.exit.cellX, map.exit.cellZ);
  assert.ok(exitPath.length > map.size, 'the station opening is a long run from spawn');
  const deadEndPath = findPath(map.grid, 1, 1, meta.deadEnd.x, meta.deadEnd.z);
  assert.ok(deadEndPath.length > exitPath.length, 'the main corridor continues past the side exit to a dead end');
  assert.equal(map.grid[meta.deadEnd.z][meta.deadEnd.x], 0);
  assert.equal(map.grid[meta.deadEnd.z][meta.deadEnd.x + 1], 1, 'the main pipe corridor ends at the east wall');

  // The station branch is an opening on the north/left side of the eastbound
  // corridor, not the far end of the dead-end main corridor.
  assert.equal(map.grid[meta.side.z1 - 1][meta.side.x0], 0);
  assert.equal(meta.exitCell.z < meta.corridor.z0, true);
});

test('v1.32 Pipe Dreams starts powered with a relentless Smiler behind the runner', () => {
  const { room } = makeRoom();
  room.addPlayer('p1', '测试员');
  room.start('p1', 2);
  const player = room.players.get('p1');
  const playerCell = worldToCell(player.x, player.z, room.map.size);
  assert.deepEqual([playerCell.x, playerCell.z], [1, 17]);
  assert.equal(player.yaw, 0, 'the runner faces down the entry shaft');
  assert.equal(room.objectives.powered, true, 'there is no puzzle: the station opening is always usable');
  assert.equal(room.tasks.length, 0);

  const smiler = room.monsters.find((monster) => monster.type === 'smiler');
  assert.ok(smiler);
  assert.equal(smiler.mode, 'chase');
  assert.equal(smiler.runChaser, true);
  assert.equal(smiler.targetId, 'p1');
  assert.equal(smiler.horde, false);
  const smilerCell = worldToCell(smiler.x, smiler.z, room.map.size);
  assert.deepEqual([smilerCell.x, smilerCell.z], [1, 11]);
  assert.ok(Math.hypot(smiler.x - player.x, smiler.z - player.z) > 20);
  assert.match(room._objectiveLabel(), /左侧砖墙开口/);
});

test('v1.55 Level 2 steam vents cycle hot/inactive windows and can be sidestepped', () => {
  const { room } = makeRoom(0x15500);
  room.addPlayer('p1', 'steam tester');
  room.start('p1', 2);
  const player = room.players.get('p1');
  player.spawnProtection = 0;
  player.hp = 100;
  player.sanity = 100;
  player.alive = true;
  const vents = room.map.pipeDreams.steamVents;
  assert.equal(vents.length, 5);
  assert.equal(room.map.specialProps.filter((prop) => prop.type === 'steamVent').length, 5);
  const mid = Math.floor(room.map.size / 2);
  for (const vent of vents) {
    assert.equal(room.map.grid[vent.z][vent.x], 0);
    assert.ok(vent.z === mid || vent.z === mid + 1, 'vent sits on the two-cell corridor');
  }
  const pos = cellToWorld(vents[0].x, vents[0].z, room.map.size);
  player.x = pos.x;
  player.z = pos.z;
  player.lastSteamHitAt = -99;
  room.elapsed = 0.2;
  room.update(0.1);
  assert.ok(player.hp < 100, 'hot window burns a player standing on the vent');
  const afterBurn = player.hp;
  room.elapsed = 3.0;
  room.update(0.1);
  assert.equal(player.hp, afterBurn, 'inactive window is safe');
  const otherZ = vents[0].z === mid ? mid + 1 : mid;
  const safe = cellToWorld(vents[0].x, otherZ, room.map.size);
  player.x = safe.x;
  player.z = safe.z;
  player.hp = 100;
  player.lastSteamHitAt = -99;
  room.elapsed = 5.2;
  room.update(0.1);
  assert.equal(player.hp, 100, 'sidestepping to the other lane avoids the steam');
});
