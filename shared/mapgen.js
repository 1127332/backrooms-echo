import { CELL, LEVELS, PLAYER, TASK_INFO, levelSeed } from './config.js';
import { createPuzzle } from './puzzles.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(value) {
  const text = String(value ?? '');
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function randomSeed() {
  if (globalThis.crypto?.getRandomValues) {
    return globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

export function cellToWorld(cx, cz, size) {
  return {
    x: (cx + 0.5 - size / 2) * CELL,
    z: (cz + 0.5 - size / 2) * CELL,
  };
}

export function worldToCell(x, z, size) {
  return {
    x: Math.floor(x / CELL + size / 2),
    z: Math.floor(z / CELL + size / 2),
  };
}

export function isWallAt(grid, cx, cz) {
  if (!grid[cz] || cx < 0 || cx >= grid[0].length) return true;
  return grid[cz][cx] !== 0;
}

export function isWalkableWorld(grid, x, z, radius = 0) {
  const size = grid.length;
  const half = (size * CELL) / 2;
  if (x < -half + radius || x > half - radius || z < -half + radius || z > half - radius) return false;
  if (radius <= 0) {
    const cell = worldToCell(x, z, size);
    return !isWallAt(grid, cell.x, cell.z);
  }
  const samples = [
    [x - radius, z - radius],
    [x + radius, z - radius],
    [x - radius, z + radius],
    [x + radius, z + radius],
    [x, z],
  ];
  for (const [sx, sz] of samples) {
    const cell = worldToCell(sx, sz, size);
    if (isWallAt(grid, cell.x, cell.z)) return false;
  }
  return true;
}

export function hasLineOfSight(grid, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.001) return true;
  const steps = Math.max(1, Math.ceil(distance / 0.22));
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const cell = worldToCell(ax + dx * t, az + dz * t, grid.length);
    if (isWallAt(grid, cell.x, cell.z)) return false;
  }
  return true;
}

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function degree(grid, x, z) {
  let count = 0;
  for (const [dx, dz] of DIRS) {
    if (!isWallAt(grid, x + dx, z + dz)) count += 1;
  }
  return count;
}

function carveMaze(size, rand) {
  const grid = Array.from({ length: size }, () => Array(size).fill(1));
  grid[1][1] = 0;
  const stack = [[1, 1]];
  const visited = new Set(['1,1']);
  const shuffled = (arr) => {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  while (stack.length) {
    const [x, z] = stack[stack.length - 1];
    const options = shuffled(DIRS)
      .map(([dx, dz]) => [x + dx * 2, z + dz * 2, dx, dz])
      .filter(([nx, nz]) => nx > 0 && nz > 0 && nx < size - 1 && nz < size - 1 && !visited.has(`${nx},${nz}`));
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [nx, nz, dx, dz] = options[0];
    grid[z + dz][x + dx] = 0;
    grid[nz][nx] = 0;
    visited.add(`${nx},${nz}`);
    stack.push([nx, nz]);
  }
  // Punch extra loops into the maze so chases have flanking routes and fewer dead ends.
  for (let z = 1; z < size - 1; z += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      if (grid[z][x] !== 1) continue;
      const horizontal = grid[z][x - 1] === 0 && grid[z][x + 1] === 0;
      const vertical = grid[z - 1][x] === 0 && grid[z + 1][x] === 0;
      if ((horizontal || vertical) && rand() < 0.19) grid[z][x] = 0;
    }
  }
  return grid;
}

function bfsDistances(grid, startX, startZ) {
  const size = grid.length;
  const dist = Array.from({ length: size }, () => Array(size).fill(-1));
  dist[startZ][startX] = 0;
  const queue = [[startX, startZ]];
  let head = 0;
  while (head < queue.length) {
    const [x, z] = queue[head++];
    for (const [dx, dz] of DIRS) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
      if (grid[nz][nx] !== 0 || dist[nz][nx] !== -1) continue;
      dist[nz][nx] = dist[z][x] + 1;
      queue.push([nx, nz]);
    }
  }
  return dist;
}

// ---------------------------------------------------------------------------
// v1.12.2 theme-specific floor plans. The original generator had two shapes
// (a carved maze and one open lawn); levels 9–13 now each get a genuinely
// different topology instead of all calling carveMaze().
// ---------------------------------------------------------------------------

function walledGrid(size) {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 1));
}

function clearRect(grid, x, z, width, height) {
  const size = grid.length;
  for (let cz = Math.max(1, z); cz < Math.min(size - 1, z + height); cz += 1) {
    for (let cx = Math.max(1, x); cx < Math.min(size - 1, x + width); cx += 1) grid[cz][cx] = 0;
  }
}

// v1.27: a seam trigger covers the floor geometry of its corner, not just a
// small circle at one cell centre. A convex corner (two perpendicular walls)
// owns the 2×2-cell quadrant between those walls; a dead end / ordinary cell
// uses its whole 4×4 m cell. This also gives the debug overlay a real box that
// visibly fills the entire corner.
function seamTriggerBox(grid, size, cellX, cellZ) {
  const pos = cellToWorld(cellX, cellZ, size);
  const half = CELL / 2;
  const openDirs = DIRS.filter(([dx, dz]) => !isWallAt(grid, cellX + dx, cellZ + dz));
  let minX = pos.x;
  let maxX = pos.x;
  let minZ = pos.z;
  let maxZ = pos.z;
  if (openDirs.length === 2
    && openDirs[0][0] * openDirs[1][0] + openDirs[0][1] * openDirs[1][1] === 0) {
    for (const [sx, sz] of [[0, 0], openDirs[0], openDirs[1], [openDirs[0][0] + openDirs[1][0], openDirs[0][1] + openDirs[1][1]]]) {
      const cx = pos.x + sx * CELL;
      const cz = pos.z + sz * CELL;
      minX = Math.min(minX, cx);
      maxX = Math.max(maxX, cx);
      minZ = Math.min(minZ, cz);
      maxZ = Math.max(maxZ, cz);
    }
  }
  return { x0: minX - half, z0: minZ - half, x1: maxX + half, z1: maxZ + half };
}

function triggerExitDistance(trigger, pos, ix, iz) {
  let exit = Infinity;
  if (ix > 0) exit = Math.min(exit, (trigger.x1 - pos.x) / ix);
  else if (ix < 0) exit = Math.min(exit, (trigger.x0 - pos.x) / ix);
  if (iz > 0) exit = Math.min(exit, (trigger.z1 - pos.z) / iz);
  else if (iz < 0) exit = Math.min(exit, (trigger.z0 - pos.z) / iz);
  return Number.isFinite(exit) ? Math.max(0, exit) : 0;
}

// v1.23 · spatial portals. Every portal stores an explicit arrival point for
// the player *using* it. A target portal only identifies the destination; the
// arrival coordinates belong to the target portal, so cross-level and
// same-level travel share one traversal rule.
function addPortal(list, id, kind, cellX, cellZ, size, inward, options = {}) {
  const length = Math.hypot(inward.x, inward.z) || 1;
  const ix = inward.x / length;
  const iz = inward.z / length;
  const pos = cellToWorld(cellX, cellZ, size);
  const trigger = options.trigger ?? null;
  // Seam trigger boxes reach up to two cells inward. Their fixed arrival must
  // start beyond the far edge of the box (plus body clearance), otherwise a
  // player standing still after arrival would be pulled through again.
  const triggerReach = trigger ? triggerExitDistance(trigger, pos, ix, iz) : 0;
  const arriveDistance = options.arriveDistance ?? (trigger ? triggerReach + PLAYER.RADIUS + 0.45 : 1.9);
  list.push({
    id,
    kind,
    cellX,
    cellZ,
    x: pos.x,
    z: pos.z,
    yaw: Math.atan2(ix, iz),
    radius: options.radius ?? 0.95,
    arriveX: pos.x + ix * arriveDistance,
    arriveZ: pos.z + iz * arriveDistance,
    arriveYaw: options.arriveYaw ?? Math.atan2(ix, iz),
    targetLevel: 'targetLevel' in options ? options.targetLevel : null,
    targetPortal: options.targetPortal ?? null,
    gravity: typeof options.gravity === 'boolean' ? options.gravity : null,
    glitch: Boolean(options.glitch),
    oneWay: Boolean(options.oneWay),
    label: options.label ?? '沉浸式传送门',
    // v1.24: seams are invisible. They are never drawn; crossing one is
    // intentionally indistinguishable from walking around a corner.
    hidden: true,
    seamless: true,
    trigger,
    preserveHeading: Boolean(options.preserveHeading),
    // Generated/liminal loop pairs keep their arrival two cells behind the
    // target trigger. upgradePortalTriggers() must not pull that arrival back
    // to the cell edge, otherwise sprinting players leave the box before the
    // 1.35 s portal cooldown ends and the loop stops being infinite.
    seamArrival: Boolean(options.seamArrival),
  });
}

// Upgrade every real (non target-anchor) portal to a floor-filling trigger.
// This is done after the layout and its loop seams exist, so designed doors,
// gallery loops and generated seam pairs all share the same geometry.
function upgradePortalTriggers(portals, grid, size) {
  for (const portal of portals) {
    if (portal.radius <= 0.1) continue;
    if (!portal.targetPortal && !Number.isInteger(portal.targetLevel)) continue;
    if (!portal.trigger) portal.trigger = seamTriggerBox(grid, size, portal.cellX, portal.cellZ);
    if (portal.seamArrival) continue;
    const ix = Math.sin(portal.yaw);
    const iz = Math.cos(portal.yaw);
    const reach = triggerExitDistance(portal.trigger, portal, ix, iz);
    const distance = reach + PLAYER.RADIUS + 0.45;
    portal.arriveX = portal.x + ix * distance;
    portal.arriveZ = portal.z + iz * distance;
  }
}

// v1.28 · LEVEL 0 built-in set pieces from the reference video:
// - a real, physical Manila safe room carved into the Level 0 maze (no portal);
// - the 2:01–3:00 “liminal corridor” annex: wooden portal lattice -> gravity-
//   flipped mirror room -> self-looping fault corridor -> double-sided portal.
function carveLobby0Extras(grid, size) {
  const portals = [];
  const reserved = new Set();
  const mark = (x0, z0, w, h) => {
    for (let z = z0; z < z0 + h; z += 1) {
      for (let x = x0; x < x0 + w; x += 1) reserved.add(`${x},${z}`);
    }
  };

  // v1.52 — the desktop L0 reference starts in a broad yellow pillar hall,
  // not a tight maze. Open a 12×10 start hall and add four real column cells;
  // the east corridor, Manila branch, liminal branch and maze wings remain.
  clearRect(grid, 1, 1, 12, 10);
  for (const [px, pz] of [[4, 4], [8, 4], [4, 8], [8, 8]]) grid[pz][px] = 1;

  // v1.64 — the real balance-beam room from the Level 0 reference. A corridor
  // south of the pillar hall leads into a 9×9 room; most of the room is a
  // visual pit, and the only beam is x=7 from z=20 to z=28. Room updates treat
  // stepping off the beam as a fall, so this is a room crossing, not a modal.
  for (let z = 19; z <= 29; z += 1) {
    for (let x = 2; x <= 12; x += 1) grid[z][x] = 1;
  }
  clearRect(grid, 3, 20, 9, 9);
  clearRect(grid, 7, 11, 1, 9);
  mark(2, 19, 11, 11);
  mark(7, 11, 1, 9);
  const beamCells = [];
  for (let z = 20; z <= 28; z += 1) {
    for (let x = 3; x <= 11; x += 1) {
      // v1.64 — the reference balance room is a lattice of beams with square
      // holes, not a single strip. Beams occupy every other row/column; the
      // cells where both offsets are odd are open pits.
      const h = (z - 20) % 2 === 0;
      const v = (x - 3) % 2 === 0;
      if (h || v) beamCells.push({ x, z, h, v });
    }
  }
  const balanceRoom = {
    x0: 3, z0: 20, x1: 11, z1: 28,
    beamX: 7, entryZ: 19, goalZ: 28,
    startCell: { x: 7, z: 19 },
    beamCells,
  };

  // v1.70 — the official Level 0 pitfalls drop a failed walker into the
  // "second layer": an open yellow section below the beams with a staircase
  // back up beside the vent. The engine is single-storey, so carve that lower
  // landing as a separate sealed 8×9 room at the same elevation. Room teleports
  // the player here after a fall and returns them to the far side at its stair
  // cell. It is never reachable from the upper maze except through that fall.
  for (let z = 19; z <= 29; z += 1) {
    for (let x = 12; x <= 21; x += 1) grid[z][x] = 1;
  }
  clearRect(grid, 13, 20, 8, 9);
  mark(12, 19, 10, 11);
  balanceRoom.lower = {
    id: 'pitLower', x0: 13, z0: 20, x1: 20, z1: 28,
    start: { x: 14, z: 27 },
    exit: { x: 19, z: 20 },
    arriveYaw: Math.PI / 2,
    // v1.75 — the reference lower section paints arrows toward the stairs.
    arrows: [
      { x: 14, z: 25, dx: 0, dz: -1 },
      { x: 14, z: 23, dx: 0, dz: -1 },
      { x: 14, z: 21, dx: 1, dz: 0 },
      { x: 16, z: 21, dx: 1, dz: 0 },
      { x: 18, z: 21, dx: 1, dz: 0 },
      { x: 19, z: 22, dx: 0, dz: -1 },
      { x: 19, z: 21, dx: 0, dz: -1 },
    ],
  };

  // v1.66 — white flashlight room east of the pillar hall. Reached by a short
  // corridor from the hall; has its own white shell and a wall cabinet holding
  // the Level 0 flashlight. Kept away from the Manila (x=16) and liminal
  // (x=24) corridors.
  for (let z = 4; z <= 12; z += 1) {
    for (let x = 17; x <= 23; x += 1) grid[z][x] = 1;
  }
  clearRect(grid, 18, 5, 5, 7);
  clearRect(grid, 13, 7, 5, 1);
  mark(17, 4, 7, 9);
  mark(13, 7, 5, 1);
  const flashlightRoom = {
    id: 'flashlightRoom', x0: 18, z0: 5, x1: 22, z1: 11,
    entryCell: { x: 17, z: 7 }, openings: { west: [7] },
  };
  const flashlightProps = [
    ['shelf', 18, 5, 0, 2.0],
    ['shelf', 22, 10, 0, 2.0],
    ['desk', 21, 9, Math.PI / 2, 0.9],
    ['bookStack', 20, 7, 0, 0.5],
  ].map(([type, x, z, yaw, worldH]) => {
    const pos = cellToWorld(x, z, size);
    return { type, x: pos.x, z: pos.z, yaw, worldH, widthScale: 1 };
  });

  // Main top corridor from the spawn cell to both new Level 0 discoveries.
  clearRect(grid, 1, 1, 24, 1);
  // Manila is a small 3×3-cell room with a wall ring and one north doorway.
  clearRect(grid, 16, 1, 1, 14);
  clearRect(grid, 15, 15, 3, 3);
  for (let z = 14; z <= 18; z += 1) {
    for (let x = 14; x <= 18; x += 1) grid[z][x] = 1;
  }
  for (let z = 15; z <= 17; z += 1) {
    for (let x = 15; x <= 17; x += 1) grid[z][x] = 0;
  }
  grid[14][16] = 0;
  mark(14, 14, 5, 5);
  mark(16, 1, 1, 14);

  // Liminal entry hall (6×6), reached from the top corridor at x=24.
  clearRect(grid, 24, 1, 1, 22);
  clearRect(grid, 22, 22, 6, 6);
  // Gravity-flipped mirror room, only reachable through the wrong lattice.
  clearRect(grid, 30, 22, 4, 6);
  // A one-cell-wide fault corridor whose two ends form a same-level loop.
  clearRect(grid, 22, 31, 6, 1);
  // One north-facing alcove on the loop corridor holds the double-sided plane.
  grid[30][26] = 0;
  // The dark chamber on the other face of the double-sided portal.
  clearRect(grid, 30, 30, 4, 4);
  // Seal the portal-only rooms from the surrounding randomized maze.
  for (let z = 22; z <= 27; z += 1) {
    grid[z][29] = 1;
  }
  for (let x = 30; x <= 33; x += 1) {
    grid[21][x] = 1;
    grid[28][x] = 1;
    grid[29][x] = 1;
  }
  for (let z = 30; z <= 33; z += 1) grid[z][29] = 1;
  for (let z = 30; z <= 32; z += 1) {
    grid[z][21] = 1;
    grid[z][28] = 1;
  }
  for (let x = 22; x <= 27; x += 1) {
    grid[30][x] = 1;
    grid[32][x] = 1;
  }
  // Re-open only the one north-facing double-sided alcove on the loop lane.
  grid[30][26] = 0;
  grid[30][25] = 1;
  grid[30][27] = 1;
  grid[29][26] = 1;
  mark(1, 1, 24, 1);
  mark(24, 1, 1, 22);
  mark(22, 22, 6, 6);
  mark(30, 22, 4, 6);
  mark(22, 31, 6, 1);
  mark(26, 30, 1, 1);
  mark(30, 30, 4, 4);

  // Wooden lattice -> upside-down mirror room. The source portal flips gravity.
  addPortal(portals, 'liminal-grid-wrong', 'mirror', 27, 24, size, { x: -1, z: 0 }, {
    targetPortal: 'liminal-mirror-arrive',
    gravity: true,
    label: '不对劲的木格',
  });
  addPortal(portals, 'liminal-mirror-arrive', 'return', 31, 24, size, { x: 1, z: 0 }, {
    targetPortal: null,
    radius: 0.05,
    arriveDistance: 2.1,
    arriveYaw: Math.PI / 2,
    label: '倒立镜像房入口',
  });
  addPortal(portals, 'liminal-mirror-exit', 'mirror', 32, 27, size, { x: 0, z: -1 }, {
    targetPortal: 'liminal-loop-start',
    gravity: false,
    label: '镜像房出口',
  });
  addPortal(portals, 'liminal-loop-start', 'loop', 22, 31, size, { x: 1, z: 0 }, {
    targetPortal: 'liminal-loop-end',
    preserveHeading: true,
    arriveDistance: SEAM_ARRIVE_DISTANCE,
    seamArrival: true,
    label: '故障长廊西端',
  });
  addPortal(portals, 'liminal-loop-end', 'loop', 27, 31, size, { x: -1, z: 0 }, {
    targetPortal: 'liminal-loop-start',
    preserveHeading: true,
    arriveDistance: SEAM_ARRIVE_DISTANCE,
    seamArrival: true,
    label: '故障长廊东端',
  });
  addPortal(portals, 'liminal-double-a', 'mirror', 26, 30, size, { x: 0, z: 1 }, {
    targetPortal: 'liminal-double-b',
    label: '双面传送门正面',
  });
  addPortal(portals, 'liminal-double-b', 'mirror', 31, 31, size, { x: 1, z: 0 }, {
    targetPortal: 'liminal-double-a',
    arriveYaw: -Math.PI / 2,
    label: '双面传送门背面',
  });
  // Legacy dev-only Level 0.2 retains its return doors, but they now arrive
  // inside the physical Level 0 Manila room. Level 0 itself has no outbound
  // portal to 0.2, so normal play can only walk into the chamber.
  addPortal(portals, 'l0-manila-arrive', 'return', 16, 16, size, { x: 0, z: 1 }, {
    targetPortal: null,
    radius: 0.05,
    arriveDistance: 0.75,
    arriveYaw: Math.PI / 2,
    label: '马尼拉房间',
  });

  const lattice = cellToWorld(27, 24, size);
  const plane = cellToWorld(26, 30, size);
  const planeBack = cellToWorld(31, 31, size);
  return {
    portals,
    reserved,
    balanceRoom,
    flashlightRoom,
    manilaRoom: { x0: 15, z0: 15, x1: 17, z1: 17, doorX: 16, doorZ: 14 },
    specialProps: [
      { type: 'portalGrid', x: lattice.x + CELL / 2, z: lattice.z, yaw: -Math.PI / 2, worldH: 2.9, widthScale: 1 },
      { type: 'portalPlane', x: plane.x, z: plane.z - 1.35, yaw: 0, worldH: 2.35, widthScale: 1 },
      { type: 'portalPlane', x: planeBack.x, z: planeBack.z, yaw: Math.PI / 2, worldH: 2.35, widthScale: 1 },
      ...flashlightProps,
    ],
    liminal: {
      entry: { x: 24, z: 22 },
      lattice: { x: 27, z: 24 },
      mirror: { x0: 30, z0: 22, x1: 33, z1: 27 },
      loop: { x0: 22, z0: 31, x1: 27, z1: 31 },
      voidRoom: { x0: 30, z0: 30, x1: 33, z1: 33 },
    },
  };
}

