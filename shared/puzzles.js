// Original, seed-deterministic puzzle definitions shared by the Room (server),
// browser overlay and tests. None of these are copied from another game.

export const SIMON_COLORS = [
  { id: 'red', label: '红灯', color: '#ff6f61' },
  { id: 'blue', label: '蓝灯', color: '#66b8ff' },
  { id: 'yellow', label: '黄灯', color: '#ffd45c' },
  { id: 'green', label: '绿灯', color: '#7fe092' },
];

export const PAIR_SYMBOLS = [
  { id: 'moon', glyph: '☾', label: '月亮', color: '#ffe6a6' },
  { id: 'star', glyph: '✦', label: '星星', color: '#9ddcff' },
  { id: 'flower', glyph: '✿', label: '花', color: '#ffaad5' },
  { id: 'key', glyph: '⚿', label: '钥匙', color: '#f5cf74' },
  { id: 'eye', glyph: '◉', label: '眼睛', color: '#b6efc1' },
  { id: 'heart', glyph: '♥', label: '心', color: '#ff8793' },
];

export const MASTERMIND_COLORS = [
  { id: 'amber', label: '琥珀', color: '#f4c15d' },
  { id: 'crimson', label: '朱红', color: '#f06d72' },
  { id: 'teal', label: '青绿', color: '#55d6c2' },
  { id: 'violet', label: '紫罗', color: '#b690ff' },
  { id: 'ivory', label: '象牙', color: '#fff1d0' },
];

const LIGHTS_MASKS = [
  [0, 1, 3],
  [0, 1, 2, 4],
  [1, 2, 5],
  [0, 3, 4, 6],
  [1, 3, 4, 5, 7],
  [2, 4, 5, 8],
  [3, 6, 7],
  [4, 6, 7, 8],
  [5, 7, 8],
];

function seededRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function pickOne(items, random) {
  return items[Math.floor(random() * items.length)];
}

export function rotatePipeMask(mask, turns) {
  let result = mask & 15;
  for (let i = 0; i < ((turns % 4) + 4) % 4; i += 1) {
    result = ((result << 1) & 15) | ((result >> 3) & 1);
  }
  return result;
}

export function applyLightClick(board, index) {
  const next = [...board];
  for (const cell of LIGHTS_MASKS[index]) next[cell] = next[cell] ? 0 : 1;
  return next;
}

export function findLightsOutSolution(board) {
  const start = board.reduce((mask, value, index) => mask | ((value ? 1 : 0) << index), 0);
  const goal = (1 << 9) - 1;
  if (start === goal) return [];
  const parent = new Map();
  parent.set(start, { from: null, click: null });
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const state = queue[head];
    for (let cell = 0; cell < 9; cell += 1) {
      let next = state;
      for (const toggled of LIGHTS_MASKS[cell]) next ^= 1 << toggled;
      if (parent.has(next)) continue;
      parent.set(next, { from: state, click: cell });
      if (next === goal) {
        const clicks = [];
        for (let cursor = goal; parent.get(cursor).click !== null; cursor = parent.get(cursor).from) {
          clicks.push(parent.get(cursor).click);
        }
        clicks.reverse();
        return clicks;
      }
      queue.push(next);
    }
  }
  return null;
}

function createLightsOut(random) {
  let board = new Array(9).fill(1);
  const clicks = new Set();
  for (let cell = 0; cell < 9; cell += 1) {
    if (random() < 0.42) {
      clicks.add(cell);
      board = applyLightClick(board, cell);
    }
  }
  if (clicks.size < 2) {
    clicks.add(0);
    clicks.add(1);
    board = applyLightClick(board, 0);
    board = applyLightClick(board, 1);
  }
  if (board.every(Boolean)) {
    clicks.add(4);
    board = applyLightClick(board, 4);
  }
  return { type: 'lightsout', size: 3, board };
}

