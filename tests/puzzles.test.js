import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, MAIN_LEVELS, TASK_INFO } from '../shared/config.js';
import {
  PUZZLE_TYPES,
  applyLightClick,
  checkPuzzle,
  createPuzzle,
  enumeratePouring,
  expectedAnswer,
  findLightsOutSolution,
  gardenSolved,
  mastermindScore,
  nonogramRuns,
  pipesConnected,
  pourTransition,
} from '../shared/puzzles.js';

test('every puzzle type is deterministic, solvable and rejects wrong answers', () => {
  for (const type of PUZZLE_TYPES) {
    for (let seed = 1; seed <= 24; seed += 1) {
      const puzzle = createPuzzle(type, seed * 9187 + 3);
      assert.equal(puzzle.type, type);
      assert.deepEqual(createPuzzle(type, seed * 9187 + 3), puzzle, 'same seed must create the same puzzle');
      const answer = expectedAnswer(puzzle);
      assert.equal(checkPuzzle(puzzle, answer), true, `${type} should accept its expected answer`);
      assert.equal(checkPuzzle(puzzle, null), false);
      assert.equal(checkPuzzle(puzzle, 'definitely not the answer'), false);
      if (type === 'lightsout') {
        assert.equal(checkPuzzle(puzzle, answer.map((value, i) => (i === 0 ? 0 : value))), false);
      } else if (type === 'keypad') {
        assert.equal(checkPuzzle(puzzle, `${answer}x`), false);
      } else if (type === 'pipes') {
        assert.equal(checkPuzzle(puzzle, answer.map((value, i) => (i === 0 ? (value + 1) % 4 : value))), false);
      } else if (type === 'simon') {
        assert.equal(checkPuzzle(puzzle, ['not-a-pad', ...answer.slice(1)]), false);
      } else if (type === 'pairs') {
        assert.equal(checkPuzzle(puzzle, { complete: false }), false);
      } else if (type === 'mastermind') {
        const wrong = [...answer];
        [wrong[0], wrong[1]] = [wrong[1], wrong[0]];
        assert.equal(checkPuzzle(puzzle, wrong), false);
      }
    }
  }
});

test('lights-out boards are solvable with the shared click solver', () => {
  for (let seed = 1; seed <= 30; seed += 1) {
    const puzzle = createPuzzle('lightsout', seed * 131);
    assert.equal(puzzle.board.length, 9);
    assert.equal(puzzle.board.every(Boolean), false, 'puzzle should not start solved');
    const clicks = findLightsOutSolution(puzzle.board);
    assert.ok(clicks && clicks.length > 0);
    let board = [...puzzle.board];
    for (const click of clicks) board = applyLightClick(board, click);
    assert.deepEqual(board, new Array(9).fill(1), 'the click sequence must light every breaker');
  }
});

test('pipes connectivity and mastermind feedback behave like the overlay', () => {
  for (let seed = 1; seed <= 20; seed += 1) {
    const puzzle = createPuzzle('pipes', seed * 733);
    assert.equal(pipesConnected(puzzle, new Array(puzzle.tiles.length).fill(0)), false, 'pipes start disconnected');
    assert.equal(pipesConnected(puzzle, expectedAnswer(puzzle)), true);
    assert.equal(pipesConnected(puzzle, expectedAnswer(puzzle).slice(0, 4)), false);
  }
  assert.deepEqual(mastermindScore(['amber', 'amber', 'teal', 'violet'], ['amber', 'violet', 'teal', 'amber']), {
    exact: 2,
    misplaced: 2,
  });
  const puzzle = createPuzzle('mastermind', 42);
  assert.equal(new Set(puzzle.secret).size, 4, 'the final color code has four distinct colors');
  assert.equal(mastermindScore(puzzle.secret, puzzle.secret).exact, 4);
});

