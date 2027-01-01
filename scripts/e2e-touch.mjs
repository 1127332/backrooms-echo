import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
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
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();
await page.emulateMedia({ reducedMotion: 'reduce' });
page.setDefaultTimeout(20000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.stack || error.message));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});

try {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const isTouch = await page.evaluate(() => window.__backrooms.state.touch);
  console.log('touch mode', isTouch);
  assert.equal(isTouch, true);
  await page.screenshot({ path: 'artifacts/landing-mobile.png' });
  await page.locator('#solo-btn').scrollIntoViewIfNeeded();
  await page.locator('#solo-btn').tap();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.controlActive;
  });
  await page.waitForTimeout(2800);
  const controls = await page.locator('#touch-controls').evaluate((el) => ({ display: getComputedStyle(el).display, rect: el.getBoundingClientRect().toJSON() }));
  assert.equal(controls.display, 'block');
  await page.screenshot({ path: 'artifacts/game-mobile.png' });
  console.log('mobile gameplay started');

  // The dedicated touch jump button sends the player briefly airborne.
  await page.locator('#touch-jump').tap();
  await page.waitForFunction(() => window.__backrooms.game.local.y > 0.2, null, { timeout: 3000 });
  const touchJumpPeak = await page.evaluate(() => window.__backrooms.game.local.y);
  await page.waitForFunction(() => window.__backrooms.game.local.grounded === true, null, { timeout: 3000 });
  console.log('touch jump peak', touchJumpPeak.toFixed(2));

  // Joystick drag (pointer events) should move the player forward.
  const before = await page.evaluate(() => ({ x: window.__backrooms.game.local.x, z: window.__backrooms.game.local.z, yaw: window.__backrooms.game.local.yaw }));
  const joy = await page.locator('#joystick').boundingBox();
  assert.ok(joy);
  const jx = joy.x + joy.width / 2;
  const jy = joy.y + joy.height / 2;
  await page.mouse.move(jx, jy);
  await page.mouse.down();
  await page.mouse.move(jx, jy - 36, { steps: 4 });
  await page.waitForTimeout(650);
  await page.mouse.up();
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => ({ x: window.__backrooms.game.local.x, z: window.__backrooms.game.local.z, yaw: window.__backrooms.game.local.yaw }));
  const moved = Math.hypot(after.x - before.x, after.z - before.z);
  console.log('joystick moved', moved.toFixed(2));
  assert.ok(moved > 0.15);

  // Drag on the look pad changes yaw.
  const look = await page.locator('#look-pad').boundingBox();
  assert.ok(look);
  const lx = look.x + look.width * 0.55;
  const ly = look.y + look.height * 0.45;
  await page.mouse.move(lx, ly);
  await page.mouse.down();
  await page.mouse.move(lx - 45, ly + 8, { steps: 4 });
  await page.mouse.up();
  const afterLook = await page.evaluate(() => window.__backrooms.game.local.yaw);
  console.log('look pad delta yaw', (afterLook - after.yaw).toFixed(3));
  assert.ok(Math.abs(afterLook - after.yaw) > 0.05);

  // Touch flashlight toggle.
  await page.locator('#touch-f').tap();
  await page.waitForFunction(() => window.__backrooms.game.self.wantFlash === true);

  // Teleport beside an almond-water pickup, then tap the interact button.
  const item = await page.evaluate(() => {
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
    const fuse = room.items.find((entry) => entry.type === 'almond' && !entry.taken);
    let cam = null;
    for (const distance of [1.7, 1.25, 0.8]) {
      for (const [ox, oz] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
        if (walkable(fuse.x + ox * distance, fuse.z + oz * distance)) {
          cam = { x: fuse.x + ox * distance, z: fuse.z + oz * distance };
          break;
        }
      }
      if (cam) break;
    }
    player.spawnProtection = 999;
    player.x = cam.x;
    player.z = cam.z;
    game.local.x = cam.x;
    game.local.z = cam.z;
    game.local.yaw = Math.atan2(fuse.x - cam.x, fuse.z - cam.z);
    game.local.pitch = -0.28;
    game.forceState();
    return { id: fuse.id };
  });
  await page.waitForFunction(() => window.__backrooms.game.getHudState().hint?.verb === '拉开抽屉');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'artifacts/game-mobile-item.png' });
  await page.locator('#touch-e').tap();
  await page.waitForFunction((id) => window.__backrooms.state.session.room.items.find((item) => item.id === id)?.taken === true, item.id);
  console.log('touch pickup worked');

  // Pause button opens the overlay, and its touch-friendly resume works.
  await page.locator('#touch-pause').tap();
  await page.waitForFunction(() => window.__backrooms.state.paused === true);
  assert.ok(await page.locator('#pause-overlay').evaluate((el) => el.classList.contains('is-open')));
  await page.screenshot({ path: 'artifacts/game-mobile-pause.png' });
  await page.locator('#resume-btn').tap();
  await page.waitForFunction(() => window.__backrooms.game.controlActive === true && !window.__backrooms.state.paused);

  assert.deepEqual(errors, [], `Browser errors:\n${errors.join('\n')}`);
  console.log('E2E_TOUCH_OK');
} catch (error) {
  console.error('E2E_TOUCH_FAILED', error);
  console.error('errors', errors);
  await page.screenshot({ path: 'artifacts/e2e-touch-failure.png' }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  if (embeddedServer) await embeddedServer.close();
}
