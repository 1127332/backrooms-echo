import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL, CONTAINER_INFO, LEVELS, levelSeed } from '../shared/config.js';
import {
  cellToWorld,
  findPath,
  generateMap,
  hasLineOfSight,
  isWalkableWorld,
  mulberry32,
  worldToCell,
} from '../shared/mapgen.js';
import { portalContains } from '../shared/portal-geometry.js';

test('map generation is deterministic for the same base seed and level', () => {
  const a = generateMap(123456, 0);
  const b = generateMap(123456, 0);
  assert.deepEqual(a.grid, b.grid);
  assert.deepEqual(a.items, b.items);
  assert.deepEqual(a.monsters, b.monsters);
  assert.equal(a.exit.cellX, b.exit.cellX);
  const c = generateMap(123456, 1);
  assert.notDeepEqual(a.grid, c.grid);
  assert.equal(c.seed, levelSeed(123456, 1));
});

test('every level has a sealed border and reachable point of interest', () => {
  for (let levelIndex = 0; levelIndex < LEVELS.length; levelIndex += 1) {
    const config = LEVELS[levelIndex];
    for (let seed = 1; seed <= 24; seed += 1) {
      const map = generateMap(seed * 7919, levelIndex);
      assert.equal(map.size, config.mapSize);
      assert.equal(map.grid.length, map.size);
      for (let i = 0; i < map.size; i += 1) {
        assert.equal(map.grid[0][i], 1);
        assert.equal(map.grid[map.size - 1][i], 1);
        assert.equal(map.grid[i][0], 1);
        assert.equal(map.grid[i][map.size - 1], 1);
      }
      assert.ok(isWalkableWorld(map.grid, map.start.x, map.start.z));
      assert.ok(isWalkableWorld(map.grid, map.exit.x, map.exit.z));
      const startCell = worldToCell(map.start.x, map.start.z, map.size);
      const exitCell = worldToCell(map.exit.x, map.exit.z, map.size);
      if (config.layout !== 'pipedreams') {
        assert.equal(map.grid[1][1], 0);
        assert.equal(startCell.x, 1);
        assert.equal(startCell.z, 1);
      }
      const openedForExit = map.grid.map((row) => row.slice());
      for (const door of map.sideDoors ?? []) openedForExit[door.cellZ][door.cellX] = 0;
      const exitPath = findPath(openedForExit, startCell.x, startCell.z, exitCell.x, exitCell.z);
      assert.ok(
        exitPath.length > (config.layout === 'pipedreams' ? Math.floor(map.size * 0.75) : map.size),
        'exit should be far from spawn after opening doors',
      );

      const count = (type) => map.items.filter((item) => item.type === type).length;
      assert.equal(count('fuse'), config.fuses);
      assert.equal(count('keycard'), config.keycard && !config.ladderKey ? 1 : 0);
      assert.equal(count('almond'), config.almonds);
      assert.equal(count('battery'), config.batteries);
      assert.equal(count('bandage'), config.bandages ?? 1);
      assert.equal(count('sedative'), config.sedatives ?? 1);
      assert.equal(count('energy'), config.energies ?? 1);
      for (const definition of config.tasks ?? []) {
        assert.equal(map.tasks.filter((task) => task.type === definition.type).length, definition.count);
      }
      if (config.ladderParts) assert.equal(count('ladder_part'), config.ladderParts);
      if (config.elevatorKeys) assert.equal(count('elevator_key'), config.elevatorKeys);
      if (config.escapeRun || config.noEscape) {
        assert.equal(map.tasks.length, 0);
      } else {
        assert.equal(map.tasks.length, (config.tasks ?? []).reduce((sum, definition) => sum + definition.count, 0));
        const puzzleTask = map.tasks.find((task) => task.puzzle);
        if (config.puzzle && levelIndex !== 0) assert.equal(puzzleTask?.puzzle?.type, config.puzzle);
      }
      assert.equal(map.monsters.filter((m) => m.type === 'hound').length, config.hounds);
      assert.equal(map.monsters.filter((m) => m.type === 'smiler').length, config.smilers);
      assert.equal(map.monsters.filter((m) => m.type === 'faceling').length, config.facelings ?? 0);
      assert.equal(map.monsters.filter((m) => m.type === 'partygoer').length, config.partygoers ?? 0);
      assert.equal(map.monsters.filter((m) => m.type === 'skinstealer').length, config.skinstealers ?? 0);
      assert.equal(map.monsters.filter((m) => m.type === 'bacteria').length, config.bacterias ?? 0);
      assert.equal(map.monsters.filter((m) => m.type === 'clump').length, config.clumps ?? 0);
      assert.equal(map.monsters.filter((m) => m.type === 'watcher').length, config.watchers ?? 0);
      assert.equal(map.monsters.filter((m) => m.type === 'scratcher').length, config.scratchers ?? 0);
      assert.equal(map.monsters.filter((m) => m.type === 'deathmoth').length, config.deathmoths ?? 0);
      assert.equal(map.monsters.filter((m) => m.type === 'wretch').length, config.wretches ?? 0);
      assert.equal(new Set(map.items.map((item) => `${item.cellX},${item.cellZ}`)).size, map.items.length);
      // v1.46: real side doors start closed/walled. Reachability of content is
      // checked after those doors are opened (E), which is how rooms such as
      // the Terror Hotel guest rooms become accessible.
      const reachableGrid = map.grid.map((row) => row.slice());
      for (const door of map.sideDoors ?? []) reachableGrid[door.cellZ][door.cellX] = 0;
      for (const item of map.items) {
        assert.ok(isWalkableWorld(map.grid, item.x, item.z), 'item should sit on walkable floor');
        assert.ok(findPath(reachableGrid, startCell.x, startCell.z, item.cellX, item.cellZ).length > 0, 'item should be reachable after opening doors');
      }
      assert.equal(new Set(map.tasks.map((task) => task.id)).size, map.tasks.length);
      for (const task of map.tasks) {
        assert.ok(isWalkableWorld(map.grid, task.x, task.z), 'task should sit on walkable floor');
        assert.ok(findPath(reachableGrid, startCell.x, startCell.z, task.cellX, task.cellZ).length > 0, 'task should be reachable after opening doors');
      }
      for (const monster of map.monsters) {
        assert.ok(isWalkableWorld(map.grid, monster.x, monster.z), 'monster should spawn on walkable floor');
        const cell = worldToCell(monster.x, monster.z, map.size);
        assert.ok(findPath(reachableGrid, startCell.x, startCell.z, cell.x, cell.z).length > 0, 'monster should be reachable after opening doors');
      }
      assert.ok(hasLineOfSight(map.grid, map.start.x, map.start.z, map.start.x, map.start.z));
    }
  }
});

