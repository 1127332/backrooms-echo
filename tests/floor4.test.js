import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../shared/config.js';
import { cellToWorld, generateMap } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x17600) {
  return new Room({ seed, code: 'FLOOR4', transport: { send() {} } });
}

test('v1.76 Floor 4 is a concrete transit floor with a Hub door and the Level 2 gate', () => {
  const config = LEVELS[31];
  assert.equal(config.name, '停车库四层');
  assert.equal(config.subtitle, 'LEVEL 1 · FLOOR 4');
  assert.equal(config.layout, 'floor4');
  assert.deepEqual(config.tasks, [{ type: 'huboverride', count: 1 }]);
  assert.equal(config.exitName, 'Level 2 闸门');
  const map = generateMap(424242, 31);
  assert.equal(map.size, 31);
  assert.deepEqual(map.floor4.hubDoor, { x: 15, z: 15, wallX: 1, wallZ: 0 });
  assert.deepEqual(map.floor4.portalCell, { x: 16, z: 15 });
  assert.deepEqual(map.floor4.gateCell, { x: 29, z: 29 });
  assert.deepEqual([map.exit.cellX, map.exit.cellZ], [29, 29]);
  const hubDoor = map.sideDoors.find((door) => door.id === 'floor4-hub-door');
  assert.ok(hubDoor);
  assert.deepEqual([hubDoor.cellX, hubDoor.cellZ], [15, 15]);
  const portal = map.portals.find((entry) => entry.id === 'floor4-hub');
  assert.ok(portal);
  assert.deepEqual([portal.cellX, portal.cellZ], [16, 15]);
  assert.equal(portal.targetLevel, 22);
  assert.equal(portal.targetPortal, null);
  const task = map.tasks.find((entry) => entry.type === 'huboverride');
  assert.deepEqual([task.cellX, task.cellZ], [29, 27]);
  assert.equal(task.puzzle, null);
});

test('v1.76 Floor 4: locked gate paddle, Hub door portal and the L1→F4→Hub→F4→L2 route', () => {
  const room = makeRoom();
  room.addPlayer('p1', 'floor4 tester');
  room.start('p1', 31);
  const player = room.players.get('p1');
  player.spawnProtection = 9999;
  const task = room.tasks.find((entry) => entry.type === 'huboverride');
  const door = room.sideDoors.find((entry) => entry.id === 'floor4-hub-door');
  const portal = room.map.portals.find((entry) => entry.id === 'floor4-hub');
  assert.ok(task && door && portal);
  assert.equal(
    room._publicTask(task).lockReason,
    '先去 The Hub 运行 Gate.exe，才能按下 Floor 4 门禁拨片',
  );
  assert.equal(room.objectives.powered, false);

  // Open the real Hub door, then step into its portal cell.
  player.x = door.panelX - door.wallX * 0.7;
  player.z = door.panelZ - door.wallZ * 0.7;
  room.handle('p1', { t: 'interact', doorId: door.id });
  assert.equal(door.opened, true);
  for (let i = 0; i < 3; i += 1) room.update(0.2);
  assert.equal(door.state, 'open');
  player.x = portal.x;
  player.z = portal.z;
  room.update(0.1);
  assert.equal(room.level, 22, 'the real Hub door leads to The Hub');
  assert.equal(room.hubGateCompleted, false);

  // Simulate returning after Gate.exe; the Floor 4 paddle is now unlocked.
  room.hubGateCompleted = true;
  room.level = 31;
  room._loadLevel(false);
  const backTask = room.tasks.find((entry) => entry.type === 'huboverride');
  const backPlayer = room.players.get('p1');
  assert.equal(room._publicTask(backTask).lockReason, null);
  assert.equal(room.objectives.powered, false);
  backPlayer.x = backTask.x;
  backPlayer.z = backTask.z;
  room.handle('p1', { t: 'interact', taskId: backTask.id });
  assert.equal(backTask.done, true);
  assert.equal(room.objectives.powered, true, 'the Floor 4 paddle opens the Level 2 gate');
});

test('v1.76 Room level routing sends the party L1 → Floor 4 → Hub → Floor 4 → L2', () => {
  const room = makeRoom(0x17601);
  room.addPlayer('p1', 'route tester');
  room.start('p1', 1);
  const originalLoad = room._loadLevel;
  room._loadLevel = () => {};
  room._advanceLevel('exit', 'p1');
  assert.equal(room.level, 31, 'the Level 1 elevator now reaches Floor 4 first');
  room.level = 22;
  room.hubGateCompleted = true;
  room._advanceLevel('exit', 'p1');
  assert.equal(room.level, 31, 'the Hub exit returns to Floor 4 after Gate.exe');
  room.level = 31;
  room._advanceLevel('exit', 'p1');
  assert.equal(room.level, 2, 'the Floor 4 gate reaches Level 2');
  room._loadLevel = originalLoad;
});