const KEYPAD_RIDDLES = [
  { prompt: '三位数：百位是 4，十位是百位的一半，个位比十位大 3。', answer: '425' },
  { prompt: '三位数：十位是 4；百位与十位之和为 9；个位是百位减 1。', answer: '544' },
  { prompt: '四位数：前两位是 17 的两倍，后两位是 3 的平方。', answer: '3409' },
  { prompt: '三位数：百位是 3；十位与个位相同；三位数字之和是 15。', answer: '366' },
  { prompt: '四位数：千位与个位都是 7，百位是 0，十位是 2。', answer: '7027' },
  { prompt: '仓库盘点：扳手 6 把、灯泡 3 只、电池 8 节、胶带 1 卷。按“电池－扳手－灯泡－胶带”的顺序输入。', answer: '8361' },
];

function createKeypad(random) {
  const riddle = pickOne(KEYPAD_RIDDLES, random);
  return { type: 'keypad', prompt: riddle.prompt, answer: riddle.answer, digits: riddle.answer.length };
}

function serpentineMasks(size) {
  const order = [];
  for (let row = 0; row < size; row += 1) {
    for (let step = 0; step < size; step += 1) {
      const col = row % 2 === 0 ? step : size - 1 - step;
      order.push(row * size + col);
    }
  }
  const masks = new Array(size * size).fill(0);
  for (let i = 0; i < order.length; i += 1) {
    const cell = order[i];
    for (const neighbour of [order[i - 1], order[i + 1]]) {
      if (neighbour === undefined) continue;
      const delta = neighbour - cell;
      if (delta === -size) masks[cell] |= 1; // north
      else if (delta === 1) masks[cell] |= 2; // east
      else if (delta === size) masks[cell] |= 4; // south
      else if (delta === -1) masks[cell] |= 8; // west
    }
  }
  return masks;
}