function carveDoorApproach(grid, fromX, fromZ, toX, toZ) {
  // An L-shaped one-cell corridor keeps the Level 0 door clearings reachable
  // by walking after a return portal, instead of turning them into isolated
  // 3x3 pockets in the maze.
  const x0 = Math.min(fromX, toX);
  const x1 = Math.max(fromX, toX);
  for (let x = x0; x <= x1; x += 1) grid[fromZ][x] = 0;
  const z0 = Math.min(fromZ, toZ);
  const z1 = Math.max(fromZ, toZ);
  for (let z = z0; z <= z1; z += 1) grid[z][toX] = 0;
}

// v1.24 · find two opposite-facing dead-end/corner cells whose corridors
// continue inward for at least two cells. Pairing opposite directions means a
// player who walks into one corner keeps the same heading after the seam and
// keeps walking down the other corridor without a visible turn or pop.
const SEAM_ARRIVE_DISTANCE = CELL * 2; // arrival sits 8 m / two cells behind the target trigger
const SEAM_TUBE_LENGTH = 7; // interior cells of an inserted straight corridor

// v1.44 — invisible infinite-corridor seams.
// A seam is only believable when it is crossed inside a straight corridor:
// walls on both sides, open cells for at least two cells on either side, and a
// destination that continues in the same heading. Each portal's `inward` is
// the direction the player faces after arriving; arrival is placed two cells
// behind the trigger, so the 1.35 s portal cooldown expires while the player
// still crosses the trigger box at sprint speed (5.8 m/s). The old 0.87 m
// placement let fast players leave the box before the cooldown ended, which
// turned the loop into a one-off hop. Both seams of a pair share one inward vector.
function findGenericSeamPair(grid, size, existingPortals, config, exitCell = null) {
  const portalCells = existingPortals.map((portal) => ({
    x: Math.floor(portal.x / CELL + size / 2),
    z: Math.floor(portal.z / CELL + size / 2),
  }));
  const nearExisting = (x, z, margin) =>
    portalCells.some((portal) => Math.max(Math.abs(portal.x - x), Math.abs(portal.z - z)) <= margin);
  const mid = Math.floor(size / 2);
  const spawnDist = bfsDistances(grid, 1, 1);
  const exitDist = exitCell ? bfsDistances(grid, exitCell.x, exitCell.z) : null;
  const shortest = exitCell ? (spawnDist[exitCell.z]?.[exitCell.x] ?? Infinity) : Infinity;
  const onShortestRoute = (x, z) => {
    if (!exitCell || !exitDist) return false;
    const fromSpawn = spawnDist[z]?.[x] ?? -1;
    const toExit = exitDist[z]?.[x] ?? -1;
    return fromSpawn >= 0 && toExit >= 0 && fromSpawn + toExit === shortest;
  };
  const eligible = (x, z) => {
    if (x === 1 && z === 1) return false;
    if (Math.abs(x - 1) + Math.abs(z - 1) < Math.max(7, Math.floor(size * 0.16))) return false;
    if (nearExisting(x, z, 2)) return false;
    if (config.escapeRun && Math.abs(z - mid) < 1) return false;
    if (exitCell && Math.abs(x - exitCell.x) + Math.abs(z - exitCell.z) <= 5) return false;
    if (onShortestRoute(x, z)) return false;
    return true;
  };
  const candidates = [];
  for (let z = 2; z < size - 2; z += 1) {
    for (let x = 2; x < size - 2; x += 1) {
      if (grid[z][x] !== 0 || !eligible(x, z)) continue;
      for (const [dx, dz] of DIRS) {
        // From the trigger through the arrival point (inward +3) the corridor
        // must be fully straight and closed on both sides. This rejects room
        // interiors, doorways and corridor junctions as seam sites. On the
        // outward side only the center lane has to stay open: side niches or
        // maze loop openings there are fine, the player still walks straight.
        let blocked = false;
        // Trigger + two inward cells must be a closed one-cell corridor (this
        // rejects room interiors and doorways). The third inward cell is only
        // the clearance point for arrival; the center must be open there.
        for (let step = 0; step <= 2; step += 1) {
          const cx = x + dx * step;
          const cz = z + dz * step;
          if (isWallAt(grid, cx, cz)
            || !isWallAt(grid, cx - dz, cz + dx)
            || !isWallAt(grid, cx + dz, cz - dx)) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;
        if (isWallAt(grid, x + dx * 3, z + dz * 3)) continue;
        for (let step = 1; step <= 2; step += 1) {
          if (isWallAt(grid, x - dx * step, z - dz * step)) { blocked = true; break; }
        }
        if (blocked) continue;
        const pos = cellToWorld(x, z, size);
        const ax = pos.x + dx * SEAM_ARRIVE_DISTANCE;
        const az = pos.z + dz * SEAM_ARRIVE_DISTANCE;
        if (!isWalkableWorld(grid, ax, az, PLAYER.RADIUS + 0.05)) continue;
        candidates.push({ x, z, dx, dz });
      }
    }
  }
  let best = null;
  for (let i = 0; i < candidates.length; i += 1) {
    for (let j = i + 1; j < candidates.length; j += 1) {
      const a = candidates[i];
      const b = candidates[j];
      // Both seams share the same inward vector. Arrival sits two cells behind
      // each trigger along that inward vector, so the preserved walking
      // direction (opposite the inward vector) always leads to the next
      // trigger: A.arrive -> B.trigger -> B.arrive -> A.trigger -> forever.
      // Opposite vectors would make the player leave the second arrival zone
      // with no trigger ahead after only two hops.
      if (a.dx !== b.dx || a.dz !== b.dz) continue;
      const distance = Math.hypot(a.x - b.x, a.z - b.z);
      if (distance < size * 0.35) continue;
      if (!best || distance > best.score) best = { a, b, score: distance };
    }
  }
  return best ? [best.a, best.b] : null;
}

// v1.44 — many "open hall" layouts have no straight one-cell corridors at all
// (Level 1 garage, Level 5 open hall, The Hub, Tower Hotel, The End, Level 94
// courtyard, parking, party hall ...). Rather than fall back to corner seams,
// insert two real straight corridors and let the normal seam finder pair them:
//   1. a free-standing 7×3 corridor tube inside a wide open room;
//   2. if the map has no wide room, carve a straight dead-end spur into a thick
//      wall mass (2-cell-wide concourses: Pipe Dreams, Airport, Cinema, Ward).
// Both are validated so the exit, every reachable portal and every fixed
// task/container cell stay reachable. Reserved cells are kept free of random
// tasks, items and monsters later in generation.
function ensureGenericSeamCorridors({ grid, size, rand, config, portals, exitCell, forbidden }) {
  if (config.escapeRun) return new Set();
  const exitWorld = cellToWorld(exitCell.x, exitCell.z, size);
  const existing = [...portals, { x: exitWorld.x, z: exitWorld.z }];
  const hasPair = () => Boolean(findGenericSeamPair(grid, size, existing, config, exitCell));
  const before = bfsDistances(grid, 1, 1);
  const mustReach = new Map();
  const addMust = (x, z) => {
    if (before[z]?.[x] >= 0) mustReach.set(`${x},${z}`, { x, z });
  };
  addMust(exitCell.x, exitCell.z);
  for (const portal of portals) addMust(portal.cellX, portal.cellZ);
  for (const key of forbidden) {
    const [x, z] = key.split(',').map(Number);
    addMust(x, z);
  }
  const reachableAfter = () => {
    const dist = bfsDistances(grid, 1, 1);
    for (const cell of mustReach.values()) {
      if (dist[cell.z]?.[cell.x] < 0) return false;
    }
    return true;
  };
  const inFloor = (x, z) => x >= 1 && z >= 1 && x <= size - 2 && z <= size - 2;
  const L = SEAM_TUBE_LENGTH;

  const makeTube = (x0, z0, horizontal) => {
    const interior = [];
    const walls = [];
    for (let k = 0; k < L; k += 1) {
      const x = horizontal ? x0 + k : x0;
      const z = horizontal ? z0 : z0 + k;
      if (!inFloor(x, z) || grid[z][x] !== 0 || forbidden.has(`${x},${z}`)) return null;
      interior.push([x, z]);
      for (const [px, pz] of horizontal ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]]) {
        const sx = x + px;
        const sz = z + pz;
        if (!inFloor(sx, sz) || grid[sz][sx] !== 0 || forbidden.has(`${sx},${sz}`)) return null;
        walls.push([sx, sz]);
      }
    }
    const cells = interior.concat(walls);
    return {
      axis: horizontal ? 'h' : 'v',
      reserved: new Set(interior.map(([x, z]) => `${x},${z}`)),
      cx: x0 + (horizontal ? (L - 1) / 2 : 0),
      cz: z0 + (horizontal ? 0 : (L - 1) / 2),
      minX: Math.min(...cells.map(([x]) => x)),
      maxX: Math.max(...cells.map(([x]) => x)),
      minZ: Math.min(...cells.map(([, z]) => z)),
      maxZ: Math.max(...cells.map(([, z]) => z)),
      apply() { for (const [x, z] of walls) grid[z][x] = 1; },
      revert() { for (const [x, z] of walls) grid[z][x] = 0; },
    };
  };

  const makeSpur = (x0, z0, horizontal, sign) => {
    const carved = [];
    const dx = horizontal ? sign : 0;
    const dz = horizontal ? 0 : sign;
    if (!inFloor(x0, z0) || grid[z0][x0] !== 0 || forbidden.has(`${x0},${z0}`)) return null;
    for (let k = 1; k <= L; k += 1) {
      const x = x0 + dx * k;
      const z = z0 + dz * k;
      if (!inFloor(x, z) || grid[z][x] !== 1 || forbidden.has(`${x},${z}`)) return null;
      for (const [px, pz] of horizontal ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]]) {
        if (!inFloor(x + px, z + pz) || grid[z + pz][x + px] !== 1) return null;
      }
      carved.push([x, z]);
    }
    return {
      axis: horizontal ? 'h' : 'v',
      reserved: new Set(carved.map(([x, z]) => `${x},${z}`)),
      cx: x0 + dx * (L + 1) / 2,
      cz: z0 + dz * (L + 1) / 2,
      minX: Math.min(x0, ...carved.map(([x]) => x)),
      maxX: Math.max(x0, ...carved.map(([x]) => x)),
      minZ: Math.min(z0, ...carved.map(([, z]) => z)),
      maxZ: Math.max(z0, ...carved.map(([, z]) => z)),
      apply() { for (const [x, z] of carved) grid[z][x] = 0; },
      revert() { for (const [x, z] of carved) grid[z][x] = 1; },
    };
  };

  const farApart = (a, b) => {
    if (a.axis !== b.axis) return false;
    if (Math.hypot(a.cx - b.cx, a.cz - b.cz) < size * 0.35) return false;
    const gap = 2;
    return a.maxX + gap < b.minX || b.maxX + gap < a.minX
      || a.maxZ + gap < b.minZ || b.maxZ + gap < a.minZ;
  };

  const tryMethod = (candidates, limit, label = '') => {
    candidates.sort((a, b) => b.score - a.score);
    let attempts = 0;
    for (let i = 0; i < candidates.length; i += 1) {
      const a = candidates[i];
      // The top-scoring corridor can be unusable (e.g. it sits on the shortest
      // spawn->exit route or inside the exit exclusion radius). Do not let it
      // consume the whole attempt budget: try a few partners, then move on.
      let baseAttempts = 0;
      for (let j = i + 1; j < candidates.length; j += 1) {
        const b = candidates[j];
        if (!farApart(a, b)) continue;
        if (baseAttempts >= 10) break;
        attempts += 1;
        baseAttempts += 1;
        if (attempts > limit) return null;
        a.apply();
        b.apply();
        if (reachableAfter() && hasPair()) return new Set([...a.reserved, ...b.reserved]);
        a.revert();
        b.revert();
      }
    }
    return null;
  };

  const scored = (list, cx, cz) => Math.min(
    Math.hypot(cx - 1, cz - 1),
    Math.hypot(cx - exitCell.x, cz - exitCell.z),
  ) + rand() * 3;

  // Wall spurs only add floor and never delete an authored aisle, room wall or
  // decorative floor cell, so they are always tried before free-standing tubes.
  // Open halls without a thick wall mass fall through to corridor tubes.
  const makeTubes = () => {
    const tubes = [];
    for (const horizontal of [true, false]) {
      for (let z = 1; z < size - 1; z += 1) {
        for (let x = 1; x < size - 1; x += 1) {
          const tube = makeTube(x, z, horizontal);
          if (!tube) continue;
          tube.score = scored(tube, tube.cx, tube.cz);
          tubes.push(tube);
        }
      }
    }
    return tubes;
  };
  const makeSpurs = () => {
    const spurs = [];
    for (const horizontal of [true, false]) {
      for (const sign of [1, -1]) {
        for (let z = 1; z < size - 1; z += 1) {
          for (let x = 1; x < size - 1; x += 1) {
            const spur = makeSpur(x, z, horizontal, sign);
            if (!spur) continue;
            spur.score = scored(spur, spur.cx, spur.cz);
            spurs.push(spur);
          }
        }
      }
    }
    return spurs;
  };
  let reserved = tryMethod(makeSpurs(), 300, 'spurs-first');
  if (reserved) return reserved;
  reserved = tryMethod(makeTubes(), 300, 'tubes');
  if (reserved) return reserved;
  return new Set();
}