test('cell/world conversions round-trip and line-of-sight respects walls', () => {
  const map = generateMap(424242, 0);
  const pos = cellToWorld(5, 7, map.size);
  const cell = worldToCell(pos.x, pos.z, map.size);
  assert.deepEqual(cell, { x: 5, z: 7 });
  assert.equal(hasLineOfSight(map.grid, pos.x, pos.z, pos.x, pos.z), true);
  assert.equal(isWalkableWorld(map.grid, 10000, 10000), false);
  const border = cellToWorld(0, 0, map.size);
  assert.equal(isWalkableWorld(map.grid, border.x, border.z), false);
  assert.ok(CELL * 0.5 > 0);
  const rand = mulberry32(7);
  const values = Array.from({ length: 4 }, () => rand());
  assert.ok(values.every((v) => v >= 0 && v < 1));
  assert.deepEqual(Array.from({ length: 4 }, mulberry32(7)), values);
});

test('every pickup is stored in a wall-backed furniture container, never floating', () => {
  for (let levelIndex = 0; levelIndex < LEVELS.length; levelIndex += 1) {
    const map = generateMap(0xc0ffee, levelIndex);
    assert.ok(map.items.length > 0, `L${levelIndex} should have pickups`);
    for (const item of map.items) {
      const label = `L${levelIndex} ${item.id} ${item.type}`;
      assert.ok(item.container, `${label} must have a container`);
      assert.ok(CONTAINER_INFO[item.container.style], `${label} should use a known furniture style`);
      assert.equal(item.x, item.container.x);
      assert.equal(item.z, item.container.z);
      const wallCellX = item.cellX + item.container.wallX;
      const wallCellZ = item.cellZ + item.container.wallZ;
      assert.equal(map.grid[wallCellZ]?.[wallCellX], 1, `${label} must back onto a wall`);
      const center = cellToWorld(item.cellX, item.cellZ, map.size);
      const fromCenter = Math.hypot(item.x - center.x, item.z - center.z);
      assert.ok(fromCenter > 1.0, `${label} should be against the wall, not floating in the middle of the room`);
      assert.ok(fromCenter < CELL / 2 - 0.2, `${label} should stay inside its floor cell`);
    }
  }
});

