// v1.28 browser regression for the rebuilt Level 0:
// - Manila is a physical 3×3-cell safe room inside Level 0, with no portal;
// - the liminal annex contains the wooden lattice, gravity-flipped mirror room,
//   self-looping fault corridor and two-way portal (all on the same level);
// - the Level 0 lobby uses the clean uniform block-wall theme;
// - WebGL draws the two special props in the annex.
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const staticDir = path.resolve(process.env.E2E_STATIC_DIR || 'artifacts/v128-dist');
const { server, base } = await startTestServer({ staticDir });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await page.emulateMedia({ reducedMotion: 'reduce' });
page.setDefaultTimeout(45000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.stack || error.message));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});
await page.goto(`${base}/?dev=1`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => Boolean(window.__backrooms?.game));
await page.locator('.level-tab[data-level="0"]').click();
await page.waitForFunction(() => window.__backrooms.game.attractLevel === 0);
if (!(await page.evaluate(() => window.__backrooms.state.devMode))) {
  await page.locator('.dev-dock-head .dev-toggle').click();
}
await page.locator('#dev-start-btn').click();
await page.waitForFunction(() => {
  const app = window.__backrooms;
  return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.level === 0 && app.game.controlActive;
});
await page.waitForFunction(() => !document.getElementById('level-intro')?.classList.contains('is-visible'), null, { timeout: 9000 });

async function setPose({ x, z, yaw, pitch = -0.03, protection = 9999, cooldown = 0, hp = 100, sanity = 100 }) {
  await page.evaluate(({ x, z, yaw, pitch, protection, cooldown, hp, sanity }) => {
    const app = window.__backrooms;
    const { game, state } = app;
    const room = state.session.room;
    const player = room.players.get('solo');
    player.x = x;
    player.z = z;
    player.y = 0;
    player.vy = 0;
    player.grounded = true;
    player.yaw = yaw;
    player.pitch = pitch;
    player.lookX = Math.sin(yaw);
    player.lookZ = Math.cos(yaw);
    player.spawnProtection = protection;
    player.portalCooldown = cooldown;
    player.hp = hp;
    player.sanity = sanity;
    player.alive = true;
    game.local.x = x;
    game.local.z = z;
    game.local.y = 0;
    game.local.vy = 0;
    game.local.grounded = true;
    game.local.yaw = yaw;
    game.local.pitch = pitch;
    game.local.eye = 1.65;
    game.dead = false;
    game.self.alive = true;
    game.self.hp = hp;
    game.self.sanity = sanity;
    game.forceState();
  }, { x, z, yaw, pitch, protection, cooldown, hp, sanity });
}

async function snapshot(label) {
  await page.screenshot({ path: `artifacts/${label}.png` });
  console.log('screenshot', label);
}