// A target-only seam anchor for entering a designed layout (notably the red
// room). It faces the direction a player was walking when they crossed in, so
// the destination corridor continues straight ahead instead of snapping 180°.
function findDirectedFloorCell(grid, size, dx, dz, existingPortals, minDistance = 0.3) {
  const portalCells = existingPortals.map((portal) => ({
    x: Math.floor(portal.x / CELL + size / 2),
    z: Math.floor(portal.z / CELL + size / 2),
  }));
  let best = null;
  for (let z = 2; z < size - 2; z += 1) {
    for (let x = 2; x < size - 2; x += 1) {
      if (grid[z][x] !== 0) continue;
      if (Math.abs(x - 1) + Math.abs(z - 1) < size * minDistance) continue;
      if (portalCells.some((portal) => Math.max(Math.abs(portal.x - x), Math.abs(portal.z - z)) <= 2)) continue;
      if (isWallAt(grid, x + dx, z + dz) || isWallAt(grid, x + dx * 2, z + dz * 2)) continue;
      const againstWall = DIRS.some(([ox, oz]) => isWallAt(grid, x + ox, z + oz));
      const score = (againstWall ? size : 0) + Math.abs(x - 1) + Math.abs(z - 1);
      if (!best || score > best.score) best = { x, z, score };
    }
  }
  return best ? { x: best.x, z: best.z } : null;
}

function carveManila(size) {
  const grid = walledGrid(size);
  // Winding service passage from the canonical (1,1) spawn so direct/dev
  // entry works and the mapgen contract still has a long path to the exit.
  clearRect(grid, 1, 1, 5, 2);
  clearRect(grid, 4, 1, 2, 6);
  // The safe room itself.
  clearRect(grid, 6, 5, 15, 15);
  // Two 1-cell-wide wall nooks (top and bottom of the safe room) host its
  // invisible same-level seam pair, leaving the four corner return seams free.
  clearRect(grid, 10, 3, 1, 2);
  clearRect(grid, 15, 20, 1, 2);
  // A long service spur to the canonical test exit; hidden in normal play
  // because the room is a noEscape safe area.
  clearRect(grid, 6, 19, 2, size - 20);
  return grid;
}

// v1.26 · LEVEL 188: warm hotel/apartment floor from the reference video.
// North lobby + long central corridor with four guest rooms on each side,
// a southern TV room, and an east glass gallery guarded by the pipe spider.
function carveHotel188(size) {
  const grid = walledGrid(size);
  // Spawn corridor from (1,1) into the lobby.
  clearRect(grid, 1, 1, 14, 2);
  clearRect(grid, 11, 1, 18, 7);
  // Main north-south corridor.
  clearRect(grid, 20, 5, 3, 37);
  const doorRows = [12, 20, 28, 36];
  for (let index = 0; index < 4; index += 1) {
    const z = 10 + index * 8;
    // West rooms + two-cell service doorway.
    clearRect(grid, 4, z, 13, 6);
    clearRect(grid, 16, doorRows[index], 4, 1);
    // East rooms + doorway.
    clearRect(grid, 26, z, 13, 6);
    clearRect(grid, 22, doorRows[index], 4, 1);
  }
  // Southern TV-wall room, attached to the end of the corridor.
  clearRect(grid, 17, 41, 9, 3);
  // East glass gallery: U-shaped walkway around a glass partition. The north
  // strip (z=3..4) is the crouch-hide lane; the south strip (z=6..8) is the
  // spider's patrol lane. The hidden cheat seam sits at the far east end.
  clearRect(grid, 31, 3, 12, 6);
  clearRect(grid, 28, 6, 4, 1);
  for (let x = 34; x <= 40; x += 1) grid[5][x] = 1;
  return grid;
}

// v1.26 · LEVEL 363 "You Cheated": endless bright white rooms with wooden
// doors and ceiling lights. A long service corridor plus six plain rooms.
function carveCheat363(size) {
  const grid = walledGrid(size);
  clearRect(grid, 1, 1, 2, 17);
  clearRect(grid, 1, 16, 33, 3);
  for (const x of [4, 13, 22]) {
    clearRect(grid, x, 5, 7, 8);
    clearRect(grid, x + 3, 13, 1, 4);
    clearRect(grid, x, 21, 7, 8);
    clearRect(grid, x + 3, 18, 1, 4);
  }
  return grid;
}

function carvePortalHall(size) {
  const grid = walledGrid(size);
  const mid = Math.floor(size / 2);
  // Arrival spine from (1,1) to the right-hand gallery, then down to a far
  // exit cell so the common map checks still see a long hike.
  clearRect(grid, 1, 1, 16, 2);
  clearRect(grid, 14, 1, 4, 11);
  clearRect(grid, 14, 10, size - 15, 4);
  clearRect(grid, size - 6, 10, 5, size - 9);
  // Central hub with its three portal doors.
  clearRect(grid, 5, 5, 8, 6);
  clearRect(grid, 12, 7, 3, 3);
  // Isolated loop corridor: three cells wide, sealed off from the hub by a
  // wall band. Only its paired portals connect it to the rest of the level.
  // Stop two cells short of the main right-hand gallery so the loop corridor
  // stays a sealed annex instead of accidentally joining the normal floor.
  clearRect(grid, 2, 17, size - 10, 3);
  clearRect(grid, mid - 1, 17, 3, 5);
  // Isolated mirror room, reached only through the gravity portal.
  clearRect(grid, 3, 24, 8, 8);
  return grid;
}

function carveOpenHall(size) {
  const grid = walledGrid(size);
  clearRect(grid, 1, 1, size - 2, size - 2);
  return grid;
}

// v1.31 Stage A3: The Hub is an open M.E.G. operations hall with the
// terminal wall on its north side and a separate two-cell-wide lit corridor
// running south to the Gate.exe exit. A wall keeps the corridor a deliberate
// detour instead of another open corner of the hall.
function makeHubMeta(size) {
  const corridor = {
    x0: size - 3,
    x1: size - 2,
    z0: 6,
    z1: size - 2,
    entranceZ: 5,
    wallX: size - 4,
  };
  const tunnelDoors = [
    { id: 'hub-door-0', x: 5, z: 11, wallZ: -1, alcoveZ0: 8, alcoveZ1: 10, label: '编号门 03' },
    { id: 'hub-door-1', x: 12, z: 11, wallZ: -1, alcoveZ0: 8, alcoveZ1: 10, label: '编号门 07' },
    { id: 'hub-door-2', x: 22, z: 11, wallZ: -1, alcoveZ0: 8, alcoveZ1: 10, label: '编号门 12' },
    { id: 'hub-door-3', x: 8, z: 17, wallZ: 1, alcoveZ0: 18, alcoveZ1: 20, label: '编号门 04' },
    { id: 'hub-door-4', x: 16, z: 17, wallZ: 1, alcoveZ0: 18, alcoveZ1: 20, label: '编号门 09' },
    { id: 'hub-door-5', x: 25, z: 17, wallZ: 1, alcoveZ0: 18, alcoveZ1: 20, label: '编号门 15' },
  ];
  return {
    corridor,
    // v1.54 — the Bilibili/wiki reference: an underground highway tunnel with
    // numbered doors on both sides, plus the M.E.G. base rooms north of it.
    base: { x0: 1, z0: 1, x1: size - 2, z1: 5 },
    basePartitions: [10, 29],
    baseDoorRow: 3,
    tunnel: { x0: 1, x1: size - 5, z0: 12, z1: 16 },
    tunnelEntry: { x: 17, width: 2, z0: 6, z1: 12 },
    tunnelDoors,
  };
}

function carveHub(size, meta) {
  const grid = walledGrid(size);
  // North M.E.G. base rooms (tasks stay on the north wall at z=1).
  clearRect(grid, meta.base.x0, meta.base.z0, size - 2, 5);
  for (const wallX of meta.basePartitions) {
    for (let z = meta.base.z0; z <= meta.base.z1; z += 1) grid[z][wallX] = 1;
    grid[meta.baseDoorRow][wallX] = 0;
  }
  // Two-cell south passage into the highway tunnel.
  clearRect(grid, meta.tunnelEntry.x, meta.tunnelEntry.z0,
    meta.tunnelEntry.width, meta.tunnelEntry.z1 - meta.tunnelEntry.z0 + 1);
  // The highway tunnel itself.
  clearRect(grid, meta.tunnel.x0, meta.tunnel.z0,
    meta.tunnel.x1 - meta.tunnel.x0 + 1, meta.tunnel.z1 - meta.tunnel.z0 + 1);
  // Numbered side alcoves with real door cells (kept wall until E opens them).
  for (const door of meta.tunnelDoors) {
    clearRect(grid, door.x - 1, door.alcoveZ0, 3, door.alcoveZ1 - door.alcoveZ0 + 1);
  }
  // Lit exit corridor behind its sealed x=31 wall.
  const corridor = meta.corridor;
  clearRect(grid, corridor.x0, corridor.z0, 2, corridor.z1 - corridor.z0 + 1);
  return grid;
}

// v1.64 — Level 2 is the straight pipe corridor from the reference: spawn at
// the west end and run east to the exit. No entry shaft, side branch, dead end
// or custom steam-vent hazard.
function makePipeDreamsMeta(size) {
  const mid = Math.floor(size / 2);
  const spawnCell = { x: 4, z: mid };
  const spawnWorld = cellToWorld(spawnCell.x, spawnCell.z, size);
  return {
    mid,
    corridor: { x0: 1, x1: size - 2, z0: mid, z1: mid + 1 },
    exitCell: { x: size - 2, z: mid },
    spawn: { x: spawnWorld.x, z: spawnWorld.z, yaw: Math.PI / 2 },
    spawnCell,
    smilerCell: { x: 1, z: mid },
  };
}

function carvePipeDreams(size, meta) {
  const grid = walledGrid(size);
  clearRect(grid, meta.corridor.x0, meta.corridor.z0, meta.corridor.x1 - meta.corridor.x0 + 1, 2);
  return grid;
}

// v1.33 Stage A5: Level 3 Electrical Station is three rooms separated by two
// walls, each wall with two open doorways. Nine wall-mounted breaker boxes are
// split 3/3/3 across west, center and east; every breaker cell touches a wall.
function makeElectricalMeta(size) {
  const wallA = Math.floor(size / 3);
  const wallB = Math.floor((size * 2) / 3);
  const south = size - 2;
  const zones = [
    {
      id: 'west',
      x0: 1,
      x1: wallA - 1,
      z0: 1,
      z1: south,
      breakers: [{ x: 1, z: 7 }, { x: wallA - 1, z: 7 }, { x: 7, z: south }],
    },
    {
      id: 'center',
      x0: wallA + 1,
      x1: wallB - 1,
      z0: 1,
      z1: south,
      breakers: [{ x: wallA + 1, z: 7 }, { x: wallB - 1, z: 7 }, { x: Math.floor(size / 2), z: south }],
    },
    {
      id: 'east',
      x0: wallB + 1,
      x1: size - 2,
      z0: 1,
      z1: south,
      breakers: [{ x: wallB + 1, z: 7 }, { x: size - 2, z: 20 }, { x: size - 8, z: south }],
    },
  ];
  const doors = [
    { x: wallA, z0: 12, z1: 13 },
    { x: wallB, z0: 12, z1: 13 },
    { x: wallA, z0: 30, z1: 31 },
    { x: wallB, z0: 30, z1: 31 },
  ];
  return { wallA, wallB, zones, doors, breakerCells: zones.flatMap((zone) => zone.breakers) };
}

function carveElectrical(size, meta) {
  const grid = walledGrid(size);
  clearRect(grid, 1, 1, size - 2, size - 2);
  for (const wallX of [meta.wallA, meta.wallB]) {
    for (let z = 1; z <= size - 2; z += 1) grid[z][wallX] = 1;
  }
  for (const door of meta.doors) {
    clearRect(grid, door.x, door.z0, 1, door.z1 - door.z0 + 1);
  }
  return grid;
}

// v1.34 Stage A6: Level 4 Abandoned Office adds a walled counting room.
// Rugs, chairs, tables, water coolers and book stacks are placed at fixed
// cells inside it; the exit keypad code is derived from those exact counts.
function makeOfficeCountMeta(size) {
  const room = { x0: 4, x1: 15, z0: 14, z1: 25 };
  const outer = { x0: room.x0 - 1, x1: room.x1 + 1, z0: room.z0 - 1, z1: room.z1 + 1 };
  const door = { x0: room.x0 + 4, x1: room.x0 + 6, z: outer.z0 };
  const at = (col, row) => ({ x: room.x0 + 1 + col * 2, z: room.z0 + 1 + row * 2 });
  const cells = {
    officeChair: [at(0, 0), at(1, 0), at(2, 0), at(3, 0), at(4, 0), at(0, 1)],
    desk: [at(1, 1), at(2, 1), at(3, 1), at(0, 2), at(1, 2), at(2, 2), at(3, 2)],
    waterCooler: [at(0, 3), at(1, 3), at(2, 3)],
    bookStack: [at(4, 1), at(4, 2), at(3, 3), at(4, 3), at(0, 4), at(1, 4), at(2, 4), at(3, 4), at(4, 4)],
  };
  const counts = {
    chairs: cells.officeChair.length,
    tables: cells.desk.length,
    waterCoolers: cells.waterCooler.length,
    books: cells.bookStack.length,
  };
  const code = [counts.chairs, counts.tables, counts.waterCoolers, counts.books]
    .map((count) => count % 10)
    .join('');
  const specialProps = [];
  const dimensions = {
    officeChair: { worldH: 1.02, widthScale: 0.8 },
    desk: { worldH: 0.95, widthScale: 1.0 },
    waterCooler: { worldH: 1.36, widthScale: 0.8 },
    bookStack: { worldH: 0.62, widthScale: 0.78 },
  };
  for (const [type, propCells] of Object.entries(cells)) {
    propCells.forEach((cell, index) => {
      const pos = cellToWorld(cell.x, cell.z, size);
      specialProps.push({
        type,
        x: pos.x,
        z: pos.z,
        yaw: type === 'desk' || type === 'officeChair' ? (index % 2 === 0 ? 0 : Math.PI / 2) : 0,
        ...dimensions[type],
      });
    });
  }
  const reserved = new Set(Object.values(cells).flat().map((cell) => `${cell.x},${cell.z}`));
  return {
    room,
    outer,
    door,
    taskCell: { x: 17, z: 20 },
    counts,
    code,
    cells,
    specialProps,
    reserved,
  };
}

function carveOfficeCount(size, meta) {
  const grid = carveOpenHall(size);
  const outer = meta.outer;
  for (let z = outer.z0; z <= outer.z1; z += 1) {
    grid[z][outer.x0] = 1;
    grid[z][outer.x1] = 1;
  }
  for (let x = outer.x0; x <= outer.x1; x += 1) {
    grid[outer.z0][x] = 1;
    grid[outer.z1][x] = 1;
  }
  clearRect(grid, meta.door.x0, meta.door.z, meta.door.x1 - meta.door.x0 + 1, 1);
  return grid;
}

