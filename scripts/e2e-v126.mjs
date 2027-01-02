// v1.26 browser regression:
// 1. Developer collision visualisation: dev-only toggle, B hotkey, localStorage
//    persistence, nearby wall wireframes, all portal trigger cylinders (including
//    hidden seams), players and entities. Canvas fallback keeps the dev class and
//    draws the same trigger information on its radar.
// 2. LEVEL 188 from the reference video: warm hotel floor, four CRT pickups, a
//    Mastermind TV-wall gate, the glass-gallery spider and crouch hide lane.
// 3. The hidden seam at the gallery's east end enters the white LEVEL 363 room,
//    which has no items, tasks, entities or escape.
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const staticDir = path.resolve(process.env.E2E_STATIC_DIR || 'artifacts/v126-dist');
const { server, base } = await startTestServer({ staticDir });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const errors = [];

async function openPage(query = '') {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(30000);
  page.on('pageerror', (error) => errors.push(error.stack || error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.goto(`${base}/${query}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__backrooms?.game));
  return page;
}

async function startDevLevel(page, level) {
  if (!(await page.evaluate(() => window.__backrooms.state.screen === 'landing'))) {
    await page.evaluate(() => window.__backrooms.actions.leaveRun());
    await page.waitForFunction(() => window.__backrooms.state.screen === 'landing');
  }
  await page.locator(`.level-tab[data-level="${level}"]`).click();
  await page.waitForFunction((index) => window.__backrooms.game.attractLevel === index, level);
  if (!(await page.evaluate(() => window.__backrooms.state.devMode))) {
    await page.locator('.dev-dock-head .dev-toggle').first().click();
    await page.waitForFunction(() => window.__backrooms.state.devMode === true);
  }
  await page.locator('#dev-start-btn').click();
  await page.waitForFunction((index) => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.level === index && app.game.controlActive;
  }, level);
}

async function blurActive(page) {
  await page.evaluate(() => document.activeElement?.blur?.());
}

async function collisionInfo(page) {
  return page.evaluate(() => {
    const app = window.__backrooms;
    const game = app.game;
    const group = game.voxel?.debugGroup;
    const children = group ? [...group.children] : [];
    return {
      stateFlag: app.state.devCollision,
      gameFlag: game.devCollision,
      devMode: app.state.devMode,
      bodyClass: document.body.classList.contains('debug-collisions'),
      checked: document.getElementById('dev-collision-toggle')?.checked ?? null,
      stored: window.localStorage.getItem('backrooms-echo:dev-collision'),
      hasVoxel: Boolean(game.voxel),
      groupVisible: Boolean(group?.visible),
      childCount: children.length,
      colors: [...new Set(children.filter((child) => child.isLineSegments).map((child) => child.material?.color?.getHexString?.() ?? ''))],
      edgeCounts: Object.fromEntries(children.filter((child) => child.isLineSegments).map((child) => [
        child.material?.color?.getHexString?.() ?? 'unknown',
        (child.geometry?.attributes?.position?.count ?? 0) / 2,
      ])),
      labels: children.filter((child) => child.isSprite).map((child) => child.name),
    };
  });
}

async function teleportNearCrt(page, index = 0) {
  const info = await page.evaluate((wantedIndex) => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    const player = room.players.get('solo');
    const map = room.map;
    const size = map.size;
    const walkable = (x, z) => {
      const r = 0.42;
      for (const [px, pz] of [[x - r, z - r], [x + r, z - r], [x - r, z + r], [x + r, z + r]]) {
        const gx = Math.floor(px / 4 + size / 2);
        const gz = Math.floor(pz / 4 + size / 2);
        if (map.grid[gz]?.[gx] !== 0) return false;
      }
      return true;
    };
    const item = room.items.filter((entry) => entry.type === 'crt' && !entry.taken)[wantedIndex];
    if (!item) throw new Error(`No available CRT at index ${wantedIndex}`);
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
    player.hp = 100;
    player.alive = true;
    player.x = cam.x;
    player.z = cam.z;
    game.local.x = cam.x;
    game.local.z = cam.z;
    game.local.yaw = Math.atan2(item.x - cam.x, item.z - cam.z);
    game.local.pitch = -0.28;
    game.local.shake = 0;
    game.forceState();
    return {
      id: item.id,
      x: item.x,
      z: item.z,
      needsOpen: Boolean(item.container && !item.container.opened),
    };
  }, index);
  await page.waitForTimeout(520);
  return info;
}

async function pickupCrt(page, index = 0) {
  const item = await teleportNearCrt(page, index);
  await page.keyboard.press('e');
  if (item.needsOpen) {
    await page.waitForFunction((itemId) => {
      const entry = window.__backrooms.state.session.room.items.find((candidate) => candidate.id === itemId);
      return entry?.container?.opened === true;
    }, item.id);
    await page.keyboard.press('e');
  }
  await page.waitForFunction((itemId) => {
    const entry = window.__backrooms.state.session.room.items.find((candidate) => candidate.id === itemId);
    return entry?.taken === true;
  }, item.id);
  console.log('carried CRT', item.id);
}

async function moveToTaskCamera(page) {
  return page.evaluate(() => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    const task = room.tasks[0];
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
    const player = room.players.get('solo');
    player.spawnProtection = 9999;
    player.hp = 100;
    player.alive = true;
    player.x = cam.x;
    player.z = cam.z;
    game.local.x = cam.x;
    game.local.z = cam.z;
    game.local.yaw = Math.atan2(task.x - cam.x, task.z - cam.z);
    game.local.pitch = -0.06;
    game.local.shake = 0;
    game.forceState();
    return { id: task.id, x: task.x, z: task.z, locked: task.locked };
  });
}

async function setPose(page, { x, z, yaw, pitch = -0.03, protection = 0, crouching = false }) {
  await page.evaluate(({ x, z, yaw, pitch, protection, crouching }) => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    const player = room.players.get('solo');
    player.x = x;
    player.z = z;
    player.spawnProtection = protection;
    player.hp = 100;
    player.alive = true;
    player.crouching = crouching;
    player.moving = false;
    game.local.x = x;
    game.local.z = z;
    game.local.yaw = yaw;
    game.local.pitch = pitch;
    game.local.shake = 0;
    game.local.crouching = crouching;
    game.dead = false;
    game.self.alive = true;
    game.self.hp = 100;
    game.forceState();
  }, { x, z, yaw, pitch, protection, crouching });
}

async function ensureControl(page) {
  await page.waitForFunction(
    () => window.__backrooms.game.controlActive || document.getElementById('pause-overlay')?.classList.contains('is-open'),
    null,
    { timeout: 5000 },
  ).catch(() => {});
  if (!(await page.evaluate(() => window.__backrooms.game.controlActive))) {
    await page.locator('#resume-btn').click();
    await page.waitForFunction(() => window.__backrooms.game.controlActive);
  }
}

try {
  const page = await openPage('?dev=1');
  await page.waitForFunction(() => window.__backrooms.state.devMode === true);
  const landingOff = await collisionInfo(page);
  assert.equal(landingOff.devMode, true, 'dev=1 is required for the collision display');
  assert.equal(landingOff.stateFlag, false, 'collision display starts off unless requested');
  assert.equal(await page.locator('#dev-collision-row').isVisible(), true, 'the dev dock exposes the collision toggle');
  await page.locator('#dev-collision-row').click();
  await page.waitForFunction(() => window.__backrooms.state.devCollision === true
    && window.__backrooms.game.devCollision === true
    && document.body.classList.contains('debug-collisions'));
  const landingOn = await collisionInfo(page);
  assert.equal(landingOn.checked, true);
  assert.equal(landingOn.stored, '1');
  await page.locator('#dev-collision-row').click();
  await page.waitForFunction(() => window.__backrooms.state.devCollision === false
    && !window.__backrooms.game.devCollision
    && !document.body.classList.contains('debug-collisions'));
  assert.equal(await page.evaluate(() => window.localStorage.getItem('backrooms-echo:dev-collision')), '0');
  await page.locator('#dev-collision-row').click();
  await page.waitForFunction(() => window.__backrooms.state.devCollision === true);
  console.log('dev dock collision checkbox on/off/on verified on the landing screen');

  await startDevLevel(page, 20);
  await page.waitForFunction(() => {
    const game = window.__backrooms.game;
    return game.devCollision && game.voxel?.debugGroup?.visible && game.voxel.debugGroup.children.length > 0;
  });
  await page.waitForTimeout(500);
  const on = await collisionInfo(page);
  assert.equal(on.stateFlag, true);
  assert.equal(on.gameFlag, true);
  assert.equal(on.bodyClass, true);
  assert.equal(on.checked, true);
  assert.equal(on.stored, '1');
  assert.ok(on.childCount > 5, 'collision overlay should contain line batches and labels');
  for (const color of ['48d7ff', 'ffd24a', '7dff98', 'ff6957']) {
    assert.ok(on.colors.includes(color), `missing collision overlay colour ${color}: ${on.colors.join(', ')}`);
    assert.ok(on.edgeCounts[color] > 20, `colour ${color} should contain 3D wireframe edges: ${on.edgeCounts[color]}`);
  }
  for (const label of ['YOU', 'spider', 'cheat-seam']) {
    assert.ok(on.labels.includes(`debug-label:${label}`), `missing debug label ${label}`);
  }
  assert.ok(
    on.labels.some((name) => name.startsWith('debug-label:seam-loop-')),
    'hidden same-level seam triggers must be labelled in debug mode',
  );
  await page.screenshot({ path: 'artifacts/v126-collision-spawn.png' });
  console.log('collision overlay on', JSON.stringify(on));

  await blurActive(page);
  await page.keyboard.press('b');
  await page.waitForFunction(() => !window.__backrooms.game.devCollision);
  const viaKey = await collisionInfo(page);
  assert.equal(viaKey.stateFlag, false);
  assert.equal(viaKey.bodyClass, false);
  assert.equal(viaKey.groupVisible, false, 'turning collisions off hides the overlay');
  assert.equal(viaKey.stored, '0');
  console.log('collision overlay toggled off with B');

  // Clean Level 188 flow: HUD CRT chip, locked wall, four pickups, Mastermind.
  await page.waitForFunction(() => {
    const game = window.__backrooms.game;
    return game.objectives?.needTvs === 4 && game.tasks?.[0]?.locked === true;
  });
  const lockedHud = await page.evaluate(() => ({
    chipDisplay: getComputedStyle(document.getElementById('obj-tv')).display,
    chipText: document.getElementById('obj-tv-text')?.textContent,
    objective: document.getElementById('objective-main')?.textContent,
    objKey: document.getElementById('obj-key')?.style.display,
  }));
  assert.notEqual(lockedHud.chipDisplay, 'none');
  assert.equal(lockedHud.chipText, '0 / 4');
  assert.match(lockedHud.objective, /CRT|电视/);

  await moveToTaskCamera(page);
  await page.waitForTimeout(350);
  await page.keyboard.press('e');
  await page.waitForTimeout(450);
  const lockedProbe = await page.evaluate(() => {
    const app = window.__backrooms;
    const task = app.state.session.room.tasks[0];
    return {
      controlActive: app.game.controlActive,
      local: { x: app.game.local.x, z: app.game.local.z },
      task: { x: task.x, z: task.z, locked: task.locked, lockReason: task.lockReason },
      distance: Math.hypot(app.game.local.x - task.x, app.game.local.z - task.z),
      hint: app.game.getHudState().hint,
      modalOpen: document.getElementById('puzzle-modal')?.classList.contains('is-open'),
      toasts: document.getElementById('toasts')?.textContent,
    };
  });
  console.log('locked TV wall probe', JSON.stringify(lockedProbe));
  await page.waitForFunction(() => document.getElementById('toasts')?.textContent.includes('还缺 4 台 CRT'));
  assert.equal(await page.locator('#puzzle-modal').evaluate((element) => element.classList.contains('is-open')), false, 'a locked TV wall must not open the puzzle');
  console.log('locked TV wall rejects interaction before the CRT pickups');

  for (let i = 0; i < 4; i += 1) await pickupCrt(page, 0);
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.session.room.objectives.tvs === 4
      && app.game.objectives.tvs === 4
      && app.game.tasks?.[0]?.locked === false
      && document.getElementById('obj-tv-text')?.textContent === '4 / 4';
  });
  const unlockedHud = await page.evaluate(() => ({
    chipText: document.getElementById('obj-tv-text')?.textContent,
    chipDone: document.getElementById('obj-tv')?.classList.contains('is-done'),
    taskLocked: window.__backrooms.game.tasks?.[0]?.locked,
    powered: window.__backrooms.game.objectives?.powered,
  }));
  assert.equal(unlockedHud.chipText, '4 / 4');
  assert.equal(unlockedHud.chipDone, true);
  assert.equal(unlockedHud.taskLocked, false);
  assert.equal(unlockedHud.powered, false, 'carrying the TVs does not itself power the exit');
  await page.screenshot({ path: 'artifacts/v126-level188-four-crt.png' });
  console.log('four CRT TVs collected; TV wall unlocked');

  await moveToTaskCamera(page);
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'artifacts/v126-level188-tvwall.png' });
  await page.keyboard.press('e');
  await page.waitForFunction(() => document.getElementById('puzzle-modal')?.classList.contains('is-open'));
  await page.waitForFunction(() => (document.getElementById('puzzle-body')?.children.length ?? 0) > 0);
  const secret = await page.evaluate(() => window.__backrooms.game.tasks[0].puzzle.secret);
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'artifacts/v126-level188-mastermind.png' });
  for (const color of secret) await page.locator(`#puzzle-body .mm-color[data-color="${color}"]`).click();
  await page.locator('#puzzle-submit').click();
  await page.waitForFunction(() => document.getElementById('puzzle-modal')?.dataset.solved === 'true');
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.game.tasks?.[0]?.done === true && app.game.objectives?.powered === true;
  });
  console.log('Mastermind TV wall solved', secret.join(','));
  await page.screenshot({ path: 'artifacts/v126-level188-mastermind-solved.png' });
  await page.locator('#puzzle-close').click();
  await page.waitForFunction(() => !document.getElementById('puzzle-modal')?.classList.contains('is-open'));
  await ensureControl(page);

  // Clean spider view in the south patrol lane. Protection is only for taking
  // this screenshot; the hide-lane check below turns it off.
  let spider = await page.evaluate(() => {
    const room = window.__backrooms.state.session.room;
    const monster = room.monsters.find((entry) => entry.type === 'spider');
    return { x: monster.x, z: monster.z };
  });
  await setPose(page, { x: spider.x - 4.2, z: spider.z, yaw: Math.PI / 2, protection: 9999 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'artifacts/v126-level188-spider.png' });
  console.log('captured glass-gallery spider');

  await blurActive(page);
  await page.keyboard.down('c');
  await page.waitForTimeout(180);
  await setPose(page, { x: 52, z: -72, yaw: 0, pitch: -0.02, protection: 0, crouching: true });
  await page.waitForFunction(() => {
    const player = window.__backrooms.state.session.room.players.get('solo');
    return player?.crouching === true && window.__backrooms.game.local.crouching === true;
  });
  await page.waitForTimeout(1400);
  const hidden = await page.evaluate(() => {
    const app = window.__backrooms;
    const player = app.state.session.room.players.get('solo');
    const monster = app.state.session.room.monsters.find((entry) => entry.type === 'spider');
    return {
      alive: player.alive,
      hp: player.hp,
      crouching: player.crouching,
      x: player.x,
      z: player.z,
      spiderMode: monster.mode,
      spiderTarget: monster.targetId,
      hide: app.state.session.room.map.spiderHide,
    };
  });
  assert.equal(hidden.alive, true, 'crouching in the north hide lane must protect from the spider');
  assert.equal(hidden.crouching, true);
  assert.notEqual(hidden.spiderMode, 'chase');
  assert.ok(hidden.hide);
  await blurActive(page);
  await page.keyboard.press('b');
  await page.waitForFunction(() => window.__backrooms.game.voxel?.debugGroup?.visible === true);
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'artifacts/v126-level188-spider-hide-collision.png' });
  await page.keyboard.up('c');
  await page.waitForFunction(() => window.__backrooms.state.session.room.players.get('solo').crouching === false);
  console.log('crouch hide lane holds', JSON.stringify(hidden));

  // The debug overlay now shows the dedicated one-way trigger at (41,4).
  const seam = await page.evaluate(() => {
    const portal = window.__backrooms.state.session.room.map.portals.find((entry) => entry.id === 'cheat-seam');
    return { x: portal.x, z: portal.z };
  });
  await setPose(page, { x: seam.x, z: seam.z, yaw: Math.PI / 2, protection: 9999 });
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'artifacts/v126-level188-cheat-seam.png' });
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.game.level === 23 && app.state.screen === 'playing' && app.game.mode === 'playing';
  }, null, { timeout: 15000 });
  await page.waitForTimeout(900);
  const cheat = await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    return {
      level: app.game.level,
      name: app.game.levelInfo?.name,
      theme: app.game.levelInfo?.theme,
      hudName: document.getElementById('hud-level-name')?.textContent,
      objective: document.getElementById('objective-main')?.textContent,
      items: room.items.length,
      gameItems: app.game.items.length,
      tasks: room.tasks.length,
      monsters: room.monsters.length,
      noEscape: Boolean(room.noEscape),
      screen: app.state.screen,
      phase: app.game.mode,
    };
  });
  assert.equal(cheat.level, 23);
  assert.equal(cheat.name, '你作弊了');
  assert.equal(cheat.theme, 'cheat363');
  assert.equal(cheat.hudName, '你作弊了');
  assert.match(cheat.objective, /无限重复|白色|没有出口/);
  assert.equal(cheat.items, 0);
  assert.equal(cheat.gameItems, 0);
  assert.equal(cheat.tasks, 0);
  assert.equal(cheat.monsters, 0);
  assert.equal(cheat.noEscape, true);
  assert.equal(cheat.screen, 'playing');
  await page.screenshot({ path: 'artifacts/v126-level363-white-rooms.png' });
  console.log('entered LEVEL 363', JSON.stringify(cheat));

  // Clean screenshot: toggle the overlay off with B while the debug state is
  // still persisted as on by the checkbox/hotkey contract.
  await blurActive(page);
  await page.keyboard.press('b');
  await page.waitForFunction(() => !window.__backrooms.game.voxel?.debugGroup?.visible);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'artifacts/v126-level363-clean.png' });
  await page.keyboard.press('b');
  await page.waitForFunction(() => window.__backrooms.game.voxel?.debugGroup?.visible === true);
  assert.equal(await page.evaluate(() => window.localStorage.getItem('backrooms-echo:dev-collision')), '1');

  // Persistence across a normal landing-page reload (no collision=1 query).
  await page.goto(`${base}/?dev=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__backrooms?.game));
  const persisted = await collisionInfo(page);
  assert.equal(persisted.devMode, true);
  assert.equal(persisted.stateFlag, true, 'the collision preference should persist in localStorage');
  assert.equal(persisted.stored, '1');
  console.log('collision preference persisted', JSON.stringify(persisted));

  // Canvas fallback: no WebGL wireframes, but the game state and body class
  // still enable the radar's portal/player/entity markers.
  const canvasPage = await openPage('?renderer=canvas&dev=1&collision=1');
  await startDevLevel(canvasPage, 20);
  await canvasPage.waitForTimeout(1100);
  const canvasInfo = await canvasPage.evaluate(() => {
    const app = window.__backrooms;
    return {
      renderer: app.game.voxel ? 'webgl' : 'canvas',
      stateFlag: app.state.devCollision,
      gameFlag: app.game.devCollision,
      bodyClass: document.body.classList.contains('debug-collisions'),
      checked: document.getElementById('dev-collision-toggle')?.checked,
      theme: app.game.levelInfo?.theme,
      minimapVisible: app.game.minimapVisible,
    };
  });
  assert.equal(canvasInfo.renderer, 'canvas');
  assert.equal(canvasInfo.stateFlag, true);
  assert.equal(canvasInfo.gameFlag, true);
  assert.equal(canvasInfo.bodyClass, true);
  assert.equal(canvasInfo.checked, true);
  assert.equal(canvasInfo.theme, 'hotel188');
  await canvasPage.screenshot({ path: 'artifacts/v126-collision-canvas.png' });
  console.log('canvas collision fallback', JSON.stringify(canvasInfo));

  assert.deepEqual(errors, [], `browser errors: ${errors.join('\n')}`);
  console.log('E2E_V126_OK');
} catch (error) {
  console.error('browser errors:', errors);
  console.error('E2E_V126_FAILED', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close().catch(() => {});
}
