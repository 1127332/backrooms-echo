import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { findLightsOutSolution } from '../shared/puzzles.js';
import { startTestServer } from './test-server.mjs';
import { installVirtualPointerLock } from './virtual-pointer-lock.mjs';

let embeddedServer = null;
let BASE = process.env.GAME_URL;
if (!BASE) {
  const started = await startTestServer();
  embeddedServer = started.server;
  BASE = started.base;
}
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await installVirtualPointerLock(context);
const page = await context.newPage();
await page.emulateMedia({ reducedMotion: 'reduce' });
page.setDefaultTimeout(20000);
const errors = [];
page.on('pageerror', (error) => errors.push(`pageerror: ${error.stack || error.message}`));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
});

const shot = async (name) => {
  await page.screenshot({ path: `artifacts/${name}.png` });
  console.log('screenshot', name);
};

const state = () =>
  page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session?.room;
    const player = room?.players.get('solo');
    const hud = app.game.getHudState();
    return {
      screen: app.state.screen,
      paused: app.state.paused,
      runKind: app.state.runKind,
      level: app.game.level,
      mode: app.game.mode,
      locked: app.game.isPointerLocked(),
      active: app.game.controlActive,
      local: { x: app.game.local.x, z: app.game.local.z, yaw: app.game.local.yaw },
      server: player ? { x: player.x, z: player.z, hp: player.hp, sanity: player.sanity, alive: player.alive, flash: player.flash, battery: player.battery, prot: player.spawnProtection } : null,
      objectives: hud.objectives,
      inv: hud.inv,
      flash: hud.flash,
      hint: hud.hint,
      roomPhase: room?.phase,
      items: room?.items.filter((item) => !item.taken).map((item) => ({ id: item.id, type: item.type, x: item.x, z: item.z })),
      monsters: room?.monsters.map((m) => ({ id: m.id, type: m.type, x: m.x, z: m.z, mode: m.mode, retreat: m.retreat })),
      doorOpen: app.game.door?.open,
      audioReady: app.audio.available,
    };
  });

async function teleportNearItem(type, index = 0, capture = null) {
  const info = await page.evaluate(
    ({ type, index }) => {
      const { game, state } = window.__backrooms;
      const room = state.session.room;
      const player = room.players.get('solo');
      const map = room.map;
      const cell = 4;
      const size = map.size;
      const walkable = (x, z) => {
        const r = 0.42;
        for (const [px, pz] of [[x - r, z - r], [x + r, z - r], [x - r, z + r], [x + r, z + r]]) {
          const gx = Math.floor(px / cell + size / 2);
          const gz = Math.floor(pz / cell + size / 2);
          if (map.grid[gz]?.[gx] !== 0) return false;
        }
        return true;
      };
      const items = room.items.filter((item) => item.type === type && !item.taken);
      const item = items[index];
      if (!item) throw new Error(`No available item of type ${type} at index ${index}`);
      let cam = null;
      for (const distance of [1.75, 1.35, 1.0, 0.65]) {
        for (const [ox, oz] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
          const cx = item.x + ox * distance;
          const cz = item.z + oz * distance;
          if (walkable(cx, cz)) {
            cam = { x: cx, z: cz };
            break;
          }
        }
        if (cam) break;
      }
      if (!cam) cam = { x: item.x, z: item.z };
      player.spawnProtection = 9999;
      player.x = cam.x;
      player.z = cam.z;
      game.local.x = cam.x;
      game.local.z = cam.z;
      game.local.yaw = Math.atan2(item.x - cam.x, item.z - cam.z);
      game.local.pitch = -0.28;
      game.local.shake = 0;
      game.forceState();
      return { item: { id: item.id, x: item.x, z: item.z, type: item.type }, cam };
    },
    { type, index },
  );
  await page.waitForTimeout(capture ? 900 : 450);
  if (capture) await shot(capture);
  return info;
}

async function pickup(type, index = 0) {
  const info = await teleportNearItem(type, index);
  await page.keyboard.press('e');
  await page.waitForFunction(
    (itemId) => {
      const room = window.__backrooms.state.session?.room;
      return room?.items.find((item) => item.id === itemId)?.taken === true;
    },
    info.item.id,
  );
  console.log(`picked ${type}`, info.item.id);
}

async function pickupCrt(index = 0, type = 'crt') {
  const info = await teleportNearItem(type, index);
  const needsOpen = await page.evaluate((itemId) => {
    const item = window.__backrooms.state.session.room.items.find((entry) => entry.id === itemId);
    return Boolean(item?.container && !item.container.opened);
  }, info.item.id);
  await page.keyboard.press('e');
  if (needsOpen) {
    await page.waitForFunction((itemId) => {
      const item = window.__backrooms.state.session.room.items.find((entry) => entry.id === itemId);
      return item?.container?.opened === true;
    }, info.item.id);
    await page.keyboard.press('e');
  }
  await page.waitForFunction((itemId) => {
    const room = window.__backrooms.state.session?.room;
    return room?.items.find((item) => item.id === itemId)?.taken === true;
  }, info.item.id);
  console.log('carried objective item', type, info.item.id);
}

async function pickupDirect(type, index = 0) {
  const info = await teleportNearItem(type, index);
  await page.evaluate((itemId) => {
    const app = window.__backrooms;
    app.state.session.send({ t: 'openContainer', itemId });
    app.state.session.send({ t: 'pickup', itemId });
  }, info.item.id);
  await page.waitForFunction((itemId) => {
    const room = window.__backrooms.state.session?.room;
    return room?.items.find((item) => item.id === itemId)?.taken === true;
  }, info.item.id);
  console.log('direct-carried objective item', type, info.item.id);
}

