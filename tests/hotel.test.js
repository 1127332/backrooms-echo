import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, PLAYER } from '../shared/config.js';
import { cellToWorld, findPath, generateMap, hasLineOfSight, worldToCell } from '../shared/mapgen.js';
import { Room } from '../shared/room.js';

function makeRoom(seed = 0x13500) {
  return new Room({ seed, code: 'HOTEL', transport: { send() {} } });
}

test('v1.35 Stage B1 Level 5 Terror Hotel has three Moth Jellies and three sequential keypads', () => {
  const config = LEVELS[24];
  assert.equal(config.name, '恐怖旅馆');
  assert.equal(config.displayIndex, '5');
  assert.equal(config.subtitle, 'LEVEL 5 · TERROR HOTEL');
  assert.equal(config.theme, 'hotel188');
  assert.equal(config.layout, 'towerhotel');
  assert.equal(config.mothJellies, 3);
  assert.equal(config.puzzle, null);
  assert.deepEqual(config.tasks, [
    { type: 'hoteltrade', count: 1 },
    { type: 'portraitorder', count: 1 },
    { type: 'hotelmailbox', count: 6 },
    { type: 'hotelcode', count: 1 },
    { type: 'boilervalve', count: 2 },
  ]);

  const map = generateMap(424242, 24);
  assert.equal(map.size, 43);
  assert.equal(map.tasks.length, 11);
  assert.deepEqual(map.tasks.map((task) => task.type), [
    'hoteltrade', 'portraitorder',
    'hotelmailbox', 'hotelmailbox', 'hotelmailbox', 'hotelmailbox', 'hotelmailbox', 'hotelmailbox',
    'hotelcode', 'boilervalve', 'boilervalve',
  ]);
  const mailboxTasks = map.tasks.filter((task) => task.type === 'hotelmailbox');
  const codeTask = map.tasks.find((task) => task.type === 'hotelcode');
  assert.deepEqual(mailboxTasks.map((task) => task.letter), ['L', 'O', 'O', 'K', 'U', 'P']);
  assert.equal(codeTask.puzzle.type, 'keypad');
  assert.equal(codeTask.puzzle.answer, map.hotel.lockCode);
  assert.ok(map.hotel.codes.includes(codeTask.puzzle.answer), 'the lock code is one of the three candidates');
  assert.equal(map.tasks[0].puzzle, null);
  assert.equal(map.tasks[1].puzzle.type, 'ordering');
  assert.equal(map.tasks[1].puzzle.kind, 'portrait');
  assert.deepEqual(map.tasks[1].puzzle.secret, ['童年', '少年', '青年', '中年', '老年']);
  assert.deepEqual(map.tasks.map((task) => [task.cellX, task.cellZ]), [
    [17, 1], [25, 1], [13, 1], [14, 1], [15, 1], [27, 1], [28, 1], [29, 1], [21, 23], [18, 39], [22, 41],
  ]);
  assert.equal(mailboxTasks.every((task) => task.wallX === 0 && task.wallZ === -1), true);
  assert.equal(codeTask.wallX === 1 && codeTask.wallZ === 0, true);

  const jellies = map.items.filter((item) => item.type === 'moth_jelly');
  assert.equal(jellies.length, 3);
  assert.deepEqual(jellies.map((item) => [item.cellX, item.cellZ]), [[17, 18], [17, 23], [25, 30]]);
  assert.equal(jellies.every((item) => item.container?.style === 'cabinet'), true);
  // The other three rooms each contain one relocated supply, so every door has
  // something behind it without increasing the level's total item counts.
  const roomItem = (type, x, z) =>
    map.items.some((item) => item.type === type && item.cellX === x && item.cellZ === z);
  assert.equal(roomItem('bandage', 17, 30), true, '205 号客房 contains a bandage');
  assert.equal(roomItem('almond', 25, 18), true, '202 号客房 contains an almond water');
  assert.equal(roomItem('battery', 25, 23), true, '235 号客房 contains a battery');
  // v1.46 — the hotel has real openable guest-room doors: closed door cells
  // are solid walls, the room is sealed until E is pressed, and the corridor
  // no longer has painted fake doors. Furniture is fixed inside every room.
  assert.equal(map.hotel.rooms.length, 6);
  assert.deepEqual(map.hotel.rooms.map((room) => room.side).sort(), ['east', 'east', 'east', 'west', 'west', 'west']);
  assert.deepEqual(map.hotel.corridor, { x: 21, z0: 14, z1: 36 });
  assert.equal(map.hotel.branches.length, 2);
  assert.equal(map.grid[16][21], 0, 'one-cell spine corridor');
  assert.equal(map.grid[16][22], 1, 'spine has a wall on its east side');
  assert.equal(map.grid[16][20], 1, 'spine has a wall on its west side');
  assert.equal(map.grid[15][20], 0, 'west service branch opens off the spine');
  assert.equal(map.grid[26][22], 0, 'east service branch opens off the spine');
  assert.equal(map.hotel.columns.length, 8);
  assert.equal(map.grid[4][15], 1, 'the lobby has real column cells');
  assert.equal(map.grid[5][17], 0, 'lobby floor is walkable beside the columns');
  for (const id of ['seam-loop-a', 'seam-loop-b']) {
    const seam = map.portals.find((portal) => portal.id === id);
    assert.ok(seam, `${id} must exist`);
    assert.ok(
      map.hotel.branches.some((branch) =>
        seam.cellZ === branch.z && seam.cellX >= branch.x0 && seam.cellX <= branch.x1),
      `${id} must sit in a straight service branch, not a room doorway`,
    );
  }
  const doors = map.sideDoors.filter((door) => door.kind === 'hotelRoom');
  assert.equal(doors.length, 6, 'every guest room must have a real door');
  assert.equal(doors.some((door) => door.label === '235 号客房'), true);
  assert.equal(doors.find((door) => door.label === '235 号客房').locked, true, '235 starts behind a padlock');
  assert.equal(doors.filter((door) => door.locked).length, 1, 'only 235 has the padlock');
  assert.equal(doors.every((door) => door.opened === false && door.marked === false), true);
  const propCount = (type) => map.specialProps.filter((prop) => prop.type === type).length;
  for (const type of ['bed', 'wardrobe', 'bedsideLamp']) {
    assert.equal(propCount(type), 6, `${type} must be furnished in all six rooms`);
  }
  assert.ok(propCount('armchair') >= 6, 'every room has an armchair');
  assert.equal(propCount('sofa'), 4, 'the grand lobby has four leather sofas');
  assert.equal(propCount('hotelBar'), 1, 'the grand lobby has the bar counter');
  for (const room of map.hotel.rooms) {
    const door = doors.find((entry) => entry.id === `hotel-room-${room.id}`);
    assert.ok(door, `${room.id} needs a side-door entry`);
    assert.equal(door.cellX, room.doorX);
    assert.equal(door.cellZ, room.doorZ);
    assert.equal(door.wallX, room.wallX);
    assert.equal(door.wallZ, room.wallZ);
    assert.equal(map.grid[room.doorZ][room.doorX], 1, `${room.id} starts sealed behind a closed door`);
    assert.equal(
      findPath(map.grid, 1, 1, room.x, room.z).length,
      0,
      `${room.id} cannot be entered through the wall while its door is closed`,
    );
  }
  // Once the six doors are opened (their cells become floor) every room,
  // Moth Jelly cabinet and task is reachable on foot.
  const openedGrid = map.grid.map((row) => row.slice());
  for (const door of map.sideDoors ?? []) openedGrid[door.cellZ][door.cellX] = 0;
  for (const room of map.hotel.rooms) {
    assert.ok(findPath(openedGrid, 1, 1, room.x, room.z).length > 0, `${room.id} must open into a walkable room`);
  }
  assert.ok(
    map.exit.cellX >= map.hotel.boiler.x0 && map.exit.cellX <= map.hotel.boiler.x1
      && map.exit.cellZ >= map.hotel.boiler.z0 && map.exit.cellZ <= map.hotel.boiler.z1,
    'the farthest reachable exit sits in the south boiler room',
  );
  assert.ok(findPath(openedGrid, 1, 1, map.exit.cellX, map.exit.cellZ).length > map.size);
  for (const item of jellies) {
    assert.ok(findPath(openedGrid, 1, 1, item.cellX, item.cellZ).length > 0, 'every Moth Jelly is reachable after opening doors');
  }
  for (const task of map.tasks) {
    assert.ok(findPath(openedGrid, 1, 1, task.cellX, task.cellZ).length > 0, 'every hotel task is reachable');
  }
});

