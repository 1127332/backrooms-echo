import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL, LEVELS, PLAYER } from '../shared/config.js';
import {
  cellToWorld,
  generateMap,
  hasLineOfSight,
  isWalkableWorld,
} from '../shared/mapgen.js';
import { resolveSpectatorCamera } from '../shared/spectator.js';

test('spectator camera never leaves walkable space, including next to outer walls', () => {
  const map = generateMap(0x5ec7a70, 0);
  const center = cellToWorld(1, 1, map.size);
  // Stand right against the west outer wall and look east: every third-person
  // offset behind the player would be inside the wall or outside the map.
  const target = {
    x: center.x - (CELL / 2 - PLAYER.RADIUS - 0.02),
    z: center.z,
    yaw: Math.PI / 2,
  };
  assert.equal(isWalkableWorld(map.grid, target.x, target.z, PLAYER.RADIUS * 0.75), true);
  const camera = resolveSpectatorCamera(map, target);
  assert.equal(camera.distance, 0, 'blocked third-person positions must fall back to the teammate');
  assert.equal(camera.x, target.x);
  assert.equal(camera.z, target.z);
  assert.ok(Math.abs(camera.x) < (map.size * CELL) / 2);
  assert.ok(isWalkableWorld(map.grid, camera.x, camera.z, PLAYER.RADIUS * 0.75));
  assert.equal(hasLineOfSight(map.grid, target.x, target.z, camera.x, camera.z), true);
});

test('spectator camera keeps a real third-person offset when the corridor behind is clear', () => {
  const map = generateMap(0x5ec7a70, 7);
  const target = map.escapeSpawn;
  const camera = resolveSpectatorCamera(map, { ...target, yaw: Math.PI / 2 });
  assert.equal(camera.distance, 2.9);
  assert.ok(Math.abs(camera.x - (target.x - 2.9)) < 1e-9);
  assert.ok(Math.abs(camera.z - target.z) < 1e-9);
  assert.equal(isWalkableWorld(map.grid, camera.x, camera.z, PLAYER.RADIUS * 0.75), true);
  assert.equal(hasLineOfSight(map.grid, target.x, target.z, camera.x, camera.z), true);
});

test('every explored map/yaw/target combination resolves to a wall-safe camera point', () => {
  for (const levelIndex of [0, 1, 2, 3, 6, 9, 10, 11, 12, 13]) {
    const map = generateMap(0xca3e2a + levelIndex, levelIndex);
    assert.ok(LEVELS[levelIndex]);
    const half = (map.size * CELL) / 2;
    const cells = [];
    for (let z = 1; z < map.size - 1; z += 2) {
      for (let x = 1; x < map.size - 1; x += 2) {
        if (map.grid[z][x] === 0) cells.push([x, z]);
      }
    }
    const stride = Math.max(1, Math.floor(cells.length / 36));
    for (let index = 0; index < cells.length; index += stride) {
      const [cx, cz] = cells[index];
      const pos = cellToWorld(cx, cz, map.size);
      for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.77]) {
        const camera = resolveSpectatorCamera(map, { x: pos.x, z: pos.z, yaw });
        assert.ok(camera.x > -half && camera.x < half, `L${levelIndex} camera x ${camera.x} left the map`);
        assert.ok(camera.z > -half && camera.z < half, `L${levelIndex} camera z ${camera.z} left the map`);
        assert.ok(
          isWalkableWorld(map.grid, camera.x, camera.z, PLAYER.RADIUS * 0.75),
          `L${levelIndex} camera at ${camera.x.toFixed(2)},${camera.z.toFixed(2)} is inside geometry`,
        );
        assert.ok(
          hasLineOfSight(map.grid, pos.x, pos.z, camera.x, camera.z),
          `L${levelIndex} camera is behind a wall from the spectated teammate`,
        );
      }
    }
  }
});