export function pipesConnected(puzzle, rotations) {
  if (!Array.isArray(rotations) || rotations.length !== puzzle.tiles.length) return false;
  const size = puzzle.size;
  const masks = puzzle.tiles.map((tile, i) => rotatePipeMask(tile.base, tile.rot + (Number(rotations[i]) || 0)));
  const seen = new Set([0]);
  const queue = [0];
  const directions = [
    { bit: 1, dx: 0, dz: -1, opposite: 4 },
    { bit: 2, dx: 1, dz: 0, opposite: 8 },
    { bit: 4, dx: 0, dz: 1, opposite: 1 },
    { bit: 8, dx: -1, dz: 0, opposite: 2 },
  ];
  while (queue.length) {
    const cell = queue.shift();
    if (cell === size * size - 1) return true;
    const x = cell % size;
    const z = Math.floor(cell / size);
    for (const dir of directions) {
      if (!(masks[cell] & dir.bit)) continue;
      const nx = x + dir.dx;
      const nz = z + dir.dz;
      if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
      const next = nz * size + nx;
      if (seen.has(next) || !(masks[next] & dir.opposite)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return false;
}

function createPipes(random) {
  const size = 4;
  const bases = serpentineMasks(size);
  const tiles = bases.map((base) => ({ base, rot: Math.floor(random() * 4) }));
  const puzzle = { type: 'pipes', size, tiles };
  const zeros = new Array(size * size).fill(0);
  if (pipesConnected(puzzle, zeros)) {
    tiles[0].rot = (tiles[0].rot + 1) % 4;
    if (tiles[0].rot === 0) tiles[0].rot = 1;
  }
  return puzzle;
}

function createSimon(random) {
  const sequence = [];
  for (let i = 0; i < 4; i += 1) sequence.push(pickOne(SIMON_COLORS, random).id);
  return { type: 'simon', sequence, flashMs: 480 };
}

function createPairs(random) {
  const cards = shuffled([...PAIR_SYMBOLS, ...PAIR_SYMBOLS].map((symbol) => symbol.id), random);
  return { type: 'pairs', cards };
}

const SLIDE_NEIGHBORS = [
  [1, 3],
  [0, 2, 4],
  [1, 5],
  [0, 4, 6],
  [1, 3, 5, 7],
  [2, 4, 8],
  [3, 7],
  [4, 6, 8],
  [5, 7],
];

function createSliding(random) {
  const tiles = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  const scramble = [];
  let blank = 8;
  let previousBlank = -1;
  for (let step = 0; step < 42; step += 1) {
    const options = SLIDE_NEIGHBORS[blank].filter((cell) => cell !== previousBlank);
    const pick = options[Math.floor(random() * options.length)];
    [tiles[blank], tiles[pick]] = [tiles[pick], tiles[blank]];
    scramble.push(blank);
    previousBlank = blank;
    blank = pick;
  }
  // The scramble is a list of tile indexes to click in order to solve it from
  // the generated board (reverse the shuffle).
  const isSolved = tiles.every((value, index) => (index === 8 ? value === 0 : value === index + 1));
  if (isSolved) {
    const pick = SLIDE_NEIGHBORS[blank][0];
    [tiles[blank], tiles[pick]] = [tiles[pick], tiles[blank]];
    scramble.push(blank);
  }
  return { type: 'sliding', size: 3, tiles, scramble };
}

const ORDER_LABELS = ['A', 'B', 'C', 'D', 'E'];

function createOrdering(random) {
  const secret = shuffled(ORDER_LABELS, random);
  const clues = [];
  for (let i = 0; i < secret.length - 1; i += 1) {
    clues.push({ before: secret[i], after: secret[i + 1] });
  }
  // One extra non-adjacent relation adds context without making the chain ambiguous.
  if (secret.length > 3) {
    const i = Math.floor(random() * 2);
    clues.push({ before: secret[i], after: secret[i + 2] });
  }
  return { type: 'ordering', items: [...ORDER_LABELS], secret: [...secret], clues };
}

function createMastermind(random) {
  const secret = shuffled(MASTERMIND_COLORS.map((color) => color.id), random).slice(0, 4);
  return { type: 'mastermind', secret, palette: MASTERMIND_COLORS.map((color) => color.id) };
}

// ---------------------------------------------------------------- late wings
// v1.12: five mechanisms unique to levels 9–13.

// L9 parking garage: pick fuses whose amperage adds up exactly to the target.
const FUSE_AMPS = [3, 4, 5, 6, 7, 8, 9, 11, 12, 14, 16, 18, 22, 25];

function createFuses(random) {
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const fuses = shuffled(FUSE_AMPS, random).slice(0, 8);
    const count = 3 + Math.floor(random() * 3);
    const solution = shuffled([...fuses.keys()], random)
      .slice(0, count)
      .sort((a, b) => a - b);
    const target = solution.reduce((sum, index) => sum + fuses[index], 0);
    if (fuses.includes(target)) continue;
    return { type: 'fuses', fuses, target, solution };
  }
  return { type: 'fuses', fuses: [4, 6, 9, 11, 12, 14, 17, 20], target: 24, solution: [0, 7] };
}

export function fuseAnswerValid(puzzle, answer) {
  if (!Array.isArray(answer) || !answer.length) return false;
  const indexes = new Set(answer);
  if (indexes.size !== answer.length) return false;
  let total = 0;
  for (const index of answer) {
    if (!Number.isInteger(index) || index < 0 || index >= puzzle.fuses.length) return false;
    total += puzzle.fuses[index];
  }
  return total === puzzle.target;
}

// L10 greenhouse: a 4×4 nonogram. Numbers describe runs of watered cells.
export function nonogramRuns(line) {
  const runs = [];
  let run = 0;
  for (const value of line) {
    if (value) run += 1;
    else if (run) {
      runs.push(run);
      run = 0;
    }
  }
  if (run) runs.push(run);
  return runs;
}

export function gardenSolved(puzzle, cells) {
  if (!Array.isArray(cells) || cells.length !== puzzle.size * puzzle.size) return false;
  const size = puzzle.size;
  for (let row = 0; row < size; row += 1) {
    if (nonogramRuns(cells.slice(row * size, row * size + size).map(Boolean)).join(',') !== puzzle.rowClues[row].join(',')) {
      return false;
    }
  }
  for (let col = 0; col < size; col += 1) {
    const column = [];
    for (let row = 0; row < size; row += 1) column.push(Boolean(cells[row * size + col]));
    if (nonogramRuns(column).join(',') !== puzzle.colClues[col].join(',')) return false;
  }
  return true;
}

function createGarden(random) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const size = 4;
    const solution = Array.from({ length: size * size }, () => (random() < 0.52 ? 1 : 0));
    const filled = solution.reduce((sum, value) => sum + value, 0);
    if (filled < 6 || filled > 11) continue;
    const rowClues = [];
    const colClues = [];
    for (let i = 0; i < size; i += 1) {
      rowClues.push(nonogramRuns(solution.slice(i * size, i * size + size)));
      colClues.push(nonogramRuns(Array.from({ length: size }, (_, j) => solution[j * size + i])));
    }
    if (rowClues.every((clue) => clue.length <= 1) && colClues.every((clue) => clue.length <= 1)) continue;
    return { type: 'garden', size, solution, rowClues, colClues };
  }
  return { type: 'garden', size: 4, solution: [1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1, 0, 1, 1, 0, 1], rowClues: [[2, 1], [3], [1, 1], [2, 1]], colClues: [[1, 2], [2, 1], [2], [2, 1]] };
}