test('v1.50 Terror Hotel: jellies → portraits → LOOK UP mailboxes → Room 235 padlock', () => {
  const room = makeRoom();
  room.addPlayer('p1', '测试员');
  room.start('p1', 24);
  const player = room.players.get('p1');
  const trade = room.tasks.find((task) => task.type === 'hoteltrade');
  const portrait = room.tasks.find((task) => task.type === 'portraitorder');
  const codes = room.tasks.filter((task) => task.type === 'hotelcode');
  const mailboxes = room.tasks.filter((task) => task.type === 'hotelmailbox');
  const valves = room.tasks.filter((task) => task.type === 'boilervalve');
  assert.ok(trade);
  assert.equal(codes.length, 1, 'Room 235 has one padlock, not three corridor keypads');
  assert.equal(mailboxes.length, 6);
  assert.equal(valves.length, 2);
  assert.deepEqual(mailboxes.map((task) => task.letter), ['L', 'O', 'O', 'K', 'U', 'P']);
  const room235Door = room.sideDoors.find((door) => door.label === '235 号客房');
  assert.ok(room235Door);
  assert.equal(room235Door.locked, true);
  assert.equal(room._taskLockReason(trade), '旅馆柜台还需要 3 份飞蛾果冻');
  assert.equal(room._taskLockReason(codes[0]), '先在旅馆柜台用 3 份飞蛾果冻换锅炉房钥匙');
  assert.equal(room._taskLockReason(valves[0]), '先用 3 份飞蛾果冻在柜台换锅炉房钥匙');
  assert.equal(room.objectives.powered, false);

  const jellies = room.items.filter((item) => item.type === 'moth_jelly');
  assert.equal(jellies.length, 3);
  for (const item of jellies) {
    player.x = item.x;
    player.z = item.z;
    room.handle('p1', { t: 'openContainer', itemId: item.id });
    room.handle('p1', { t: 'pickup', itemId: item.id });
    assert.equal(item.taken, true);
  }
  assert.equal(room.objectives.mothJellies, 3);
  assert.equal(room._taskLockReason(trade), null);

  player.x = trade.x;
  player.z = trade.z;
  room.handle('p1', { t: 'interact', taskId: trade.id });
  assert.equal(trade.done, true);
  assert.equal(room.objectives.hasHotelKey, true);
  assert.equal(room._taskLockReason(codes[0]), '先从大堂 6 个邮箱拼出 LOOK UP 线索');
  assert.equal(room._taskLockReason(valves[0]), null);
  for (const mailbox of mailboxes) room._completeTask(player, mailbox);
  assert.equal(room.objectives.hotelLetters, 6);
  assert.equal(room.objectives.hotelLookUp, true);
  assert.equal(room._taskLockReason(codes[0]), null);
  // The locked 235 door refuses E before its padlock is solved.
  player.x = room235Door.panelX - room235Door.wallX * 0.7;
  player.z = room235Door.panelZ - room235Door.wallZ * 0.7;
  room.handle('p1', { t: 'interact', doorId: room235Door.id });
  assert.equal(room235Door.opened, false);
  assert.equal(room235Door.locked, true);

  player.x = portrait.x;
  player.z = portrait.z;
  room.handle('p1', { t: 'solvePuzzle', taskId: portrait.id, answer: ['老年', '中年', '青年', '少年', '童年'] });
  assert.equal(portrait.done, false, 'a reverse-age portrait order is rejected');
  room.handle('p1', { t: 'solvePuzzle', taskId: portrait.id, answer: portrait.puzzle.secret });
  assert.equal(portrait.done, true, 'youngest → oldest opens the portrait wall');

  player.x = codes[0].x;
  player.z = codes[0].z;
  room.handle('p1', { t: 'solvePuzzle', taskId: codes[0].id, answer: '00000' });
  assert.equal(codes[0].done, false, 'a wrong hotel code is rejected');
  assert.equal(codes[0].puzzle.answer, room.map.hotel.lockCode);
  room.handle('p1', { t: 'solvePuzzle', taskId: codes[0].id, answer: codes[0].puzzle.answer });
  assert.equal(codes[0].done, true, 'the revealed lock code opens the Room 235 padlock');
  assert.equal(room235Door.locked, false, 'solving the padlock unlocks Room 235');
  assert.equal(room.objectives.tasks.done, 9);
  assert.equal(room.objectives.powered, false, 'both boiler valve wheels are still pending');
  for (const valve of valves) {
    player.x = valve.x;
    player.z = valve.z;
    room.handle('p1', { t: 'interact', taskId: valve.id });
    assert.equal(valve.done, true);
  }
  assert.equal(room.objectives.tasks.done, 11);
  assert.equal(room.objectives.powered, true);
});