try {
  const initial = await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    return {
      level: app.game.level,
      theme: app.game.levelInfo?.theme,
      manilaRoom: room.map.manilaRoom,
      manilaPortals: room.map.portals.filter((entry) => entry.kind === 'manila').length,
      manilaDoorIds: room.map.portals.filter((entry) => /manila-door/.test(entry.id)).length,
      redDoor: room.map.portals.filter((entry) => entry.kind === 'red').length,
      liminalIds: room.map.portals.filter((entry) => entry.id.startsWith('liminal-')).map((entry) => entry.id),
      specialProps: room.map.specialProps.map((entry) => entry.type),
      decor: app.game.decor.filter((entry) => entry.type === 'portalGrid' || entry.type === 'portalPlane').map((entry) => entry.type),
      renderer: app.game.voxel ? 'webgl' : 'canvas',
      saveItems: room.items.filter((entry) => entry.type === 'megfile').length,
      safeItems: room.items.filter((entry) => entry.cellX >= 15 && entry.cellX <= 17 && entry.cellZ >= 15 && entry.cellZ <= 17).map((entry) => entry.type),
    };
  });
  console.log('level0 initial', JSON.stringify(initial));
  assert.equal(initial.level, 0);
  assert.equal(initial.theme, 'lobby');
  assert.equal(initial.renderer, 'webgl');
  assert.equal(initial.manilaPortals, 0);
  assert.equal(initial.manilaDoorIds, 0);
  assert.equal(initial.redDoor, 1);
  assert.deepEqual(initial.specialProps, ['portalGrid', 'portalPlane', 'portalPlane']);
  assert.deepEqual(initial.decor.sort(), ['portalGrid', 'portalPlane', 'portalPlane']);
  assert.ok(initial.manilaRoom);
  assert.deepEqual(
    initial.safeItems.sort(),
    ['almond', 'almond', 'bandage', 'battery', 'megfile'],
  );
  for (const id of ['liminal-grid-wrong', 'liminal-mirror-arrive', 'liminal-mirror-exit', 'liminal-loop-start', 'liminal-loop-end', 'liminal-double-a', 'liminal-double-b']) {
    assert.ok(initial.liminalIds.includes(id), `missing ${id}`);
  }
  await snapshot('v128-level0-start');

  // ---------- 1. Walk-in Manila safe room; no layer or portal is involved ----------
  const manilaBefore = await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const cell = 16;
    const size = room.map.size;
    return { x: (cell + 0.5 - size / 2) * 4, z: (cell + 0.5 - size / 2) * 4 };
  });
  await setPose({ x: manilaBefore.x, z: manilaBefore.z, yaw: Math.PI / 2, protection: 0, hp: 50, sanity: 50 });
  await page.waitForTimeout(1400);
  const safe = await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    return {
      level: app.game.level,
      serverLevel: room.level,
      hp: player.hp,
      sanity: player.sanity,
      announced: Boolean(player.manilaAnnounced),
      toast: document.getElementById('toasts')?.textContent ?? '',
      screen: app.state.screen,
    };
  });
  console.log('physical Manila', JSON.stringify(safe));
  assert.equal(safe.level, 0);
  assert.equal(safe.serverLevel, 0);
  assert.equal(safe.screen, 'playing');
  assert.ok(safe.hp > 50, 'physical Manila restores HP');
  assert.ok(safe.sanity > 50, 'physical Manila restores sanity');
  assert.equal(safe.announced, true);
  assert.match(safe.toast, /马尼拉房间/);
  await snapshot('v128-manila-room');

  // ---------- 2. Liminal entry hall and wooden lattice ----------
  await setPose({ x: 30, z: 28, yaw: Math.PI / 2, pitch: -0.03 });
  await page.waitForTimeout(650);
  await snapshot('v128-liminal-entry');

  // ---------- 3. Wrong wooden cell -> gravity-flipped mirror room ----------
  const portals = await page.evaluate(() => {
    const map = window.__backrooms.state.session.room.map;
    const data = {};
    for (const portal of map.portals) {
      if (portal.id.startsWith('liminal-')) data[portal.id] = { x: portal.x, z: portal.z, arriveX: portal.arriveX, arriveZ: portal.arriveZ, yaw: portal.yaw };
    }
    return data;
  });
  await setPose({ x: portals['liminal-grid-wrong'].x, z: portals['liminal-grid-wrong'].z, yaw: Math.PI / 2, protection: 9999, cooldown: 0 });
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    const player = app.state.session.room.players.get('solo');
    return app.game.level === 0 && app.game.self.gravityFlipped === true;
  });
  const mirror = await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    return { level: room.level, gravityFlipped: Boolean(app.game.self.gravityFlipped), x: player.x, z: player.z, room: room.map.liminal.mirror };
  });
  console.log('mirror room', JSON.stringify(mirror));
  assert.equal(mirror.level, 0);
  assert.equal(mirror.gravityFlipped, true);
  assert.ok(mirror.x > 52 && mirror.x < 64 && mirror.z > 20 && mirror.z < 40, 'the mirror arrival is inside the sealed mirror room');
  await page.waitForTimeout(450);
  await snapshot('v128-mirror-room');

  // ---------- 4. Mirror exit -> glitch corridor, gravity restored ----------
  await page.evaluate((data) => { window.__v128Portals = data; }, portals);
  await setPose({ x: portals['liminal-mirror-exit'].x, z: portals['liminal-mirror-exit'].z, yaw: Math.PI, protection: 9999, cooldown: 0 });
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    const p = window.__v128Portals['liminal-loop-start'];
    return app.game.level === 0 && app.game.self.gravityFlipped === false
      && Math.hypot(app.game.local.x - p.arriveX, app.game.local.z - p.arriveZ) < 1.2;
  }, null, { timeout: 10000 });
  const glitch = await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    return { level: room.level, gravityFlipped: Boolean(app.game.self.gravityFlipped), x: room.players.get('solo').x, z: room.players.get('solo').z };
  });
  console.log('glitch corridor', JSON.stringify(glitch));
  assert.equal(glitch.level, 0);
  assert.equal(glitch.gravityFlipped, false);
  assert.ok(glitch.z > 54 && glitch.z < 58, 'arrival is inside the one-cell fault corridor');
  await page.waitForTimeout(450);
  await snapshot('v128-glitch-corridor');

  // ---------- 5. End-of-corridor loop returns to the west end ----------
  await setPose({ x: portals['liminal-loop-end'].x, z: portals['liminal-loop-end'].z, yaw: Math.PI / 2, protection: 9999, cooldown: 0 });
  await page.waitForFunction((target) => {
    const app = window.__backrooms;
    return app.game.level === 0
      && Math.hypot(app.game.local.x - target.arriveX, app.game.local.z - target.arriveZ) < 1.2;
  }, portals['liminal-loop-start'], { timeout: 10000 });
  console.log('self-loop returned to corridor west end');

  // ---------- 6. Double-sided portal and its dark room ----------
  await setPose({ x: portals['liminal-double-a'].x, z: portals['liminal-double-a'].z, yaw: Math.PI, protection: 9999, cooldown: 0 });
  await page.waitForFunction((target) => {
    const app = window.__backrooms;
    return app.game.level === 0
      && Math.hypot(app.game.local.x - target.arriveX, app.game.local.z - target.arriveZ) < 1.2;
  }, portals['liminal-double-b'], { timeout: 10000 });
  const dark = await page.evaluate(() => {
    const app = window.__backrooms;
    const player = app.state.session.room.players.get('solo');
    return { level: app.game.level, x: player.x, z: player.z };
  });
  console.log('double-sided portal', JSON.stringify(dark));
  assert.equal(dark.level, 0);
  assert.ok(dark.x >= 52 && dark.x <= 64 && dark.z >= 52 && dark.z <= 64, 'the other face arrives in the dark chamber');
  await page.waitForTimeout(450);
  await snapshot('v128-double-portal');
  await setPose({ x: portals['liminal-double-b'].x, z: portals['liminal-double-b'].z, yaw: Math.PI / 2, protection: 9999, cooldown: 0 });
  await page.waitForFunction((target) => {
    const app = window.__backrooms;
    return app.game.level === 0
      && Math.hypot(app.game.local.x - target.arriveX, app.game.local.z - target.arriveZ) < 1.2;
  }, portals['liminal-double-a'], { timeout: 10000 });
  console.log('double-sided portal returns through the other face');

  assert.deepEqual(errors, [], `browser errors:\n${errors.join('\n')}`);
  console.log('E2E_V128_OK');
} catch (error) {
  console.error('browser errors:', errors);
  console.error('E2E_V128_FAILED', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close().catch(() => {});
}