// L11 airport: four glyphs stand for four different digits. Equations narrow
// the mapping down to exactly one solution, then the departure code is read.
export const CIPHER_SYMBOLS = [
  { id: 'tri', glyph: '▲' },
  { id: 'dot', glyph: '●' },
  { id: 'square', glyph: '■' },
  { id: 'diamond', glyph: '◆' },
];

const CIPHER_IDS = CIPHER_SYMBOLS.map((symbol) => symbol.id);
const CIPHER_GLYPH = Object.fromEntries(CIPHER_SYMBOLS.map((symbol) => [symbol.id, symbol.glyph]));
const CIPHER_INDEX = Object.fromEntries(CIPHER_IDS.map((id, index) => [id, index]));

const CIPHER_MAPPINGS = (() => {
  const result = [];
  for (let a = 1; a <= 9; a += 1) {
    for (let b = 1; b <= 9; b += 1) {
      if (b === a) continue;
      for (let c = 1; c <= 9; c += 1) {
        if (c === a || c === b) continue;
        for (let d = 1; d <= 9; d += 1) {
          if (d === a || d === b || d === c) continue;
          result.push([a, b, c, d]);
        }
      }
    }
  }
  return result;
})();

function cipherEquationHolds(eq, digits) {
  const a = digits[CIPHER_INDEX[eq.a]];
  const b = eq.b === undefined ? null : digits[CIPHER_INDEX[eq.b]];
  switch (eq.kind) {
    case 'sum':
      return a + b === eq.value;
    case 'diff':
      return a - b === eq.value;
    case 'product':
      return a * b === eq.value;
    case 'times':
      return a * eq.factor === eq.value;
    case 'gt':
      return a > b;
    case 'parity':
      return (a % 2 === 1) === eq.odd;
    case 'equal':
      return a === eq.value;
    default:
      return false;
  }
}

function describeCipherEquation(eq) {
  const ga = CIPHER_GLYPH[eq.a];
  const gb = eq.b === undefined ? '' : CIPHER_GLYPH[eq.b];
  switch (eq.kind) {
    case 'sum':
      return `${ga} + ${gb} = ${eq.value}`;
    case 'diff':
      return `${ga} − ${gb} = ${eq.value}`;
    case 'product':
      return `${ga} × ${gb} = ${eq.value}`;
    case 'times':
      return `${ga} × ${eq.factor} = ${eq.value}`;
    case 'gt':
      return `${ga} 大于 ${gb}`;
    case 'parity':
      return `${ga} 是${eq.odd ? '奇数' : '偶数'}`;
    case 'equal':
      return `${ga} = ${eq.value}`;
    default:
      return '';
  }
}

