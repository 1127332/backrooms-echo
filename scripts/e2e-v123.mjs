// v1.23 targeted browser regression:
// 1. Level 0 exposes four dark-oak Manila doors plus the one-way red door.
// 2. Walking into a door crosses to the Manila Room: safe theme, 5 portals,
//    no monsters, WebGL portal frames, pantry pickups and a readable M.E.G.
//    document modal.
// 3. Manila -> portal gallery; the loop corridor moves only the local player
//    and plays a screen tear; the mirror room flips the canvas and controls.
// 4. Gallery loop side door returns to the hub, then portals lead back to
//    Level 0. The red door strips supplies, applies the red trap filter, and
//    death wakes the party back in Level 0.
// 5. Canvas fallback builds the new themes and portal sprites.
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const staticDir = path.resolve(process.env.E2E_STATIC_DIR || 'artifacts/v123-dist');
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
    await page.locator('.dev-dock-head .dev-toggle').click();
    await page.waitForFunction(() => window.__backrooms.state.devMode === true);
  }
  await page.locator('#dev-start-btn').click();
  await page.waitForFunction((index) => {
    const app = window.__backrooms;
    return app.state.screen === 'playing'
      && app.game.mode === 'playing'
      && app.game.level === index
      && app.game.controlActive;
  }, level);
}

async function installTeleport(page) {
  await page.evaluate(() => {
    window.__v123Teleport = (portalId) => {
      const app = window.__backrooms;
      const room = app.state.session.room;
      const game = app.game;
      const portal = room.map.portals.find((entry) => entry.id === portalId);
      if (!portal) throw new Error(`portal not found: ${portalId} at level ${room.level}`);
      const player = room.players.get('solo');
      player.x = portal.x;
      player.z = portal.z;
      player.portalCooldown = 0;
      game.local.x = portal.x;
      game.local.z = portal.z;
      game.local.yaw = portal.yaw;
      game.forceState();
      return { x: portal.x, z: portal.z, targetLevel: portal.targetLevel, targetPortal: portal.targetPortal };
    };
    window.__v123PortalFxSeen = false;
    if (!window.__v123FxObserver) {
      window.__v123FxObserver = new MutationObserver(() => {
        if (document.body.classList.contains('is-portal-jump')) window.__v123PortalFxSeen = true;
      });
      window.__v123FxObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
  });
}

async function waitForLevel(page, level) {
  await page.waitForFunction((expected) => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.level === expected && app.state.session.room.level === expected;
  }, level, { timeout: 15000 });
  await page.waitForTimeout(420);
}