test('the five late-wing levels use genuinely different floor-plan families', () => {
  assert.deepEqual(
    LEVELS.slice(9, 14).map((level) => level.layout),
    ['parking', 'greenhouse', 'airport', 'cinema', 'ward'],
  );
  const signatures = new Map();
  for (let level = 9; level <= 13; level += 1) {
    const map = generateMap(424242, level);
    const size = map.size;
    const floor = map.grid.flat().filter((value) => value === 0).length;
    const ratio = floor / ((size - 2) * (size - 2));
    const path = findPath(map.grid, 1, 1, map.exit.cellX, map.exit.cellZ);
    assert.ok(path.length > size, `L${level} exit path should be a real hike`);
    assert.ok(ratio > 0.3 && ratio < 0.95, `L${level} floor ratio ${ratio.toFixed(2)} should look like a designed interior`);
    // No two themed floors share the same size + floor area + exit route length.
    const signature = `${size}:${floor}:${path.length}`;
    assert.equal(signatures.has(signature), false, `L${level} duplicates another late-wing floor plan`);
    signatures.set(signature, level);
    if (level === 9 || level === 10) {
      assert.ok(ratio > 0.75, `L${level} should be an open hall-style plan, got ${ratio.toFixed(2)}`);
    }
    if (level === 11 || level === 12 || level === 13) {
      assert.ok(ratio < 0.7, `L${level} should be a corridor/room plan, got ${ratio.toFixed(2)}`);
    }
  }
  // Same-size late levels must not collapse to identical grids for another seed.
  for (let seed = 1; seed <= 8; seed += 1) {
    const a = generateMap(seed * 913, 9).grid.flat().join('');
    const b = generateMap(seed * 913, 11).grid.flat().join('');
    const c = generateMap(seed * 913, 13).grid.flat().join('');
    assert.notEqual(a, b);
    assert.notEqual(a, c);
    assert.notEqual(b, c);
  }
});

