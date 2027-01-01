import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { findLightsOutSolution } from '../shared/puzzles.js';
import { startTestServer } from './test-server.mjs';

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
    () => window.__backrooms.game.attractLevel === 1 && document.getElementById('dossier-title').textContent === '废弃仓库',
  );
  assert.equal(await page.locator('#dossier-title').textContent(), '废弃仓库');
  await page.locator('.level-tab[data-level="2"]').click();
  await page.waitForFunction(
    () => window.__backrooms.game.attractLevel === 2 && document.getElementById('dossier-title').textContent === '静谧泳池',
  );
  assert.equal(await page.locator('#dossier-title').textContent(), '静谧泳池');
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
  await page.locator('.dev-toggle').click();
  await page.waitForFunction(() => window.__backrooms.state.devMode === true);
  assert.equal(await page.locator('#dev-start-btn').isVisible(), true);
  assert.match(await page.locator('#dev-start-btn').textContent(), /L5/);
  assert.match(await page.locator('#dev-start-btn').textContent(), /享乐层/);
  await page.locator('#dev-start-btn').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.level === 5;
  });
  await page.waitForFunction(() => window.__backrooms.game.controlActive);
  assert.equal(await page.locator('#hud-level-name').textContent(), '享乐层');
  assert.equal(await page.evaluate(() => window.__backrooms.game.tasks[0]?.puzzle?.type), 'sliding');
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
  await page.locator('.dev-toggle').click();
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

  // Flashlight through keyboard input.
  await page.keyboard.press('f');
  await page.waitForFunction(() => window.__backrooms.game.self.wantFlash === true);
  await page.waitForTimeout(700);
  current = await state();
  assert.equal(current.flash, true);
  assert.ok(current.server.battery < 100);
  await page.keyboard.press('f');
  await page.waitForFunction(() => window.__backrooms.game.self.wantFlash === false);

  // The puzzle terminal is a wall-mounted console, at chest/eye height.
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
  assert.equal(mountInfo.type, 'panel');
  assert.ok(mountInfo.groupY > 0.5, 'the puzzle console should be mounted above floor level');
  assert.equal(Math.abs(mountInfo.wallX) + Math.abs(mountInfo.wallZ), 1, 'task should record its wall normal');
  assert.equal(Math.abs(mountInfo.clientWallX) + Math.abs(mountInfo.clientWallZ), 1, 'client should receive wall normal');

  // Level 0 is a real lights-out logic puzzle: the test solves the 3×3 grid
  // by clicking its cells in the overlay, not by pressing E on a fetch target.
  await solveTask(0, 'game-task-prompt', 'puzzle-lightsout');
  await page.waitForTimeout(700);
  current = await state();
  assert.equal(current.objectives.tasks.done, 1);
  assert.equal(current.objectives.tasks.byType.panel.need, 1);
  assert.equal(current.objectives.powered, true);
  assert.equal(current.doorOpen, true);
  assert.ok(await page.locator('#exit-chip').evaluate((el) => el.classList.contains('is-open')));
  assert.ok(await page.locator('#objective-tasks .obj-chip').first().evaluate((el) => el.classList.contains('is-done')));
  console.log('level 0 lights-out solved, door opened');
  await page.waitForTimeout(4000);

  // Look at the open door, then go through it.
  await useExit('game-exit-open');
  current = await state();
  assert.equal(current.level, 1);
  assert.equal(current.screen, 'playing');
  assert.equal(current.objectives.needKeycard, false);
  assert.equal(await page.locator('#hud-level-name').textContent(), '废弃仓库');
  assert.equal(await page.evaluate(() => window.__backrooms.game.tasks[0].puzzle.type), 'keypad');
  await page.waitForTimeout(600);
  await shot('game-level1-arrival');
  await page.waitForTimeout(2800);
  await shot('game-level1-explore');
  console.log('entered warehouse level');

  // Continue through every remaining level: warehouse, poolrooms, courtyard,
  // dusk carnival and endless mall, then the five v1.21 late chapters.
  // Level ! (7) and the Red Room (14) are special detours; the mainline now
  // has 18 chapters and skips indices 7 and 14 entirely.
  const mainIndices = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19];
  const levelNames = {
    0: '潮湿大厅', 1: '废弃仓库', 2: '静谧泳池', 3: '青草方庭', 4: '余晖乐园', 5: '享乐层',
    6: '静默办公层', 8: '无尽商厦', 9: '余温停车场', 10: '晨雾温室', 11: '空港候机厅', 12: '午夜影院', 13: '白夜医院',
    15: '紫晶圣堂', 16: '藏骨堂', 17: '永夜派对厅', 18: '凯蒂的玩具屋', 19: '镜中马戏团',
  };
  const puzzleShots = {
    0: 'puzzle-lightsout', 1: 'puzzle-keypad', 2: 'puzzle-pipes', 3: 'puzzle-simon', 4: 'puzzle-pairs',
    5: 'puzzle-sliding', 6: 'puzzle-ordering', 8: 'puzzle-mastermind', 9: 'puzzle-fuses',
    10: 'puzzle-garden', 11: 'puzzle-cipher', 12: 'puzzle-frames', 13: 'puzzle-pouring',
    15: 'puzzle-simon-cathedral', 16: 'puzzle-keypad-ossuary', 17: 'puzzle-sliding-partyhall',
    18: 'puzzle-pairs-toyroom', 19: 'puzzle-frames-circus',
  };
  for (let step = 1; step < mainIndices.length; step += 1) {
    const levelIndex = mainIndices[step];
    await page.evaluate(() => {
      const room = window.__backrooms.state.session.room;
      room.players.get('solo').spawnProtection = 9999;
    });
    while ((await page.evaluate(() => window.__backrooms.state.session.room.tasks.filter((task) => !task.done).length)) > 0) {
      await solveTask(0, null, puzzleShots[levelIndex]);
    }
    await page.waitForFunction(() => window.__backrooms.state.session.room.objectives.powered === true);
    console.log(`${levelNames[levelIndex]} puzzle solved`);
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