try {
  const page = await openPage();
  await startDevLevel(page, 0);
  await installTeleport(page);
  await page.waitForTimeout(700);
  const levelZero = await page.evaluate(() => {
    const app = window.__backrooms;
    const game = app.game;
    return {
      level: game.level,
      portals: game.map.portals.map((portal) => ({ id: portal.id, kind: portal.kind, targetLevel: portal.targetLevel })),
      modelCount: game.voxel?.portalGroups.size ?? 0,
      renderer: game.voxel ? 'webgl' : 'canvas',
    };
  });
  assert.equal(levelZero.portals.filter((portal) => portal.kind === 'manila').length, 4);
  assert.equal(levelZero.portals.filter((portal) => portal.kind === 'red').length, 1);
  assert.equal(levelZero.modelCount, 0, 'v1.24 seams are invisible: no portal models should exist');
  console.log('level 0 portals', JSON.stringify(levelZero));
  await page.screenshot({ path: 'artifacts/v123-level0-portals.png' });
  // Move the camera to the arrival spot and face the first dark-oak door so
  // the screenshot (and visual review) actually shows the portal surface.
  await page.evaluate(() => {
    const app = window.__backrooms;
    const game = app.game;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const portal = room.map.portals.find((entry) => entry.id === 'manila-door-0');
    const dx = portal.x - portal.arriveX;
    const dz = portal.z - portal.arriveZ;
    const yaw = Math.atan2(dx, dz);
    player.x = portal.arriveX;
    player.z = portal.arriveZ;
    player.yaw = yaw;
    player.portalCooldown = 999;
    game.local.x = player.x;
    game.local.z = player.z;
    game.local.yaw = yaw;
    game.forceState();
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'artifacts/v123-level0-door.png' });

  // --- Level 0 -> Manila Room via the first dark-oak door. ---
  await page.evaluate(() => window.__v123Teleport('manila-door-0'));
  await waitForLevel(page, 21);
  const manila = await page.evaluate(() => {
    const app = window.__backrooms;
    const game = app.game;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const arrival = room.map.portals.find((portal) => portal.id === 'manila-return-3');
    return {
      level: game.level,
      theme: game.levelInfo?.theme,
      renderer: game.voxel ? 'webgl' : 'canvas',
      portalCount: room.map.portals.length,
      modelCount: game.voxel?.portalGroups.size ?? 0,
      monsterCount: room.monsters.length,
      atArrival: Math.hypot(player.x - arrival.arriveX, player.z - arrival.arriveZ) < 1.2,
      gravity: game.self.gravityFlipped,
    };
  });
  assert.equal(manila.theme, 'manila');
  assert.equal(manila.portalCount, 7, 'four returns + gallery seam + hidden loop pair');
  assert.equal(manila.modelCount, 0, 'Manila seams are invisible');
  assert.equal(manila.monsterCount, 0);
  assert.equal(manila.atArrival, true, 'portal arrival must land beside the matching return door');
  assert.equal(manila.gravity, false);
  console.log('manila', JSON.stringify(manila));
  await page.screenshot({ path: 'artifacts/v123-manila-room.png' });

  // --- M.E.G. file pickup opens the document modal. ---
  await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const item = room.items.find((entry) => entry.type === 'megfile');
    if (!item) throw new Error('no M.E.G. file in the Manila Room');
    player.x = item.x;
    player.z = item.z;
    room.handle('solo', { t: 'openContainer', itemId: item.id });
    room.handle('solo', { t: 'pickup', itemId: item.id });
  });
  await page.waitForFunction(() => document.getElementById('meg-modal')?.classList.contains('is-open'), null, { timeout: 8000 });
  const meg = await page.evaluate(() => ({
    title: document.getElementById('meg-title')?.textContent ?? '',
    body: document.getElementById('meg-body')?.textContent ?? '',
  }));
  assert.match(meg.title, /M\.E\.G\./);
  assert.ok(meg.body.length > 50, 'the document modal should show the full M.E.G. text');
  await page.screenshot({ path: 'artifacts/v123-meg-file.png' });
  console.log('meg file', JSON.stringify({ title: meg.title, bodyLength: meg.body.length }));
  await page.locator('#meg-close-btn').click();
  await page.waitForFunction(() => !document.getElementById('meg-modal')?.classList.contains('is-open'));
  if (await page.evaluate(() => document.getElementById('pause-overlay')?.classList.contains('is-open'))) {
    await page.locator('#resume-btn').click();
    await page.waitForFunction(() => window.__backrooms.game.controlActive, null, { timeout: 10000 });
  }

  // --- Instant pantry food heals the picker without using inventory slots. ---
  await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const item = room.items.find((entry) => entry.type === 'ration');
    if (!item) throw new Error('no ration in the Manila Room');
    player.x = item.x;
    player.z = item.z;
    player.hp = 40;
    player.sanity = 40;
    room.handle('solo', { t: 'openContainer', itemId: item.id });
    room.handle('solo', { t: 'pickup', itemId: item.id });
    window.__v123FoodId = item.id;
  });
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.game.self.hp >= 58 && app.game.self.sanity >= 45;
  }, null, { timeout: 8000 });
  const fed = await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    return {
      hp: app.game.self.hp,
      sanity: app.game.self.sanity,
      taken: room.items.find((entry) => entry.id === window.__v123FoodId)?.taken === true,
      invFinite: Object.values(app.game.self.inv).every(Number.isFinite),
    };
  });
  assert.ok(fed.hp >= 58 && fed.sanity >= 45);
  assert.equal(fed.taken, true);
  assert.equal(fed.invFinite, true);
  console.log('pantry', JSON.stringify(fed));

  // --- Manila -> portal gallery. ---
  await page.evaluate(() => window.__v123Teleport('manila-gallery'));
  await waitForLevel(page, 22);
  const gallery = await page.evaluate(() => {
    const app = window.__backrooms;
    const game = app.game;
    const room = app.state.session.room;
    return {
      level: game.level,
      theme: game.levelInfo?.theme,
      portalCount: room.map.portals.length,
      modelCount: game.voxel?.portalGroups.size ?? 0,
      portals: room.map.portals.map((portal) => portal.id),
    };
  });
  assert.equal(gallery.theme, 'portal');
  assert.equal(gallery.portalCount, 8, 'seven spatial seams plus the hub arrival anchor');
  assert.equal(gallery.modelCount, 0, 'gallery seams are invisible');
  assert.ok(gallery.portals.includes('gallery-loop-exit'));
  console.log('portal gallery', JSON.stringify(gallery));
  await page.screenshot({ path: 'artifacts/v123-portal-gallery.png' });

  // --- Infinite loop: west portal wraps to the east end, local player only. ---
  const loopTarget = await page.evaluate(() => {
    const room = window.__backrooms.state.session.room;
    return room.map.portals.find((portal) => portal.id === 'gallery-loop-east').arriveX;
  });
  await page.evaluate(() => window.__v123Teleport('gallery-loop-west'));
  await page.waitForFunction((targetX) => {
    const app = window.__backrooms;
    return app.state.screen === 'playing'
      && app.game.level === 22
      && Math.abs(app.game.local.x - targetX) < 1.2;
  }, loopTarget, { timeout: 10000 });
  const loop = await page.evaluate(() => {
    const app = window.__backrooms;
    return {
      x: app.game.local.x,
      portalFxSeen: window.__v123PortalFxSeen === true,
      level: app.game.level,
    };
  });
  assert.equal(loop.level, 22, 'loop travel stays in the same level');
  assert.equal(loop.portalFxSeen, false, 'hidden seams must not play a screen-tear effect');
  console.log('loop corridor', JSON.stringify(loop));
  await page.screenshot({ path: 'artifacts/v123-loop-corridor.png' });

  // --- Mirror room flips gravity and the rendered canvas. ---
  const mirrorTarget = await page.evaluate(() => {
    const room = window.__backrooms.state.session.room;
    return room.map.portals.find((portal) => portal.id === 'gallery-mirror-out').arriveX;
  });
  await page.evaluate(() => window.__v123Teleport('gallery-mirror-in'));
  await page.waitForFunction((targetX) => {
    const app = window.__backrooms;
    return app.game.level === 22
      && app.game.self.gravityFlipped === true
      && Math.abs(app.game.local.x - targetX) < 1.2
      && document.body.classList.contains('is-gravity-flipped');
  }, mirrorTarget, { timeout: 10000 });
  await page.waitForTimeout(500);
  const mirrored = await page.evaluate(() => {
    const app = window.__backrooms;
    return {
      gravity: app.game.self.gravityFlipped,
      bodyClass: document.body.className,
      canvasTransform: getComputedStyle(document.getElementById('game-canvas')).transform,
      banner: document.getElementById('anomaly-banner-text')?.textContent ?? '',
    };
  });
  assert.equal(mirrored.gravity, true);
  assert.match(mirrored.bodyClass, /is-gravity-flipped/);
  assert.notEqual(mirrored.canvasTransform, 'none');
  assert.match(mirrored.banner, /重力翻转/);
  console.log('mirror room', JSON.stringify(mirrored));
  await page.screenshot({ path: 'artifacts/v123-mirror-room.png' });
  const invertedControls = await page.evaluate(() => {
    const game = window.__backrooms.game;
    const beforeX = game.local.x;
    const beforeZ = game.local.z;
    const forwardX = Math.sin(game.local.yaw);
    const forwardZ = Math.cos(game.local.yaw);
    game.keys.add('KeyW');
    game.updateLocal(0.12);
    game.keys.delete('KeyW');
    const dot = (game.local.x - beforeX) * forwardX + (game.local.z - beforeZ) * forwardZ;
    return { moved: Math.hypot(game.local.x - beforeX, game.local.z - beforeZ), forwardDot: dot };
  });
  assert.ok(invertedControls.moved > 0.05, 'W should still move in the flipped room');
  assert.ok(invertedControls.forwardDot < -0.05, 'W must walk toward the top of the rotated screen, not the bottom');
  console.log('mirror controls', JSON.stringify(invertedControls));

  // Leave the mirror room: gravity returns to normal at the hub.
  await page.evaluate(() => window.__v123Teleport('gallery-mirror-out'));
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.game.level === 22
      && app.game.self.gravityFlipped === false
      && !document.body.classList.contains('is-gravity-flipped');
  }, null, { timeout: 10000 });
  console.log('mirror exit restored gravity');

  // --- The loop corridor's middle side door returns to the hub. ---
  const hubTarget = await page.evaluate(() => {
    const room = window.__backrooms.state.session.room;
    const portal = room.map.portals.find((entry) => entry.id === 'gallery-hub-arrive');
    return { x: portal.arriveX, z: portal.arriveZ };
  });
  await page.evaluate(() => window.__v123Teleport('gallery-loop-exit'));
  await page.waitForFunction((target) => {
    const app = window.__backrooms;
    return app.game.level === 22 && Math.hypot(app.game.local.x - target.x, app.game.local.z - target.z) < 1.2;
  }, hubTarget, { timeout: 10000 });
  console.log('loop side door returned to hub');

  // --- Gallery -> Manila -> Level 0. ---
  await page.evaluate(() => window.__v123Teleport('gallery-return'));
  await waitForLevel(page, 21);
  await page.evaluate(() => window.__v123Teleport('manila-return-0'));
  await waitForLevel(page, 0);
  const returned = await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const portal = room.map.portals.find((entry) => entry.id === 'manila-door-3');
    return {
      level: app.game.level,
      atDoorArrival: Math.hypot(player.x - portal.arriveX, player.z - portal.arriveZ) < 1.2,
      returnMainLevel: room.returnMainLevel,
    };
  });
  assert.equal(returned.level, 0);
  assert.equal(returned.atDoorArrival, true);
  assert.equal(returned.returnMainLevel, null);
  console.log('returned to lobby', JSON.stringify(returned));

  // --- One-way red room: red filter, no supplies, death returns to lobby. ---
  await page.evaluate(() => window.__v123Teleport('red-door'));
  await waitForLevel(page, 14);
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return document.body.classList.contains('is-red-trap')
      && !document.getElementById('anomaly-banner')?.hidden;
  }, null, { timeout: 8000 });
  await page.waitForTimeout(500);
  const red = await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    return {
      level: app.game.level,
      theme: app.game.levelInfo?.theme,
      bodyClass: document.body.className,
      banner: document.getElementById('anomaly-banner-text')?.textContent ?? '',
      itemCount: room.items.length,
      monsterCount: room.monsters.length,
      hp: app.game.self.hp,
      sanity: app.game.self.sanity,
    };
  });
  assert.equal(red.theme, 'redroom');
  assert.match(red.bodyClass, /is-red-trap/);
  assert.match(red.banner, /红室/);
  assert.equal(red.itemCount, 0);
  assert.equal(red.monsterCount, 0);
  console.log('red trap', JSON.stringify(red));
  await page.screenshot({ path: 'artifacts/v123-red-trap.png' });
  await page.evaluate(() => {
    const player = window.__backrooms.state.session.room.players.get('solo');
    player.hp = 0.85;
    player.spawnProtection = 0;
  });
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.session.room.level === 0
      && app.game.level === 0
      && app.state.screen === 'playing'
      && app.game.self.hp >= 95;
  }, null, { timeout: 18000 });
  const revived = await page.evaluate(() => {
    const app = window.__backrooms;
    return {
      level: app.game.level,
      screen: app.state.screen,
      hp: app.game.self.hp,
      redClass: document.body.classList.contains('is-red-trap'),
    };
  });
  assert.equal(revived.level, 0);
  assert.equal(revived.redClass, false);
  console.log('red penalty resolved', JSON.stringify(revived));
  assert.deepEqual(errors, [], `browser errors: ${errors.join('\n')}`);
  await page.close();

  // --- Canvas fallback renders both new themes and their portal sprites. ---
  const canvasPage = await openPage('?renderer=canvas');
  await startDevLevel(canvasPage, 0);
  await installTeleport(canvasPage);
  await canvasPage.evaluate(() => window.__v123Teleport('manila-door-0'));
  await waitForLevel(canvasPage, 21);
  await canvasPage.waitForTimeout(900);
  const canvasInfo = await canvasPage.evaluate(() => {
    const app = window.__backrooms;
    return {
      level: app.game.level,
      theme: app.game.levelInfo?.theme,
      renderer: app.game.voxel ? 'webgl' : 'canvas',
      portals: app.game.map.portals.length,
      mapSize: app.game.map.size,
    };
  });
  assert.equal(canvasInfo.renderer, 'canvas');
  assert.equal(canvasInfo.theme, 'manila');
  assert.equal(canvasInfo.portals, 7);
  await canvasPage.screenshot({ path: 'artifacts/v123-manila-canvas.png' });
  await canvasPage.evaluate(() => window.__v123Teleport('manila-gallery'));
  await waitForLevel(canvasPage, 22);
  await canvasPage.waitForTimeout(800);
  const canvasGallery = await canvasPage.evaluate(() => {
    const app = window.__backrooms;
    return { level: app.game.level, theme: app.game.levelInfo?.theme, renderer: app.game.voxel ? 'webgl' : 'canvas' };
  });
  assert.equal(canvasGallery.theme, 'portal');
  assert.equal(canvasGallery.renderer, 'canvas');
  await canvasPage.screenshot({ path: 'artifacts/v123-portal-canvas.png' });
  assert.deepEqual(errors, [], `browser errors: ${errors.join('\n')}`);
  console.log('canvas v1.23 levels', JSON.stringify({ canvasInfo, canvasGallery }));
  console.log('E2E_V123_OK');
} catch (error) {
  console.error('browser errors:', errors);
  console.error('E2E_V123_FAILED', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close().catch(() => {});
}