test('v1.46 Level 5 guest rooms are sealed by real E-openable doors, not wall textures', () => {
  const room = makeRoom(0x13546);
  room.addPlayer('p1', '门卫');
  room.start('p1', 24);
  const player = room.players.get('p1');
  const doors = room.sideDoors.filter((door) => door.kind === 'hotelRoom');
  assert.equal(doors.length, 6);
  const firstRoom = room.map.hotel.rooms.find((entry) => entry.id === 'w1');
  assert.equal(findPath(room.map.grid, 1, 1, firstRoom.x, firstRoom.z).length, 0, 'rooms start sealed');
  for (const door of doors) {
    assert.equal(door.opened, false);
    assert.equal(room.map.grid[door.cellZ][door.cellX], 1, 'closed door cell is a solid wall');
    // Stand in the corridor, one step away from the corridor-facing panel.
    player.x = door.panelX - door.wallX * 0.7;
    player.z = door.panelZ - door.wallZ * 0.7;
    assert.ok(
      Math.hypot(player.x - door.panelX, player.z - door.panelZ) <= PLAYER.INTERACT_RANGE,
      'the test must stand within interaction range',
    );
    if (door.locked) {
      // Room 235 refuses E until its padlock task is complete.
      room.handle('p1', { t: 'interact', doorId: door.id });
      assert.equal(door.opened, false, 'locked Room 235 stays shut');
      const lockTask = room.tasks.find((task) => task.type === 'hotelcode');
      room._completeTask(player, lockTask);
      assert.equal(door.locked, false, 'solving the padlock unlocks the door');
    }
    const eventsBefore = room.elapsed;
    room.handle('p1', { t: 'interact' });
    assert.equal(door.opened, true, `${door.label} must open with E`);
    assert.equal(room.map.grid[door.cellZ][door.cellX], 0, 'an opened door makes its cell walkable');
    assert.ok(room.elapsed >= eventsBefore);
  }
  assert.equal(doors.every((door) => door.opened), true);
  player.spawnProtection = 9999;
  player.hp = 100;
  const advance = (seconds) => {
    for (let elapsed = 0; elapsed < seconds; elapsed += 0.2) room.update(0.2);
  };
  advance(0.7);
  assert.equal(doors.every((door) => door.state === 'open'), true, 'the opening swing finishes');
  for (const hotelRoom of room.map.hotel.rooms) {
    assert.ok(
      findPath(room.map.grid, 1, 1, hotelRoom.x, hotelRoom.z).length > 0,
      `${hotelRoom.id} must be reachable after its door opens`,
    );
  }
  // Real room content is now reachable through the opened doors.
  for (const jelly of room.items.filter((item) => item.type === 'moth_jelly')) {
    assert.ok(findPath(room.map.grid, 1, 1, jelly.cellX, jelly.cellZ).length > 0, 'Moth Jelly is inside an enterable room');
  }
  // v1.47 — pressing E at an open door shuts it. A closed door turns its cell
  // back into wall and blocks both walking and monster line of sight.
  const opened = doors[0];
  const roomMeta = room.map.hotel.rooms.find((entry) => `hotel-room-${entry.id}` === opened.id);
  const corridorPoint = cellToWorld(room.map.hotel.corridor.x, opened.cellZ, room.map.size);
  const roomPoint = cellToWorld(roomMeta.x + 1, roomMeta.z + 1, room.map.size);
  assert.equal(
    hasLineOfSight(room.map.grid, corridorPoint.x, corridorPoint.z, roomPoint.x, roomPoint.z),
    true,
    'an open doorway lets sight through',
  );
  player.x = opened.panelX - opened.wallX * 0.7;
  player.z = opened.panelZ - opened.wallZ * 0.7;
  room.handle('p1', { t: 'interact', doorId: opened.id });
  assert.equal(opened.state, 'closing', 'E starts the closing swing');
  assert.equal(opened.opened, true, 'collision stays open during the swing');
  assert.equal(room.map.grid[opened.cellZ][opened.cellX], 0);
  advance(0.7);
  assert.equal(opened.state, 'closed');
  assert.equal(opened.opened, false);
  assert.equal(room.map.grid[opened.cellZ][opened.cellX], 1, 'a fully closed door restores the wall cell');
  assert.equal(findPath(room.map.grid, 1, 1, firstRoom.x, firstRoom.z).length, 0, 'a closed door seals the room');
  assert.equal(
    hasLineOfSight(room.map.grid, corridorPoint.x, corridorPoint.z, roomPoint.x, roomPoint.z),
    false,
    'a closed door blocks monster line of sight (hiding)',
  );
  // E opens it again, and it can be used to hide after re-entering.
  room.handle('p1', { t: 'interact', doorId: opened.id });
  assert.equal(opened.state, 'opening');
  assert.equal(opened.opened, true);
  advance(0.7);
  assert.equal(opened.state, 'open');
  // Standing in the doorway must prevent the door from closing on the player.
  const doorway = cellToWorld(opened.cellX, opened.cellZ, room.map.size);
  player.x = doorway.x;
  player.z = doorway.z;
  room.handle('p1', { t: 'interact', doorId: opened.id });
  assert.equal(opened.state, 'open', 'closing is refused while a player blocks the doorway');
  assert.equal(opened.opened, true);
  assert.equal(room.map.grid[opened.cellZ][opened.cellX], 0);
});

