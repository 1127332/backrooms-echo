import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, MAIN_LEVEL_INDICES, nextMainLevelIndex } from '../shared/config.js';
import { findPath, generateMap, worldToCell } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';
import { expectedAnswer } from '../shared/puzzles.js';

function makeRoom(seed = 0x13100) {
  const sent = [];
  const transport = {
    send(target, message) {
      sent.push({ target, message });
    },
  };
  return { room: new Room({ seed, code: 'HUBTEST', transport }), sent };
}

test('v1.31/v1.74 The Hub sits between Level 1 and Level 2 with seven chained tasks', () => {
  const hub = LEVELS[22];
  assert.equal(hub.displayIndex, 'HUB');
  assert.equal(hub.name, '枢纽');
  assert.equal(hub.theme, 'office');
  assert.equal(hub.layout, 'hub');
  assert.equal(hub.exitKind, 'door');
  assert.equal(LEVELS[1].exitKind, 'elevator');
  assert.deepEqual(hub.tasks, [
    { type: 'hubterminal', count: 3 },
    { type: 'hubpower', count: 1 },
    { type: 'hubcomputer', count: 1 },
    { type: 'hubgate', count: 1 },
    { type: 'huboverride', count: 1 },
  ]);
  assert.equal(MAIN_LEVEL_INDICES.indexOf(22), MAIN_LEVEL_INDICES.indexOf(1) + 1);
  assert.equal(nextMainLevelIndex(1), 22);
  assert.equal(nextMainLevelIndex(22), 2);
  assert.equal(nextMainLevelIndex(20), null);

  const map = generateMap(424242, 22);
  assert.equal(map.tasks.length, 7);
  const terminals = map.tasks.filter((task) => task.type === 'hubterminal');
  const computer = map.tasks.find((task) => task.type === 'hubcomputer');
  const gate = map.tasks.find((task) => task.type === 'hubgate');
  const override = map.tasks.find((task) => task.type === 'huboverride');
  const powerTasks = map.tasks.filter((task) => task.type === 'hubpower');
  assert.equal(terminals.length, 3);
  assert.ok(computer);
  assert.ok(gate);
  assert.ok(override);
  assert.equal(powerTasks.length, 1);
  assert.deepEqual(terminals.map((task) => [task.cellX, task.cellZ]), [[7, 1], [13, 1], [19, 1]]);
  assert.deepEqual([computer.cellX, computer.cellZ], [17, 1]);
  assert.deepEqual([gate.cellX, gate.cellZ], [27, 1]);
  assert.deepEqual([override.cellX, override.cellZ], [30, 14]);
  assert.equal(override.puzzle, null);
  assert.deepEqual(powerTasks.map((task) => [task.cellX, task.cellZ]), [[23, 5]]);
  assert.equal(powerTasks.every((task) => task.puzzle?.type === 'powergate'), true);
  assert.equal(terminals.every((task) => task.puzzle?.type === 'matchcolumns'), true);
  assert.equal(computer.puzzle?.type, 'password');
  assert.equal(computer.puzzle?.answer, 'itheardyou');
  assert.equal(gate.puzzle?.type, 'gateexe');

  const corridor = map.hub.corridor;
  assert.deepEqual(corridor, { x0: 32, x1: 33, z0: 6, z1: 33, entranceZ: 5, wallX: 31 });
  for (let z = corridor.z0; z <= corridor.z1; z += 1) {
    assert.equal(map.grid[z][corridor.wallX], 1, 'the lit corridor wall stays sealed');
  }
  for (let x = corridor.wallX; x <= corridor.x1; x += 1) {
    assert.equal(map.grid[corridor.entranceZ][x], 0, 'the corridor has one open entrance from the hall');
  }
  assert.equal(map.exit.cellX, corridor.x1);
  assert.equal(map.exit.cellZ, corridor.z1);
  assert.ok(findPath(map.grid, 1, 1, corridor.x0, 20).length > 0, 'the corridor is reached on foot');
  assert.deepEqual(map.hub.tunnel, { x0: 1, x1: 30, z0: 12, z1: 16 });
  assert.equal(map.hub.base.x1, 33);
  assert.equal(map.sideDoors.filter((door) => door.kind === 'hubDoor').length, 6);
  assert.equal(map.grid[14][20], 0, 'the highway tunnel floor is open');
  assert.ok(findPath(map.grid, 1, 1, 20, 14).length > 0, 'the tunnel is reached through the base passage');
  assert.equal(map.grid[11][5], 1, 'a numbered side door starts closed');
  assert.equal(map.grid[10][10], 1, 'the M.E.G. base partition stays walled except its doorway');
  assert.equal(map.grid[3][10], 0, 'the base partition doorway connects the task rooms');
  assert.equal(map.grid[3][29], 0, 'the east base doorway connects the exit corridor');
  for (const task of map.tasks) {
    assert.ok(findPath(map.grid, 1, 1, task.cellX, task.cellZ).length > 0, `${task.type} is reachable`);
  }

  assert.equal(map.monsters.length, 1);
  assert.equal(map.monsters[0].type, 'smiler');
  const smilerCell = worldToCell(map.monsters[0].x, map.monsters[0].z, map.size);
  assert.equal(smilerCell.x >= corridor.x0 && smilerCell.x <= corridor.x1, true);
  assert.equal(smilerCell.z >= corridor.z0 && smilerCell.z <= corridor.z1, true);
});