test('v1.30 Level 1 Habitable Zone garage carries four cars, four side-room keys and the elevator panel', () => {
  const map = generateMap(424242, 1);
  assert.equal(LEVELS[1].theme, 'parking');
  assert.equal(LEVELS[1].layout, 'garage');
  assert.equal(map.garage.rooms.length, 4);
  assert.deepEqual(map.garage.carOrder, ['red', 'blue', 'green', 'yellow']);
  assert.deepEqual(
    map.specialProps.slice(0, 4).map((prop) => prop.type),
    ['carRed', 'carBlue', 'carGreen', 'carYellow'],
  );
  assert.ok(map.specialProps.some((prop) => prop.type === 'shelf'));
  assert.ok(map.specialProps.some((prop) => prop.type === 'desk'));
  assert.equal(map.sideDoors.filter((door) => door.kind === 'whiteRoom').length, 2);
  assert.equal(map.tasks.length, 2);
  assert.equal(map.tasks[0].type, 'elevator');
  assert.equal(map.tasks[0].puzzle.type, 'colorcopy');
  assert.equal(map.tasks[0].puzzle.sequence.length, 4);
  assert.equal(map.tasks[1].type, 'keyturn');
  assert.equal(map.tasks[1].puzzle, null);
  const keyRoom = map.garage.keyRoom;
  const keyRoomDoor = map.sideDoors.find((door) => door.id === 'keyroom-door');
  assert.ok(keyRoomDoor, 'the white key room must have a real door');
  assert.equal(keyRoomDoor.label, '白色钥匙房');
  assert.equal(map.grid[keyRoom.doorZ][keyRoom.doorX], 1, 'the key room starts sealed');
  assert.equal(map.tasks[1].cellX, keyRoom.taskCell.x);
  assert.equal(map.tasks[1].cellZ, keyRoom.taskCell.z);
  assert.equal(
    findPath(map.grid, 1, 1, keyRoom.taskCell.x, keyRoom.taskCell.z).length, 0,
    'the key-turn task is behind the closed door',
  );
  const openedKeyRoom = map.grid.map((row) => row.slice());
  openedKeyRoom[keyRoom.doorZ][keyRoom.doorX] = 0;
  assert.ok(
    findPath(openedKeyRoom, 1, 1, keyRoom.taskCell.x, keyRoom.taskCell.z).length > 0,
    'opening the key-room door reaches the key-turn task',
  );
  const keys = map.items.filter((item) => item.type === 'elevator_key');
  assert.equal(keys.length, 4);
  for (const room of map.garage.rooms) {
    assert.equal(keys.some((item) => item.cellX === room.key.x && item.cellZ === room.key.z), true);
    assert.ok(findPath(map.grid, 1, 1, room.key.x, room.key.z).length > 0, 'every side room is reachable on foot');
  }
  assert.equal(map.items.some((item) => item.type === 'keycard'), false);
  assert.equal(map.monsters.some((monster) => monster.type === 'skinstealer'), true);
  assert.equal(map.monsters.some((monster) => monster.type === 'hound'), false);
});

test('v1.23 every portal target exists and every arrival point is walkable', () => {
  const baseSeed = 0x51a7e + 20270101;
  for (let levelIndex = 0; levelIndex < LEVELS.length; levelIndex += 1) {
    const map = generateMap(baseSeed, levelIndex);
    if (LEVELS[levelIndex].layout === 'pipedreams') {
      assert.equal(map.portals.length, 0, 'straight Pipe Dreams has no seam portals');
      continue;
    }
    assert.ok(map.portals.length >= 2, `L${levelIndex} should expose its portal graph`);
    for (const portal of map.portals) {
      assert.equal(portal.hidden, true, `${portal.id} must remain invisible`);
      assert.equal(portal.seamless, true, `${portal.id} must be a seamless seam`);
      assert.ok(isWalkableWorld(map.grid, portal.x, portal.z, 0.2), `${portal.id} must stand on a floor cell`);
      assert.ok(
        isWalkableWorld(map.grid, portal.arriveX, portal.arriveZ, 0.42),
        `${portal.id} arrival must have clearance for a player`,
      );
      assert.ok(
        Math.hypot(portal.arriveX - portal.x, portal.arriveZ - portal.z) > portal.radius,
        `${portal.id} arrival must be outside its own trigger radius`,
      );
      if (portal.radius > 0.1) {
        assert.ok(portal.trigger, `${portal.id} should use a floor-filling trigger box`);
        assert.ok(
          portal.trigger.x1 - portal.trigger.x0 >= CELL && portal.trigger.z1 - portal.trigger.z0 >= CELL,
          `${portal.id} trigger must fill at least its whole floor cell`,
        );
        assert.equal(
          portalContains(portal, portal.arriveX, portal.arriveZ),
          false,
          `${portal.id} arrival must start outside its expanded trigger box`,
        );
      }
      if (portal.targetPortal) {
        const targetLevel = Number.isInteger(portal.targetLevel) ? portal.targetLevel : levelIndex;
        const targetMap = targetLevel === levelIndex ? map : generateMap(baseSeed, targetLevel);
        assert.ok(
          targetMap.portals.some((entry) => entry.id === portal.targetPortal),
          `${portal.id} points at missing portal ${portal.targetPortal} in L${targetLevel}`,
        );
      }
    }
  }
});