test('fourteen levels use thirteen mechanics, one escape run and five advanced wings', () => {
  assert.deepEqual(PUZZLE_TYPES, [
    'lightsout', 'keypad', 'pipes', 'simon', 'pairs', 'sliding', 'ordering', 'mastermind',
    'fuses', 'garden', 'cipher', 'frames', 'pouring',
  ]);
  assert.deepEqual(LEVELS.map((level) => level.puzzle), [
    'lightsout', 'keypad', 'pipes', 'simon', 'pairs', 'sliding', 'ordering', null, 'mastermind',
    'fuses', 'garden', 'cipher', 'frames', 'pouring', null,
    'simon', 'keypad', 'sliding', 'pairs', 'frames',
  ]);
  assert.equal(LEVELS.length, 20);
  assert.equal(LEVELS[7].escapeRun, true);
  assert.equal(LEVELS[7].special, true);
  assert.equal(LEVELS.slice(9, 14).every((level) => Boolean(level.puzzle) && !level.escapeRun), true);
  assert.deepEqual(LEVELS.slice(9, 14).map((level) => level.theme), ['parking', 'greenhouse', 'airport', 'cinema', 'ward']);
  // v1.13.2: Red Room + Level ! are special detours; mainline keeps 13 chapters/puzzles.
  assert.equal(LEVELS[14].name, '红室');
  assert.equal(LEVELS[14].displayIndex, '0.1');
  assert.equal(LEVELS[14].special, true);
  assert.equal(LEVELS[14].noEscape, true);
  assert.equal(LEVELS[14].theme, 'redroom');
  assert.equal(LEVELS[14].tasks.length, 0);
  assert.equal(MAIN_LEVELS.length, 18);
  assert.equal(MAIN_LEVELS.some((level) => level.index === 7 || level.index === 14), false);
  // v1.21: five late chapters with new themes, entities and re-skinned puzzles.
  assert.deepEqual(LEVELS.slice(15).map((level) => level.name), ['紫晶圣堂', '藏骨堂', '永夜派对厅', '凯蒂的玩具屋', '镜中马戏团']);
  assert.deepEqual(LEVELS.slice(15).map((level) => level.theme), ['cathedral', 'ossuary', 'partyhall', 'toyroom', 'circus']);
  for (const level of LEVELS) {
    for (const type of [
      'facelings', 'partygoers', 'skinstealers', 'bacterias', 'clumps',
      'watchers', 'scratchers', 'deathmoths', 'wretches',
      'bone_thieves', 'party_hosts', 'killjoys', 'kitties', 'jesters',
    ]) {
      assert.ok(Number.isFinite(level[type]), `${level.name} should declare ${type}`);
    }
  }
});

test('v1.21 the five re-skinned chapter consoles keep the old puzzle mechanics but get their own copy', () => {
  const expected = {
    rosewindow: 'simon',
    bonelock: 'keypad',
    eternalcake: 'sliding',
    toypairs: 'pairs',
    mirrorframes: 'frames',
  };
  for (const [type, puzzle] of Object.entries(expected)) {
    const info = TASK_INFO[type];
    assert.ok(info, `missing TASK_INFO.${type}`);
    assert.equal(info.puzzle, puzzle);
    assert.ok(info.name && info.action && info.verb && info.detail);
    assert.ok(info.puzzleCopy?.kicker && info.puzzleCopy?.title && info.puzzleCopy?.intro, `${type} needs custom puzzle copy`);
    assert.notEqual(info.puzzleCopy.title, info.name);
  }
  assert.equal(new Set(Object.values(expected)).size, 5);
});