async function solveTask(index = 0, captureWorld = null, capturePuzzle = null) {
  const info = await page.evaluate(
    (taskIndex) => {
      const { game, state } = window.__backrooms;
      const room = state.session.room;
      const player = room.players.get('solo');
      const task = room.tasks.filter((entry) => !entry.done)[taskIndex];
      if (!task) throw new Error(`No pending task at index ${taskIndex}`);
      const map = room.map;
      const size = map.size;
      const walkable = (x, z) => {
        const r = 0.45;
        for (const [px, pz] of [[x - r, z - r], [x + r, z - r], [x - r, z + r], [x + r, z + r]]) {
          const gx = Math.floor(px / 4 + size / 2);
          const gz = Math.floor(pz / 4 + size / 2);
          if (map.grid[gz]?.[gx] !== 0) return false;
        }
        return true;
      };
      let cam = null;
      if (task.type === 'pitfalls') {
        // v1.64 balance room: the far-side task is on the narrow beam; stand
        // on the beam at the goal cell so the server completes the crossing.
        cam = { x: task.x, z: task.z };
      } else {
        for (const distance of [1.95, 1.6, 1.25, 1.0]) {
          for (const [ox, oz] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
            const cx = task.x + ox * distance;
            const cz = task.z + oz * distance;
            if (walkable(cx, cz)) {
              cam = { x: cx, z: cz };
              break;
            }
          }
          if (cam) break;
        }
      }
      if (!cam) cam = { x: task.x, z: task.z };
      player.spawnProtection = 9999;
      player.x = cam.x;
      player.z = cam.z;
      game.local.x = cam.x;
      game.local.z = cam.z;
      game.local.yaw = Math.atan2(task.x - cam.x, task.z - cam.z);
      game.local.pitch = -0.06;
      game.local.shake = 0;
      game.forceState();
      return { id: task.id, type: task.type, puzzle: task.puzzle };
    },
    index,
  );
  await page.waitForTimeout(captureWorld ? 800 : 480);
  if (captureWorld) await shot(captureWorld);
  console.log('opening puzzle terminal:', info.type, '·', info.puzzle?.type);
  await page.keyboard.press('e');
  if (!info.puzzle) {
    if (info.type === 'keyturn') {
      for (let i = 0; i < 10; i += 1) {
        const done = await page.evaluate(
          (taskId) => window.__backrooms.state.session.room.tasks.find((task) => task.id === taskId)?.done === true,
          info.id,
        );
        if (done) break;
        await page.waitForTimeout(140);
        await page.keyboard.press('e');
      }
    }
    await page.waitForFunction(
      (taskId) => window.__backrooms.state.session.room.tasks.find((task) => task.id === taskId)?.done === true,
      info.id,
    );
    await page.waitForTimeout(450);
    console.log('completed direct task', info.type);
    return info;
  }
  await page.waitForFunction(() => document.getElementById('puzzle-modal')?.classList.contains('is-open'));
  await page.waitForFunction(() => (document.getElementById('puzzle-body')?.children.length ?? 0) > 0);
  if (capturePuzzle) {
    await page.waitForTimeout(650);
    await shot(capturePuzzle);
  }
  const puzzle = info.puzzle;
  if (!puzzle) throw new Error(`Task ${info.id} has no puzzle payload`);
  if (puzzle.type === 'lightsout') {
    const clicks = findLightsOutSolution(puzzle.board);
    for (const cell of clicks) await page.locator(`#puzzle-body [data-cell="${cell}"]`).click();
  } else if (puzzle.type === 'matchcolumns') {
    await page.locator(`#puzzle-body .match-option[data-column="${puzzle.answer}"]`).click();
  } else if (puzzle.type === 'powergate') {
    for (let i = 0; i < puzzle.levers.length; i += 1) {
      await page.locator(`#puzzle-body .power-lever[data-lever="${i}"]`).click();
    }
  } else if (puzzle.type === 'gateexe') {
    await page.locator('#puzzle-body .gateexe-run').click();
  } else if (puzzle.type === 'keypad') {
    for (const digit of puzzle.answer) await page.locator(`#puzzle-body .keypad-key[data-key="${digit}"]`).click();
    await page.locator('#puzzle-submit').click();
  } else if (puzzle.type === 'pipes') {
    const clicks = puzzle.tiles.map((tile) => (4 - (tile.rot % 4)) % 4);
    let connected = false;
    for (let i = 0; i < clicks.length; i += 1) {
      for (let n = 0; n < clicks[i]; n += 1) {
        if (await page.locator('#puzzle-body').evaluate((el) => el.classList.contains('is-locked'))) {
          connected = true;
          break;
        }
        await page.locator(`#puzzle-body .pipe-cell[data-cell="${i}"]`).click();
      }
      if (connected) break;
    }
  } else if (puzzle.type === 'simon') {
    await page.waitForFunction(() => document.querySelector('#puzzle-body .simon-grid')?.dataset.ready === 'true', null, {
      timeout: 9000,
    });
    for (const color of puzzle.sequence) {
      await page.locator(`#puzzle-body .simon-pad[data-pad="${color}"]`).click();
    }
  } else if (puzzle.type === 'pairs') {
    const positions = {};
    puzzle.cards.forEach((symbol, i) => {
      (positions[symbol] ??= []).push(i);
    });
    for (const [first, second] of Object.values(positions)) {
      await page.locator(`#puzzle-body .pair-card[data-card="${first}"]`).click();
      await page.locator(`#puzzle-body .pair-card[data-card="${second}"]`).click();
      await page.waitForTimeout(140);
    }
  } else if (puzzle.type === 'sliding') {
    // The generator stores the chronological blank/tile positions; clicking
    // those tile indexes in reverse order rewinds the board to 1–8 + blank.
    for (const index of [...puzzle.scramble].reverse()) {
      await page.locator(`#puzzle-body .slide-tile[data-tile="${index}"]`).click();
    }
  } else if (puzzle.type === 'ordering') {
    for (const id of puzzle.secret) await page.locator(`#puzzle-body .order-item[data-item="${id}"]`).click();
    await page.locator('#puzzle-submit').click();
  } else if (puzzle.type === 'mastermind') {
    for (const color of puzzle.secret) {
      await page.locator(`#puzzle-body .mm-color[data-color="${color}"]`).click();
    }
    await page.locator('#puzzle-submit').click();
  } else if (puzzle.type === 'balance') {
    for (const key of puzzle.sequence) {
      await page.locator(`#puzzle-body .balance-key[data-key="${key}"]`).click();
      await page.waitForTimeout(80);
    }
  } else if (puzzle.type === 'colorcopy') {
    for (const color of puzzle.sequence) {
      await page.locator(`#puzzle-body .colorcopy-key[data-color="${color}"]`).click();
      await page.waitForTimeout(80);
    }
  } else if (puzzle.type === 'password') {
    await page.locator('#puzzle-body .password-input').fill(puzzle.answer);
    await page.locator('#puzzle-submit').click();
  } else if (puzzle.type === 'fuses') {
    for (const index of puzzle.solution) await page.locator(`#puzzle-body .fuse-tile[data-fuse="${index}"]`).click();
    await page.locator('#puzzle-submit').click();
  } else if (puzzle.type === 'garden') {
    for (let index = 0; index < puzzle.solution.length; index += 1) {
      if (puzzle.solution[index]) await page.locator(`#puzzle-body .garden-cell[data-cell="${index}"]`).click();
    }
    await page.locator('#puzzle-submit').click();
  } else if (puzzle.type === 'cipher') {
    for (const digit of puzzle.answer) await page.locator(`#puzzle-body .cipher-key[data-key="${digit}"]`).click();
    await page.locator('#puzzle-submit').click();
  } else if (puzzle.type === 'frames') {
    for (const round of puzzle.rounds) {
      await page.locator(`#puzzle-body .film-frame[data-frame="${round.odd}"]`).click();
      await page.waitForTimeout(70);
    }
  } else if (puzzle.type === 'pouring') {
    // Exercise the in-panel undo / reset affordances before solving for real.
    await page.locator('#puzzle-body .pour-action[data-action="fill"][data-jug="0"]').click();
    await page.locator('#puzzle-body .pour-action[data-action="undo"]').click();
    await page.locator('#puzzle-body .pour-action[data-action="fill"][data-jug="0"]').click();
    await page.locator('#puzzle-body .pour-action[data-action="reset"]').click();
    for (const move of puzzle.solution) {
      if (move.type === 'pour') {
        await page.locator(`#puzzle-body .pour-action[data-action="pour"][data-from="${move.from}"][data-to="${move.to}"]`).click();
      } else {
        await page.locator(`#puzzle-body .pour-action[data-action="${move.type}"][data-jug="${move.jug}"]`).click();
      }
      await page.waitForTimeout(35);
    }
  } else {
    throw new Error(`Unsupported puzzle type: ${puzzle.type}`);
  }
  await page.waitForFunction(
    (taskId) => window.__backrooms.state.session.room.tasks.find((task) => task.id === taskId)?.done === true,
    info.id,
  );
  await page.waitForFunction(
    (taskId) => window.__backrooms.game.tasks?.find((task) => task.id === taskId)?.done === true,
    info.id,
  );
  await page.waitForFunction(() => document.getElementById('puzzle-modal')?.dataset.solved === 'true');
  console.log('solved puzzle', puzzle.type);
  await page.locator('#puzzle-close').click();
  await page.waitForFunction(() => !document.getElementById('puzzle-modal')?.classList.contains('is-open'));
  await page.waitForFunction(
    () => window.__backrooms.game.controlActive || document.getElementById('pause-overlay')?.classList.contains('is-open'),
    null,
    { timeout: 5000 },
  );
  if (!(await page.evaluate(() => window.__backrooms.game.controlActive))) {
    await page.locator('#resume-btn').click();
    await page.waitForFunction(() => window.__backrooms.game.controlActive, null, { timeout: 4000 });
  }
  return info;
}