function createCipher(random) {
  const digits = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], random).slice(0, 4);
  const mapping = Object.fromEntries(CIPHER_IDS.map((id, index) => [id, digits[index]]));
  const candidates = [];
  for (let i = 0; i < CIPHER_IDS.length; i += 1) {
    for (let j = i + 1; j < CIPHER_IDS.length; j += 1) {
      const a = CIPHER_IDS[i];
      const b = CIPHER_IDS[j];
      const va = mapping[a];
      const vb = mapping[b];
      candidates.push({ kind: 'sum', a, b, value: va + vb });
      candidates.push({ kind: 'product', a, b, value: va * vb });
      candidates.push(va > vb ? { kind: 'diff', a, b, value: va - vb } : { kind: 'diff', a: b, b: a, value: vb - va });
      candidates.push(va > vb ? { kind: 'gt', a, b } : { kind: 'gt', a: b, b: a });
    }
  }
  for (const id of CIPHER_IDS) {
    candidates.push({ kind: 'times', a: id, factor: 2, value: mapping[id] * 2 });
    candidates.push({ kind: 'parity', a: id, odd: mapping[id] % 2 === 1 });
  }

  let possible = CIPHER_MAPPINGS;
  const equations = [];
  for (const eq of shuffled(candidates, random)) {
    if (equations.length >= 6 || possible.length === 1) break;
    const next = possible.filter((entry) => cipherEquationHolds(eq, entry));
    if (next.length === possible.length || !next.length) continue;
    equations.push(eq);
    possible = next;
  }
  for (const id of shuffled([...CIPHER_IDS], random)) {
    if (possible.length === 1) break;
    const eq = { kind: 'equal', a: id, value: mapping[id] };
    possible = possible.filter((entry) => cipherEquationHolds(eq, entry));
    equations.push(eq);
  }
  for (const eq of equations) eq.text = describeCipherEquation(eq);
  const sequence = Array.from({ length: 4 }, () => pickOne(CIPHER_IDS, random));
  return {
    type: 'cipher',
    symbols: CIPHER_SYMBOLS,
    equations,
    sequence,
    answer: sequence.map((id) => String(mapping[id])).join(''),
    digits: 4,
  };
}

// L12 cinema: each reel has five matching frames and one wrong one. The
// difference is a different glyph, a tilt, or a missing stamp.
const FILM_GLYPHS = ['☾', '✦', '✿', '◆', '▲', '●', '✚', '◈'];
const FILM_TONES = ['#ffd27a', '#ff9db5', '#8fe6d0', '#b8b1ff', '#ffb36b'];

function createFrames(random) {
  const modes = shuffled(['glyph', 'tilt', 'stamp'], random);
  const rounds = modes.map((mode) => {
    const glyph = pickOne(FILM_GLYPHS, random);
    const altGlyph = pickOne(FILM_GLYPHS.filter((entry) => entry !== glyph), random);
    const tone = pickOne(FILM_TONES, random);
    const odd = Math.floor(random() * 6);
    const frames = Array.from({ length: 6 }, (_, index) => {
      const isOdd = index === odd;
      return {
        glyph: mode === 'glyph' && isOdd ? altGlyph : glyph,
        tilt: mode === 'tilt' && isOdd,
        stamp: mode === 'stamp' ? !isOdd : true,
        tone,
      };
    });
    return { mode, frames, odd };
  });
  return { type: 'frames', rounds };
}

// L13 ward: measure an exact amount with three jugs (fill, empty, pour).
const POURING_CONFIGS = [
  [3, 5, 8],
  [5, 8, 12],
  [4, 7, 9],
  [3, 7, 10],
  [5, 9, 13],
  [2, 5, 7],
];