test('v1.59 Level 5 boiler room spawns the Deathmoth', () => {
  const config = LEVELS[24];
  assert.equal(config.deathmoths, 1);
  const map = generateMap(424242, 24);
  const moths = map.monsters.filter((monster) => monster.type === 'deathmoth');
  assert.equal(moths.length, 1);
  const cell = worldToCell(moths[0].x, moths[0].z, map.size);
  assert.equal(cell.x, map.hotel.corridor.x + 4);
  assert.equal(cell.z, map.hotel.boiler.z0 + 3);
  assert.ok(cell.x >= map.hotel.boiler.x0 && cell.x <= map.hotel.boiler.x1, 'the moth is inside the boiler room (x)');
  assert.ok(cell.z >= map.hotel.boiler.z0 && cell.z <= map.hotel.boiler.z1, 'the moth is inside the boiler room (z)');
  assert.equal(map.grid[cell.z][cell.x], 0, 'the fixed Deathmoth cell is walkable');
  const room = makeRoom(0x15900);
  room.addPlayer('p1', 'moth room tester');
  room.start('p1', 24);
  const live = room.monsters.find((monster) => monster.type === 'deathmoth');
  assert.ok(live, 'Room creates the live Deathmoth hunter');
  assert.equal(live.mode, 'patrol');
  assert.equal(Number.isFinite(live.x) && Number.isFinite(live.z), true);
});