// v1.35 Stage B1: Level 5 Terror Hotel. The first pass keeps the hotel hall
// open (hotel188 walls/carpets/door textures), with three Moth Jelly closets,
// a north-wall trade desk, and three east-wall keypad locks in sequence.
function makeTowerHotelMeta(size, rand) {
  const codes = ['17564', '05938', '89472'];
  const lockCode = codes[Math.floor((rand ? rand() : 0.25) * codes.length) % codes.length];
  const center = Math.floor(size / 2);
  // v1.46 — real hotel rooms. Each 4×4 guest room has a real door cell that is
  // solid wall until E is pressed (sideDoors), fixed furniture inside, and its
  // own room number. No random "door/number" wall texture is used for hotel
  // walls any more: fake painted doors are gone, every visible door opens.
  // 3×3-cell rooms (12 m × 12 m) read as guest rooms instead of ballrooms.
  // Room rows are separated by a full wall cell; service branches stay clear.
  const rooms = [
    { id: 'w1', side: 'west', number: '201', x: center - 4, z: 17, doorX: center - 1, doorZ: 18, wallX: -1, wallZ: 0 },
    { id: 'w2', side: 'west', number: '203', x: center - 4, z: 22, doorX: center - 1, doorZ: 23, wallX: -1, wallZ: 0 },
    { id: 'w3', side: 'west', number: '205', x: center - 4, z: 29, doorX: center - 1, doorZ: 30, wallX: -1, wallZ: 0 },
    { id: 'e1', side: 'east', number: '202', x: center + 2, z: 17, doorX: center + 1, doorZ: 18, wallX: 1, wallZ: 0 },
    { id: 'e2', side: 'east', number: '235', x: center + 2, z: 22, doorX: center + 1, doorZ: 23, wallX: 1, wallZ: 0 },
    { id: 'e3', side: 'east', number: '207', x: center + 2, z: 29, doorX: center + 1, doorZ: 30, wallX: 1, wallZ: 0 },
  ];
  const specialProps = [];
  const addProp = (type, cellX, cellZ, worldH, widthScale = 1, yaw = 0) => {
    const pos = cellToWorld(cellX, cellZ, size);
    specialProps.push({ type, x: pos.x, z: pos.z, yaw, worldH, widthScale });
  };
  for (const room of rooms) {
    const lampX = room.side === 'west' ? room.x + 2 : room.x;
    const chairX = room.side === 'west' ? room.x : room.x + 2;
    addProp('bed', room.x + 1, room.z + 1, 1.06, 1.35, room.side === 'west' ? 0 : Math.PI);
    addProp('bedsideLamp', lampX, room.z + 1, 0.9, 0.8);
    addProp('wardrobe', room.x + 1, room.z + 2, 2.25, 0.95, 0);
    addProp('armchair', chairX, room.z + 2, 0.92, 0.95, room.side === 'west' ? 0 : Math.PI);
  }
  // v1.48 — grand hotel lobby from the Bilibili P6 reference: bar counter with
  // green bottles, leather sofas/armchairs, topiary and a row of marble-like
  // columns (columns are real wall cells carved in carveTowerHotel).
  for (const [type, cellX, cellZ, worldH, widthScale, yaw] of [
    ['hotelBar', center - 4, 3, 1.8, 1.0, 0],
    ['sofa', center - 7, 5, 1.15, 1.0, 0],
    ['sofa', center + 7, 5, 1.15, 1.0, Math.PI],
    ['sofa', center - 7, 11, 1.15, 1.0, 0],
    ['sofa', center + 7, 11, 1.15, 1.0, Math.PI],
    ['armchair', center - 3, 6, 0.92, 0.95, 0],
    ['armchair', center + 3, 6, 0.92, 0.95, Math.PI],
    ['armchair', center - 3, 10, 0.92, 0.95, 0],
    ['armchair', center + 3, 10, 0.92, 0.95, Math.PI],
    ['topiary', center - 8, 2, 2.4, 0.9, 0],
    ['topiary', center + 8, 2, 2.4, 0.9, 0],
    ['topiary', center - 8, 12, 2.4, 0.9, 0],
    ['topiary', center + 8, 12, 2.4, 0.9, 0],
    ['boilerPipe', center - 5, 37, 0.8, 1.0, 0],
    ['boilerPipe', center - 4, 37, 0.8, 1.0, 0],
    ['boilerPipe', center + 4, 37, 0.8, 1.0, 0],
    ['boilerPipe', center + 5, 37, 0.8, 1.0, 0],
    ['boilerTank', center + 5, 39, 2.2, 1.0, 0],
    ['valveWheel', center - 3, 39, 1.6, 1.0, 0],
    ['valveWheel', center + 1, 41, 1.6, 1.0, 0],
    ['gauge', center - 5, 41, 1.1, 0.8, 0],
    ['gauge', center + 5, 37, 1.1, 0.8, 0],
    ['gauge', center + 3, 40, 1.1, 0.8, 0],
  ]) addProp(type, cellX, cellZ, worldH, widthScale, yaw);
  const columns = [
    [center - 6, 4], [center - 2, 4], [center + 2, 4], [center + 6, 4],
    [center - 6, 9], [center - 2, 9], [center + 2, 9], [center + 6, 9],
  ];
  return {
    codes,
    lockCode,
    rooms,
    // v1.50 — six mailbox slips in the grand lobby. Reading all six in order
    // spells LOOK UP; in Room the completed set reveals lockCode for 235.
    mailboxCells: [
      { x: center - 8, z: 1, letter: 'L' },
      { x: center - 7, z: 1, letter: 'O' },
      { x: center - 6, z: 1, letter: 'O' },
      { x: center + 6, z: 1, letter: 'K' },
      { x: center + 7, z: 1, letter: 'U' },
      { x: center + 8, z: 1, letter: 'P' },
    ],
    specialProps,
    columns,
    lobby: { x0: center - 9, z0: 1, x1: center + 9, z1: 13 },
    corridor: { x: center, z0: 14, z1: size - 7 },
    // Straight dead-end service corridors; they also host the hidden loop
    // seams away from the main route.
    branches: [
      { x0: center - 11, x1: center - 1, z: 15 },
      { x0: center + 1, x1: center + 10, z: 26 },
    ],
    // v1.60 — the P8 boiler room is a dark concrete service space, not the
    // bright hotel lobby. The visual shell in voxel3d keys off `dark` and
    // leaves the corridor entrance plus the exit-wall cell uncovered.
    boiler: {
      x0: center - 6, z0: size - 6, x1: center + 6, z1: size - 2,
      dark: true, entranceX: center,
    },
    // v1.61 — the two valve-wheel props in the boiler room become real direct
    // tasks; the player must hold the boiler key (hotel trade) to turn them.
    boilerValveCells: [
      { x: center - 3, z: 39 },
      { x: center + 1, z: 41 },
    ],
    jellyCells: [
      { x: center - 4, z: 18, wall: [-1, 0] },
      { x: center - 4, z: 23, wall: [-1, 0] },
      { x: center + 4, z: 30, wall: [1, 0] },
    ],
    // Five rooms without Moth Jelly each hold one relocated supply; the
    // remaining two supplies stay in the random pool (total counts unchanged).
    supplyCells: [
      { x: center - 4, z: 30, wall: [-1, 0], type: 'bandage' }, // 205
      { x: center + 4, z: 18, wall: [1, 0], type: 'almond' }, // 202
      { x: center + 4, z: 23, wall: [1, 0], type: 'battery' }, // 235
    ],
    tradeCell: { x: center - 4, z: 1 },
    portraitCell: { x: center + 4, z: 1 },
    // One padlock task directly beside Room 235's door (corridor cell with the
    // corridor-facing door wall as its east neighbor).
    codeCells: [
      { x: center, z: 23 },
    ],
  };
}

function carveTowerHotel(size, meta) {
  const grid = walledGrid(size);
  // Arrival walkway from the canonical spawn (1,1) into the lobby's west side.
  clearRect(grid, 1, 1, meta.lobby.x0 - 1, 1);
  // North lobby: front desk and portrait wall on its north wall.
  clearRect(
    grid, meta.lobby.x0, meta.lobby.z0,
    meta.lobby.x1 - meta.lobby.x0 + 1, meta.lobby.z1 - meta.lobby.z0 + 1,
  );
  // Real column cells for the grand lobby (marble-like square pillars).
  for (const [cx, cz] of meta.columns ?? []) grid[cz][cx] = 1;
  // One-cell-wide hotel spine (the long corridor from the reference frame).
  clearRect(grid, meta.corridor.x, meta.corridor.z0, 1, meta.corridor.z1 - meta.corridor.z0 + 1);
  // Cross service corridors (dead ends; used for the pair of straight seams).
  for (const branch of meta.branches) {
    clearRect(grid, branch.x0, branch.z, branch.x1 - branch.x0 + 1, 1);
  }
  // Guest rooms: 4×4 rooms. The one-cell door wall stays solid until the door
  // is opened through Room._openSideDoor; no open doorway is carved.
  for (const room of meta.rooms) {
    clearRect(grid, room.x, room.z, 3, 3);
  }
  // South boiler room: the exit is chosen as the farthest reachable cell here.
  clearRect(
    grid, meta.boiler.x0, meta.boiler.z0,
    meta.boiler.x1 - meta.boiler.x0 + 1, meta.boiler.z1 - meta.boiler.z0 + 1,
  );
  // v1.51 — P8 boiler-room partitions: two offset columns make an S-shaped
  // service route around a red tank and pipe maze (still fully walkable).
  const bc = meta.corridor.x;
  for (let z = meta.boiler.z0; z <= meta.boiler.z1 - 1; z += 1) grid[z][bc - 2] = 1;
  for (let z = meta.boiler.z0 + 1; z <= meta.boiler.z1; z += 1) grid[z][bc + 2] = 1;
  // v1.62 — the corridor/boiler entrance is a real locked door cell. The exit
  // is forced to the boiler's west corner below so sealing this cell cannot
  // move the exit outside the boiler room.
  grid[meta.boiler.z0][meta.boiler.entranceX] = 1;
  return grid;
}

// v1.37 Stage B2: Level Fun stealth arena. The tables are fixed, visible cake
// tables; their centers are the crouch-hide zones consumed by Room. Random fun
// theme props are disabled so every countable/hideable table is intentional.
function makeLevelFunMeta(size) {
  const tableCells = [];
  for (let z = 7; z <= size - 9; z += 7) {
    for (let x = 7; x <= size - 9; x += 7) tableCells.push({ x, z });
  }
  const tables = tableCells.map((cell) => {
    const world = cellToWorld(cell.x, cell.z, size);
    return { cell, x: world.x, z: world.z, r: 1.75 };
  });
  const specialProps = tables.map((table, index) => ({
    type: 'cakeTable',
    x: table.x,
    z: table.z,
    yaw: index % 2 ? Math.PI / 2 : 0,
    worldH: 1.28,
    widthScale: 1.0,
  }));
  const decorCells = [
    [2, 2, 'balloon'], [size - 3, 2, 'balloon'], [2, size - 3, 'balloon'], [size - 3, size - 3, 'balloon'],
    [Math.floor(size / 2), 2, 'balloon'], [2, Math.floor(size / 2), 'gift'],
    [size - 3, Math.floor(size / 2), 'gift'], [Math.floor(size / 2), size - 3, 'gift'],
  ];
  for (const [x, z, type] of decorCells) {
    const world = cellToWorld(x, z, size);
    specialProps.push({
      type, x: world.x, z: world.z, yaw: 0,
      worldH: type === 'balloon' ? 2.65 : 0.95,
      widthScale: 1.0,
    });
  }
  return {
    tableCells,
    tables,
    tableHides: tables.map(({ x, z, r }) => ({ x, z, r })),
    specialProps,
    exitCell: { x: size - 3, z: size - 3 },
    code: 'slide',
  };
}

function carveLevelFun(size) {
  return carveOpenHall(size);
}

// v1.40 Stage B5: The End library. Eight fixed VHS cabinets line the west and
// east walls; the front-desk task is on the north wall. The original 24/32/48
// co-op scaling and the 90-second blackout timer are intentionally not here.
function makeTheEndMeta(size) {
  const vhsCells = [];
  // 48 possible VHS cabinets; Room trims the requirement to 24 (solo), 32
  // (duo) or 48 (3+ players) when the party starts the level.
  for (let z = 4; z <= 27; z += 1) {
    vhsCells.push({ x: 1, z, wall: [-1, 0] });
    vhsCells.push({ x: size - 2, z, wall: [1, 0] });
  }
  return { vhsCells, taskCell: { x: Math.floor(size / 2), z: 1 } };
}

function carveTheEnd(size) {
  return carveOpenHall(size);
}

// v1.21 · 紫晶圣堂: a violet Gothic basilica. A 12 m nave runs north from a
// side entrance, flanked by colonnaded aisles, with a transept crossing and a
// narrow chancel ending at the rose window / exit. The spawn corridor enters
// from the west so the first view is down the full length of the nave.
function carveCathedral(size) {
  const grid = walledGrid(size);
  const cx = Math.floor(size / 2);
  const mid = Math.floor(size / 2);
  // Entry passage from the canonical spawn cell (1,1).
  for (let x = 1; x <= cx; x += 1) grid[1][x] = 0;
  for (let z = 1; z <= 5; z += 1) grid[z][cx] = 0;
  // Narthex / west porch.
  clearRect(grid, cx - 3, 5, 7, 3);
  // Nave (three cells = 12 m wide).
  clearRect(grid, cx - 1, 7, 3, size - 13);
  // Side aisles.
  clearRect(grid, cx - 4, 9, 3, size - 18);
  clearRect(grid, cx + 2, 9, 3, size - 18);
  // Transept crossing.
  clearRect(grid, 6, mid - 2, size - 12, 5);
  // Arcade columns between the nave and the aisles, with openings every third
  // bay so the side aisles remain reachable and the nave reads as colonnades.
  for (let z = 9; z <= size - 10; z += 1) {
    if (Math.abs(z - mid) <= 2) continue;
    if (z % 3 !== 0) {
      grid[z][cx - 2] = 1;
      grid[z][cx + 2] = 1;
    }
  }
  // Chancel: narrow east end, farthest from the spawn — the exit door mounts
  // on its north wall and the WebGL rose window hangs directly above it.
  clearRect(grid, cx, size - 7, 1, 3);
  return grid;
}

// v1.21 · 永夜派对厅: a grand open ballroom with evenly spaced pillars and a
// few kiosk-sized islands. Long sightlines make the pack feel like it is
// converging from every table at once.
function carvePartyHall(size, rand) {
  const grid = carveOpenHall(size);
  for (let bz = 5; bz <= size - 6; bz += 6) {
    for (let bx = 5; bx <= size - 6; bx += 7) {
      if ((bx + bz) % 2 === 0) {
        grid[bz][bx] = 1;
        if (rand() < 0.55) grid[bz + 1][bx] = 1;
      }
    }
  }
  for (let i = 0; i < 4; i += 1) {
    const w = 2 + Math.floor(rand() * 2);
    const h = 2 + Math.floor(rand() * 2);
    const x = 5 + Math.floor(rand() * (size - 12));
    const z = 5 + Math.floor(rand() * (size - 12));
    clearRect(grid, x - 1, z - 1, w + 2, h + 2);
    for (let cz = z; cz < z + h; cz += 1) {
      for (let cx = x; cx < x + w; cx += 1) grid[cz][cx] = 1;
    }
  }
  return grid;
}

// L9 · parking garage: a big asphalt floor with wide driving aisles between
// solid parking islands / pillars. No dead-end honeycomb.
function carveParking(size, rand) {
  const grid = carveOpenHall(size);
  for (let bz = 4; bz <= size - 6; bz += 6) {
    for (let bx = 5; bx <= size - 7; bx += 8) {
      if (rand() < 0.82) {
        const width = rand() < 0.3 ? 3 : 2;
        const height = rand() < 0.35 ? 4 : 3;
        clearRect(grid, bx, bz, width, height); // reset first (island drawn below)
        for (let z = bz; z < Math.min(size - 2, bz + height); z += 1) {
          for (let x = bx; x < Math.min(size - 2, bx + width); x += 1) grid[z][x] = 1;
        }
      }
    }
  }
  return grid;
}