test('v1.44 loop seams are one-cell straight corridor triggers with an 8 m behind arrival', () => {
  for (const levelIndex of [6, 11, 24, 27]) {
    const map = generateMap(424242, levelIndex);
    const loopA = map.portals.find((entry) => entry.id === 'seam-loop-a');
    const loopB = map.portals.find((entry) => entry.id === 'seam-loop-b');
    assert.ok(loopA && loopB && Math.abs(loopA.yaw - loopB.yaw) < 1e-9, 'a loop pair must face the same way');
    for (const id of ['seam-loop-a', 'seam-loop-b']) {
      const portal = map.portals.find((entry) => entry.id === id);
      assert.ok(portal?.trigger, `${id} needs a trigger box on L${levelIndex}`);
      assert.equal(portal.trigger.x1 - portal.trigger.x0, CELL, 'trigger covers one corridor cell, not a corner');
      assert.equal(portal.trigger.z1 - portal.trigger.z0, CELL);
      assert.equal(portal.preserveHeading, true);
      assert.equal(portal.seamArrival, true);
      assert.ok(
        Math.abs(Math.hypot(portal.arriveX - portal.x, portal.arriveZ - portal.z) - CELL * 2) < 0.01,
        'arrival is two cells behind the trigger',
      );
      const cell = worldToCell(portal.x, portal.z, map.size);
      const dx = Math.round(Math.sin(portal.yaw));
      const dz = Math.round(Math.cos(portal.yaw));
      // Walls perpendicular to the travel axis: this is a slice of a straight
      // corridor, never a convex corner or a hole in a room.
      assert.equal(map.grid[cell.z + dx]?.[cell.x - dz], 1, `${id} lateral wall A`);
      assert.equal(map.grid[cell.z - dx]?.[cell.x + dz], 1, `${id} lateral wall B`);
      for (let step = 1; step <= 3; step += 1) {
        assert.equal(
          map.grid[cell.z + dz * step]?.[cell.x + dx * step], 0,
          `${id} needs three open cells on the arrival side`,
        );
      }
      for (let step = 1; step <= 2; step += 1) {
        assert.equal(
          map.grid[cell.z - dz * step]?.[cell.x - dx * step], 0,
          `${id} needs two open cells on the far side`,
        );
      }
      assert.equal(portalContains(portal, portal.x, portal.z), true);
      assert.equal(portalContains(portal, portal.arriveX, portal.arriveZ), false);
    }
  }
});

test('v1.52 Level 0 begins in an open yellow pillar hall from the desktop reference', () => {
  const map = generateMap(424242, 0);
  for (const [x, z] of [[2, 2], [6, 5], [10, 7], [3, 9], [9, 2]]) {
    assert.equal(map.grid[z][x], 0, `start hall floor (${x},${z}) should be open`);
  }
  for (const [x, z] of [[4, 4], [8, 4], [4, 8], [8, 8]]) {
    assert.equal(map.grid[z][x], 1, `start hall pillar (${x},${z}) should be solid`);
  }
  assert.ok(findPath(map.grid, 1, 1, 20, 1).length > 0, 'the ladder station stays reachable through the top corridor');
  assert.ok(findPath(map.grid, 1, 1, map.exit.cellX, map.exit.cellZ).length > map.size);
});