export function pourTransition(caps, state, move) {
  if (!Array.isArray(state) || state.length !== caps.length || !move) return null;
  const next = state.map((value, index) => Math.max(0, Math.min(caps[index], Number(value) || 0)));
  if (move.type === 'fill' || move.type === 'empty') {
    const jug = move.jug;
    if (!Number.isInteger(jug) || jug < 0 || jug >= caps.length) return null;
    const target = move.type === 'fill' ? caps[jug] : 0;
    if (next[jug] === target) return null;
    next[jug] = target;
    return next;
  }
  if (move.type === 'pour') {
    const { from, to } = move;
    if ([from, to].some((jug) => !Number.isInteger(jug) || jug < 0 || jug >= caps.length) || from === to) return null;
    const amount = Math.min(next[from], caps[to] - next[to]);
    if (amount <= 0) return null;
    next[from] -= amount;
    next[to] += amount;
    return next;
  }
  return null;
}

export function enumeratePouring(caps) {
  const start = new Array(caps.length).fill(0);
  const keyOf = (state) => state.join(',');
  const seen = new Map([[keyOf(start), { state: start, depth: 0, path: [] }]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const state = queue[head];
    const entry = seen.get(keyOf(state));
    const moves = [];
    for (let jug = 0; jug < caps.length; jug += 1) {
      moves.push({ type: 'fill', jug });
      moves.push({ type: 'empty', jug });
      for (let to = 0; to < caps.length; to += 1) {
        if (to !== jug) moves.push({ type: 'pour', from: jug, to });
      }
    }
    for (const move of moves) {
      const next = pourTransition(caps, state, move);
      if (!next) continue;
      const key = keyOf(next);
      if (seen.has(key)) continue;
      seen.set(key, { state: next, depth: entry.depth + 1, path: [...entry.path, move] });
      queue.push(next);
    }
  }
  return [...seen.values()];
}

function createPouring(random) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const caps = [...pickOne(POURING_CONFIGS, random)];
    const choices = enumeratePouring(caps).filter(
      (entry) => entry.depth >= 4 && entry.depth <= 8 && entry.state.some((value) => value > 0 && !caps.includes(value)),
    );
    if (!choices.length) continue;
    const firstArrivals = [];
    for (const entry of choices) {
      // The UI completes the moment a jug shows the target amount, so the
      // stored path must not already contain that amount in an earlier state.
      let state = new Array(caps.length).fill(0);
      const seenEarlier = new Set();
      for (let step = 0; step < entry.path.length; step += 1) {
        state = pourTransition(caps, state, entry.path[step]);
        const isFinal = step === entry.path.length - 1;
        for (const value of state) {
          if (value <= 0 || caps.includes(value) || seenEarlier.has(value)) continue;
          seenEarlier.add(value);
          if (isFinal) firstArrivals.push({ entry, amount: value });
        }
      }
    }
    if (!firstArrivals.length) continue;
    const picked = pickOne(firstArrivals, random);
    return { type: 'pouring', caps, amount: picked.amount, solution: picked.entry.path.map((move) => ({ ...move })) };
  }
  return {
    type: 'pouring',
    caps: [3, 5, 8],
    amount: 4,
    solution: [
      { type: 'fill', jug: 1 },
      { type: 'pour', from: 1, to: 0 },
      { type: 'empty', jug: 0 },
      { type: 'pour', from: 1, to: 0 },
      { type: 'fill', jug: 1 },
      { type: 'pour', from: 1, to: 0 },
    ],
  };
}