test('v1.60 Level 5 boiler room has a dark shell with entrance and exit gaps', () => {
  const map = generateMap(424242, 24);
  assert.equal(map.hotel.boiler.dark, true);
  assert.equal(map.hotel.boiler.entranceX, map.hotel.corridor.x);
  const exitCell = worldToCell(map.exit.x, map.exit.z, map.size);
  assert.equal(exitCell.x, map.hotel.boiler.x0);
  assert.equal(exitCell.z, map.hotel.boiler.z0);
  assert.equal(map.exit.doorWallX, -1);
  const boilerDoor = map.sideDoors.find((door) => door.id === 'boiler-door');
  assert.ok(boilerDoor);
  assert.equal(boilerDoor.locked, true);
  assert.equal(map.grid[map.hotel.boiler.z0][map.hotel.boiler.entranceX], 1, 'corridor entrance is sealed by the boiler door');
  const opened = map.grid.map((row) => row.slice());
  opened[boilerDoor.cellZ][boilerDoor.cellX] = 0;
  assert.ok(findPath(opened, 1, 1, exitCell.x, exitCell.z).length > 0, 'opening the boiler door reaches the exit');
  assert.equal(map.grid[exitCell.z][exitCell.x], 0, 'the exit cell stays on the boiler perimeter');
});