test('v1.24 every level has an invisible same-level loop pair for infinite corridors', () => {
  for (let levelIndex = 0; levelIndex < LEVELS.length; levelIndex += 1) {
    for (let seed = 1; seed <= 24; seed += 1) {
      const map = generateMap(seed * 7919, levelIndex);
      if (LEVELS[levelIndex].layout === 'pipedreams') {
        assert.equal(map.portals.length, 0, 'straight Pipe Dreams has no invented seam corridors');
        continue;
      }
      const loops = map.portals.filter((portal) => portal.kind === 'loop' && !Number.isInteger(portal.targetLevel));
      const mutual = loops.filter((portal) => loops.some((other) => other.id === portal.targetPortal));
      assert.ok(mutual.length >= 2, `L${levelIndex} seed ${seed} needs a mutual loop pair`);
      for (const portal of mutual) {
        assert.equal(portal.hidden, true);
        assert.equal(portal.seamless, true);
        assert.ok(portal.radius <= 1.0, 'hidden loops use a tight accidental-trigger radius');
        assert.ok(portal.trigger, `${portal.id} must expose its corridor trigger box`);
        assert.ok(
          Math.abs(Math.hypot(portal.arriveX - portal.x, portal.arriveZ - portal.z) - CELL * 2) < 0.01,
          'loop arrivals sit two cells behind the destination trigger',
        );
        assert.ok(
          Math.hypot(portal.x - portal.arriveX, portal.z - portal.arriveZ) > portal.radius,
          'arriving beside the opposite seam must not re-trigger it immediately',
        );
        const cell = worldToCell(portal.x, portal.z, map.size);
        const dx = Math.round(Math.sin(portal.yaw));
        const dz = Math.round(Math.cos(portal.yaw));
        assert.equal(map.grid[cell.z + dx]?.[cell.x - dz], 1, `${portal.id} must sit in a straight corridor`);
        assert.equal(map.grid[cell.z - dx]?.[cell.x + dz], 1, `${portal.id} must sit in a straight corridor`);
        for (let step = 1; step <= 3; step += 1) {
          assert.equal(
            map.grid[cell.z + dz * step]?.[cell.x + dx * step],
            0,
            `L${levelIndex} ${portal.id} needs three straight open cells after arrival`,
          );
        }
      }
    }
  }
});

