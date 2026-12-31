// Regression for the v1.14.1 guest-entry fix:
// - a guest never sees the host-only "restart level" button;
// - entering a level must not depend on Pointer Lock succeeding;
// - a rejected or hanging pointer-lock request falls back to drag-look;
// - Escape pauses in drag-look mode, and resuming tries the lock again.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

// Optional argument: run the same regression against an already-running
// public URL instead of spinning up an embedded test server.
const externalBase = process.argv[2];
const started = externalBase ? null : await startTestServer();
const BASE = externalBase || started.base;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: [
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
  ],
});
const hostContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const guestContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const host = await hostContext.newPage();
const guest = await guestContext.newPage();
const errors = [];
for (const [role, page] of [['host', host], ['guest', guest]]) {
  page.on('pageerror', (error) => errors.push(`${role} pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`${role} console: ${message.text()}`);
  });
}

try {
  await host.goto(BASE, { waitUntil: 'networkidle' });
  await guest.goto(BASE, { waitUntil: 'networkidle' });
  await host.waitForFunction(() => window.__backrooms?.state.screen === 'landing');
  await guest.waitForFunction(() => window.__backrooms?.state.screen === 'landing');

  await host.locator('#name-input').fill('房主测试');
  await host.locator('#create-btn').click();
  await host.waitForFunction(() => window.__backrooms.state.screen === 'lobby' && window.__backrooms.state.room);
  const code = await host.evaluate(() => window.__backrooms.state.room.code);

  await guest.locator('#name-input').fill('客人测试');
  await guest.locator('#join-code').fill(code);
  await guest.locator('#join-btn').click();
  await guest.waitForFunction(() => window.__backrooms.state.screen === 'lobby' && window.__backrooms.state.room?.players.length === 2);
  assert.equal(await guest.locator('#lobby-start-btn').isVisible(), false);
  await guest.waitForFunction(() => typeof window.__backrooms.state.pingMs === 'number' && window.__backrooms.state.pingMs >= 0, null, {
    timeout: 5000,
  });
  assert.equal(await guest.locator('#net-badge').isVisible(), true);
  assert.match(await guest.locator('#net-badge').textContent(), /联网\s+\d+\s*ms/);

  await host.locator('#lobby-start-btn').click();
  await guest.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.state.paused === true && app.game.mode === 'playing';
  });
  assert.ok(await guest.locator('#pause-overlay').evaluate((element) => element.classList.contains('is-open')));
  // The old bug: `.btn` display overrode the [hidden] attribute, so this
  // host-only button was visible (and did nothing) on every guest screen.
  assert.equal(
    await guest.locator('#restart-level-btn').isVisible(),
    false,
    'guest must not see the host-only restart-level button',
  );
  await guest.waitForTimeout(350);
  await guest.screenshot({ path: 'artifacts/guest-entry-start-overlay.png' });

  // Simulate a browser refusing Pointer Lock (NotAllowedError / SecurityError).
  await guest.evaluate(() => {
    HTMLCanvasElement.prototype.requestPointerLock = function blockedPointerLock() {
      return Promise.reject(new DOMException('Pointer Lock blocked by test', 'NotAllowedError'));
    };
  });
  await guest.bringToFront();
  await guest.locator('#resume-btn').click();
  await guest.waitForFunction(
    () =>
      window.__backrooms.game.dragLook === true &&
      window.__backrooms.game.controlActive === true &&
      window.__backrooms.state.paused === false,
    null,
    { timeout: 5000 },
  );
  assert.ok(await guest.locator('#look-fallback-hint').isVisible(), 'drag-look hint must be visible');
  assert.match(await guest.locator('#toasts').textContent(), /拖拽视角/);
  await guest.waitForTimeout(400);
  await guest.screenshot({ path: 'artifacts/guest-entry-drag-look.png' });
  console.log('rejected pointer lock falls back to drag-look');

  const yawBefore = await guest.evaluate(() => window.__backrooms.game.local.yaw);
  await guest.mouse.move(640, 400);
  await guest.mouse.down();
  await guest.mouse.move(760, 420, { steps: 4 });
  await guest.mouse.up();
  const yawAfter = await guest.evaluate(() => window.__backrooms.game.local.yaw);
  assert.ok(Math.abs(yawAfter - yawBefore) > 0.05, 'dragging the left button must rotate the view');
  console.log('drag-look rotates view without pointer lock');

  await guest.keyboard.press('Escape');
  await guest.waitForFunction(
    () =>
      window.__backrooms.state.paused === true &&
      document.getElementById('pause-overlay')?.classList.contains('is-open'),
    null,
    { timeout: 3000 },
  );
  assert.equal(await guest.locator('#restart-level-btn').isVisible(), false);
  assert.match(await guest.locator('#pause-eyebrow').textContent(), /拖拽视角/);
  await guest.locator('#net-detail').waitFor({ state: 'visible', timeout: 3000 });
  assert.match(await guest.locator('#net-detail').textContent(), /同步 20Hz/);
  console.log('Escape pauses in drag-look mode');

  // Some Chromium versions leave the request promise pending forever. The
  // grace timer in resumeFromPause must still enter the level.
  await guest.evaluate(() => {
    HTMLCanvasElement.prototype.requestPointerLock = function hangingPointerLock() {
      return new Promise(() => {});
    };
  });
  const clickedAt = Date.now();
  await guest.locator('#resume-btn').click();
  await guest.waitForFunction(
    () =>
      window.__backrooms.game.dragLook === true &&
      window.__backrooms.game.controlActive === true &&
      window.__backrooms.state.paused === false,
    null,
    { timeout: 5000 },
  );
  assert.ok(Date.now() - clickedAt >= 500, 'hanging request should wait for the short grace period');
  console.log('hanging pointer-lock request falls back after grace period');

  assert.deepEqual(errors, [], `Browser errors:\n${errors.join('\n')}`);
  console.log('E2E_GUEST_ENTRY_OK');
} catch (error) {
  console.error('E2E_GUEST_ENTRY_FAILED', error);
  console.error('errors', errors);
  try {
    await guest.screenshot({ path: 'artifacts/guest-entry-failure.png' });
  } catch {
    // ignore diagnostics errors
  }
  process.exitCode = 1;
} finally {
  await browser.close();
  if (started) await started.server.close();
}