test('v1.31 The Hub locks the M.E.G. computer behind three terminals and Gate.exe behind the computer', () => {
  const { room } = makeRoom();
  room.addPlayer('p1', '测试员');
  room.start('p1', 22);
  const player = room.players.get('p1');
  const terminals = room.tasks.filter((task) => task.type === 'hubterminal');
  const computer = room.tasks.find((task) => task.type === 'hubcomputer');
  const gate = room.tasks.find((task) => task.type === 'hubgate');
  const override = room.tasks.find((task) => task.type === 'huboverride');
  assert.ok(terminals.length === 3 && computer && gate && override);

  assert.equal(room._publicTask(computer).lockReason, '枢纽校准终端还差 3 台');
  assert.equal(room._publicTask(gate).lockReason, '先登录 M.E.G. 电脑，才能运行 Gate.exe');
  assert.equal(room._publicTask(override).lockReason, '先运行 Gate.exe，才能按下前哨门禁拨片');
  player.x = computer.x;
  player.z = computer.z;
  room.handle('p1', { t: 'solvePuzzle', taskId: computer.id, answer: 'itheardyou' });
  assert.equal(computer.done, false, 'the password is rejected while terminals are incomplete');

  for (const terminal of terminals) {
    player.x = terminal.x;
    player.z = terminal.z;
    room.handle('p1', { t: 'solvePuzzle', taskId: terminal.id, answer: expectedAnswer(terminal.puzzle) });
    assert.equal(terminal.done, true, 'each match-columns terminal completes with its own answer');
  }
  const powerTasks = room.tasks.filter((task) => task.type === 'hubpower');
  assert.equal(powerTasks.length, 1);
  assert.equal(room._publicTask(computer).lockReason, '先合上前哨基地配电闸（0/1）');
  for (const powerTask of powerTasks) {
    player.x = powerTask.x;
    player.z = powerTask.z;
    room.handle('p1', { t: 'solvePuzzle', taskId: powerTask.id, answer: expectedAnswer(powerTask.puzzle) });
    assert.equal(powerTask.done, true, 'the five-lever POWER MANAGER completes when all levers are on');
  }
  assert.equal(room._publicTask(computer).locked, false);

  player.x = computer.x;
  player.z = computer.z;
  room.handle('p1', { t: 'solvePuzzle', taskId: computer.id, answer: 'I heard you' });
  assert.equal(computer.done, false, 'spaces in the spoken welcome do not satisfy the password');
  room.handle('p1', { t: 'solvePuzzle', taskId: computer.id, answer: 'Itheardyou' });
  assert.equal(computer.done, true, 'the password comparison is trim + lowercase');
  assert.equal(room._publicTask(gate).locked, false);

  player.x = gate.x;
  player.z = gate.z;
  assert.equal(gate.puzzle?.type, 'gateexe');
  room.handle('p1', { t: 'interact', taskId: gate.id });
  assert.equal(gate.done, false, 'Gate.exe is a CRT screen action, not a direct E completion');
  room.handle('p1', { t: 'solvePuzzle', taskId: gate.id, answer: false });
  assert.equal(gate.done, false, 'Gate.exe rejects a non-run answer');
  room.handle('p1', { t: 'solvePuzzle', taskId: gate.id, answer: expectedAnswer(gate.puzzle) });
  assert.equal(gate.done, true);
  assert.equal(room.objectives.tasks.done, 6);
  assert.equal(room.objectives.powered, false, 'Gate.exe alone no longer powers the exit; the green paddle is still locked in');
  assert.equal(room._publicTask(override).locked, false);

  player.x = override.x;
  player.z = override.z;
  room.handle('p1', { t: 'interact', taskId: override.id });
  assert.equal(override.done, true);
  assert.equal(room.objectives.tasks.done, 7);
  assert.equal(room.objectives.powered, true, 'the Hub exit opens only after Gate.exe and the green override paddle');
});