test('v1.28 Level 0 embeds a physical Manila room and the liminal showcase without a Manila portal', () => {
  const levelZero = generateMap(424242, 0);
  assert.equal(levelZero.portals.filter((portal) => portal.kind === 'manila').length, 0);
  assert.equal(levelZero.portals.filter((portal) => portal.kind === 'red').length, 0);
  assert.ok(levelZero.redFall, 'the Red Room entry is a collapsing floor, not a door portal');
  const redMap = generateMap(424242, 14);
  const redArrival = redMap.portals.find((portal) => portal.id === 'red-arrival');
  assert.ok(redArrival, 'the red room must expose its target-only arrival seam');
  assert.equal(redArrival.hidden, true);

  const manilaRoom = levelZero.manilaRoom;
  assert.ok(manilaRoom, 'Level 0 must carry a physical Manila room');
  assert.equal(manilaRoom.x1 - manilaRoom.x0 + 1, 3);
  assert.equal(manilaRoom.z1 - manilaRoom.z0 + 1, 3);
  for (let z = 13; z <= 19; z += 1) {
    for (let x = 13; x <= 19; x += 1) {
      if (x >= 15 && x <= 17 && z >= 15 && z <= 17) {
        assert.equal(levelZero.grid[z][x], 0, 'the 3×3 Manila interior is walkable');
      } else if (z === 14 && x === 16) {
        assert.equal(levelZero.grid[z][x], 0, 'the north doorway is the only opening');
      } else if (x >= 14 && x <= 18 && z >= 14 && z <= 18) {
        assert.equal(levelZero.grid[z][x], 1, 'the Manila ring wall stays sealed');
      }
    }
  }
  assert.ok(findPath(levelZero.grid, 1, 1, 16, 16).length > 20, 'Manila is reached on foot from spawn');
  const safeItems = levelZero.items.filter((item) => item.cellX >= 15 && item.cellX <= 17 && item.cellZ >= 15 && item.cellZ <= 17);
  assert.deepEqual(
    safeItems.map((item) => item.type).sort(),
    ['almond', 'almond', 'bandage', 'battery', 'megfile'],
    'fixed safe-room supplies live inside the physical chamber',
  );
  assert.equal(safeItems.every((item) => item.container?.style === 'cabinet'), true);

  const liminal = levelZero.liminal;
  assert.ok(liminal);
  const liminalId = (id) => {
    const portal = levelZero.portals.find((entry) => entry.id === id);
    assert.ok(portal, `missing liminal portal ${id}`);
    return portal;
  };
  const gridWrong = liminalId('liminal-grid-wrong');
  assert.equal(gridWrong.kind, 'mirror');
  assert.equal(gridWrong.gravity, true);
  assert.equal(gridWrong.targetPortal, 'liminal-mirror-arrive');
  assert.equal(liminalId('liminal-mirror-arrive').radius, 0.05);
  const mirrorExit = liminalId('liminal-mirror-exit');
  assert.equal(mirrorExit.gravity, false);
  assert.equal(mirrorExit.targetPortal, 'liminal-loop-start');
  const loopStart = liminalId('liminal-loop-start');
  const loopEnd = liminalId('liminal-loop-end');
  assert.equal(loopStart.targetPortal, 'liminal-loop-end');
  assert.equal(loopEnd.targetPortal, 'liminal-loop-start');
  assert.equal(loopStart.preserveHeading, true);
  assert.equal(loopEnd.preserveHeading, true);
  assert.equal(liminalId('liminal-double-a').targetPortal, 'liminal-double-b');
  assert.equal(liminalId('liminal-double-b').targetPortal, 'liminal-double-a');
  assert.deepEqual(levelZero.specialProps.slice(0, 3).map((prop) => prop.type), ['portalGrid', 'portalPlane', 'portalPlane']);
  assert.ok(levelZero.specialProps.some((prop) => prop.type === 'shelf'), 'the white flashlight room has furniture');
  assert.ok(findPath(levelZero.grid, 1, 1, liminal.entry.x, liminal.entry.z).length > 20, 'the liminal entry hall is reached on foot');
  const liminalLoopCell = worldToCell(loopStart.x, loopStart.z, levelZero.size);
  assert.equal(findPath(levelZero.grid, 1, 1, liminalLoopCell.x, liminalLoopCell.z).length, 0, 'the fault corridor is portal-only');
  const mirrorCell = { x: liminal.mirror.x0 + 1, z: liminal.mirror.z0 + 1 };
  assert.equal(findPath(levelZero.grid, 1, 1, mirrorCell.x, mirrorCell.z).length, 0, 'the mirror room is portal-only');

  const manila = generateMap(424242, 21);
  assert.deepEqual(
    manila.portals.filter((portal) => portal.kind === 'return').map((portal) => portal.targetLevel),
    [0, 0, 0, 0],
  );
  const manilaItems = manila.items.filter((item) => ['ration', 'bread', 'cookie', 'canned_meat', 'canned_fish', 'canned_veg'].includes(item.type));
  assert.equal(manilaItems.length, 6, 'the safe-room pantry should hold all six foods');
  const megfiles = manila.items.filter((item) => item.type === 'megfile');
  assert.equal(megfiles.length, 2);
  assert.equal(new Set(megfiles.map((item) => item.docId)).size, 2);

  assert.equal(manila.portals.some((portal) => portal.targetLevel === 22), false, 'legacy Manila no longer links into The Hub');
});