export function mastermindScore(secret, guess) {
  let exact = 0;
  for (let i = 0; i < secret.length; i += 1) if (secret[i] === guess[i]) exact += 1;
  let misplaced = 0;
  for (const color of new Set([...secret, ...guess])) {
    if (secret.includes(color) && guess.includes(color)) {
      const inSecret = secret.filter((entry) => entry === color).length;
      const inGuess = guess.filter((entry) => entry === color).length;
      misplaced += Math.min(inSecret, inGuess);
    }
  }
  return { exact, misplaced: misplaced - exact };
}

function createBalance(rand) {
  const sequence = [];
  let last = '';
  let run = 0;
  for (let i = 0; i < 6; i += 1) {
    let side = rand() < 0.5 ? 'Q' : 'E';
    if (side === last) run += 1;
    else {
      last = side;
      run = 1;
    }
    if (run > 2) {
      side = side === 'Q' ? 'E' : 'Q';
      last = side;
      run = 1;
    }
    sequence.push(side);
  }
  return { type: 'balance', sequence, steps: sequence.length };
}

function createColorCopy(rand) {
  const palette = ['red', 'blue', 'green', 'yellow'];
  const sequence = palette.slice();
  for (let i = sequence.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [sequence[i], sequence[j]] = [sequence[j], sequence[i]];
  }
  return { type: 'colorcopy', sequence, palette };
}

// v1.67 — The Hub terminals in the reference are "find the same column"
// screens, not numeric keypads. Four columns are shown; only one matches the
// four-symbol target above them.
function createMatchColumns(rand) {
  const glyphs = ['▲', '●', '■', '◆', '✚', '★'];
  const target = Array.from({ length: 4 }, () => glyphs[Math.floor(rand() * glyphs.length)]);
  const options = [target.slice()];
  for (let k = 0; k < 3; k += 1) {
    const option = target.slice();
    const current = glyphs.indexOf(target[k]);
    option[k] = glyphs[(current + 1 + (k % 2)) % glyphs.length];
    options.push(option);
  }
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return {
    type: 'matchcolumns',
    target,
    options,
    answer: options.findIndex((option) => option.join('') === target.join('')),
    rows: 4,
  };
}

// v1.69 — The Hub's POWER MANAGER panel: five upright levers, flip them all
// on to restore the outpost power. This is a switch panel, not a logic puzzle.
function createPowerGate() {
  return {
    type: 'powergate',
    levers: [0, 0, 0, 0, 0],
    target: [1, 1, 1, 1, 1],
    count: 5,
  };
}

// v1.73 — The Hub's Gate.exe CRT screen: after the M.E.G. password login the
// player runs the program from a Windows-style file window, as in P1.
function createGateExe() {
  return {
    type: 'gateexe',
    file: 'Gate.exe',
    target: true,
  };
}

function createPassword() {
  return { type: 'password', answer: 'itheardyou' };
}

const CREATORS = {
  lightsout: createLightsOut,
  keypad: createKeypad,
  pipes: createPipes,
  simon: createSimon,
  pairs: createPairs,
  sliding: createSliding,
  ordering: createOrdering,
  mastermind: createMastermind,
  fuses: createFuses,
  garden: createGarden,
  cipher: createCipher,
  frames: createFrames,
  pouring: createPouring,
  balance: createBalance,
  colorcopy: createColorCopy,
  matchcolumns: createMatchColumns,
  powergate: createPowerGate,
  gateexe: createGateExe,
  password: createPassword,
};

export const PUZZLE_TYPES = Object.keys(CREATORS);

export function createPuzzle(type, seed) {
  const creator = CREATORS[type];
  if (!creator) throw new Error(`Unknown puzzle type: ${type}`);
  return creator(seededRandom((seed ^ 0x5f3759df) >>> 0));
}

