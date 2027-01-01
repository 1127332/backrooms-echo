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
      assert.equal(map.grid[1][1], 0);
      assert.ok(isWalkableWorld(map.grid, map.start.x, map.start.z));
      assert.ok(isWalkableWorld(map.grid, map.exit.x, map.exit.z));
      const startCell = worldToCell(map.start.x, map.start.z, map.size);
      const exitCell = worldToCell(map.exit.x, map.exit.z, map.size);
      assert.equal(startCell.x, 1);
      assert.equal(startCell.z, 1);
      const exitPath = findPath(map.grid, 1, 1, exitCell.x, exitCell.z);
      assert.ok(exitPath.length > map.size, 'exit should be far from spawn');

      const count = (type) => map.items.filter((item) => item.type === type).length;
      assert.equal(count('fuse'), config.fuses);
      assert.equal(count('keycard'), config.keycard ? 1 : 0);
      assert.equal(count('almond'), config.almonds);
      assert.equal(count('battery'), config.batteries);
      assert.equal(count('bandage'), config.bandages ?? 1);
      assert.equal(count('sedative'), config.sedatives ?? 1);
      assert.equal(count('energy'), config.energies ?? 1);
      for (const definition of config.tasks ?? []) {
        assert.equal(map.tasks.filter((task) => task.type === definition.type).length, definition.count);
      }
      if (config.escapeRun || config.noEscape) {
        assert.equal(map.tasks.length, 0);
      } else {
        assert.equal(map.tasks.length, 1);
        assert.equal(map.tasks[0].puzzle.type, config.puzzle);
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
      for (const item of map.items) {
        assert.ok(isWalkableWorld(map.grid, item.x, item.z), 'item should sit on walkable floor');
        assert.ok(findPath(map.grid, 1, 1, item.cellX, item.cellZ).length > 0, 'item should be reachable');
      }
      assert.equal(new Set(map.tasks.map((task) => task.id)).size, map.tasks.length);
      for (const task of map.tasks) {
        assert.ok(isWalkableWorld(map.grid, task.x, task.z), 'task should sit on walkable floor');
        assert.ok(findPath(map.grid, 1, 1, task.cellX, task.cellZ).length > 0, 'task should be reachable');
      }
      for (const monster of map.monsters) {
        assert.ok(isWalkableWorld(map.grid, monster.x, monster.z), 'monster should spawn on walkable floor');
        const cell = worldToCell(monster.x, monster.z, map.size);
        assert.ok(findPath(map.grid, 1, 1, cell.x, cell.z).length > 0, 'monster should be reachable');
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
