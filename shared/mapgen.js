import { CELL, LEVELS, TASK_INFO, levelSeed } from './config.js';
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

function carveOpenHall(size) {
  const grid = walledGrid(size);
  clearRect(grid, 1, 1, size - 2, size - 2);
  return grid;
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
  const dist = bfsDistances(grid, 1, 1);

  const floorCells = [];
  for (let z = 1; z < size - 1; z += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      if (grid[z][x] === 0) floorCells.push({ x, z, dist: dist[z][x], degree: degree(grid, x, z) });
    }
  }

  let exitCell = floorCells[0];
  for (const cell of floorCells) {
    if (cell.dist > exitCell.dist || (cell.dist === exitCell.dist && cell.degree === 1 && exitCell.degree !== 1)) {
      exitCell = cell;
    }
  }

  let exitNeighbor = null;
  for (const [dx, dz] of DIRS) {
    if (!isWallAt(grid, exitCell.x + dx, exitCell.z + dz)) {
      exitNeighbor = { dx: -dx, dz: -dz };
      break;
    }
  }
  if (!exitNeighbor) exitNeighbor = { dx: 0, dz: -1 };

  let startOpen = null;
  for (const [dx, dz] of DIRS) {
    if (!isWallAt(grid, 1 + dx, 1 + dz)) {
      startOpen = { dx, dz };
      break;
    }
  }
  if (!startOpen) startOpen = { dx: 1, dz: 0 };

  const used = new Set([`1,1`, `${exitCell.x},${exitCell.z}`]);
  const chosen = [];
  const minDistObjective = Math.max(4, Math.floor(size * 0.2));

  function pickCell(minDist, spacing, preferDeadEnd = false, requireWall = false) {
    for (let attemptSpacing = spacing; attemptSpacing >= 0; attemptSpacing -= 2) {
      const pool = floorCells.filter((cell) => {
        if (cell.dist < minDist) return false;
        if (used.has(`${cell.x},${cell.z}`)) return false;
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
    items.push({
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
    });
  }

  for (let i = 0; i < config.fuses; i += 1) {
    addItem('fuse', minDistObjective, 5, i === 0);
  }
  if (config.keycard) addItem('keycard', minDistObjective, 5, true);
  for (let i = 0; i < config.almonds; i += 1) {
    addItem('almond', Math.max(3, Math.floor(size * 0.14)), 3, false);
  }
  for (let i = 0; i < config.batteries; i += 1) {
    addItem('battery', Math.max(3, Math.floor(size * 0.14)), 3, false);
  }
  for (const [type, count] of [
    ['bandage', config.bandages ?? 1],
    ['sedative', config.sedatives ?? 1],
    ['energy', config.energies ?? 1],
  ]) {
    for (let i = 0; i < count; i += 1) {
      addItem(type, Math.max(3, Math.floor(size * 0.14)), 3, false);
    }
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
  ];
  for (const type of monsterTypes) {
    const minDist = config.escapeRun ? 1 : Math.floor(size * 0.45);
    const spacing = config.escapeRun ? 1 : 3;
    let cell = pickCell(minDist, spacing, type === 'smiler');
    if (!cell) cell = pickCell(config.escapeRun ? 1 : 4, 1, type === 'smiler');
    if (!cell) continue;
    if (!cell) continue;
    used.add(`${cell.x},${cell.z}`);
    chosen.push(cell);
    monsterCells.push({ type, cell });
  }

  // Puzzle terminals. Each level has one main terminal; its payload is a real
  // seed-generated logic puzzle (lights-out, riddle lock, pipes, Simon, pairs,
  // Mastermind) defined in shared/puzzles.js.
  const tasks = [];
  let taskSerial = 0;
  for (const definition of config.tasks ?? []) {
    for (let i = 0; i < definition.count; i += 1) {
      let cell = pickCell(Math.max(4, Math.floor(size * 0.18)), 5, false);
      if (!cell) cell = pickCell(4, 1, false);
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
      const puzzle = config.puzzle
        ? createPuzzle(config.puzzle, (seed ^ Math.imul(taskSerial + 1, 0x9e3779b1)) >>> 0)
        : null;
      tasks.push({
        id: `task${taskSerial++}`,
        type: definition.type,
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

  const spawn = cellToWorld(1, 1, size);

  return {
    seed,
    levelIndex,
    size,
    grid,
    start: {
      x: spawn.x,
      z: spawn.z,
      yaw: Math.atan2(startOpen.dx, startOpen.dz),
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
    sideDoors,
    escapeSpawn,
    escapeObstacles,
    tasks,
    monsters: monsterCells.map((entry, index) => {
      const pos = cellToWorld(entry.cell.x, entry.cell.z, size);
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