test('v1.61 boiler valve wheels need the boiler key and both direct tasks complete', () => {
  const map = generateMap(424242, 24);
  const valvesOnMap = map.tasks.filter((task) => task.type === 'boilervalve');
  assert.equal(valvesOnMap.length, 2);
  assert.deepEqual(valvesOnMap.map((task) => [task.cellX, task.cellZ]), [[18, 39], [22, 41]]);
  assert.equal(valvesOnMap.every((task) => task.puzzle === null), true);
  const room = makeRoom(0x16100);
  room.addPlayer('p1', 'valve tester');
  room.start('p1', 24);
  const player = room.players.get('p1');
  player.spawnProtection = 9999;
  const valves = room.tasks.filter((task) => task.type === 'boilervalve');
  assert.equal(room._taskLockReason(valves[0]), '先用 3 份飞蛾果冻在柜台换锅炉房钥匙');
  for (const item of room.items.filter((entry) => entry.type === 'moth_jelly' && !entry.taken)) {
    player.x = item.x;
    player.z = item.z;
    if (item.container && !item.container.opened) {
      room.handle('p1', { t: 'openContainer', itemId: item.id });
    }
    room.handle('p1', { t: 'pickup', itemId: item.id });
  }
  const trade = room.tasks.find((task) => task.type === 'hoteltrade');
  player.x = trade.x;
  player.z = trade.z;
  room.handle('p1', { t: 'interact', taskId: trade.id });
  assert.equal(trade.done, true);
  assert.equal(room.objectives.hasHotelKey, true);
  assert.equal(room._taskLockReason(valves[0]), null);
  for (const valve of valves) {
    player.x = valve.x;
    player.z = valve.z;
    room.handle('p1', { t: 'interact', taskId: valve.id });
    assert.equal(valve.done, true);
  }
});

test('v1.62 boiler room door is sealed until the hotel trade unlocks it, then opens by E', () => {
  const map = generateMap(424242, 24);
  const door = map.sideDoors.find((entry) => entry.id === 'boiler-door');
  assert.ok(door);
  assert.equal(door.kind, 'boilerDoor');
  assert.equal(door.locked, true);
  assert.equal(door.unlockTaskType, 'hoteltrade');
  assert.equal(map.grid[door.cellZ][door.cellX], 1, 'the boiler entrance starts as a wall');
  assert.equal(findPath(map.grid, 1, 1, 18, 39).length, 0, 'boiler tasks are physically sealed before the door opens');
  const room = makeRoom(0x16200);
  room.addPlayer('p1', 'boiler door tester');
  room.start('p1', 24);
  const player = room.players.get('p1');
  player.spawnProtection = 9999;
  const liveDoor = room.sideDoors.find((entry) => entry.id === 'boiler-door');
  const standAtDoor = () => {
    player.x = liveDoor.panelX - liveDoor.wallX * 0.7;
    player.z = liveDoor.panelZ - liveDoor.wallZ * 0.7;
  };
  standAtDoor();
  room.handle('p1', { t: 'interact', doorId: liveDoor.id });
  assert.equal(liveDoor.opened, false, 'a locked boiler door refuses E');
  assert.equal(liveDoor.locked, true);
  for (const item of room.items.filter((entry) => entry.type === 'moth_jelly' && !entry.taken)) {
    player.x = item.x;
    player.z = item.z;
    if (item.container && !item.container.opened) {
      room.handle('p1', { t: 'openContainer', itemId: item.id });
    }
    room.handle('p1', { t: 'pickup', itemId: item.id });
  }
  const trade = room.tasks.find((task) => task.type === 'hoteltrade');
  player.x = trade.x;
  player.z = trade.z;
  room.handle('p1', { t: 'interact', taskId: trade.id });
  assert.equal(trade.done, true);
  assert.equal(liveDoor.locked, false, 'the hotel trade unlocks the boiler door');
  standAtDoor();
  room.handle('p1', { t: 'interact', doorId: liveDoor.id });
  assert.equal(liveDoor.opened, true);
  assert.equal(liveDoor.state, 'opening');
  for (let i = 0; i < 3; i += 1) room.update(0.2);
  assert.equal(liveDoor.state, 'open');
  assert.equal(room.map.grid[liveDoor.cellZ][liveDoor.cellX], 0);
  const valve = room.tasks.find((task) => task.type === 'boilervalve');
  assert.ok(findPath(room.map.grid, 1, 1, valve.cellX, valve.cellZ).length > 0, 'the opened boiler door makes valve tasks reachable');
});
