import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, PLAYER } from '../shared/config.js';
import { findPath, generateMap } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x15300) {
  return new Room({ seed, code: 'KEYROOM', transport: { send() {} } });
}

function turnKey(room, player, task, turns = 6) {
  for (let i = 0; i < turns; i += 1) {
    player.x = task.x;
    player.z = task.z;
    room.elapsed += 0.15;
    room.handle('p1', { t: 'interact', taskId: task.id });
  }
}

function openDoor(room, player, id) {
  const door = room.sideDoors.find((entry) => entry.id === id);
  assert.ok(door, `door ${id} must exist`);
  player.x = door.panelX - door.wallX * 0.7;
  player.z = door.panelZ - door.wallZ * 0.7;
  room.handle('p1', { t: 'interact', doorId: id });
  for (let i = 0; i < 3; i += 1) room.update(0.2);
  return door;
}

test('v1.72 Level 1 key-turn task sits at a real locked door to the white annex', () => {
  const config = LEVELS[1];
  assert.deepEqual(config.tasks, [{ type: 'elevator', count: 1 }, { type: 'keyturn', count: 1 }]);
  const map = generateMap(424242, 1);
  assert.equal(map.garage.keyRoom.x0, 15);
  assert.deepEqual(map.garage.keyRoom.taskCell, { x: 21, z: 27 });
  const keyDoor = map.sideDoors.find((entry) => entry.id === 'keyturn-door');
  assert.ok(keyDoor, 'the white-annex entrance must be a real hinged door');
  assert.equal(keyDoor.cellX, 22);
  assert.equal(keyDoor.cellZ, 27);
  assert.equal(keyDoor.locked, true);
  assert.equal(keyDoor.unlockTaskType, 'keyturn');
  assert.equal(keyDoor.wallX, 1);
  assert.equal(keyDoor.wallZ, 0);
  assert.equal(map.grid[27][22], 1, 'the key door starts as a solid collision cell');
  const task = map.tasks.find((entry) => entry.type === 'keyturn');
  assert.equal(task.puzzle, null);
  assert.deepEqual([task.cellX, task.cellZ], [21, 27]);
  assert.equal(task.wallX, 1, 'the key-turn lock is mounted on the white door wall');
  assert.equal(task.wallZ, 0);
  assert.equal(map.garage.whiteRooms.find((entry) => entry.id === 'whiteCorridor').x0, 23);
  assert.equal(map.garage.whiteRoomDoors.find((entry) => entry.id === 'keyturn-door').unlockTaskType, 'keyturn');
});

test('v1.53/v1.72 white key room: the key-turn door blocks the annex until six quick turns open it', () => {
  const room = makeRoom();
  room.addPlayer('p1', '钥匙测试员');
  room.start('p1', 1);
  const player = room.players.get('p1');
  player.spawnProtection = 9999;
  const task = room.tasks.find((entry) => entry.type === 'keyturn');
  const keyRoomDoor = room.sideDoors.find((entry) => entry.id === 'keyroom-door');
  const keyTurnDoor = room.sideDoors.find((entry) => entry.id === 'keyturn-door');
  assert.ok(task && keyRoomDoor && keyTurnDoor);
  assert.equal(keyTurnDoor.locked, true);
  assert.equal(findPath(room.map.grid, 1, 1, 23, 27).length, 0, 'the white corridor opens only through the key-turn door');

  openDoor(room, player, 'keyroom-door');
  assert.equal(findPath(room.map.grid, 1, 1, task.cellX, task.cellZ).length > 0, true, 'the white key room itself is reachable');
  assert.equal(findPath(room.map.grid, 1, 1, 23, 27).length, 0, 'the corridor is still blocked by the key-turn door');

  // A direct E on the locked door must not bypass the key-turn task.
  player.x = keyTurnDoor.panelX - keyTurnDoor.wallX * 0.7;
  player.z = keyTurnDoor.panelZ - keyTurnDoor.wallZ * 0.7;
  room.handle('p1', { t: 'interact', doorId: keyTurnDoor.id });
  assert.equal(keyTurnDoor.opened, false);
  assert.equal(room.map.grid[27][22], 1);

  // Too slow: the sequence resets. Six quick turns complete and open the door.
  player.x = task.x;
  player.z = task.z;
  room.elapsed += 0.1;
  room.handle('p1', { t: 'interact', taskId: task.id });
  assert.equal(task.turnProgress, 1);
  room.elapsed += 2.0;
  room.handle('p1', { t: 'interact', taskId: task.id });
  assert.equal(task.turnProgress, 1, 'a pause longer than 1.2s resets the sequence');
  room.elapsed += 0.15;
  room.handle('p1', { t: 'interact', taskId: task.id });
  for (let i = 0; i < 4; i += 1) {
    room.elapsed += 0.15;
    room.handle('p1', { t: 'interact', taskId: task.id });
  }
  assert.equal(task.done, true);
  assert.equal(task.turnProgress, 6);
  assert.equal(keyTurnDoor.locked, false, 'the sixth turn unlocks the key door');
  assert.equal(keyTurnDoor.opened, true, 'the sixth turn starts opening the key door');
  assert.equal(room.map.grid[27][22], 0, 'the door cell is walkable while the leaf swings open');
  for (let i = 0; i < 3; i += 1) room.update(0.2);
  assert.equal(keyTurnDoor.state, 'open');
  assert.ok(findPath(room.map.grid, 1, 1, 23, 27).length > 0, 'the white office annex is reachable after the key door opens');
  assert.equal(room.objectives.powered, false, 'the elevator still waits for its colour-copy task');
  assert.equal(room.map.garage.keyRoom.taskCell.x, task.cellX);
  assert.ok(Math.hypot(task.x - keyTurnDoor.x, task.z - keyTurnDoor.z) < 3, 'the lock is at the door, not in the middle of the room');
});

test('v1.58 Level 1 white annex: office/library doors open one by one after the key door', () => {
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
  assert.equal(map.grid[25][22], 1, 'the corridor north wall is closed');
  assert.equal(map.grid[29][30], 1, 'the corridor south wall is closed');
  assert.equal(map.grid[officeDoor.cellZ][officeDoor.cellX], 1);
  assert.equal(map.grid[libraryDoor.cellZ][libraryDoor.cellX], 1);

  const room = makeRoom(0x15800);
  room.addPlayer('p1', 'white annex tester');
  room.start('p1', 1);
  const player = room.players.get('p1');
  player.spawnProtection = 9999;
  const task = room.tasks.find((entry) => entry.type === 'keyturn');
  openDoor(room, player, 'keyroom-door');
  turnKey(room, player, task);
  for (let i = 0; i < 3; i += 1) room.update(0.2);
  assert.equal(room.map.grid[27][22], 0);

  const office = openDoor(room, player, 'whiteroom-office-door');
  assert.equal(office.state, 'open');
  assert.ok(findPath(room.map.grid, 1, 1, 26, 22).length > 0, 'the office is reachable');
  assert.equal(findPath(room.map.grid, 1, 1, 26, 32).length, 0, 'the library door still blocks its room');
  const library = openDoor(room, player, 'whiteroom-library-door');
  assert.equal(library.state, 'open');
  assert.ok(findPath(room.map.grid, 1, 1, 26, 32).length > 0, 'the library is reachable');
  assert.equal(PLAYER.RADIUS > 0, true);
});