let previousLevel = 0;
async function useExit(captureOpen = null) {
  previousLevel = await page.evaluate(() => window.__backrooms.game.level);
  await page.evaluate(() => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    const player = room.players.get('solo');
    const exit = room.map.exit;
    const wallX = exit.doorWallX;
    const wallZ = exit.doorWallZ;
    const x = exit.x - wallX * 1.15;
    const z = exit.z - wallZ * 1.15;
    player.spawnProtection = 9999;
    player.x = x;
    player.z = z;
    game.local.x = x;
    game.local.z = z;
    game.local.yaw = Math.atan2(wallX, wallZ);
    game.local.pitch = 0.02;
    game.local.shake = 0;
    game.forceState();
  });
  await page.waitForTimeout(800);
  if (captureOpen) await shot(captureOpen);
  let advanced = false;
  let lastExitError = null;
  for (let attempt = 0; attempt < 3 && !advanced; attempt += 1) {
    if (attempt > 0) await page.waitForTimeout(450);
    await page.keyboard.press('e');
    try {
      await page.waitForFunction(
        (oldLevel) => {
          const { game, state } = window.__backrooms;
          return game.level !== oldLevel || state.screen === 'victory';
        },
        previousLevel,
        { timeout: 2800 },
      );
      advanced = true;
    } catch (error) {
      lastExitError = error;
    }
  }
  if (!advanced) throw lastExitError;
  await page.waitForTimeout(500);
}

