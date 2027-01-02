import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, PLAYER } from '../shared/config.js';
import { findPath, generateMap } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x15300) {
  return new Room({ seed, code: 'KEYROOM', transport: { send() {} } });
}

test('v1.53 Level 1 adds a real white key room and a key-turn task behind its door', () => {
  const config = LEVELS[1];
  assert.deepEqual(config.tasks, [{ type: 'elevator', count: 1 }, { type: 'keyturn', count: 1 }]);
  const map = generateMap(424242, 1);
  assert.equal(map.garage.keyRoom.x0, 15);
  assert.equal(map.garage.keyRoom.taskCell.x, 18);
  const door = map.sideDoors.find((entry) => entry.id === 'keyroom-door');
  assert.ok(door);
  assert.equal(door.label, '白色钥匙房');
  assert.equal(door.locked, undefined);
  assert.equal(map.grid[door.cellZ][door.cellX], 1);
  assert.equal(map.tasks.find((task) => task.type === 'keyturn').puzzle, null);
});

test('v1.53 white key room: E opens the door, six quick turns complete, pauses reset', () => {
  const room = makeRoom();
  room.addPlayer('p1', '钥匙测试员');
  room.start('p1', 1);
  const player = room.players.get('p1');
  const keyRoom = room.map.garage.keyRoom;
  const door = room.sideDoors.find((entry) => entry.id === 'keyroom-door');
  const task = room.tasks.find((entry) => entry.type === 'keyturn');
  assert.ok(door && task);
  assert.equal(door.state, 'closed');
  assert.equal(room.map.grid[door.cellZ][door.cellX], 1);
  assert.equal(findPath(room.map.grid, 1, 1, task.cellX, task.cellZ).length, 0);

  // Open the real key-room door from the garage side.
  player.x = door.panelX - door.wallX * 0.7;
  player.z = door.panelZ - door.wallZ * 0.7;
  assert.ok(Math.hypot(player.x - door.panelX, player.z - door.panelZ) <= PLAYER.INTERACT_RANGE);
  room.handle('p1', { t: 'interact', doorId: door.id });
  assert.equal(door.opened, true);
  assert.equal(door.state, 'opening');
  player.spawnProtection = 9999;
  for (let i = 0; i < 3; i += 1) room.update(0.2);
  assert.equal(door.state, 'open');
  assert.equal(room.map.grid[door.cellZ][door.cellX], 0);
  assert.ok(findPath(room.map.grid, 1, 1, task.cellX, task.cellZ).length > 0);

  // Walk to the key-turn lock and turn it too slowly: the sequence resets.
  player.x = task.x;
  player.z = task.z;
  room.elapsed += 0.1;
  room.handle('p1', { t: 'interact', taskId: task.id });
  assert.equal(task.turnProgress, 1);
  room.elapsed += 2.0;
  room.handle('p1', { t: 'interact', taskId: task.id });
  assert.equal(task.turnProgress, 1, 'a pause longer than 1.2s resets the sequence');
  // Five more quick turns complete the six-turn lock.
  for (let i = 0; i < 5; i += 1) {
    room.elapsed += 0.15;
    room.handle('p1', { t: 'interact', taskId: task.id });
  }
  assert.equal(task.done, true);
  assert.equal(task.turnProgress, 6);
  assert.equal(room.objectives.powered, false, 'the elevator still needs its colour-copy task');
  assert.equal(keyRoom.taskCell.x, task.cellX);
});

test('v1.58 Level 1 white annex: corridor plus office/library behind real doors', () => {
  const map = generateMap(424242, 1);
  assert.equal(map.garage.whiteRooms.length, 4);
  const doors = map.sideDoors.filter((door) => door.kind === 'whiteRoom');
  assert.equal(doors.length, 2);
  const officeDoor = doors.find((door) => door.id === 'whiteroom-office-door');
  const libraryDoor = doors.find((door) => door.id === 'whiteroom-library-door');
  assert.ok(officeDoor && libraryDoor);
  assert.deepEqual([officeDoor.cellX, officeDoor.cellZ], [26, 25]);
  assert.deepEqual([libraryDoor.cellX, libraryDoor.cellZ], [26, 29]);
  assert.equal(officeDoor.wallZ, -1);
  assert.equal(libraryDoor.wallZ, 1);
  assert.equal(map.grid[27][22], 0, 'the key room opens east into the white corridor');
  assert.equal(map.grid[27][30], 0, 'the white corridor floor is walkable');
  assert.equal(map.grid[25][22], 1, 'the corridor north wall is closed');
  assert.equal(map.grid[29][30], 1, 'the corridor south wall is closed');
  assert.equal(map.grid[officeDoor.cellZ][officeDoor.cellX], 1);
  assert.equal(map.grid[libraryDoor.cellZ][libraryDoor.cellX], 1);
  assert.equal(findPath(map.grid, 1, 1, 26, 22).length, 0, 'the office starts sealed');
  assert.equal(findPath(map.grid, 1, 1, 26, 32).length, 0, 'the library starts sealed');
  const opened = map.grid.map((row) => row.slice());
  const keyDoor = map.sideDoors.find((door) => door.id === 'keyroom-door');
  opened[keyDoor.cellZ][keyDoor.cellX] = 0;
  opened[officeDoor.cellZ][officeDoor.cellX] = 0;
  assert.ok(findPath(opened, 1, 1, 26, 22).length > 0, 'opening the office door reaches the office');
  assert.equal(findPath(opened, 1, 1, 26, 32).length, 0, 'the library door still blocks its room');
  opened[libraryDoor.cellZ][libraryDoor.cellX] = 0;
  assert.ok(findPath(opened, 1, 1, 26, 32).length > 0, 'opening the library door reaches the library');
});

test('v1.58 white annex doors open through Room interaction one by one', () => {
  const room = makeRoom(0x15800);
  room.addPlayer('p1', 'white annex tester');
  room.start('p1', 1);
  const player = room.players.get('p1');
  player.spawnProtection = 9999;
  const doors = room.sideDoors.filter((door) => door.kind === 'whiteRoom');
  assert.equal(doors.length, 2);
  const keyDoor = room.sideDoors.find((door) => door.id === 'keyroom-door');
  const officeDoor = doors.find((door) => door.id === 'whiteroom-office-door');
  const libraryDoor = doors.find((door) => door.id === 'whiteroom-library-door');
  const openDoor = (door) => {
    player.x = door.panelX - door.wallX * 0.7;
    player.z = door.panelZ - door.wallZ * 0.7;
    room.handle('p1', { t: 'interact', doorId: door.id });
    assert.equal(door.opened, true);
    for (let i = 0; i < 3; i += 1) room.update(0.2);
    assert.equal(door.state, 'open');
    assert.equal(room.map.grid[door.cellZ][door.cellX], 0);
  };
  openDoor(keyDoor);
  assert.ok(findPath(room.map.grid, 1, 1, 22, 27).length > 0);
  assert.equal(findPath(room.map.grid, 1, 1, 26, 22).length, 0);
  openDoor(officeDoor);
  assert.ok(findPath(room.map.grid, 1, 1, 26, 22).length > 0);
  assert.equal(findPath(room.map.grid, 1, 1, 26, 32).length, 0);
  openDoor(libraryDoor);
  assert.ok(findPath(room.map.grid, 1, 1, 26, 32).length > 0);
});