// v1.30 · LEVEL 1 Habitable Zone: a garage with four side key rooms and four
// coloured clue cars parked west→east in red/blue/green/yellow order.
function makeGarageLayout(size) {
  const rooms = [
    { x: 8, z: 2, door: 'east', key: { x: 8, z: 2, wallX: -1, wallZ: 0 } },
    { x: size - 5, z: 2, door: 'west', key: { x: size - 2, z: 2, wallX: 1, wallZ: 0 } },
    { x: 2, z: size - 5, door: 'north', key: { x: 2, z: size - 2, wallX: -1, wallZ: 0 } },
    { x: size - 5, z: size - 5, door: 'north', key: { x: size - 2, z: size - 2, wallX: 1, wallZ: 0 } },
  ];
  const cars = [
    { x: 10, z: 15, color: 'red', type: 'carRed' },
    { x: 14, z: 15, color: 'blue', type: 'carBlue' },
    { x: 18, z: 15, color: 'green', type: 'carGreen' },
    { x: 22, z: 15, color: 'yellow', type: 'carYellow' },
  ];
  // v1.53 — white key-room annex south of the parking rows. The door cell is
  // a real solid sideDoor until E is pressed; the key-turn console sits inside.
  const keyRoom = {
    x0: 15, z0: 25, x1: 21, z1: 31,
    doorX: 18, doorZ: 24,
    wallX: 0, wallZ: 1,
    // v1.72 — the key-turn lock is on the east door to the white annex, not a
    // desk console in the middle of the room.
    taskCell: { x: 21, z: 27 },
  };
  // v1.58 — a small white-room annex beyond the key room: a white corridor,
  // an office and a shelf room, each behind its own real hinged door. The
  // corridor opens straight into the key room's east wall.
  const whiteCorridor = {
    id: 'whiteCorridor', x0: 23, z0: 26, x1: 30, z1: 28,
    openings: { west: [27], north: [26], south: [26] },
  };
  const whiteOffice = {
    id: 'whiteOffice', x0: 24, z0: 20, x1: 28, z1: 24,
    openings: { south: [26] },
  };
  const whiteLibrary = {
    id: 'whiteLibrary', x0: 24, z0: 30, x1: 28, z1: 34,
    openings: { north: [26] },
  };
  const whiteRooms = [
    {
      id: 'keyRoom', x0: keyRoom.x0, z0: keyRoom.z0, x1: keyRoom.x1, z1: keyRoom.z1,
      openings: { north: [18], east: [27] },
    },
    whiteCorridor, whiteOffice, whiteLibrary,
  ];
  const whiteRoomDoors = [
    {
      id: 'keyturn-door', kind: 'keyRoom',
      x: 22, z: 27, wallX: 1, wallZ: 0,
      label: '钥匙门',
      hint: '门上的钥匙还插着：连续快速按 E 转动 6 次，门才会打开',
      locked: true,
      unlockTaskType: 'keyturn',
      lockMessage: '门上的钥匙还没转动 · 连续快速按 E 转动 6 次才能打开',
      room: { x: 23, z: 26, w: 8, h: 3 },
    },
    {
      id: 'whiteroom-office-door', kind: 'whiteRoom',
      x: 26, z: 25, wallX: 0, wallZ: -1,
      label: '白色办公室',
      hint: '推开白色办公室的门；书架与办公桌都还在',
      room: { x: whiteOffice.x0, z: whiteOffice.z0, w: 5, h: 5 },
    },
    {
      id: 'whiteroom-library-door', kind: 'whiteRoom',
      x: 26, z: 29, wallX: 0, wallZ: 1,
      label: '白色书架间',
      hint: '推开白色书架间的门；这里原本是放书架的地方',
      room: { x: whiteLibrary.x0, z: whiteLibrary.z0, w: 5, h: 5 },
    },
  ];
  const whiteFurniture = [
    ['shelf', 16, 26, 0, 2.0], ['shelf', 20, 30, 0, 2.0], ['desk', 17, 30, Math.PI / 2, 0.9],
    ['shelf', 25, 21, 0, 2.0], ['desk', 27, 22, Math.PI / 2, 0.9],
    ['officeChair', 27, 23, 0, 0.9], ['bookStack', 25, 23, 0, 0.5],
    ['shelf', 25, 31, 0, 2.0], ['shelf', 27, 33, 0, 2.0], ['bookStack', 26, 32, 0, 0.5],
  ];
  const specialProps = [
    ...cars.map((car) => {
      const pos = cellToWorld(car.x, car.z, size);
      return { type: car.type, x: pos.x, z: pos.z, yaw: 0, worldH: 1.42, widthScale: 1 };
    }),
    ...whiteFurniture.map(([type, x, z, yaw, worldH]) => {
      const pos = cellToWorld(x, z, size);
      return { type, x: pos.x, z: pos.z, yaw, worldH, widthScale: 1 };
    }),
  ];
  return {
    rooms,
    cars,
    keyRoom,
    whiteRooms,
    whiteRoomDoors,
    carOrder: cars.map((car) => car.color),
    elevatorCell: { x: Math.floor(size / 2), z: 1 },
    specialProps,
  };
}

function carveGarage(size, rand) {
  const grid = carveParking(size, rand);
  const meta = makeGarageLayout(size);
  for (const room of meta.rooms) {
    for (let z = room.z - 1; z <= room.z + 4; z += 1) {
      for (let x = room.x - 1; x <= room.x + 4; x += 1) {
        if (x > 0 && z > 0 && x < size - 1 && z < size - 1) grid[z][x] = 1;
      }
    }
    clearRect(grid, room.x, room.z, 4, 4);
    if (room.door === 'east') {
      clearRect(grid, room.x + 4, room.z + 1, 1, 2);
      clearRect(grid, room.x + 5, room.z + 1, 1, 2);
    } else if (room.door === 'west') {
      clearRect(grid, room.x - 1, room.z + 1, 1, 2);
      clearRect(grid, room.x - 2, room.z + 1, 1, 2);
    } else {
      clearRect(grid, room.x + 1, room.z - 1, 2, 1);
      clearRect(grid, room.x + 1, room.z - 2, 2, 1);
    }
  }
  for (const car of meta.cars) clearRect(grid, car.x - 1, car.z - 1, 3, 3);
  clearRect(grid, meta.elevatorCell.x - 1, 1, 3, 3);
  const keyRoom = meta.keyRoom;
  for (let z = keyRoom.z0 - 1; z <= keyRoom.z1 + 1; z += 1) {
    for (let x = keyRoom.x0 - 1; x <= keyRoom.x1 + 1; x += 1) {
      if (x > 0 && z > 0 && x < size - 1 && z < size - 1) grid[z][x] = 1;
    }
  }
  clearRect(
    grid, keyRoom.x0, keyRoom.z0,
    keyRoom.x1 - keyRoom.x0 + 1, keyRoom.z1 - keyRoom.z0 + 1,
  );
  // v1.58 — white corridor and two white side rooms. Only the office and the
  // library get a full border; the corridor reuses their walls and opens into
  // the key room at x=22, z=26..28.
  for (const room of meta.whiteRooms.filter((entry) => entry.id === 'whiteOffice' || entry.id === 'whiteLibrary')) {
    for (let z = room.z0 - 1; z <= room.z1 + 1; z += 1) {
      for (let x = room.x0 - 1; x <= room.x1 + 1; x += 1) {
        if (x > 0 && z > 0 && x < size - 1 && z < size - 1) grid[z][x] = 1;
      }
    }
    clearRect(grid, room.x0, room.z0, room.x1 - room.x0 + 1, room.z1 - room.z0 + 1);
  }
  for (let x = 22; x <= 30; x += 1) {
    grid[25][x] = 1;
    grid[29][x] = 1;
  }
  for (let z = 25; z <= 29; z += 1) grid[z][31] = 1;
  clearRect(grid, 22, 26, 9, 3);
  // v1.72 — close the three-cell opening and make the center cell the real
  // key-turn door. The corridor interior now starts at x=23.
  grid[26][22] = 1;
  grid[27][22] = 1;
  grid[28][22] = 1;
  return grid;
}

// v1.76 — Level 1's official Floor 4 transit room: a concrete floor with a
// separate Hub door on a partition, plus the Level 2 gate room on the far side.
function makeFloor4Meta(size) {
  return {
    partitionX: 15,
    doorZ: 15,
    hubDoor: { x: 15, z: 15, wallX: 1, wallZ: 0 },
    portalCell: { x: 16, z: 15 },
    taskCell: { x: size - 2, z: size - 4 },
    gateCell: { x: size - 2, z: size - 2 },
  };
}

function carveFloor4(size, meta) {
  const grid = carveOpenHall(size);
  for (let z = 5; z <= 25; z += 1) grid[z][meta.partitionX] = 1;
  // Keep the door cell closed until E opens it; the portal lives in this cell
  // and only becomes reachable once the real hinged door opens.
  grid[meta.doorZ][meta.partitionX] = 1;
  return grid;
}

// L10 · greenhouse: a wide central crossing aisle and four banks of raised
// planter beds arranged like a working conservatory.
function carveGreenhouse(size, rand) {
  const grid = carveOpenHall(size);
  // v1.17: derive the planter banks from the map size so larger greenhouses
  // fill the whole hall instead of leaving the added floor empty.
  const columns = [];
  for (let x = 3; x + 2 < size - 2; x += 6) columns.push(x);
  const rows = [3, 6, size - 8, size - 5]
    .filter((z, index, list) => z >= 3 && z + 1 < size - 2 && list.indexOf(z) === index)
    .sort((a, b) => a - b);
  for (const bz of rows) {
    for (const bx of columns) {
      if (rand() < 0.86) {
        for (let z = bz; z < bz + 2; z += 1) for (let x = bx; x < bx + 3; x += 1) grid[z][x] = 1;
      }
    }
  }
  return grid;
}

// L11 · airport: a 2-cell-wide loop concourse around a central service core,
// with six gate lounges opened off each side and a check-in spur from spawn.
function carveAirport(size) {
  const grid = walledGrid(size);
  // Outer loop concourse: x/z from 3 to size-4, thickness 2.
  clearRect(grid, 3, 3, size - 6, 2);
  clearRect(grid, 3, size - 5, size - 6, 2);
  clearRect(grid, 3, 3, 2, size - 6);
  clearRect(grid, size - 5, 3, 2, size - 6);
  // Check-in spur from the (1,1) arrival desk to the top-left of the loop.
  clearRect(grid, 1, 1, 4, 1);
  clearRect(grid, 4, 1, 1, 3);
  // Gate lounges punched into the central core from every side. v1.17 spreads
  // more gates over the enlarged hall so the extra floor is not an empty core.
  const topBottomCenters = [0.2, 0.32, 0.44, 0.56, 0.68, 0.8]
    .map((fraction) => Math.round(size * fraction))
    .filter((value, index, list) => list.indexOf(value) === index);
  for (const center of topBottomCenters) {
    clearRect(grid, center - 1, 5, 3, 3);
    clearRect(grid, center - 1, size - 8, 3, 3);
  }
  const sideCenters = [0.2, 0.35, 0.5, 0.65, 0.8]
    .map((fraction) => Math.round(size * fraction))
    .filter((value, index, list) => list.indexOf(value) === index);
  for (const center of sideCenters) {
    clearRect(grid, 5, center - 1, 3, 3);
    clearRect(grid, size - 8, center - 1, 3, 3);
  }
  return grid;
}

// L12 · cinema: a plus-shaped foyer and ticket corridor, with four 6×6
// screening rooms at the quadrants connected by short projectionist stems.
function carveCinema(size) {
  const grid = walledGrid(size);
  const mid = Math.floor(size / 2);
  clearRect(grid, 1, mid, size - 2, 2); // east-west foyer
  clearRect(grid, mid, 1, 2, size - 2); // north-south foyer
  clearRect(grid, 1, 1, mid + 1, 1); // arrival corridor to the north foyer
  const hall = 7;
  const halls = [
    [4, 5],
    [size - hall - 3, 5],
    [4, size - hall - 6],
    [size - hall - 3, size - hall - 6],
  ];
  for (const [hx, hz] of halls) {
    clearRect(grid, hx, hz, hall, hall);
    const sx = hx + 2;
    clearRect(grid, sx, hz + hall, 2, Math.max(1, mid - (hz + hall)));
    if (hz + hall > mid + 1) clearRect(grid, sx, mid + 2, 2, hz + hall - (mid + 2));
  }
  return grid;
}

// L13 · hospital ward: three parallel east-west ward corridors linked by a
// north-south staff spine, with side wards opened off both sides of the spine.
function carveWard(size) {
  const grid = walledGrid(size);
  // Three long wards linked by the staff spine. Side wards hang off the first
  // two long wards and the extra columns repeat across wider maps.
  const wardRows = [4, Math.floor(size / 2), size - 7]
    .filter((z, index, list) => z > 2 && z + 1 < size - 2 && list.indexOf(z) === index)
    .sort((a, b) => a - b);
  for (const z of wardRows) clearRect(grid, 1, z, size - 2, 2);
  clearRect(grid, 6, 1, 2, size - 2);
  clearRect(grid, 1, 1, 6, 1); // arrival corridor into the staff spine
  for (let i = 0; i < wardRows.length - 1; i += 1) {
    const z = wardRows[i] + 2;
    if (z + 5 >= wardRows[i + 1]) continue;
    for (let x = 10; x + 3 < size - 2; x += 6) clearRect(grid, x, z, 4, 6);
    clearRect(grid, 1, z, 4, 6);
    clearRect(grid, 4, z + 2, 2, 2);
  }
  return grid;
}

