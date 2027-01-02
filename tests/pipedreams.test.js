import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../shared/config.js';
import { findPath, generateMap, worldToCell } from '../shared/mapgen.js';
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

test('v1.64 Level 2 Pipe Dreams is one straight west-east pipe corridor', () => {
  const config = LEVELS[2];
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
  assert.deepEqual(meta.corridor, { x0: 1, x1: 53, z0: 27, z1: 28 });
  assert.deepEqual([meta.spawnCell.x, meta.spawnCell.z], [4, 27]);
  assert.deepEqual([meta.exitCell.x, meta.exitCell.z], [53, 27]);
  assert.equal(meta.entry, undefined);
  assert.equal(meta.side, undefined);
  assert.equal(meta.deadEnd, undefined);
  assert.equal(meta.steamVents, undefined);
  assert.equal(map.specialProps.some((prop) => prop.type === 'steamVent'), false);
  assert.equal(map.tasks.length, 0);
  assert.equal(map.monsters.length, 1);
  assert.equal(map.monsters[0].type, 'smiler');
  assert.deepEqual([map.exit.cellX, map.exit.cellZ], [53, 27]);

  for (let x = 1; x <= 53; x += 1) {
    assert.equal(map.grid[27][x], 0, `corridor north lane opens at x=${x}`);
    assert.equal(map.grid[28][x], 0, `corridor south lane opens at x=${x}`);
    assert.equal(map.grid[26][x], 1, `no side branch opens north at x=${x}`);
    assert.equal(map.grid[29][x], 1, `no side branch opens south at x=${x}`);
  }
  for (let z = 0; z < map.size; z += 1) {
    for (let x = 0; x < map.size; x += 1) {
      if (z < 27 || z > 28) assert.equal(map.grid[z][x], 1, `only the straight corridor is floor at ${x},${z}`);
    }
  }
  assert.ok(findPath(map.grid, 4, 27, 53, 27).length >= 40, 'the exit is a long straight run east');
});

test('v1.64 Pipe Dreams starts powered with a relentless Smiler behind the runner', () => {
  const { room } = makeRoom();
  room.addPlayer('p1', 'pipe tester');
  room.start('p1', 2);
  const player = room.players.get('p1');
  const playerCell = worldToCell(player.x, player.z, room.map.size);
  assert.deepEqual([playerCell.x, playerCell.z], [4, 27]);
  assert.equal(player.yaw, Math.PI / 2, 'the runner faces east down the straight corridor');
  assert.equal(room.objectives.powered, true, 'there is no puzzle: the east exit is always usable');
  assert.equal(room.tasks.length, 0);

  const smiler = room.monsters.find((monster) => monster.type === 'smiler');
  assert.ok(smiler);
  assert.equal(smiler.mode, 'chase');
  assert.equal(smiler.runChaser, true);
  assert.equal(smiler.targetId, 'p1');
  assert.equal(smiler.horde, false);
  const smilerCell = worldToCell(smiler.x, smiler.z, room.map.size);
  assert.deepEqual([smilerCell.x, smilerCell.z], [1, 27]);
  assert.ok(Math.hypot(smiler.x - player.x, smiler.z - player.z) > 10);
  assert.match(room._objectiveLabel(), /向东|直/);
});

test('v1.64 Level 2 no longer spawns invented steam vents', () => {
  const { room } = makeRoom(0x15500);
  room.addPlayer('p1', 'steam vent absence tester');
  room.start('p1', 2);
  assert.equal(room.map.pipeDreams.steamVents, undefined);
  assert.equal(room.map.specialProps.some((prop) => prop.type === 'steamVent'), false);
  const player = room.players.get('p1');
  player.spawnProtection = 0;
  player.hp = 100;
  room.elapsed = 0.2;
  room.update(0.1);
  assert.equal(player.hp, 100, 'the straight corridor has no periodic burn hazard');
});