try {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#dossier-title').textContent(), '潮湿大厅');

  // Preview tabs and help dialog.
  await page.locator('.level-tab[data-level="1"]').click();
  await page.waitForFunction(
    () => window.__backrooms.game.attractLevel === 1 && document.getElementById('dossier-title').textContent === '宜居带',
  );
  assert.equal(await page.locator('#dossier-title').textContent(), '宜居带');
  await page.locator('.level-tab[data-level="2"]').click();
  await page.waitForFunction(
    () => window.__backrooms.game.attractLevel === 2 && document.getElementById('dossier-title').textContent === '管道梦',
  );
  assert.equal(await page.locator('#dossier-title').textContent(), '管道梦');
  await page.locator('.level-tab[data-level="0"]').click();
  await page.waitForFunction(() => window.__backrooms.game.attractLevel === 0);
  await page.locator('#help-btn').click();
  await page.waitForFunction(() => document.getElementById('help-modal').classList.contains('is-open'));
  await page.locator('#help-close-btn').click();
  await page.waitForFunction(() => !document.getElementById('help-modal').classList.contains('is-open'));

  // Developer mode: choose a dossier level, toggle developer mode, then start
  // directly in that level. Also jump to another level from the pause tools.
  await page.locator('.level-tab[data-level="5"]').click();
  await page.waitForFunction(() => window.__backrooms.game.attractLevel === 5);
  assert.equal(await page.locator('#dev-start-btn').isVisible(), false, 'dev start stays hidden while developer mode is off');
  await page.locator('.dev-dock-head .dev-toggle').click();
  await page.waitForFunction(() => window.__backrooms.state.devMode === true);
  assert.equal(await page.locator('#dev-start-btn').isVisible(), true);
  assert.match(await page.locator('#dev-start-btn').textContent(), /L7/);
  assert.match(await page.locator('#dev-start-btn').textContent(), /享乐层/);
  await page.locator('#dev-start-btn').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.level === 5;
  });
  await page.waitForFunction(() => window.__backrooms.game.controlActive);
  assert.equal(await page.locator('#hud-level-name').textContent(), '享乐层');
  assert.equal(await page.evaluate(() => window.__backrooms.game.levelInfo?.layout), 'levelfun');
  assert.equal(await page.evaluate(() => window.__backrooms.game.levelInfo?.exitKind), 'slide');
  assert.equal(await page.evaluate(() => window.__backrooms.game.tasks.length), 0);
  assert.equal(await page.evaluate(() => window.__backrooms.game.objectives.powered), true);
  console.log('developer mode started directly at selected level 5');
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForFunction(() => document.getElementById('pause-overlay')?.classList.contains('is-open'));
  assert.equal(await page.locator('#pause-dev-tools').isVisible(), true);
  await page.locator('#pause-dev-level').selectOption('7');
  await page.locator('#pause-dev-jump').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.level === 7;
  });
  await page.waitForFunction(() => window.__backrooms.game.controlActive);
  assert.equal(await page.locator('#hud-level-name').textContent(), '血红回廊');
  assert.equal(await page.evaluate(() => window.__backrooms.game.tasks.length), 0);
  console.log('developer pause selector jumped to Level ! (7)');
  await page.evaluate(() => window.__backrooms.actions.leaveRun());
  await page.waitForFunction(() => window.__backrooms.state.screen === 'landing');
  await page.locator('.dev-dock-head .dev-toggle').click();
  await page.waitForFunction(() => window.__backrooms.state.devMode === false);
  assert.equal(await page.locator('#dev-start-btn').isVisible(), false);
  await page.locator('.level-tab[data-level="0"]').click();
  await page.waitForFunction(() => window.__backrooms.game.attractLevel === 0);
  console.log('developer mode switched off; landing preview reset to level 0');

  // Start solo with a trusted click so pointer lock is granted.
  await page.locator('#solo-btn').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing';
  });
  await page.waitForFunction(() => window.__backrooms.game.controlActive);
  let current = await state();
  assert.equal(current.level, 0);
  assert.equal(current.runKind, 'solo');
  assert.equal(current.locked, true);
  assert.equal(current.audioReady, true);
  console.log('solo started, pointer locked');
  await page.waitForTimeout(2800);

  // Movement via real keyboard input.
  const beforeMove = await state();
  await page.keyboard.down('w');
  await page.waitForTimeout(900);
  await page.keyboard.up('w');
  const afterMove = await state();
  let moved = Math.hypot(afterMove.local.x - beforeMove.local.x, afterMove.local.z - beforeMove.local.z);
  if (moved <= 0.5) {
    // Pointer-lock acquisition can occasionally swallow the first synthetic key
    // hold in headless Chromium; refocus and try once more before failing.
    await page.waitForFunction(() => window.__backrooms.game.controlActive);
    await page.waitForTimeout(350);
    const retryBefore = await state();
    await page.keyboard.down('w');
    await page.waitForTimeout(900);
    await page.keyboard.up('w');
    const retryAfter = await state();
    moved += Math.hypot(retryAfter.local.x - retryBefore.local.x, retryAfter.local.z - retryBefore.local.z);
  }
  console.log('moved distance', moved.toFixed(2));
  assert.ok(moved > 0.5, 'W should move the player');

  // Space jump: leave the ground, peak at a visible height, then land.
  const beforeJump = await page.evaluate(() => ({
    grounded: window.__backrooms.game.local.grounded,
    height: window.__backrooms.game.local.y,
  }));
  assert.equal(beforeJump.grounded, true);
  assert.equal(beforeJump.height, 0);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__backrooms.game.local.y > 0.25, null, { timeout: 3000 });
  const jumpPeak = await page.evaluate(() => window.__backrooms.game.local.y);
  await page.waitForFunction(() => window.__backrooms.game.local.grounded === true, null, { timeout: 3000 });
  const afterJump = await page.evaluate(() => ({
    height: window.__backrooms.game.local.y,
    grounded: window.__backrooms.game.local.grounded,
  }));
  assert.equal(afterJump.height, 0);
  assert.equal(afterJump.grounded, true);
  console.log('jump peak', jumpPeak.toFixed(2), 'm; landed');

  // Adrenaline: while hunted, an exhausted player still sprints and stamina
  // refills instead of draining. (The chase flag is forced for determinism.)
  await page.evaluate(() => {
    const g = window.__backrooms.game;
    g._chaseTestOriginal = g._isBeingChased.bind(g);
    g._isBeingChased = () => true;
    g.local.stamina = 6;
    g.local.exhausted = true;
  });
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await page.waitForFunction(
    () => window.__backrooms.game.local.chased === true && window.__backrooms.game.getHudState().staminaInfinite === true,
    null,
    { timeout: 2500 },
  );
  await page.waitForTimeout(800);
  const chaseState = await page.evaluate(() => {
    const g = window.__backrooms.game;
    const hud = g.getHudState();
    return {
      stamina: hud.stamina,
      exhausted: g.local.exhausted,
      chased: hud.staminaInfinite,
      hudValue: document.getElementById('stamina-value').textContent,
      chasedClass: document.querySelector('.vitals').classList.contains('is-chased'),
    };
  });
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  assert.equal(chaseState.chased, true);
  assert.equal(chaseState.exhausted, false);
  assert.ok(chaseState.stamina > 6, 'stamina should refill while chased');
  assert.equal(chaseState.hudValue, '∞');
  assert.equal(chaseState.chasedClass, true);
  await page.evaluate(() => {
    const g = window.__backrooms.game;
    g._isBeingChased = g._chaseTestOriginal;
    delete g._chaseTestOriginal;
  });
  console.log('chase adrenaline verified: exhausted=false, stamina', chaseState.stamina.toFixed(1), '∞');

  // v1.65 — Level 0 starts without a flashlight. Find the one in the Manila
  // room cabinet before testing the F key.
  await pickupCrt(0, 'flashlight');
  console.log('found flashlight; F enabled');
  await page.waitForTimeout(500);
  await shot('v166-l0-flashlight-room');
  // Flashlight through keyboard input.
  await page.keyboard.press('f');
  await page.waitForFunction(() => window.__backrooms.game.self.wantFlash === true);
  await page.waitForTimeout(700);
  current = await state();
  assert.equal(current.flash, true);
  assert.ok(current.server.battery < 100);
  await page.keyboard.press('f');
  await page.waitForFunction(() => window.__backrooms.game.self.wantFlash === false);

  // v1.70 — the official-style inventory: twelve slots on the left and the
  // brain/sanity bar on the right. Sanity is shown only while this panel is open.
  await page.keyboard.press('i');
  await page.waitForFunction(() => window.__backrooms.state.inventoryOpen === true);
  await page.waitForTimeout(350);
  const inventoryUi = await page.evaluate(() => {
    const grid = document.querySelector('#inventory-grid');
    const fill = document.querySelector('#inventory-sanity-fill');
    const brain = document.querySelector('#inventory-brain');
    return {
      slots: grid?.children.length ?? 0,
      filled: grid?.querySelectorAll('button[data-item]').length ?? 0,
      sanityFill: fill ? Number.parseFloat(fill.style.width) : null,
      stage: brain?.dataset.stage ?? null,
      open: document.querySelector('#inventory-modal')?.classList.contains('is-open') ?? false,
    };
  });
  assert.equal(inventoryUi.open, true);
  assert.equal(inventoryUi.slots, 12);
  assert.ok(inventoryUi.filled >= 1);
  assert.ok(inventoryUi.sanityFill > 0);
  assert.ok(['stable', 'shaken', 'collapse'].includes(inventoryUi.stage));
  await shot('v170-inventory');
  console.log('inventory modal: 12 slots + brain sanity meter');
  await page.keyboard.press('i');
  await page.waitForFunction(() => window.__backrooms.state.inventoryOpen === false);
  await page.waitForTimeout(300);

  // v1.28 Stage A1 · official Level 0 flow: four ladder pieces -> build the
  // ladder -> take the key -> Q/E balance pitfalls -> vent exit.
  for (let i = 0; i < 4; i += 1) await pickupCrt(0, 'ladder_part');
  await page.waitForFunction(() => {
    const room = window.__backrooms.state.session.room;
    return room.objectives.ladderParts === 4 && room.objectives.needLadderParts === 4;
  });
  await page.waitForFunction(() => window.__backrooms.game.tasks.find((task) => task.type === 'ladder')?.locked === false);
  console.log('collected four ladder pieces');

  // The ladder station is wall-mounted at the first Level 0 corridor branch.
  const mountInfo = await page.evaluate(() => {
    const { game, state } = window.__backrooms;
    const task = state.session.room.tasks.find((entry) => !entry.done);
    const clientTask = game.tasks.find((entry) => entry.id === task.id);
    const group = game.voxel?.taskGroups.get(task.id);
    return {
      type: task.type,
      groupY: group?.position.y ?? null,
      groupZ: group?.position.z ?? null,
      wallX: task.wallX,
      wallZ: task.wallZ,
      clientWallX: clientTask?.wallX,
      clientWallZ: clientTask?.wallZ,
      yaw: group?.rotation.y ?? null,
    };
  });
  console.log('puzzle terminal wall mount:', JSON.stringify(mountInfo));
  assert.equal(mountInfo.type, 'ladder');
  assert.ok(mountInfo.groupY > 0.2, 'the ladder station should be mounted above floor level');
  assert.equal(Math.abs(mountInfo.wallX) + Math.abs(mountInfo.wallZ), 1, 'task should record its wall normal');
  assert.equal(Math.abs(mountInfo.clientWallX) + Math.abs(mountInfo.clientWallZ), 1, 'client should receive wall normal');

  await solveTask(0, 'game-task-prompt-ladder', null);
  await page.waitForFunction(() => {
    const room = window.__backrooms.state.session.room;
    return room.tasks.find((task) => task.type === 'ladder')?.done === true && room.objectives.hasKeycard === true;
  });
  console.log('ladder built; exit key taken');
  await page.waitForTimeout(500);
  await shot('v164-l0-ladder-built');
  // v1.64 — photograph the actual balance room (dark pit + one beam) before
  // completing its far-side task.
  await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const size = room.map.size;
    const px = (7.5 - size / 2) * 4;
    const pz = (19.5 - size / 2) * 4;
    player.x = px;
    player.z = pz;
    app.game.local.x = px;
    app.game.local.z = pz;
    app.game.local.yaw = 0;
    app.game.local.pitch = -0.08;
    app.game.forceState();
  });
  await page.waitForTimeout(600);
  await shot('v164-l0-balance-room');
  console.log('captured physical Level 0 balance room');
  // v1.70 — deliberately step off the narrow strip. Falling must land in the
  // lower section at (14,27), never reset to the upper entry at (7,19).
  await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const size = room.map.size;
    const px = (7.5 - size / 2) * 4 + 1.0;
    const pz = (21.5 - size / 2) * 4;
    player.x = px;
    player.z = pz;
    app.game.local.x = px;
    app.game.local.z = pz;
    app.game.local.yaw = 0;
    app.game.local.pitch = -0.08;
    app.game.forceState();
  });
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const size = room.map.size;
    const cx = Math.floor(player.x / 4 + size / 2);
    const cz = Math.floor(player.z / 4 + size / 2);
    return cx === 14 && cz === 27;
  });
  await page.waitForTimeout(450);
  await shot('v170-l0-pit-lower');
  console.log('balance fall landed in lower section at (14,27)');
  await page.evaluate(() => {
    const app = window.__backrooms;
    app.game.local.yaw = Math.PI;
    app.game.local.pitch = -0.3;
    app.game.forceState();
  });
  await page.waitForTimeout(350);
  await shot('v175-l0-lower-arrows');
  console.log('captured lower-section floor arrows toward the stairs');
  // Walk onto the lower section's stair cell: it comes up on the vent side
  // and completes the solo route shown in the original video.
  await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const size = room.map.size;
    const px = (19.5 - size / 2) * 4;
    const pz = (20.5 - size / 2) * 4;
    player.x = px;
    player.z = pz;
    app.game.local.x = px;
    app.game.local.z = pz;
    app.game.local.yaw = 0;
    app.game.local.pitch = -0.08;
    app.game.forceState();
  });
  await page.waitForFunction(() => {
    const room = window.__backrooms.state.session.room;
    return room.tasks.find((task) => task.type === 'pitfalls')?.done === true;
  });
  console.log('lower stair completed the balance task without resetting to the entry');
  await page.waitForTimeout(700);
  current = await state();
  assert.equal(current.objectives.tasks.done, 2);
  assert.equal(current.objectives.tasks.byType.ladder.need, 1);
  assert.equal(current.objectives.tasks.byType.pitfalls.need, 1);
  assert.equal(current.objectives.powered, true);
  assert.equal(current.doorOpen, true);
  assert.ok(await page.locator('#exit-chip').evaluate((el) => el.classList.contains('is-open')));
  assert.ok(await page.locator('#objective-tasks .obj-chip').first().evaluate((el) => el.classList.contains('is-done')));
  console.log('level 0 ladder, key, balance pitfalls and vent opened');
  await page.waitForTimeout(4000);

  // Look at the open door, then go through it.
  await useExit('game-exit-open');
  current = await state();
  assert.equal(current.level, 1);
  assert.equal(current.screen, 'playing');
  assert.equal(current.objectives.needKeycard, false);
  assert.equal(await page.locator('#hud-level-name').textContent(), '宜居带');
  assert.equal(await page.evaluate(() => window.__backrooms.game.tasks[0].puzzle.type), 'colorcopy');
  await page.waitForTimeout(600);
  await shot('game-level1-arrival');
  await page.waitForTimeout(2800);
  await shot('game-level1-explore');
  console.log('entered Habitable Zone garage');

  // Continue through every remaining level: garage, Hub, Pipe Dreams, courtyard,
  // dusk carnival and endless mall, then the five v1.21 late chapters and the
  // v1.22 final chapter Level 188.
  // Level ! (7) and the Red Room (14) are special detours; the mainline now
  // has 19 chapters and skips indices 7 and 14 entirely.
  const mainIndices = [0, 1, 31, 22, 31, 2, 3, 4, 24, 5, 25, 7, 26, 27, 6, 8, 9, 10, 28, 30, 29, 11, 12, 13, 15, 16, 17, 18, 19, 20];
  const levelNames = {
    0: '潮湿大厅', 1: '宜居带', 22: '枢纽', 2: '管道梦', 3: '电力站', 4: '废弃办公室', 24: '恐怖旅馆', 5: '享乐层', 25: '泳池层',
    7: '血红回廊', 26: '终章', 27: 'Motion', 6: '熄灯层', 8: '无尽商厦', 9: '余温停车场', 10: '晨雾温室',
    28: '街机厅', 30: '重塑混乱', 29: '零食间', 11: '空港候机厅', 12: '午夜影院', 13: '白夜医院',
    15: '紫晶圣堂', 16: '藏骨堂', 17: '永夜派对厅', 18: '凯蒂的玩具屋', 19: '镜中马戏团',
    20: '百叶窗', 31: '停车库四层',
  };
  const puzzleShots = {
    0: 'puzzle-lightsout', 1: 'puzzle-colorcopy-elevator', 22: 'puzzle-hub-terminal', 4: 'puzzle-keypad-office',
    24: 'puzzle-keypad-hotel',
    5: 'puzzle-sliding', 8: 'puzzle-mastermind', 9: 'puzzle-fuses',
    10: 'puzzle-garden', 28: 'puzzle-keypad-arcade', 29: 'puzzle-keypad-snack', 11: 'puzzle-cipher', 12: 'puzzle-frames', 13: 'puzzle-pouring',
    15: 'puzzle-simon-cathedral', 16: 'puzzle-keypad-ossuary', 17: 'puzzle-sliding-partyhall',
    18: 'puzzle-pairs-toyroom', 19: 'puzzle-frames-circus',
    20: 'puzzle-mastermind-tvwall',
  };
  for (let step = 1; step < mainIndices.length; step += 1) {
    const levelIndex = mainIndices[step];
    await page.evaluate(() => {
      const room = window.__backrooms.state.session.room;
      room.players.get('solo').spawnProtection = 9999;
    });
    if (levelIndex === 31) {
      const hubGateCompleted = await page.evaluate(
        () => window.__backrooms.state.session.room.hubGateCompleted === true,
      );
      if (!hubGateCompleted) {
        // v1.76 — first Floor 4 visit: the Level 2 gate paddle is locked.
        // Open the real Hub door, let the hinge swing, then step into the door
        // cell whose portal loads The Hub.
        await page.evaluate(() => {
          const app = window.__backrooms;
          const room = app.state.session.room;
          const player = room.players.get('solo');
          const door = room.sideDoors.find((entry) => entry.id === 'floor4-hub-door');
          player.x = door.panelX - door.wallX * 0.7;
          player.z = door.panelZ - door.wallZ * 0.7;
          app.game.local.x = player.x;
          app.game.local.z = player.z;
          app.game.forceState();
          room.handle('solo', { t: 'interact', doorId: door.id });
        });
        await page.waitForFunction(() => {
          const room = window.__backrooms.state.session.room;
          return room.sideDoors.find((entry) => entry.id === 'floor4-hub-door')?.opened === true;
        });
        await page.waitForTimeout(750);
        await page.evaluate(() => {
          const app = window.__backrooms;
          const room = app.state.session.room;
          const player = room.players.get('solo');
          const hubDoor = room.map.floor4.portalCell;
          const size = room.map.size;
          const x = (hubDoor.x + 0.5 - size / 2) * 4;
          const z = (hubDoor.z + 0.5 - size / 2) * 4;
          player.x = x;
          player.z = z;
          app.game.local.x = x;
          app.game.local.z = z;
          app.game.forceState();
        });
        await page.waitForFunction(() => window.__backrooms.game.level === 22, null, { timeout: 8000 });
        console.log('Floor 4 hub door entered The Hub');
        continue;
      }
    }
    if (levelIndex === 20) {
      // v1.26: the hotel TV wall is locked until all four CRT sets have been
      // carried from the guest rooms. Pickups go through real E-key presses.
      for (let i = 0; i < 4; i += 1) await pickupCrt(0);
      await page.waitForFunction(() => {
        const objectives = window.__backrooms.state.session.room.objectives;
        return objectives.tvs === 4 && objectives.needTvs === 4;
      });
      await page.waitForTimeout(600);
      await shot('level188-four-crt-collected');
      console.log('collected four CRT TVs; TV wall unlocked');
    }
    if (levelIndex === 1) {
      // v1.30 Stage A2: the Habitable Zone elevator stays locked until each of
      // the four side-room lockers has been opened and its key carried.
      await page.evaluate(() => {
        const app = window.__backrooms;
        const room = app.state.session.room;
        const player = room.players.get('solo');
        for (const item of room.items.filter((entry) => entry.type === 'elevator_key' && !entry.taken)) {
          player.x = item.x;
          player.z = item.z;
          if (item.container) item.container.opened = true;
          room.handle('solo', { t: 'pickup', itemId: item.id });
        }
        app.game.local.x = player.x;
        app.game.local.z = player.z;
        app.game.forceState();
      });
      await page.waitForFunction(() => {
        const objectives = window.__backrooms.state.session.room.objectives;
        return objectives.elevatorKeys === 4 && objectives.needElevatorKeys === 4;
      });
      await page.waitForFunction(() => window.__backrooms.game.tasks[0]?.locked === false);
      await page.waitForTimeout(500);
      await shot('level1-four-keys-collected');
      console.log('collected four elevator keys; color panel unlocked');
      // v1.72 — the white annex is gated by the key-turn door: open the white
      // key room door, solve the six-turn lock, then the annex opens.
      await page.evaluate(() => {
        const app = window.__backrooms;
        const room = app.state.session.room;
        const player = room.players.get('solo');
        for (const id of ['keyroom-door']) {
          const door = room.sideDoors.find((entry) => entry.id === id);
          if (!door) throw new Error('white annex door missing: ' + id);
          player.x = door.panelX - door.wallX * 0.7;
          player.z = door.panelZ - door.wallZ * 0.7;
          room.handle('solo', { t: 'interact', doorId: id });
        }
      });
      await page.waitForTimeout(900);
      await solveTask(1, 'game-task-prompt-keyturn', null);
      await page.waitForFunction(() => {
        const room = window.__backrooms.state.session.room;
        return room.sideDoors.find((door) => door.id === 'keyturn-door')?.opened === true;
      });
      await page.evaluate(() => {
        const app = window.__backrooms;
        const room = app.state.session.room;
        const player = room.players.get('solo');
        for (const id of ['whiteroom-office-door', 'whiteroom-library-door']) {
          const door = room.sideDoors.find((entry) => entry.id === id);
          if (!door) throw new Error('white annex door missing: ' + id);
          player.x = door.panelX - door.wallX * 0.7;
          player.z = door.panelZ - door.wallZ * 0.7;
          room.handle('solo', { t: 'interact', doorId: id });
        }
      });
      await page.waitForTimeout(900);
      await page.evaluate(() => {
        const app = window.__backrooms;
        const room = app.state.session.room;
        const player = room.players.get('solo');
        const size = room.map.size;
        const x = (23.5 - size / 2) * 4;
        const z = (27.5 - size / 2) * 4;
        player.x = x;
        player.z = z;
        app.game.local.x = x;
        app.game.local.z = z;
        app.game.local.yaw = Math.PI / 2;
        app.game.local.pitch = -0.04;
        app.game.forceState();
      });
      await page.waitForTimeout(800);
      await shot('level1-white-annex');
      console.log('captured Level 1 white annex');
    }
    if (levelIndex === 4) {
      // v1.34 Stage A6: look into the counting room so the screenshot proves
      // the chairs/desks/coolers/book stacks really exist in the world.
      await page.evaluate(() => {
        const app = window.__backrooms;
        const room = app.state.session.room;
        const player = room.players.get('solo');
        const meta = room.map.officeCount;
        const cx = 10;
        const cz = 22;
        const x = (cx + 0.5 - room.map.size / 2) * 4;
        const z = (cz + 0.5 - room.map.size / 2) * 4;
        player.x = x;
        player.z = z;
        app.game.local.x = x;
        app.game.local.z = z;
        app.game.local.yaw = Math.PI;
        app.game.local.pitch = -0.05;
        app.game.forceState();
        return meta?.counts;
      });
      await page.waitForTimeout(900);
      await shot('level4-count-room');
      console.log('captured Level 4 counting room');
    }
    if (levelIndex === 24) {
      // v1.46 real rooms: prove the guest-room door is a real interactive door.
      // Stand in the corridor facing 201, verify its cell is solid wall, press
      // E, wait for the server to open the cell, then enter and photograph the
      // furnished room.
      const doorInfo = await page.evaluate(() => {
        const app = window.__backrooms;
        const room = app.state.session.room;
        const player = room.players.get('solo');
        const door = room.sideDoors.find((entry) => entry.label === '201 号客房');
        if (!door) throw new Error('hotel door 201 missing');
        const cx = door.panelX - door.wallX * 2.2;
        const cz = door.panelZ - door.wallZ * 2.2;
        player.x = cx;
        player.z = cz;
        app.game.local.x = cx;
        app.game.local.z = cz;
        app.game.local.yaw = Math.atan2(door.panelX - cx, door.panelZ - cz);
        app.game.local.pitch = -0.04;
        app.game.forceState();
        return {
          id: door.id,
          opened: door.opened,
          cellBlocked: room.map.grid[door.cellZ][door.cellX] === 1,
          label: door.label,
        };
      });
      assert.equal(doorInfo.opened, false, 'guest-room door starts closed');
      assert.equal(doorInfo.cellBlocked, true, 'closed door cell is solid wall');
      await page.waitForTimeout(650);
      await shot('v146-hotel-door-closed');
      await page.waitForFunction(() => window.__backrooms.game.controlActive === true, null, { timeout: 6000 });
      await page.keyboard.press('e');
      await page.waitForFunction(
        (doorId) => {
          const room = window.__backrooms.state.session.room;
          const door = room.sideDoors.find((entry) => entry.id === doorId);
          return door?.opened === true && room.map.grid[door.cellZ][door.cellX] === 0;
        },
        doorInfo.id,
      );
      await page.waitForTimeout(600);
      await shot('v146-hotel-door-open');
      console.log(`opened real ${doorInfo.label} with E; door cell is now walkable`);
      await page.evaluate(() => {
        const app = window.__backrooms;
        const room = app.state.session.room;
        const player = room.players.get('solo');
        const size = room.map.size;
        const hotelRoom = room.map.hotel.rooms.find((entry) => entry.id === 'w1');
        const px = (hotelRoom.x + 2.5 - size / 2) * 4;
        const pz = (hotelRoom.z + 1.5 - size / 2) * 4;
        const bed = room.map.specialProps.find((prop) => prop.type === 'bed');
        player.x = px;
        player.z = pz;
        app.game.local.x = px;
        app.game.local.z = pz;
        app.game.local.yaw = Math.atan2(bed.x - px, bed.z - pz);
        app.game.local.pitch = -0.22;
        app.game.forceState();
      });
      await page.waitForTimeout(700);
      await shot('v146-hotel-room-inside');
      console.log('entered furnished hotel room 201');
      // v1.47 — go back to the corridor, press E again to close the door, and
      // wait for the swing to finish and the wall cell to return.
      await page.evaluate(() => {
        const app = window.__backrooms;
        const room = app.state.session.room;
        const player = room.players.get('solo');
        const door = room.sideDoors.find((entry) => entry.label === '201 号客房');
        const cx = door.panelX - door.wallX * 2.2;
        const cz = door.panelZ - door.wallZ * 2.2;
        player.x = cx;
        player.z = cz;
        app.game.local.x = cx;
        app.game.local.z = cz;
        app.game.local.yaw = Math.atan2(door.panelX - cx, door.panelZ - cz);
        app.game.local.pitch = -0.04;
        app.game.forceState();
      });
      await page.waitForTimeout(350);
      await page.keyboard.press('e');
      await page.waitForTimeout(180);
      await shot('v147-hotel-door-closing');
      await page.waitForFunction(
        (doorId) => {
          const room = window.__backrooms.state.session.room;
          const door = room.sideDoors.find((entry) => entry.id === doorId);
          return door?.state === 'closed' && door.opened === false
            && room.map.grid[door.cellZ][door.cellX] === 1;
        },
        doorInfo.id,
      );
      await page.waitForTimeout(400);
      await shot('v147-hotel-door-closed-again');
      console.log('closed 201 again; door cell restored to wall');
      // v1.48 — photograph the enlarged grand lobby (columns, sofas, bar).
      await page.evaluate(() => {
        const app = window.__backrooms;
        const room = app.state.session.room;
        const player = room.players.get('solo');
        const size = room.map.size;
        const px = (21.5 - size / 2) * 4;
        const pz = (10.5 - size / 2) * 4;
        const bar = room.map.specialProps.find((prop) => prop.type === 'hotelBar');
        player.x = px;
        player.z = pz;
        app.game.local.x = px;
        app.game.local.z = pz;
        app.game.local.yaw = Math.atan2(bar.x - px, bar.z - pz);
        app.game.local.pitch = -0.04;
        app.game.forceState();
      });
      await page.waitForTimeout(750);
      await shot('v148-hotel-lobby');
      console.log('captured enlarged grand hotel lobby');
      // v1.51 — photograph the P8 boiler room (partition maze, tank, valves,
      // pipes, thermometers and the green exit lamp).
      await page.evaluate(() => {
        const app = window.__backrooms;
        const room = app.state.session.room;
        const player = room.players.get('solo');
        const size = room.map.size;
        const px = (25.5 - size / 2) * 4;
        const pz = (40.5 - size / 2) * 4;
        const tank = room.map.specialProps.find((prop) => prop.type === 'boilerTank');
        player.x = px;
        player.z = pz;
        app.game.local.x = px;
        app.game.local.z = pz;
        app.game.local.yaw = Math.atan2(tank.x - px, tank.z - pz);
        app.game.local.pitch = -0.05;
        app.game.forceState();
      });
      await page.waitForTimeout(700);
      await shot('v151-hotel-boiler');
      console.log('captured boiler room with tank/valves/gauges');
      // v1.59 — photograph the Deathmoth hunter at its fixed boiler-room spawn.
      await page.evaluate(() => {
        const app = window.__backrooms;
        const room = app.state.session.room;
        const player = room.players.get('solo');
        const moth = room.monsters.find((monster) => monster.type === 'deathmoth');
        if (!moth) throw new Error('Level 5 Deathmoth missing');
        const size = room.map.size;
        moth.x = (25.5 - size / 2) * 4;
        moth.z = (40.5 - size / 2) * 4;
        moth.mode = 'idle';
        moth.targetId = null;
        moth.alert = 0;
        moth.wait = 999999;
        moth.path = [];
        const px = (24.5 - size / 2) * 4;
        const pz = (40.5 - size / 2) * 4;
        player.x = px;
        player.z = pz;
        app.game.local.x = px;
        app.game.local.z = pz;
        app.game.local.yaw = Math.atan2(moth.x - px, moth.z - pz);
        app.game.local.pitch = -0.08;
        app.game.forceState();
      });
      await page.waitForTimeout(350);
      await shot('v159-hotel-deathmoth');
      console.log('captured Level 5 Deathmoth in boiler room');
    }
    if (levelIndex === 24) {
      // Stage B1: collect the three Moth Jelly objective items through the
      // server Room (same deterministic pattern as the Level 1 elevator keys).
      await page.evaluate(() => {
        const app = window.__backrooms;
        const room = app.state.session.room;
        const player = room.players.get('solo');
        for (const item of room.items.filter((entry) => entry.type === 'moth_jelly' && !entry.taken)) {
          player.x = item.x;
          player.z = item.z;
          if (item.container) item.container.opened = true;
          room.handle('solo', { t: 'pickup', itemId: item.id });
        }
        app.game.local.x = player.x;
        app.game.local.z = player.z;
        app.game.forceState();
      });
      await page.waitForFunction(() => {
        const objectives = window.__backrooms.state.session.room.objectives;
        return objectives.mothJellies === 3 && objectives.needMothJellies === 3;
      });
      await page.waitForFunction(() =>
        window.__backrooms.game.tasks.find((task) => task.type === 'hoteltrade')?.locked === false);
      await page.waitForTimeout(500);
      await shot('level5-hotel-jellies');
      console.log('collected three moth jellies; hotel trade desk unlocked');
    }
    if (levelIndex === 26) {
      // v1.57: collect the 24 VHS objective items for a solo party through the Room.
      await page.evaluate(() => {
        const app = window.__backrooms;
        const room = app.state.session.room;
        const player = room.players.get('solo');
        for (const item of room.items.filter((entry) => entry.type === 'vhs' && !entry.taken)) {
          player.x = item.x;
          player.z = item.z;
          if (item.container) item.container.opened = true;
          room.handle('solo', { t: 'pickup', itemId: item.id });
        }
        app.game.local.x = player.x;
        app.game.local.z = player.z;
        app.game.forceState();
      });
      await page.waitForFunction(() => {
        const objectives = window.__backrooms.state.session.room.objectives;
        return objectives.needVhsTapes >= 24 && objectives.vhsTapes === objectives.needVhsTapes;
      });
      await page.waitForFunction(() =>
        window.__backrooms.game.tasks.find((task) => task.type === 'enddesk')?.locked === false);
      await page.waitForTimeout(500);
      await shot('theend-tapes');
      console.log('collected all solo VHS tapes; The End front desk unlocked');
    }
    while ((await page.evaluate(() => window.__backrooms.state.session.room.tasks.filter((task) => !task.done).length)) > 0) {
      const pendingPuzzleType = levelIndex === 22
        ? await page.evaluate(() => {
          const task = window.__backrooms.state.session.room.tasks.find((entry) => !entry.done);
          return task?.puzzle?.type ?? null;
        })
        : null;
      await solveTask(
        0,
        null,
        levelIndex === 22 && pendingPuzzleType === 'matchcolumns'
          ? 'puzzle-hub-matchcolumns'
          : levelIndex === 22 && pendingPuzzleType === 'powergate'
            ? 'puzzle-hub-powergate'
            : levelIndex === 22 && pendingPuzzleType === 'gateexe'
              ? 'puzzle-hub-gateexe'
          : puzzleShots[levelIndex],
      );
    }
    if (levelIndex === 24) {
      // v1.62 — after the hotel trade unlocked the boiler door, press E and
      // confirm the real door cell becomes floor before leaving the level.
      await page.evaluate(() => {
        const app = window.__backrooms;
        const room = app.state.session.room;
        const player = room.players.get('solo');
        const door = room.sideDoors.find((entry) => entry.id === 'boiler-door');
        if (!door) throw new Error('boiler door missing');
        player.x = door.panelX - door.wallX * 0.7;
        player.z = door.panelZ - door.wallZ * 0.7;
        room.handle('solo', { t: 'interact', doorId: door.id });
        app.game.local.x = player.x;
        app.game.local.z = player.z;
        app.game.local.yaw = Math.atan2(door.x - player.x, door.z - player.z);
        app.game.local.pitch = -0.04;
        app.game.forceState();
      });
      await page.waitForFunction(() => {
        const room = window.__backrooms.state.session.room;
        const door = room.sideDoors.find((entry) => entry.id === 'boiler-door');
        return door?.opened === true && room.map.grid[door.cellZ][door.cellX] === 0;
      });
      await page.waitForTimeout(500);
      await shot('v162-boiler-door-open');
      console.log('opened real boiler door after hotel trade');
    }
    if (levelIndex === 26) {
      await page.waitForFunction(() =>
        window.__backrooms.state.session.room.objectives.endBlackoutStarted === true);
      await page.evaluate(() => {
        const room = window.__backrooms.state.session.room;
        room.objectives.endBlackoutRemaining = 0;
        room._checkPower(true);
        room._sendSnapshots();
      });
      await page.waitForTimeout(350);
      console.log('skipped The End 90s blackout for e2e');
    }
    if (levelIndex === 27) {
      await page.waitForFunction(() =>
        window.__backrooms.state.session.room.objectives.kingStarted === true);
      await page.evaluate(() => {
        const room = window.__backrooms.state.session.room;
        room.objectives.kingRemaining = 0;
        room._checkPower(true);
        room._sendSnapshots();
      });
      await page.waitForTimeout(400);
      console.log('skipped Animated King 100s timer for e2e');
    }
    await page.waitForFunction(() => window.__backrooms.state.session.room.objectives.powered === true);
    console.log(`${levelNames[levelIndex]} cleared`);
    await useExit();
    if (step === mainIndices.length - 1) break;
    const nextLevel = mainIndices[step + 1];
    await page.waitForFunction((index) => window.__backrooms.game.level === index, nextLevel);
    // The Level ! hounds start hunting immediately. Keep the automated player
    // alive during arrival/exploration screenshots, then solve/exit the level.
    await page.evaluate(() => {
      const room = window.__backrooms.state.session.room;
      const player = room.players.get('solo');
      player.spawnProtection = 9999;
      player.hp = 100;
    });
    current = await state();
    assert.equal(current.level, nextLevel);
    assert.equal(await page.locator('#hud-level-name').textContent(), levelNames[nextLevel]);
    await page.waitForTimeout(600);
    await shot(`game-level${nextLevel}-arrival`);
    await page.waitForTimeout(2800);
    await shot(`game-level${nextLevel}-explore`);
    console.log(`entered ${levelNames[nextLevel]} level`);
  }
  await page.waitForFunction(() => window.__backrooms.state.screen === 'victory');
  await page.waitForTimeout(500);
  current = await state();
  assert.ok(await page.locator('#victory-overlay').evaluate((el) => el.classList.contains('is-active')));
  assert.match(await page.locator('#victory-time').textContent(), /^\d\d:\d\d$/);
  assert.equal(await page.locator('#again-btn').isVisible(), true);
  await shot('game-victory');
  console.log('victory overlay shown');

  // Start a fresh run from the victory overlay.
  await page.locator('#again-btn').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.level === 0 && app.game.mode === 'playing';
  });
  await page.waitForTimeout(600);
  if (!(await page.evaluate(() => window.__backrooms.game.controlActive))) {
    await page.locator('#resume-btn').click();
    await page.waitForFunction(() => window.__backrooms.game.controlActive);
  }
  console.log('fresh run after victory started');

  // Force a close encounter to verify the failure flow.
  await page.evaluate(() => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    const player = room.players.get('solo');
    const hound = room.monsters.find((monster) => monster.type === 'hound');
    const size = room.map.size;
    const cx = Math.floor(hound.x / 4 + size / 2);
    const cz = Math.floor(hound.z / 4 + size / 2);
    const centerX = (cx + 0.5 - size / 2) * 4;
    const centerZ = (cz + 0.5 - size / 2) * 4;
    hound.x = centerX;
    hound.z = centerZ;
    hound.mode = 'patrol';
    hound.path = [];
    player.spawnProtection = 0;
    player.hp = 1;
    player.alive = true;
    player.x = centerX + 0.85;
    player.z = centerZ;
    game.local.x = player.x;
    game.local.z = player.z;
    game.local.yaw = -Math.PI / 2;
    game.local.pitch = 0;
    game.dead = false;
    game.self.alive = true;
    game.self.hp = 1;
    game.forceState();
  });
  await page.waitForFunction(() => window.__backrooms.state.screen === 'failed', null, { timeout: 10000 });
  await page.waitForTimeout(500);
  assert.ok(await page.locator('#failed-overlay').evaluate((el) => el.classList.contains('is-active')));
  assert.equal(await page.locator('#retry-btn').isVisible(), true);
  await shot('game-failed');
  console.log('failure overlay shown');

  await page.locator('#retry-btn').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.level === 0 && app.game.mode === 'playing';
  });
  current = await state();
  assert.equal(current.screen, 'playing');
  assert.equal(current.server?.alive ?? true, true);
  console.log('retry restored level 0');
  await page.waitForTimeout(700);
  if (!(await page.evaluate(() => window.__backrooms.game.controlActive))) {
    await page.locator('#resume-btn').click();
    await page.waitForFunction(() => window.__backrooms.game.controlActive);
  }

  // Leave back to landing cleanly.
  // Playwright's synthetic Escape does not release pointer lock in headless mode;
  // simulate the browser's native Escape result instead.
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForFunction(() => window.__backrooms.state.paused === true);
  await page.waitForTimeout(300);
  await shot('game-pause');
  await page.locator('#pause-leave-btn').click();
  await page.waitForFunction(() => window.__backrooms.state.screen === 'landing');
  assert.ok(await page.locator('#landing').evaluate((el) => el.classList.contains('is-active')));
  console.log('returned to landing');

  assert.deepEqual(errors, [], `Browser errors: ${errors.join('\n')}`);
  console.log('E2E_SINGLE_OK');
} catch (error) {
  console.error('E2E_SINGLE_FAILED', error);
  console.error('errors:', errors);
  try {
    await shot('e2e-single-failure');
    console.log(JSON.stringify(await state(), null, 2));
  } catch {
    // ignore diagnostics failure
  }
  process.exitCode = 1;
} finally {
  await browser.close();
  if (embeddedServer) await embeddedServer.close();
}