export function generateMap(baseSeed, levelIndex, overrideSeed = null) {
  const config = LEVELS[levelIndex] ?? LEVELS[0];
  const seed = (overrideSeed ?? levelSeed(baseSeed, levelIndex)) >>> 0;
  const rand = mulberry32(seed);
  const size = config.mapSize;
  let grid;
  let escapeSpawn = null;
  let sideDoors = [];
  let escapeObstacles = [];
  const portals = [];
  let garageMeta = null;
  let floor4Meta = null;
  let hubMeta = null;
  let pipeDreamsMeta = null;
  let electricalMeta = null;
  let officeCountMeta = null;
  let hotelMeta = null;
  let levelFunMeta = null;
  let theEndMeta = null;
  if (config.escapeRun) {
    // Level ! v1.17 — a single-cell hospital corridor sized to the user's
    // 200.5 s Level ! track: 300 cells minus the two border walls, a 7-cell
    // start offset and the far exit cell give 1,164 m of running. At the
    // 5.8 m/s sprint speed that is 200.7 s, matching the song.
    grid = walledGrid(size);
    const center = Math.floor(size / 2);
    for (let x = 1; x <= size - 2; x += 1) grid[center][x] = 0;
    // Service spur from the canonical (1,1) spawn cell into the corridor.
    for (let x = 1; x <= 4; x += 1) grid[1][x] = 0;
    for (let z = 1; z <= center; z += 1) grid[z][4] = 0;
    // v1.24: two tiny off-corridor alcoves (one behind the start, one near the
    // finish) give Level ! the same hidden infinite-seam pair as every other
    // layer without putting a portal on the timed running lane or the exit.
    // v1.44: 6-cell alcoves on each side so a seed-independent straight seam
    // candidate exists away from the timed running lane (center row stays clear).
    for (let offset = 1; offset <= 6; offset += 1) {
      grid[center - offset][2] = 0;
      grid[center + offset][size - 4] = 0;
    }
    // Side rooms spread along the full run. Door cells stay walled until
    // opened. Exactly one door (random, seeded) is marked X.
    const roomStartsX = [0.08, 0.31, 0.55, 0.79]
      .map((fraction) => Math.max(6, Math.min(size - 8, Math.round(size * fraction))))
      .filter((value, index, list) => list.indexOf(value) === index);
    const definitions = [];
    for (const rx of roomStartsX) {
      definitions.push({ roomX: rx, roomZ: center - 5, doorX: rx + 2, doorZ: center - 1, doorVertical: -1, target: 'north' });
      definitions.push({ roomX: rx, roomZ: center + 2, doorX: rx + 2, doorZ: center + 1, doorVertical: 1, target: 'south' });
    }
    definitions.forEach((definition, index) => {
      clearRect(grid, definition.roomX, definition.roomZ, 4, 4);
      grid[definition.doorZ][definition.doorX] = 1; // closed door until interacted with
      const doorWorld = cellToWorld(definition.doorX, definition.doorZ, size);
      sideDoors.push({
        id: `side-${index}`,
        cellX: definition.doorX,
        cellZ: definition.doorZ,
        x: doorWorld.x,
        z: doorWorld.z,
        panelX: doorWorld.x,
        panelZ: doorWorld.z - (definition.doorVertical > 0 ? 1 : -1) * 1.992,
        wallX: 0,
        wallZ: definition.doorVertical > 0 ? 1 : -1,
        marked: false,
        opened: false,
        target: definition.target,
        room: { x: definition.roomX, z: definition.roomZ, w: 4, h: 4 },
      });
    });
    sideDoors[Math.floor(rand() * sideDoors.length)].marked = true;
    // Obstacles are physics rectangles inside the 4 m corridor (not grid
    // blocks — a full cell would seal the only lane). Each covers one side,
    // leaving ~2 m to squeeze past; gurney / bed / medicine cart silhouettes
    // are built in Voxel. Repeat them along the whole 1.16 km course, keeping
    // door approaches clear.
    const doorCells = new Set(definitions.map((definition) => definition.doorX));
    const obstacleCells = [];
    for (let x = 11; x <= size - 8; x += 5) {
      let nearDoor = false;
      for (const doorX of doorCells) {
        if (Math.abs(x - doorX) <= 1) {
          nearDoor = true;
          break;
        }
      }
      if (!nearDoor) obstacleCells.push(x);
    }
    const kinds = ['bed', 'gurney', 'cart'];
    escapeObstacles = obstacleCells.map((cellX, index) => {
      const world = cellToWorld(cellX, center, size);
      const side = index % 2 === 0 ? 1 : -1;
      return {
        id: `bang-obstacle-${index}`,
        type: kinds[index % kinds.length],
        x: world.x,
        z: world.z + side * 0.86,
        w: index % 3 === 0 ? 2.4 : 2.0,
        d: index % 3 === 0 ? 1.72 : 1.5,
        side,
      };
    });
    const spawnWorld = cellToWorld(7, center, size);
    escapeSpawn = { x: spawnWorld.x, z: spawnWorld.z, yaw: Math.PI / 2 };
  } else if (config.layout === 'parking') {
    grid = carveParking(size, rand);
  } else if (config.layout === 'garage') {
    garageMeta = makeGarageLayout(size);
    grid = carveGarage(size, rand);
    const keyRoom = garageMeta.keyRoom;
    const doorWorld = cellToWorld(keyRoom.doorX, keyRoom.doorZ, size);
    sideDoors.push({
      id: 'keyroom-door',
      kind: 'keyRoom',
      cellX: keyRoom.doorX,
      cellZ: keyRoom.doorZ,
      x: doorWorld.x,
      z: doorWorld.z,
      panelX: doorWorld.x - keyRoom.wallX * 1.992,
      panelZ: doorWorld.z - keyRoom.wallZ * 1.992,
      wallX: keyRoom.wallX,
      wallZ: keyRoom.wallZ,
      marked: false,
      opened: false,
      target: null,
      label: '白色钥匙房',
      hint: '推门进入白色钥匙房，连续快速按 E 扭钥匙 6 次',
      room: {
        x: keyRoom.x0, z: keyRoom.z0,
        w: keyRoom.x1 - keyRoom.x0 + 1, h: keyRoom.z1 - keyRoom.z0 + 1,
      },
    });
    for (const whiteDoor of garageMeta.whiteRoomDoors) {
      const doorWorld = cellToWorld(whiteDoor.x, whiteDoor.z, size);
      sideDoors.push({
        id: whiteDoor.id,
        kind: whiteDoor.kind,
        cellX: whiteDoor.x,
        cellZ: whiteDoor.z,
        x: doorWorld.x,
        z: doorWorld.z,
        panelX: doorWorld.x - whiteDoor.wallX * 1.992,
        panelZ: doorWorld.z - whiteDoor.wallZ * 1.992,
        wallX: whiteDoor.wallX,
        wallZ: whiteDoor.wallZ,
        marked: false,
        opened: false,
        locked: Boolean(whiteDoor.locked),
        unlockTaskType: whiteDoor.unlockTaskType ?? null,
        lockMessage: whiteDoor.lockMessage ?? null,
        target: null,
        label: whiteDoor.label,
        hint: whiteDoor.hint,
        room: { ...whiteDoor.room },
      });
    }
  } else if (config.layout === 'hub') {
    hubMeta = makeHubMeta(size);
    grid = carveHub(size, hubMeta);
    for (const tunnelDoor of hubMeta.tunnelDoors) {
      const doorWorld = cellToWorld(tunnelDoor.x, tunnelDoor.z, size);
      const wallX = 0;
      const wallZ = tunnelDoor.wallZ;
      sideDoors.push({
        id: tunnelDoor.id,
        kind: 'hubDoor',
        cellX: tunnelDoor.x,
        cellZ: tunnelDoor.z,
        x: doorWorld.x,
        z: doorWorld.z,
        panelX: doorWorld.x - wallX * 1.992,
        panelZ: doorWorld.z - wallZ * 1.992,
        wallX,
        wallZ,
        marked: false,
        opened: false,
        target: null,
        label: tunnelDoor.label,
        hint: '推门查看隧道侧的小房间；门后可能只有一张编号牌',
        room: {
          x: tunnelDoor.x - 1, z: tunnelDoor.alcoveZ0,
          w: 3, h: tunnelDoor.alcoveZ1 - tunnelDoor.alcoveZ0 + 1,
        },
      });
    }
  } else if (config.layout === 'floor4') {
    floor4Meta = makeFloor4Meta(size);
    grid = carveFloor4(size, floor4Meta);
    const hubDoor = floor4Meta.hubDoor;
    const doorWorld = cellToWorld(hubDoor.x, hubDoor.z, size);
    sideDoors.push({
      id: 'floor4-hub-door',
      kind: 'floor4Hub',
      cellX: hubDoor.x,
      cellZ: hubDoor.z,
      x: doorWorld.x,
      z: doorWorld.z,
      panelX: doorWorld.x - hubDoor.wallX * 1.992,
      panelZ: doorWorld.z - hubDoor.wallZ * 1.992,
      wallX: hubDoor.wallX,
      wallZ: hubDoor.wallZ,
      marked: false,
      opened: false,
      target: null,
      label: 'The Hub',
      hint: '打开通往 The Hub 的门；M.E.G. 的电脑和 Gate.exe 都在那边',
      room: { x: 1, z: 5, w: 14, h: 21 },
    });
    // Opening this real door lets the player step into the portal cell, which
    // loads The Hub. The destination uses Hub's normal start (no target portal).
    addPortal(portals, 'floor4-hub', 'door', floor4Meta.portalCell.x, floor4Meta.portalCell.z, size, { x: 1, z: 0 }, {
      targetLevel: 22,
      targetPortal: null,
      label: 'The Hub',
    });
  } else if (config.layout === 'pipedreams') {
    pipeDreamsMeta = makePipeDreamsMeta(size);
    grid = carvePipeDreams(size, pipeDreamsMeta);
  } else if (config.layout === 'electrical') {
    electricalMeta = makeElectricalMeta(size);
    grid = carveElectrical(size, electricalMeta);
  } else if (config.layout === 'officecount') {
    officeCountMeta = makeOfficeCountMeta(size);
    grid = carveOfficeCount(size, officeCountMeta);
  } else if (config.layout === 'towerhotel') {
    hotelMeta = makeTowerHotelMeta(size, rand);
    grid = carveTowerHotel(size, hotelMeta);
    // v1.46: real openable guest-room doors. Closed door cells are walls, so
    // rooms stay sealed until a player presses E at the corridor-facing panel.
    for (const room of hotelMeta.rooms) {
      const doorWorld = cellToWorld(room.doorX, room.doorZ, size);
      sideDoors.push({
        id: `hotel-room-${room.id}`,
        kind: 'hotelRoom',
        cellX: room.doorX,
        cellZ: room.doorZ,
        x: doorWorld.x,
        z: doorWorld.z,
        panelX: doorWorld.x - room.wallX * 1.992,
        panelZ: doorWorld.z - room.wallZ * 1.992,
        wallX: room.wallX,
        wallZ: room.wallZ,
        marked: false,
        opened: false,
        target: null,
        locked: room.number === '235',
        unlockTaskType: room.number === '235' ? 'hotelcode' : null,
        label: `${room.number} 号客房`,
        hint: '推开门进入客房；飞蛾果冻或补给可能藏在里面',
        room: { x: room.x, z: room.z, w: 3, h: 3 },
      });
    }
    // v1.62 — the boiler-room entrance is a real padlocked side door. It is
    // unlocked by the hoteltrade task (the Moth Jelly key exchange), then
    // opened/closed with the normal E interaction.
    const boilerDoor = hotelMeta.boiler;
    const boilerDoorWorld = cellToWorld(boilerDoor.entranceX, boilerDoor.z0, size);
    sideDoors.push({
      id: 'boiler-door',
      kind: 'boilerDoor',
      cellX: boilerDoor.entranceX,
      cellZ: boilerDoor.z0,
      x: boilerDoorWorld.x,
      z: boilerDoorWorld.z,
      panelX: boilerDoorWorld.x,
      panelZ: boilerDoorWorld.z - 1.992,
      wallX: 0,
      wallZ: 1,
      marked: false,
      opened: false,
      target: null,
      locked: true,
      unlockTaskType: 'hoteltrade',
      lockMessage: '锅炉房被挂锁锁住了 · 先用 3 份飞蛾果冻在柜台换锅炉房钥匙',
      label: '锅炉房',
      hint: '用锅炉房钥匙打开挂锁，进入暗色锅炉房',
      room: {
        x: boilerDoor.x0, z: boilerDoor.z0,
        w: boilerDoor.x1 - boilerDoor.x0 + 1, h: boilerDoor.z1 - boilerDoor.z0 + 1,
      },
    });
  } else if (config.layout === 'levelfun') {
    levelFunMeta = makeLevelFunMeta(size);
    grid = carveLevelFun(size, levelFunMeta);
  } else if (config.layout === 'theend') {
    theEndMeta = makeTheEndMeta(size);
    grid = carveTheEnd(size, theEndMeta);
  } else if (config.layout === 'greenhouse') {
    grid = carveGreenhouse(size, rand);
  } else if (config.layout === 'airport') {
    grid = carveAirport(size);
  } else if (config.layout === 'cinema') {
    grid = carveCinema(size);
  } else if (config.layout === 'ward') {
    grid = carveWard(size);
  } else if (config.layout === 'cathedral') {
    grid = carveCathedral(size);
  } else if (config.layout === 'partyhall') {
    grid = carvePartyHall(size, rand);
  } else if (config.layout === 'blinds') {
    // LEVEL 188 reuses the room-and-corridor ward grid: small rooms open off
    // a central hallway, exactly the kind of places a window can watch from.
    grid = carveWard(size);
  } else if (config.layout === 'hotel188') {
    grid = carveHotel188(size);
  } else if (config.layout === 'cheat363') {
    grid = carveCheat363(size);
  } else if (config.layout === 'manila') {
    grid = carveManila(size);
  } else if (config.layout === 'portal') {
    grid = carvePortalHall(size);
  } else if (config.openYard) {
    // An open, sunlit yard: a sealed wall around a mostly empty lawn with a
    // handful of solid block buildings as landmarks and cover.
    grid = Array.from({ length: size }, (_, z) =>
      Array.from({ length: size }, (_, x) => (x === 0 || z === 0 || x === size - 1 || z === size - 1 ? 1 : 0)),
    );
    const buildings = [
      [4, 4, 5, 3],
      [size - 9, 5, 4, 4],
      [6, size - 8, 5, 3],
      [size - 10, size - 9, 5, 4],
      [Math.floor(size / 2) - 1, Math.floor(size / 2) - 1, 3, 3],
    ];
    for (const [bx, bz, bw, bh] of buildings) {
      for (let z = bz; z < bz + bh; z += 1) {
        for (let x = bx; x < bx + bw; x += 1) {
          if (x > 0 && z > 0 && x < size - 1 && z < size - 1) grid[z][x] = 1;
        }
      }
    }
  } else {
    grid = carveMaze(size, rand);
  }

  let lobbyMeta = null;
  if (config.portalField) {
    // v1.28: Manila is a real small room carved into Level 0, not a teleport.
    // The liminal 2:01–3:00 showcase is a built-in Level 0 annex as well.
    lobbyMeta = carveLobby0Extras(grid, size);
    portals.push(...lobbyMeta.portals);
    // v1.64 — no Red Room door: its entry is a collapsing floor pocket. Reuse
    // the old hidden corner as that trap; Room checks this cell on every tick.
    const redX = size - 5;
    const redZ = 4;
    clearRect(grid, redX - 1, redZ - 1, 3, 3);
    for (let z = redZ - 1; z <= redZ + 1; z += 1) {
      for (let x = redX - 1; x <= redX + 1; x += 1) lobbyMeta.reserved.add(`${x},${z}`);
    }
    lobbyMeta.redFall = { x: redX, z: redZ };
  } else if (config.layout === 'manila') {
    const center = cellToWorld(13, 12, size);
    const returnCells = [[7, 6], [19, 6], [7, 18], [19, 18]];
    returnCells.forEach(([cx, cz], index) => {
      const pos = cellToWorld(cx, cz, size);
      addPortal(portals, `manila-return-${index}`, 'return', cx, cz, size, {
        x: center.x - pos.x,
        z: center.z - pos.z,
      }, {
        targetLevel: 0,
        targetPortal: 'l0-manila-arrive',
        label: '回到大厅的深色橡木门',
      });
    });
  } else if (config.redTrap) {
    // Target-only anchor for the one-way arrival from Level 0's red corner.
    // Facing south (yaw 0) matches the approach direction into that corner.
    const anchor = findDirectedFloorCell(grid, size, 0, 1, portals, 0.25);
    if (anchor) {
      addPortal(portals, 'red-arrival', 'return', anchor.x, anchor.z, size, { x: 0, z: 1 }, {
        radius: 0.05,
        arriveDistance: 1.9,
        targetPortal: null,
        arriveYaw: 0,
        label: '红室入口接缝',
      });
    }
  } else if (config.layout === 'portal') {
    const mid = Math.floor(size / 2);
    const hubCenter = cellToWorld(8.5, 7.5, size);
    const hubPortal = (id, kind, cx, cz, options) => {
      const pos = cellToWorld(cx, cz, size);
      addPortal(portals, id, kind, cx, cz, size, { x: hubCenter.x - pos.x, z: hubCenter.z - pos.z }, options);
    };
    hubPortal('gallery-return', 'return', 6, 6, {
      targetLevel: 21,
      targetPortal: 'manila-gallery',
      // Arrival from manila-gallery: keep walking east, as at the source seam.
      arriveYaw: Math.PI / 2,
      label: '回到马尼拉房间',
    });
    // Entering the isolated loop corridor from the hub: inward west means the
    // player walks east into the corner; the loop-west anchor faces east too.
    addPortal(portals, 'gallery-loop-in', 'loop', 11, 6, size, { x: -1, z: 0 }, {
      targetPortal: 'gallery-loop-west',
      label: '故障长廊',
    });
    hubPortal('gallery-mirror-in', 'mirror', 6, 9, {
      targetPortal: 'gallery-mirror-out',
      gravity: true,
      // Arrival from mirror-out: the source approach is south (yaw 0).
      arriveYaw: 0,
      label: '镜像房',
    });
    addPortal(portals, 'gallery-loop-west', 'loop', 5, 18, size, { x: 1, z: 0 }, {
      targetPortal: 'gallery-loop-east',
      glitch: true,
      label: '回环西端',
    });
    addPortal(portals, 'gallery-loop-east', 'loop', size - 9, 18, size, { x: -1, z: 0 }, {
      targetPortal: 'gallery-loop-west',
      glitch: true,
      label: '回环东端',
    });
    addPortal(portals, 'gallery-loop-exit', 'loop', mid, 21, size, { x: 0, z: -1 }, {
      targetPortal: 'gallery-hub-arrive',
      glitch: true,
      label: '长廊中段的侧门',
    });
    addPortal(portals, 'gallery-hub-arrive', 'return', 8, 9, size, { x: 0, z: 1 }, {
      targetPortal: null,
      radius: 0.05,
      arriveDistance: 1.9,
      arriveYaw: 0,
      label: '回廊侧门抵达点',
    });
    addPortal(portals, 'gallery-mirror-out', 'mirror', 7, 28, size, { x: 0, z: -1 }, {
      targetPortal: 'gallery-mirror-in',
      gravity: false,
      // Arrival from mirror-in: source approach is north-west of the hub seam.
      arriveYaw: Math.atan2(-2.5, 1.5),
      label: '从镜像房回到枢纽',
    });
  } else if (config.layout === 'hotel188') {
    // Easter egg from the reference tutorial: the far end of the glass gallery
    // is a one-way hidden seam into LEVEL 363 "You Cheated".
    addPortal(portals, 'cheat-seam', 'cheat', 41, 4, size, { x: -1, z: 0 }, {
      targetLevel: 23,
      targetPortal: 'cheat-arrival',
      oneWay: true,
      preserveHeading: true,
      label: '玻璃长廊尽头的接缝',
    });
  } else if (config.layout === 'cheat363') {
    // Target-only anchor; arrival faces east, matching the approach into the
    // Level 188 glass-gallery seam.
    addPortal(portals, 'cheat-arrival', 'return', 2, 17, size, { x: 1, z: 0 }, {
      targetPortal: null,
      radius: 0.05,
      arriveDistance: 1.9,
      arriveYaw: Math.PI / 2,
      label: 'LEVEL 363 入口接缝',
    });
  }

  const bfsStart = config.layout === 'pipedreams' && pipeDreamsMeta
    ? pipeDreamsMeta.spawnCell
    : { x: 1, z: 1 };
  const dist = bfsDistances(grid, bfsStart.x, bfsStart.z);

  let floorCells = [];
  for (let z = 1; z < size - 1; z += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      if (grid[z][x] === 0) floorCells.push({ x, z, dist: dist[z][x], degree: degree(grid, x, z) });
    }
  }
  // Some v1.23 layouts contain a physically isolated annex linked only by
  // portals. It must never be used for pickups, tasks, exits or monsters,
  // otherwise the normal reachability contract would break.
  let reachableCells = floorCells.filter((cell) => cell.dist >= 0);
  let portalCells = portals.map((portal) => ({
    x: Math.floor(portal.x / CELL + size / 2),
    z: Math.floor(portal.z / CELL + size / 2),
  }));
  let nearPortal = (x, z, margin = 1) =>
    portalCells.some((portal) => Math.abs(portal.x - x) <= margin && Math.abs(portal.z - z) <= margin);

  let exitCell = reachableCells[0] ?? floorCells[0];
  for (const cell of floorCells) {
    if (cell.dist < 0 || nearPortal(cell.x, cell.z, 0)) continue;
    if (lobbyMeta?.reserved.has(`${cell.x},${cell.z}`)) continue;
    if (cell.dist > exitCell.dist || (cell.dist === exitCell.dist && cell.degree === 1 && exitCell.degree !== 1)) {
      exitCell = cell;
    }
  }
  // Level ! is a timed straight-line escape: its elevator must stay at the
  // far east end of the running lane, never in a decorative seam alcove.
  if (config.escapeRun) {
    const forcedExit = floorCells.find((cell) => cell.x === size - 2 && cell.z === Math.floor(size / 2));
    if (forcedExit) exitCell = forcedExit;
  } else if (config.layout === 'hotel188') {
    // The TV-wall room at the south end has the final exit.
    const forcedExit = floorCells.find((cell) => cell.x === 21 && cell.z === 43);
    if (forcedExit) exitCell = forcedExit;
  } else if (config.layout === 'towerhotel' && hotelMeta) {
    // v1.62 — keep the final exit in the boiler room even though its entrance
    // door cell is sealed behind a padlock until the hotel trade is done.
    const forcedExit = floorCells.find((cell) =>
      cell.x === hotelMeta.boiler.x0 && cell.z === hotelMeta.boiler.z0);
    if (forcedExit) exitCell = forcedExit;
  } else if (config.layout === 'cheat363') {
    const forcedExit = floorCells.find((cell) => cell.x === size - 2 && cell.z === 17);
    if (forcedExit) exitCell = forcedExit;
  } else if (config.layout === 'hub') {
    const forcedExit = floorCells.find((cell) => cell.x === size - 2 && cell.z === size - 2);
    if (forcedExit) exitCell = forcedExit;
  } else if (config.layout === 'floor4') {
    const forcedExit = floorCells.find((cell) => cell.x === size - 2 && cell.z === size - 2);
    if (forcedExit) exitCell = forcedExit;
  } else if (config.layout === 'pipedreams' && pipeDreamsMeta) {
    const forcedExit = floorCells.find((cell) =>
      cell.x === pipeDreamsMeta.exitCell.x && cell.z === pipeDreamsMeta.exitCell.z);
    if (forcedExit) exitCell = forcedExit;
  } else if (config.layout === 'levelfun' && levelFunMeta) {
    const forcedExit = floorCells.find((cell) =>
      cell.x === levelFunMeta.exitCell.x && cell.z === levelFunMeta.exitCell.z);
    if (forcedExit) exitCell = forcedExit;
  }

  // v1.51 — green exit lamp at the boiler-room exit (visible in P8).
  if (hotelMeta) {
    const exitPos = cellToWorld(exitCell.x, exitCell.z, size);
    hotelMeta.specialProps.push({
      type: 'exitLamp', x: exitPos.x, z: exitPos.z, yaw: 0, worldH: 0.7, widthScale: 0.7,
    });
  }

  let exitNeighbor = null;
  for (const [dx, dz] of DIRS) {
    if (!isWallAt(grid, exitCell.x + dx, exitCell.z + dz)) {
      exitNeighbor = { dx: -dx, dz: -dz };
      break;
    }
  }
  if (!exitNeighbor) exitNeighbor = { dx: 0, dz: -1 };

  // v1.44: every layer gets an invisible "infinite corridor" seam pair. A seam
  // may only live in a straight corridor slice; if the layout has none, two
  // straight corridors are inserted first (tubes in open halls / spurs carved
  // into thick wall masses). The pair never touches a designed exit or the
  // spawn route. Level 0 keeps its authored liminal corridor loop instead.
  const hasSameLevelLoop = portals.some((portal) =>
    portal.kind === 'loop' && !Number.isInteger(portal.targetLevel) && Boolean(portal.targetPortal));
  let seamReserved = new Set();
  if (!hasSameLevelLoop && config.layout !== 'pipedreams') {
    const exitWorld = cellToWorld(exitCell.x, exitCell.z, size);
    const existingForSeam = [...portals, { x: exitWorld.x, z: exitWorld.z }];
    if (!findGenericSeamPair(grid, size, existingForSeam, config, exitCell)) {
      const seamForbidden = new Set();
      const forbidSeamRect = (x0, z0, x1, z1, r = 0) => {
        for (let z = Math.max(1, z0 - r); z <= Math.min(size - 2, z1 + r); z += 1) {
          for (let x = Math.max(1, x0 - r); x <= Math.min(size - 2, x1 + r); x += 1) {
            seamForbidden.add(`${x},${z}`);
          }
        }
      };
      const forbidSeamCell = (x, z, r = 1) => forbidSeamRect(x, z, x, z, r);
      forbidSeamCell(1, 1, 4);
      forbidSeamCell(exitCell.x, exitCell.z, 6);
      for (const portal of portals) forbidSeamCell(portal.cellX, portal.cellZ, 3);
      if (garageMeta) {
        for (const room of garageMeta.rooms) forbidSeamRect(room.x - 1, room.z - 1, room.x + 4, room.z + 4, 1);
        for (const car of garageMeta.cars) forbidSeamCell(car.x, car.z, 2);
        for (const room of garageMeta.whiteRooms ?? []) {
          forbidSeamRect(room.x0 - 1, room.z0 - 1, room.x1 + 1, room.z1 + 1, 1);
        }
        forbidSeamCell(garageMeta.elevatorCell.x, garageMeta.elevatorCell.z, 2);
      }
      if (hubMeta) {
        const corridor = hubMeta.corridor;
        forbidSeamRect(corridor.wallX - 1, corridor.z0 - 1, corridor.x1 + 1, corridor.z1 + 1, 1);
        forbidSeamRect(corridor.wallX - 1, corridor.entranceZ - 2, corridor.x1 + 1, corridor.entranceZ + 1, 1);
      }
      if (pipeDreamsMeta) {
        forbidSeamCell(pipeDreamsMeta.exitCell.x, pipeDreamsMeta.exitCell.z, 2);
        forbidSeamCell(pipeDreamsMeta.spawnCell.x, pipeDreamsMeta.spawnCell.z, 2);
        forbidSeamCell(pipeDreamsMeta.smilerCell.x, pipeDreamsMeta.smilerCell.z, 2);
      }
      if (electricalMeta) {
        for (const cell of electricalMeta.breakerCells) forbidSeamCell(cell.x, cell.z, 1);
        for (const door of electricalMeta.doors) forbidSeamRect(door.x, door.z0, door.x, door.z1, 2);
      }
      if (officeCountMeta) {
        for (const key of officeCountMeta.reserved) {
          const [x, z] = key.split(',').map(Number);
          forbidSeamCell(x, z, 1);
        }
        forbidSeamCell(officeCountMeta.taskCell.x, officeCountMeta.taskCell.z, 2);
        forbidSeamRect(officeCountMeta.door.x0, officeCountMeta.door.z, officeCountMeta.door.x1, officeCountMeta.door.z, 2);
      }
      if (hotelMeta) {
        for (const cell of hotelMeta.jellyCells) forbidSeamCell(cell.x, cell.z, 1);
      forbidSeamCell(hotelMeta.tradeCell.x, hotelMeta.tradeCell.z, 1);
      forbidSeamCell(hotelMeta.portraitCell.x, hotelMeta.portraitCell.z, 1);
      for (const cell of hotelMeta.codeCells) forbidSeamCell(cell.x, cell.z, 1);
      for (const cell of hotelMeta.boilerValveCells) forbidSeamCell(cell.x, cell.z, 1);
      forbidSeamCell(hotelMeta.boiler.entranceX, hotelMeta.boiler.z0, 2);
      forbidSeamRect(hotelMeta.boiler.x0 - 1, hotelMeta.boiler.z0 - 1, hotelMeta.boiler.x1 + 1, hotelMeta.boiler.z1 + 1, 1);
    }
      if (levelFunMeta) {
        for (const cell of levelFunMeta.tableCells) forbidSeamCell(cell.x, cell.z, 1);
        forbidSeamCell(levelFunMeta.exitCell.x, levelFunMeta.exitCell.z, 3);
      }
      if (theEndMeta) {
        for (const cell of theEndMeta.vhsCells) forbidSeamCell(cell.x, cell.z, 1);
        forbidSeamCell(theEndMeta.taskCell.x, theEndMeta.taskCell.z, 2);
      }
      if (lobbyMeta) {
        for (const key of lobbyMeta.reserved) {
          const [x, z] = key.split(',').map(Number);
          forbidSeamCell(x, z, 0);
        }
      }
      seamReserved = ensureGenericSeamCorridors({
        grid, size, rand, config, portals, exitCell, forbidden: seamForbidden,
      });
      if (seamReserved.size) {
        // Walls may have removed floor cells and spurs may have added new ones.
        // Recompute reachability now so later item/task/monster pickers never
        // use a stale cell list, and keep inserted corridors free of content.
        const freshDist = bfsDistances(grid, 1, 1);
        floorCells = [];
        for (let z = 1; z < size - 1; z += 1) {
          for (let x = 1; x < size - 1; x += 1) {
            if (grid[z][x] === 0) {
              floorCells.push({ x, z, dist: freshDist[z][x], degree: degree(grid, x, z) });
            }
          }
        }
        reachableCells = floorCells.filter((cell) =>
          cell.dist >= 0 && !seamReserved.has(`${cell.x},${cell.z}`));
      }
    }
    const pair = findGenericSeamPair(grid, size, existingForSeam, config, exitCell);
    if (pair) {
      const [first, second] = pair;
      addPortal(portals, 'seam-loop-a', 'loop', first.x, first.z, size, { x: first.dx, z: first.dz }, {
        targetPortal: 'seam-loop-b',
        preserveHeading: true,
        arriveDistance: SEAM_ARRIVE_DISTANCE,
        seamArrival: true,
        label: '无尽走廊',
      });
      addPortal(portals, 'seam-loop-b', 'loop', second.x, second.z, size, { x: second.dx, z: second.dz }, {
        targetPortal: 'seam-loop-a',
        preserveHeading: true,
        arriveDistance: SEAM_ARRIVE_DISTANCE,
        seamArrival: true,
        label: '无尽走廊',
      });
      portalCells = portals.map((portal) => ({
        x: Math.floor(portal.x / CELL + size / 2),
        z: Math.floor(portal.z / CELL + size / 2),
      }));
      nearPortal = (x, z, margin = 1) =>
        portalCells.some((portal) => Math.abs(portal.x - x) <= margin && Math.abs(portal.z - z) <= margin);
    }
  }
  upgradePortalTriggers(portals, grid, size);

  let startOpen = null;
  for (const [dx, dz] of DIRS) {
    if (!isWallAt(grid, 1 + dx, 1 + dz)) {
      startOpen = { dx, dz };
      break;
    }
  }
  if (!startOpen) startOpen = { dx: 1, dz: 0 };

  const used = new Set([`1,1`, `${exitCell.x},${exitCell.z}`]);
  if (pipeDreamsMeta) used.add(`${pipeDreamsMeta.spawnCell.x},${pipeDreamsMeta.spawnCell.z}`);
  for (const portal of portalCells) used.add(`${portal.x},${portal.z}`);
  for (const key of seamReserved) used.add(key);
  if (lobbyMeta) {
    for (const key of lobbyMeta.reserved) used.add(key);
  }
  if (officeCountMeta) {
    for (const key of officeCountMeta.reserved) used.add(key);
  }
  if (levelFunMeta) {
    for (const cell of levelFunMeta.tableCells) used.add(`${cell.x},${cell.z}`);
  }
  if (config.layout === 'hotel188') {
    // Reserve the forced spider spawn and TV-wall console cell before pickup
    // / task selection so random supplies never overlap them.
    used.add('37,7');
    used.add('17,41');
  }
  const chosen = [];
  const minDistObjective = Math.max(4, Math.floor(size * 0.2));

  function pickCell(minDist, spacing, preferDeadEnd = false, requireWall = false) {
    for (let attemptSpacing = spacing; attemptSpacing >= 0; attemptSpacing -= 2) {
      const pool = reachableCells.filter((cell) => {
        if (cell.dist < minDist) return false;
        if (used.has(`${cell.x},${cell.z}`)) return false;
        if (nearPortal(cell.x, cell.z, 1)) return false;
        if (requireWall) {
          const againstWall = DIRS.some(([dx, dz]) => isWallAt(grid, cell.x + dx, cell.z + dz));
          if (!againstWall) return false;
        }
        if (attemptSpacing > 0) {
          for (const other of chosen) {
            if (Math.abs(other.x - cell.x) + Math.abs(other.z - cell.z) < attemptSpacing) return false;
          }
        }
        return true;
      });
      if (!pool.length) continue;
      const weighted = preferDeadEnd ? pool.filter((cell) => cell.degree === 1) : [];
      const source = weighted.length ? weighted : pool;
      return source[Math.floor(rand() * source.length)];
    }
    return null;
  }

  const items = [];
  let serial = 0;
  const containerStyles = {
    lobby: 'drawer',
    warehouse: 'locker',
    pool: 'locker',
    courtyard: 'crate',
    carnival: 'crate',
    fun: 'cabinet',
    office: 'drawer',
    run: 'medcabinet',
    mall: 'drawer',
    parking: 'locker',
    greenhouse: 'crate',
    airport: 'locker',
    cinema: 'cabinet',
    ward: 'medcabinet',
    redroom: 'crate',
    blinds: 'drawer',
    cathedral: 'cabinet',
    ossuary: 'crate',
    partyhall: 'cabinet',
    toyroom: 'drawer',
    circus: 'cabinet',
  };
  const containerDepths = { drawer: 0.62, locker: 0.56, cabinet: 0.58, medcabinet: 0.3, crate: 0.66 };
  function addItem(type, minDist, spacing, preferDeadEnd = false) {
    // Every item must sit against a wall inside a searchable container, never
    // floating in the middle of the corridor.
    const cell = pickCell(minDist, spacing, preferDeadEnd, true);
    if (!cell) return;
    used.add(`${cell.x},${cell.z}`);
    chosen.push(cell);
    const pos = cellToWorld(cell.x, cell.z, size);
    const walls = DIRS.filter(([dx, dz]) => isWallAt(grid, cell.x + dx, cell.z + dz));
    const wall = walls[Math.floor(rand() * walls.length)] ?? [0, -1];
    const style = containerStyles[config.theme] ?? 'drawer';
    const inset = CELL / 2 - 0.25 - (containerDepths[style] ?? 0.58) / 2;
    const alongJitter = (rand() - 0.5) * 0.5;
    const x = pos.x + wall[0] * inset + (wall[0] === 0 ? alongJitter : 0);
    const z = pos.z + wall[1] * inset + (wall[1] === 0 ? alongJitter : 0);
    const placed = {
      id: `i${serial++}`,
      type,
      x,
      z,
      cellX: cell.x,
      cellZ: cell.z,
      container: {
        style,
        x,
        z,
        wallX: wall[0],
        wallZ: wall[1],
      },
    };
    items.push(placed);
    return placed;
  }

  function addSafeRoomItem(type, cellX, cellZ, wall, docId = null) {
    const pos = cellToWorld(cellX, cellZ, size);
    const style = 'cabinet';
    const inset = CELL / 2 - 0.25 - 0.58 / 2;
    const x = pos.x + wall[0] * inset;
    const z = pos.z + wall[1] * inset;
    used.add(`${cellX},${cellZ}`);
    chosen.push({ x: cellX, z: cellZ });
    const placed = {
      id: `i${serial++}`,
      type,
      x,
      z,
      cellX,
      cellZ,
      container: { style, x, z, wallX: wall[0], wallZ: wall[1] },
    };
    if (docId !== null) placed.docId = docId;
    items.push(placed);
    return placed;
  }

  function addGarageKey(cellX, cellZ, wallX, wallZ) {
    const pos = cellToWorld(cellX, cellZ, size);
    const style = 'locker';
    const inset = CELL / 2 - 0.25 - 0.56 / 2;
    const x = pos.x + wallX * inset;
    const z = pos.z + wallZ * inset;
    used.add(`${cellX},${cellZ}`);
    chosen.push({ x: cellX, z: cellZ });
    const placed = {
      id: `i${serial++}`,
      type: 'elevator_key',
      x,
      z,
      cellX,
      cellZ,
      container: { style, x, z, wallX, wallZ },
    };
    items.push(placed);
    return placed;
  }

  // The physical Level 0 Manila room is a real safe pocket: its supplies are
  // deliberately placed inside the 3×3-cell chamber rather than scattered.
  if (lobbyMeta?.manilaRoom) {
    addSafeRoomItem('almond', 15, 15, [-1, 0]);
    addSafeRoomItem('battery', 17, 15, [1, 0]);
    addSafeRoomItem('bandage', 15, 17, [-1, 0]);
    addSafeRoomItem('almond', 17, 17, [1, 0]);
    addSafeRoomItem('megfile', 16, 17, [0, 1], 0);
  }
  if (lobbyMeta) {
    addSafeRoomItem('flashlight', 22, 7, [1, 0]);
  }
  if (garageMeta) {
    for (const room of garageMeta.rooms) addGarageKey(room.key.x, room.key.z, room.key.wallX, room.key.wallZ);
  }
  if (hotelMeta) {
    for (const jelly of hotelMeta.jellyCells) {
      addSafeRoomItem('moth_jelly', jelly.x, jelly.z, jelly.wall);
    }
    for (const supply of hotelMeta.supplyCells) {
      addSafeRoomItem(supply.type, supply.x, supply.z, supply.wall);
    }
  }
  if (theEndMeta) {
    for (const tape of theEndMeta.vhsCells) {
      addSafeRoomItem('vhs', tape.x, tape.z, tape.wall);
    }
  }
  const safeExtras = { almond: 0, battery: 0, bandage: 0, megfile: 0 };
  if (lobbyMeta?.manilaRoom) {
    safeExtras.almond += 2;
    safeExtras.battery += 1;
    safeExtras.bandage += 1;
    safeExtras.megfile += 1;
  }
  if (hotelMeta) {
    for (const supply of hotelMeta.supplyCells) {
      safeExtras[supply.type] = (safeExtras[supply.type] ?? 0) + 1;
    }
  }

  for (let i = 0; i < config.fuses; i += 1) {
    addItem('fuse', minDistObjective, 5, i === 0);
  }
  if (config.keycard && !config.ladderKey) addItem('keycard', minDistObjective, 5, true);
  for (let i = 0; i < Math.max(0, config.almonds - (safeExtras?.almond ?? 0)); i += 1) {
    addItem('almond', Math.max(3, Math.floor(size * 0.14)), 3, false);
  }
  for (let i = 0; i < Math.max(0, config.batteries - (safeExtras?.battery ?? 0)); i += 1) {
    addItem('battery', Math.max(3, Math.floor(size * 0.14)), 3, false);
  }
  for (const [type, count] of [
    ['bandage', Math.max(0, (config.bandages ?? 1) - (safeExtras?.bandage ?? 0))],
    ['sedative', config.sedatives ?? 1],
    ['energy', config.energies ?? 1],
  ]) {
    for (let i = 0; i < count; i += 1) {
      addItem(type, Math.max(3, Math.floor(size * 0.14)), 3, false);
    }
  }
  for (const type of config.foods ?? []) {
    addItem(type, Math.max(3, Math.floor(size * 0.12)), 3, false);
  }
  for (let i = 0; i < Math.max(0, (config.megfiles ?? 0) - (safeExtras?.megfile ?? 0)); i += 1) {
    const placed = addItem('megfile', Math.max(3, Math.floor(size * 0.12)), 3, false);
    if (placed) placed.docId = i + (safeExtras?.megfile ?? 0);
  }
  for (let i = 0; i < (config.crtTvs ?? 0); i += 1) {
    addItem('crt', Math.max(3, Math.floor(size * 0.12)), 4, false);
  }
  for (let i = 0; i < (config.ladderParts ?? 0); i += 1) {
    addItem('ladder_part', Math.max(4, Math.floor(size * 0.16)), 5, false);
  }

  const monsterCells = [];
  const spawnCells = [];
  const monsterTypes = [
    ...Array(config.hounds).fill('hound'),
    ...Array(config.smilers).fill('smiler'),
    ...Array(config.facelings ?? 0).fill('faceling'),
    ...Array(config.partygoers ?? 0).fill('partygoer'),
    ...Array(config.skinstealers ?? 0).fill('skinstealer'),
    ...Array(config.bacterias ?? 0).fill('bacteria'),
    ...Array(config.clumps ?? 0).fill('clump'),
    ...Array(config.watchers ?? 0).fill('watcher'),
    ...Array(config.scratchers ?? 0).fill('scratcher'),
    ...Array(config.deathmoths ?? 0).fill('deathmoth'),
    ...Array(config.wretches ?? 0).fill('wretch'),
    ...Array(config.bone_thieves ?? 0).fill('bone_thief'),
    ...Array(config.party_hosts ?? 0).fill('party_host'),
    ...Array(config.killjoys ?? 0).fill('killjoy'),
    ...Array(config.kitties ?? 0).fill('kitty'),
    ...Array(config.jesters ?? 0).fill('jester'),
    ...Array(config.windows ?? 0).fill('window'),
    ...Array(config.spiders ?? 0).fill('spider'),
  ];
  for (const type of monsterTypes) {
    const minDist = config.escapeRun ? 1 : Math.floor(size * 0.45);
    const spacing = config.escapeRun ? 1 : 3;
    const requireWall = type === 'window';
    const hubSmilerCell = hubMeta ? { x: hubMeta.corridor.x1, z: hubMeta.corridor.z1 - 1 } : null;
    const pipeSmilerCell = pipeDreamsMeta ? { ...pipeDreamsMeta.smilerCell } : null;
    let cell = hubMeta && type === 'smiler' && hubSmilerCell
      && !used.has(`${hubSmilerCell.x},${hubSmilerCell.z}`)
      ? hubSmilerCell
      : pipeDreamsMeta && type === 'smiler' && pipeSmilerCell
        && !used.has(`${pipeSmilerCell.x},${pipeSmilerCell.z}`)
        ? pipeSmilerCell
      : type === 'spider' && config.layout === 'hotel188'
        ? { x: 37, z: 7 }
        : type === 'deathmoth' && config.layout === 'towerhotel' && hotelMeta
          ? { x: hotelMeta.corridor.x + 4, z: hotelMeta.boiler.z0 + 3 }
        : pickCell(minDist, spacing, type === 'smiler', requireWall);
    if (!cell) cell = pickCell(config.escapeRun ? 1 : 4, 1, type === 'smiler', requireWall);
    if (!cell) continue;
    let wall = null;
    if (requireWall) {
      for (const [dx, dz] of DIRS) {
        if (isWallAt(grid, cell.x + dx, cell.z + dz)) {
          wall = { dx, dz };
          break;
        }
      }
      if (!wall) wall = { dx: 0, dz: -1 };
    }
    used.add(`${cell.x},${cell.z}`);
    chosen.push(cell);
    monsterCells.push({ type, cell, wall });
  }

  // Puzzle terminals. Each level has one main terminal; its payload is a real
  // seed-generated logic puzzle (lights-out, riddle lock, pipes, Simon, pairs,
  // Mastermind) defined in shared/puzzles.js.
  const tasks = [];
  let taskSerial = 0;
  for (const definition of config.tasks ?? []) {
    for (let i = 0; i < definition.count; i += 1) {
      let cell = null;
      if (definition.type === 'tvwall' && config.layout === 'hotel188') {
        cell = { x: 17, z: 41 };
      } else if (lobbyMeta && definition.type === 'ladder') {
        cell = { x: 20, z: 1 };
      } else if (lobbyMeta && definition.type === 'pitfalls') {
        cell = lobbyMeta.balanceRoom
          ? { x: lobbyMeta.balanceRoom.beamX, z: lobbyMeta.balanceRoom.goalZ }
          : { x: 22, z: 1 };
      } else if (garageMeta && definition.type === 'elevator') {
        cell = { ...garageMeta.elevatorCell };
      } else if (garageMeta && definition.type === 'keyturn') {
        cell = { ...garageMeta.keyRoom.taskCell };
      } else if (electricalMeta && definition.type === 'breaker') {
        cell = { ...electricalMeta.breakerCells[i % electricalMeta.breakerCells.length] };
      } else if (officeCountMeta && definition.type === 'officecode') {
        cell = { ...officeCountMeta.taskCell };
      } else if (hotelMeta && definition.type === 'hoteltrade') {
        cell = { ...hotelMeta.tradeCell };
      } else if (hotelMeta && definition.type === 'portraitorder') {
        cell = { ...hotelMeta.portraitCell };
      } else if (hotelMeta && definition.type === 'hotelmailbox') {
        cell = { ...hotelMeta.mailboxCells[i % hotelMeta.mailboxCells.length] };
      } else if (hotelMeta && definition.type === 'hotelcode') {
        cell = { ...hotelMeta.codeCells[i % hotelMeta.codeCells.length] };
      } else if (hotelMeta && definition.type === 'boilervalve') {
        cell = { ...hotelMeta.boilerValveCells[i % hotelMeta.boilerValveCells.length] };
      } else if (theEndMeta && definition.type === 'enddesk') {
        cell = { ...theEndMeta.taskCell };
      } else if (config.layout === 'hub') {
        if (definition.type === 'hubterminal') cell = { x: 7 + i * 6, z: 1 };
        else if (definition.type === 'hubpower') cell = { x: 23 + i, z: 5 };
        else if (definition.type === 'hubcomputer') cell = { x: Math.floor(size / 2), z: 1 };
        else if (definition.type === 'hubgate') cell = { x: size - 8, z: 1 };
        else if (definition.type === 'huboverride') cell = { x: 30, z: 14 };
        if (!cell) {
          cell = pickCell(Math.max(4, Math.floor(size * 0.18)), 5, false);
        }
      } else if (config.layout === 'floor4' && floor4Meta) {
        if (definition.type === 'huboverride') cell = { ...floor4Meta.taskCell };
        if (!cell) cell = pickCell(Math.max(4, Math.floor(size * 0.18)), 5, false);
      } else {
        cell = pickCell(Math.max(4, Math.floor(size * 0.18)), 5, false);
        if (!cell) cell = pickCell(4, 1, false);
      }
      if (!cell) continue;
      used.add(`${cell.x},${cell.z}`);
      chosen.push(cell);
      const pos = cellToWorld(cell.x, cell.z, size);
      // Put every terminal near a wall. Wall consoles mount at eye / chest height;
      // floor consoles stand against the same wall, leaving the corridor open.
      let wallX = 0;
      let wallZ = -1;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (isWallAt(grid, cell.x + dx, cell.z + dz)) {
          wallX = dx;
          wallZ = dz;
          break;
        }
      }
      const wallMounted = TASK_INFO[definition.type]?.mount === 'wall';
      const inset = wallMounted ? CELL / 2 - 0.28 : CELL / 2 - 0.72;
      const along = wallX !== 0 ? [0, 1] : [1, 0];
      const alongJitter = (rand() * 2 - 1) * 0.38;
      const taskInfo = TASK_INFO[definition.type] ?? {};
      const puzzleType = Object.prototype.hasOwnProperty.call(taskInfo, 'puzzle') ? taskInfo.puzzle : config.puzzle;
      const puzzle = puzzleType
        ? createPuzzle(puzzleType, (seed ^ Math.imul(taskSerial + 1, 0x9e3779b1)) >>> 0)
        : null;
      if (officeCountMeta && definition.type === 'officecode' && puzzle) {
        puzzle.answer = officeCountMeta.code;
        puzzle.digits = officeCountMeta.code.length;
        puzzle.prompt = '只数计数房里面：椅子、桌子、饮水机、书堆各有多少件，按这个顺序连写。';
      }
      if (hotelMeta && definition.type === 'hotelcode' && puzzle) {
        puzzle.answer = hotelMeta.lockCode;
        puzzle.digits = puzzle.answer.length;
        puzzle.prompt = '235 号客房的挂锁：大堂 6 个邮箱的 LOOK UP 纸条会指出当前门码（三组候选之一）。';
      }
      if (hotelMeta && definition.type === 'portraitorder' && puzzle) {
        puzzle.kind = 'portrait';
        puzzle.items = ['童年', '少年', '青年', '中年', '老年'];
        puzzle.secret = ['童年', '少年', '青年', '中年', '老年'];
        puzzle.clues = [
          { before: '童年', after: '少年' },
          { before: '少年', after: '青年' },
          { before: '青年', after: '中年' },
          { before: '中年', after: '老年' },
        ];
      }
      if (definition.type === 'arcadepad' && puzzle) {
        puzzle.answer = '931';
        puzzle.digits = 3;
        puzzle.prompt = '票根上印着电梯号码 931。';
      }
      if (definition.type === 'typewriter' && puzzle) {
        puzzle.answer = '3752';
        puzzle.digits = 4;
        puzzle.prompt = '便签上的顺序：3 → 7 → 5 → 2。';
      }
      tasks.push({
        id: `task${taskSerial++}`,
        type: definition.type,
        letter: definition.type === 'hotelmailbox'
          ? hotelMeta?.mailboxCells[i % hotelMeta.mailboxCells.length]?.letter ?? null
          : null,
        x: pos.x + wallX * inset + along[0] * alongJitter,
        z: pos.z + wallZ * inset + along[1] * alongJitter,
        wallX,
        wallZ,
        puzzle,
        cellX: cell.x,
        cellZ: cell.z,
      });
    }
  }

  const spawn = config.layout === 'pipedreams' && pipeDreamsMeta
    ? { x: pipeDreamsMeta.spawn.x, z: pipeDreamsMeta.spawn.z }
    : cellToWorld(1, 1, size);
  const startYaw = config.layout === 'pipedreams' && pipeDreamsMeta
    ? pipeDreamsMeta.spawn.yaw
    : Math.atan2(startOpen.dx, startOpen.dz);

  return {
    seed,
    levelIndex,
    size,
    grid,
    start: {
      x: spawn.x,
      z: spawn.z,
      yaw: startYaw,
    },
    exit: {
      x: cellToWorld(exitCell.x, exitCell.z, size).x,
      z: cellToWorld(exitCell.x, exitCell.z, size).z,
      cellX: exitCell.x,
      cellZ: exitCell.z,
      // Unit vector from the exit cell toward the wall the door is mounted on.
      doorWallX: exitNeighbor.dx,
      doorWallZ: exitNeighbor.dz,
    },
    items,
    portals,
    manilaRoom: lobbyMeta?.manilaRoom ?? null,
    liminal: lobbyMeta?.liminal ?? null,
    redFall: lobbyMeta?.redFall ?? null,
    balanceRoom: lobbyMeta?.balanceRoom ?? null,
    flashlightRoom: lobbyMeta?.flashlightRoom ?? null,
    garage: garageMeta,
    hub: hubMeta,
    floor4: floor4Meta,
    pipeDreams: pipeDreamsMeta,
    electrical: electricalMeta,
    officeCount: officeCountMeta,
    hotel: hotelMeta,
    levelFun: levelFunMeta,
    theEnd: theEndMeta,
    tableHides: levelFunMeta?.tableHides ?? null,
    specialProps: [
      ...(lobbyMeta?.specialProps ?? []),
      ...(garageMeta?.specialProps ?? []),
      ...(officeCountMeta?.specialProps ?? []),
      ...(levelFunMeta?.specialProps ?? []),
      ...(hotelMeta?.specialProps ?? []),
      ...(pipeDreamsMeta?.specialProps ?? []),
    ],
    sideDoors,
    escapeSpawn,
    escapeObstacles,
    spiderHide: config.layout === 'hotel188' ? { x0: 31, z0: 3, x1: 40, z1: 4 } : null,
    spiderZone: config.layout === 'hotel188' ? { x0: 31, z0: 6, x1: 42, z1: 8 } : null,
    tasks,
    monsters: monsterCells.map((entry, index) => {
      const pos = cellToWorld(entry.cell.x, entry.cell.z, size);
      if (entry.type === 'window' && entry.wall) {
        // Mount the entity on the inner face of the wall (1.62 m toward the
        // wall from the cell centre, leaving it inside walkable space for LOS).
        const { dx, dz } = entry.wall;
        return {
          id: `m${index}`,
          type: 'window',
          x: pos.x + dx * 1.62,
          z: pos.z + dz * 1.62,
          yaw: Math.atan2(-dx, -dz),
          mount: true,
        };
      }
      return {
        id: `m${index}`,
        type: entry.type,
        x: pos.x + (rand() - 0.5) * 0.7,
        z: pos.z + (rand() - 0.5) * 0.7,
        yaw: rand() * Math.PI * 2,
      };
    }),
  };
}