export function expectedAnswer(puzzle) {
  switch (puzzle.type) {
    case 'lightsout':
      return new Array(puzzle.size * puzzle.size).fill(1);
    case 'keypad':
      return puzzle.answer;
    case 'pipes':
      return puzzle.tiles.map((tile) => (4 - (tile.rot % 4)) % 4);
    case 'simon':
      return [...puzzle.sequence];
    case 'pairs':
      return { complete: true };
    case 'sliding':
      return puzzle.tiles.map((_, index) => (index === puzzle.size * puzzle.size - 1 ? 0 : index + 1));
    case 'ordering':
      return [...puzzle.secret];
    case 'mastermind':
      return [...puzzle.secret];
    case 'fuses':
      return [...puzzle.solution];
    case 'garden':
      return [...puzzle.solution];
    case 'cipher':
      return puzzle.answer;
    case 'frames':
      return puzzle.rounds.map((round) => round.odd);
    case 'pouring': {
      let state = new Array(puzzle.caps.length).fill(0);
      for (const move of puzzle.solution) state = pourTransition(puzzle.caps, state, move);
      return state;
    }
    case 'balance':
      return [...puzzle.sequence];
    case 'colorcopy':
      return [...puzzle.sequence];
    case 'matchcolumns':
      return puzzle.answer;
    case 'powergate':
      return [...puzzle.target];
    case 'gateexe':
      return true;
    case 'password':
      return puzzle.answer;
    default:
      return null;
  }
}

export function checkPuzzle(puzzle, answer) {
  if (!puzzle || answer === null || answer === undefined) return false;
  try {
    switch (puzzle.type) {
      case 'lightsout':
        return (
          Array.isArray(answer) &&
          answer.length === puzzle.size * puzzle.size &&
          answer.every((value) => Boolean(value))
        );
      case 'keypad':
        return String(answer).trim() === puzzle.answer;
      case 'pipes':
        return pipesConnected(puzzle, answer);
      case 'simon':
        return Array.isArray(answer) && answer.length === puzzle.sequence.length && answer.every((value, i) => value === puzzle.sequence[i]);
      case 'pairs':
        return Boolean(answer?.complete);
      case 'sliding': {
        if (!Array.isArray(answer) || answer.length !== puzzle.tiles.length) return false;
        return answer.every((value, index) => (index === answer.length - 1 ? value === 0 : value === index + 1));
      }
      case 'ordering':
        return Array.isArray(answer) && answer.length === puzzle.secret.length && answer.every((value, i) => value === puzzle.secret[i]);
      case 'mastermind':
        return Array.isArray(answer) && answer.length === puzzle.secret.length && answer.every((value, i) => value === puzzle.secret[i]);
      case 'fuses':
        return fuseAnswerValid(puzzle, answer);
      case 'garden':
        return gardenSolved(puzzle, answer);
      case 'cipher':
        return String(answer).trim() === puzzle.answer;
      case 'frames':
        return (
          Array.isArray(answer) &&
          answer.length === puzzle.rounds.length &&
          answer.every((value, index) => value === puzzle.rounds[index].odd)
        );
      case 'pouring':
        if (!Array.isArray(answer) || answer.length !== puzzle.caps.length) return false;
        if (!answer.every((value, index) => Number.isInteger(value) && value >= 0 && value <= puzzle.caps[index])) return false;
        if (!answer.includes(puzzle.amount)) return false;
        return enumeratePouring(puzzle.caps).some((entry) => entry.state.every((value, index) => value === answer[index]));
      case 'balance':
        return Array.isArray(answer)
          && answer.length === puzzle.sequence.length
          && answer.every((value, index) => value === puzzle.sequence[index]);
      case 'colorcopy':
        return Array.isArray(answer)
          && answer.length === puzzle.sequence.length
          && answer.every((value, index) => value === puzzle.sequence[index]);
      case 'matchcolumns':
        return Number(answer) === puzzle.answer;
      case 'powergate':
        return Array.isArray(answer)
          && answer.length === puzzle.levers.length
          && answer.every((value, index) => Number(value) === puzzle.target[index]);
      case 'gateexe':
        return answer === true;
      case 'password':
        return String(answer ?? '').trim().toLowerCase() === puzzle.answer;
      default:
        return false;
    }
  } catch {
    return false;
  }
}
