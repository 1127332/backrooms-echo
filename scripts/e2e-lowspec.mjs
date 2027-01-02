import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const started = await startTestServer();
const server = started.server;
const BASE = started.base;

// Deliberately disable every 3D / GPU API Chrome offers. Only Canvas 2D may work.
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: [
    '--disable-3d-apis',
    '--disable-gpu',
    '--disable-software-rasterizer',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--autoplay-policy=no-user-gesture-required',
  ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await page.emulateMedia({ reducedMotion: 'reduce' });
page.setDefaultTimeout(20000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.stack || error.message));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});
const cdp = await page.context().newCDPSession(page);

const fpsOver = (ms = 3000) =>
  page.evaluate(
    (duration) =>
      new Promise((resolve) => {
        let frames = 0;
        const started = performance.now();
        const step = (now) => {
          frames += 1;
          if (now - started >= duration) resolve(Number((frames / ((now - started) / 1000)).toFixed(1)));
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    ms,
  );

const renderCostMs = (frames = 30) =>
  page.evaluate((count) => {
    const game = window.__backrooms.game;
    game._renderScene(); // warm caches
    const started = performance.now();
    for (let i = 0; i < count; i += 1) game._renderScene();
    return Number(((performance.now() - started) / count).toFixed(2));
  }, frames);

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
// Under a 4× CPU throttle headless rAF has occasional 200–400 ms GC / scheduling
// stalls. A single window can then read far below sustained throughput, so use
// the median of three windows (and of three render-cost batches).
const robustFps = async (windows = 3, ms = 1400) => {
  const samples = [];
  for (let index = 0; index < windows; index += 1) samples.push(await fpsOver(ms));
  return median(samples);
};
const robustRenderCost = async (frames = 24, batches = 3) => {
  const samples = [];
  for (let index = 0; index < batches; index += 1) samples.push(await renderCostMs(frames));
  return median(samples);
};

try {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const capabilities = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    return {
      webgl2: Boolean(canvas.getContext('webgl2')),
      webgl: Boolean(canvas.getContext('webgl')),
      canvas2d: Boolean(document.createElement('canvas').getContext('2d')),
      rendererError: document.getElementById('render-error')?.classList.contains('is-open'),
      quality: window.__backrooms?.game.quality,
      W: window.__backrooms?.game.W,
      H: window.__backrooms?.game.H,
      screen: window.__backrooms?.state.screen,
    };
  });
  console.log('no-WebGL environment:', JSON.stringify(capabilities));
  assert.equal(capabilities.webgl2, false, 'test environment must not expose WebGL2');
  assert.equal(capabilities.webgl, false, 'test environment must not expose WebGL');
  assert.equal(capabilities.canvas2d, true);
  assert.equal(capabilities.rendererError, false);
  assert.equal(capabilities.screen, 'landing');
  assert.ok(capabilities.W > 200 && capabilities.W < 500, 'internal software buffer should be low resolution');

  // Simulate a weak CPU (4x slower script execution) before entering gameplay.
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.locator('#solo-btn').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.controlActive;
  });
  await page.waitForTimeout(2800);
  const defaultFps = await robustFps();
  const defaultCost = await robustRenderCost();
  console.log(`default quality (${capabilities.quality}) under 4x CPU throttle: ${defaultFps} fps, software render cost ${defaultCost} ms/frame`);
  await page.screenshot({ path: 'artifacts/lowspec-default.png' });

  // Keyboard V cycles quality without reloading the page or restarting the room.
  await page.keyboard.press('v');
  await page.waitForTimeout(300);
  const cycled = await page.evaluate(() => ({ quality: window.__backrooms.game.quality, W: window.__backrooms.game.W, H: window.__backrooms.game.H }));
  assert.notEqual(cycled.quality, capabilities.quality, 'V should cycle quality');

  // Force the lowest preset via the same public method the pause menu uses.
  await page.evaluate(() => window.__backrooms.game.setQuality('low'));
  await page.waitForTimeout(500);
  const lowInfo = await page.evaluate(() => ({ quality: window.__backrooms.game.quality, W: window.__backrooms.game.W, H: window.__backrooms.game.H }));
  assert.equal(lowInfo.quality, 'low');
  assert.ok(lowInfo.W * lowInfo.H < capabilities.W * capabilities.H, 'low preset must reduce pixel work');
  const lowFps = await robustFps();
  const lowCost = await robustRenderCost();
  console.log(`low quality (${lowInfo.W}x${lowInfo.H}) under 4x CPU throttle: ${lowFps} fps, software render cost ${lowCost} ms/frame`);

  // Gameplay must remain responsive: move, toggle flashlight and pick up an item.
  const before = await page.evaluate(() => ({ x: window.__backrooms.game.local.x, z: window.__backrooms.game.local.z }));
  await page.keyboard.down('w');
  await page.waitForTimeout(800);
  await page.keyboard.up('w');
  const after = await page.evaluate(() => ({ x: window.__backrooms.game.local.x, z: window.__backrooms.game.local.z }));
  const moved = Math.hypot(after.x - before.x, after.z - before.z);
  console.log('movement under throttle:', moved.toFixed(2), 'm');
  assert.ok(moved > 0.4, 'W should move even under CPU throttling');
  await page.keyboard.press('f');
  await page.waitForFunction(() => window.__backrooms.game.self.wantFlash === true);
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.__backrooms.game.getHudState().flash), true);
  await page.screenshot({ path: 'artifacts/lowspec-game.png' });

  const item = await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const fuse = room.items.find((entry) => entry.type === 'almond' && entry.container?.style === 'drawer' && !entry.taken);
    player.spawnProtection = 999;
    player.x = fuse.x;
    player.z = fuse.z;
    app.game.local.x = fuse.x;
    app.game.local.z = fuse.z;
    app.game.forceState();
    return fuse.id;
  });
  await page.waitForFunction(() => window.__backrooms.game.getHudState().hint?.verb === '拉开抽屉');
  await page.keyboard.press('e');
  await page.waitForFunction((id) => window.__backrooms.state.session.room.items.find((entry) => entry.id === id)?.taken === true, item);
  console.log('pickup under throttle works');

  // Open pause and verify the quality button cycles presets and label.
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForFunction(() => window.__backrooms.state.paused === true);
  const beforeLabel = await page.locator('#quality-label').textContent();
  await page.locator('#quality-btn').click();
  await page.waitForTimeout(250);
  const afterLabel = await page.locator('#quality-label').textContent();
  assert.notEqual(beforeLabel, afterLabel);
  console.log('quality label:', beforeLabel, '->', afterLabel);

  // v1.12.1: the Canvas baseline must include all five late-wing themes too.
  // Restore the medium preset, restart through developer mode and sample each.
  await page.evaluate(() => window.__backrooms.game.setQuality('medium'));
  await page.evaluate(() => window.__backrooms.actions.leaveRun());
  await page.waitForFunction(() => window.__backrooms.state.screen === 'landing');
  await page.waitForTimeout(350);
  const canvasLatePerf = [];
  let canvasDevOn = false;
  for (const level of [9, 10, 11, 12, 13]) {
    await page.locator(`.level-tab[data-level="${level}"]`).click();
    await page.waitForFunction((index) => window.__backrooms.game.attractLevel === index, level);
    if (!canvasDevOn) {
      await page.locator('.dev-dock-head .dev-toggle').click();
      await page.waitForFunction(() => window.__backrooms.state.devMode === true);
      canvasDevOn = true;
    }
    await page.locator('#dev-start-btn').click();
    await page.waitForFunction(
      (index) => {
        const app = window.__backrooms;
        return app.state.screen === 'playing' && app.game.level === index && app.game.controlActive;
      },
      level,
    );
    await page.evaluate(() => {
      document.getElementById('level-intro')?.classList.remove('is-visible');
      window.__backrooms.state.session.room.players.get('solo').spawnProtection = 9999;
    });
    await page.waitForTimeout(600);
    const lateFps = await robustFps(3, 850);
    const lateInfo = await page.evaluate(() => {
      const game = window.__backrooms.game;
      return { theme: game.levelInfo.theme, quality: game.quality, rendererMode: game.rendererMode, W: game.W, H: game.H };
    });
    canvasLatePerf.push({ level, fps: lateFps, ...lateInfo });
    console.log(`Canvas late wing L${level} (${lateInfo.theme}) ${lateInfo.W}×${lateInfo.H} ${lateInfo.quality}: ${lateFps} fps`);
    assert.equal(lateInfo.rendererMode, 'canvas');
    assert.ok(lateFps >= 15, `expected >= 15 fps on Canvas late level ${level} under 4x CPU throttle, got ${lateFps}`);
    await page.evaluate(() => window.__backrooms.actions.leaveRun());
    await page.waitForFunction(() => window.__backrooms.state.screen === 'landing');
  }
  fs.writeFileSync('artifacts/canvas-late-wing-perf.json', JSON.stringify(canvasLatePerf, null, 2));

  // This headless run has no GPU at all and uses the software compositor, and
  // script execution is slowed 4x. rAF cadence is noisy there (roughly 17-24
  // fps), so these floors are intentionally below the observed ranges: the
  // default preset must stay above 15 fps and the low preset above 18 fps.
  // The low preset's per-frame software cost must fit a 60 fps budget.
  assert.ok(defaultFps >= 15, `expected >= 15 fps at default quality under 4x CPU throttle, got ${defaultFps}`);
  assert.ok(lowFps >= 18, `expected >= 18 fps at low quality under 4x CPU throttle, got ${lowFps}`);
  assert.ok(lowCost <= 17, `low-quality software render should fit a 60 fps budget, got ${lowCost} ms/frame`);
  assert.deepEqual(errors, [], `Browser errors:\n${errors.join('\n')}`);
  console.log('E2E_LOWSPEC_OK');
} catch (error) {
  console.error('E2E_LOWSPEC_FAILED', error);
  console.error('errors', errors);
  await page.screenshot({ path: 'artifacts/e2e-lowspec-failure.png' }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