/**
 * A* over the floor grid. Returns cell coordinates from (but excluding) start to target.
 */
export function findPath(grid, fromX, fromZ, toX, toZ) {
  const size = grid.length;
  const sx = Math.max(0, Math.min(size - 1, fromX));
  const sz = Math.max(0, Math.min(size - 1, fromZ));
  const tx = Math.max(0, Math.min(size - 1, toX));
  const tz = Math.max(0, Math.min(size - 1, toZ));
  if (grid[sz]?.[sx] !== 0 || grid[tz]?.[tx] !== 0) return [];
  if (sx === tx && sz === tz) return [{ x: tx, z: tz }];

  const key = (x, z) => z * size + x;
  const gScore = new Map([[key(sx, sz), 0]]);
  const cameFrom = new Map();
  const fScore = new Map([[key(sx, sz), Math.abs(tx - sx) + Math.abs(tz - sz)]]);
  const open = new Set([key(sx, sz)]);
  const closed = new Set();

  while (open.size) {
    let currentKey = -1;
    let best = Infinity;
    for (const k of open) {
      const f = fScore.get(k) ?? Infinity;
      if (f < best) {
        best = f;
        currentKey = k;
      }
    }
    if (currentKey < 0) break;
    const cx = currentKey % size;
    const cz = Math.floor(currentKey / size);
    if (cx === tx && cz === tz) {
      const path = [];
      let cur = currentKey;
      while (cur !== key(sx, sz)) {
        path.push({ x: cur % size, z: Math.floor(cur / size) });
        cur = cameFrom.get(cur);
        if (cur === undefined) return [];
      }
      return path.reverse();
    }
    open.delete(currentKey);
    closed.add(currentKey);
    const cg = gScore.get(currentKey) ?? Infinity;
    for (const [dx, dz] of DIRS) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= size || nz >= size || grid[nz][nx] !== 0) continue;
      const nk = key(nx, nz);
      if (closed.has(nk)) continue;
      const tentative = cg + 1;
      if (tentative >= (gScore.get(nk) ?? Infinity)) continue;
      cameFrom.set(nk, currentKey);
      gScore.set(nk, tentative);
      fScore.set(nk, tentative + Math.abs(tx - nx) + Math.abs(tz - nz));
      open.add(nk);
    }
  }
  return [];
}