test('late-wing mechanics enforce nonogram, fuse, cipher, frame and pouring rules', () => {
  // Fuses: the stored solution sums to the target; empty / duplicates / wrong sums fail.
  for (let seed = 1; seed <= 30; seed += 1) {
    const puzzle = createPuzzle('fuses', seed * 193);
    const answer = expectedAnswer(puzzle);
    assert.equal(answer.reduce((sum, index) => sum + puzzle.fuses[index], 0), puzzle.target);
    assert.equal(new Set(answer).size, answer.length);
    assert.equal(checkPuzzle(puzzle, []), false);
    assert.equal(checkPuzzle(puzzle, [answer[0], answer[0], ...answer.slice(1)]), false);
    assert.equal(checkPuzzle(puzzle, answer.slice(1)), false, 'dropping a fuse should break the sum');
    const unused = [...puzzle.fuses.keys()].find((index) => !answer.includes(index));
    assert.equal(checkPuzzle(puzzle, [...answer, unused]), false, 'adding one extra fuse should overshoot');
  }

  // Garden: run-length encoding and per-row/per-column checks.
  assert.deepEqual(nonogramRuns([1, 1, 0, 1, 1, 1]), [2, 3]);
  assert.deepEqual(nonogramRuns([0, 0, 0, 0]), []);
  const garden = createPuzzle('garden', 991);
  assert.equal(garden.solution.length, 16);
  assert.equal(gardenSolved(garden, garden.solution), true);
  const brokenGarden = [...garden.solution];
  brokenGarden[0] = brokenGarden[0] ? 0 : 1;
  assert.equal(gardenSolved(garden, brokenGarden), false);
  assert.equal(checkPuzzle(garden, brokenGarden), false);

  // Cipher: brute-force every 4-symbol distinct-digit mapping; equations must leave exactly one.
  const cipher = createPuzzle('cipher', 5519);
  assert.equal(cipher.equations.length > 0, true);
  assert.equal(new Set(cipher.symbols.map((symbol) => symbol.id)).size, 4);
  const ids = cipher.symbols.map((symbol) => symbol.id);
  const valid = [];
  for (let a = 1; a <= 9; a += 1) for (let b = 1; b <= 9; b += 1) for (let c = 1; c <= 9; c += 1) for (let d = 1; d <= 9; d += 1) {
    if (new Set([a, b, c, d]).size !== 4) continue;
    const digits = { [ids[0]]: a, [ids[1]]: b, [ids[2]]: c, [ids[3]]: d };
    if (cipher.equations.every((eq) => cipherEquationHoldsForTest(eq, digits))) valid.push(digits);
  }
  assert.equal(valid.length, 1, 'cipher clues must narrow the mapping to exactly one');
  assert.equal(cipher.sequence.map((id) => valid[0][id]).join(''), cipher.answer);
  assert.equal(checkPuzzle(cipher, cipher.answer), true);
  assert.equal(checkPuzzle(cipher, cipher.answer.split('').reverse().join('')), false);

  // Frames: three rounds of six; exactly one different frame per round.
  const frames = createPuzzle('frames', 773);
  assert.equal(frames.rounds.length, 3);
  for (const round of frames.rounds) {
    assert.equal(round.frames.length, 6);
    const distinct = round.frames.map((frame) => JSON.stringify([frame.glyph, Boolean(frame.tilt), Boolean(frame.stamp)])).filter((value, index, list) => list.indexOf(value) === index);
    assert.equal(distinct.length, 2);
  }
  assert.equal(checkPuzzle(frames, expectedAnswer(frames)), true);
  const wrongFrames = expectedAnswer(frames);
  wrongFrames[0] = (wrongFrames[0] + 1) % 6;
  assert.equal(checkPuzzle(frames, wrongFrames), false);

  // Pouring: replay the stored BFS path; every intermediate state is valid and the answer is reachable.
  const pouring = createPuzzle('pouring', 601);
  let state = new Array(pouring.caps.length).fill(0);
  for (const move of pouring.solution) {
    const next = pourTransition(pouring.caps, state, move);
    assert.ok(next, 'every stored pouring move must be legal');
    state = next;
  }
  assert.deepEqual(state, expectedAnswer(pouring));
  assert.equal(state.includes(pouring.amount), true);
  assert.equal(checkPuzzle(pouring, state), true);
  assert.equal(enumeratePouring(pouring.caps).some((entry) => entry.state.every((value, index) => value === state[index])), true);
  const impossible = [...state];
  impossible[0] = pouring.caps[0] + 1;
  assert.equal(checkPuzzle(pouring, impossible), false);
  const empty = new Array(pouring.caps.length).fill(0);
  if (!empty.includes(pouring.amount)) assert.equal(checkPuzzle(pouring, empty), false);
});

function cipherEquationHoldsForTest(eq, digits) {
  if (eq.kind === 'equal') return digits[eq.a] === eq.value;
  if (eq.kind === 'parity') return (digits[eq.a] % 2 === 1) === eq.odd;
  if (eq.kind === 'times') return digits[eq.a] * eq.factor === eq.value;
  const a = digits[eq.a];
  const b = eq.b === undefined ? null : digits[eq.b];
  if (eq.kind === 'sum') return a + b === eq.value;
  if (eq.kind === 'diff') return a - b === eq.value;
  if (eq.kind === 'product') return a * b === eq.value;
  if (eq.kind === 'gt') return a > b;
  return false;
}

test('sliding scramble rewinds cleanly and ordering clues define one sequence', () => {
  for (let seed = 1; seed <= 20; seed += 1) {
    const slide = createPuzzle('sliding', seed * 29);
    const board = [...slide.tiles];
    for (const index of [...slide.scramble].reverse()) {
      const blank = board.indexOf(0);
      [board[blank], board[index]] = [board[index], board[blank]];
    }
    assert.deepEqual(board, [1, 2, 3, 4, 5, 6, 7, 8, 0]);
    assert.equal(checkPuzzle(slide, board), true);
    assert.equal(checkPuzzle(slide, [...board].reverse()), false);

    const order = createPuzzle('ordering', seed * 37);
    assert.equal(order.secret.length, 5);
    assert.equal(new Set(order.secret).size, 5);
    for (const clue of order.clues) {
      assert.ok(order.secret.indexOf(clue.before) < order.secret.indexOf(clue.after));
    }
    assert.equal(checkPuzzle(order, order.secret), true);
    assert.equal(checkPuzzle(order, [...order.secret].reverse()), false);
  }
});
