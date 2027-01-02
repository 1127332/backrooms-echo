import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

fs.mkdirSync('artifacts', { recursive: true });
const { server, base } = await startTestServer();
const executableCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const executablePath = executableCandidates.find((candidate) => fs.existsSync(candidate));
assert.ok(executablePath, 'Chrome or Edge is required for the WebGL test');

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (error) => errors.push(error.stack || error.message));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});
const sampleFps = async (duration) =>
  page.evaluate(
    (ms) =>
      new Promise((resolve) => {
        let frames = 0;
        const started = performance.now();
        const step = (now) => {
          frames += 1;
          if (now - started >= ms) resolve(Number((frames / ((now - started) / 1000)).toFixed(1)));
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    duration,
  );

let fallbackPage;
try {
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__backrooms?.state.screen === 'landing');
  const boot = await page.evaluate(() => {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    const game = window.__backrooms.game;
    return {
      webgl2: Boolean(gl),
      renderer: gl && info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null,
      mode: game.rendererMode,
      voxel: Boolean(game.voxel),
      ctx2d: Boolean(game.ctx),
      cssClass: game.canvas.className,
      W: game.W,
      H: game.H,
    };
  });
  console.log('WebGL 3D boot:', JSON.stringify(boot));
  assert.equal(boot.webgl2, true, 'the default quality renderer needs WebGL2');
  assert.equal(boot.mode, 'webgl');
  assert.equal(boot.voxel, true);
  assert.equal(boot.ctx2d, false, 'the WebGL canvas must not also be a Canvas 2D canvas');
  assert.ok(boot.cssClass.includes('is-webgl'));
  assert.ok(boot.W >= 1000 && boot.H >= 700, 'WebGL should render at full logical resolution');

  await page.locator('.level-tab[data-level="3"]').click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'artifacts/webgl-landing.png' });
  await page.locator('.level-tab[data-level="0"]').click();
  await page.locator('#solo-btn').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app?.state.screen === 'playing' && app.game.mode === 'playing' && app.game.controlActive;
  });
  await page.waitForTimeout(1800);
  const fps = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        const started = performance.now();
        const step = (now) => {
          frames += 1;
          if (now - started >= 2500) resolve(Number((frames / ((now - started) / 1000)).toFixed(1)));
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
  );
  const renderInfo = await page.evaluate(() => {
    const game = window.__backrooms.game;
    const info = game.voxel.renderer.info.render;
    return { calls: info.calls, triangles: info.triangles, quality: game.quality, W: game.W, H: game.H };
  });
  console.log(`WebGL gameplay at 1440×900, ${renderInfo.quality} quality: ${fps} fps, ${renderInfo.calls} draw calls, ${renderInfo.triangles} triangles`);
  assert.ok(fps >= 20, `expected >= 20 fps at medium WebGL quality on this machine, got ${fps}`);
  assert.ok(renderInfo.calls >= 10, 'scene should contain real separate 3D draws');
  assert.ok(renderInfo.triangles > 1000, 'voxel world should contain real triangles');
  await page.screenshot({ path: 'artifacts/webgl-gameplay.png' });

  // Pressing V cycles renderer presets; the low preset reduces resolution and
  // disables the courtyard shadow map.
  await page.keyboard.press('v');
  await page.waitForTimeout(500);
  const cycled = await page.evaluate(() => window.__backrooms.game.quality);
  assert.notEqual(cycled, renderInfo.quality, 'V should cycle the quality preset');
  await page.evaluate(() => window.__backrooms.game.setQuality('low'));
  await page.waitForTimeout(500);
  const low = await page.evaluate(() => {
    const game = window.__backrooms.game;
    return { quality: game.quality, W: game.W, shadow: game.voxel.sun.castShadow };
  });
  console.log('WebGL low preset:', JSON.stringify(low));
  assert.equal(low.quality, 'low');
  assert.ok(low.W < renderInfo.W, 'low WebGL preset should use fewer pixels');
  assert.equal(low.shadow, false, 'shadows should be off on the low preset');

  // v1.12.1: performance baseline must also cover the five late-wing themes,
  // their landmarks and their dedicated task devices. Sample every one at the
  // same medium quality / 1440×900 viewport.
  await page.evaluate(() => window.__backrooms.game.setQuality('medium'));
  await page.evaluate(() => window.__backrooms.actions.leaveRun());
  await page.waitForFunction(() => window.__backrooms.state.screen === 'landing');
  const lateWingPerf = [];
  let devOn = false;
  for (const level of [9, 10, 11, 12, 13]) {
    await page.locator(`.level-tab[data-level="${level}"]`).click();
    await page.waitForFunction((index) => window.__backrooms.game.attractLevel === index, level);
    if (!devOn) {
      await page.locator('.dev-dock-head .dev-toggle').click();
      await page.waitForFunction(() => window.__backrooms.state.devMode === true);
      devOn = true;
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
      const room = window.__backrooms.state.session.room;
      room.players.get('solo').spawnProtection = 9999;
    });
    // Warm up shader compilation, then use the median of three short windows so
    // a single GC / shader-compile hitch cannot masquerade as a sustained drop.
    await page.waitForTimeout(1600);
    const samples = [];
    for (let round = 0; round < 3; round += 1) samples.push(await sampleFps(900));
    samples.sort((a, b) => a - b);
    const lateFps = samples[1];
    const lateInfo = await page.evaluate(() => {
      const game = window.__backrooms.game;
      const info = game.voxel.renderer.info.render;
      return { theme: game.levelInfo.theme, quality: game.quality, calls: info.calls, triangles: info.triangles, W: game.W, H: game.H };
    });
    lateWingPerf.push({ level, fps: lateFps, ...lateInfo });
    console.log(`WebGL late wing L${level} (${lateInfo.theme}) ${lateInfo.W}×${lateInfo.H} ${lateInfo.quality}: ${lateFps} fps median of [${samples.join(', ')}], ${lateInfo.calls} draw calls, ${lateInfo.triangles} triangles`);
    assert.ok(lateFps >= 20, `expected >= 20 fps at WebGL late level ${level}, got ${lateFps}`);
    assert.ok(lateInfo.calls >= 10, `late level ${level} should contain real separate draws`);
    await page.evaluate(() => window.__backrooms.actions.leaveRun());
    await page.waitForFunction(() => window.__backrooms.state.screen === 'landing');
  }
  fs.writeFileSync('artifacts/webgl-late-wing-perf.json', JSON.stringify(lateWingPerf, null, 2));

  // ?renderer=canvas must still work with WebGL available (manual fallback).
  fallbackPage = await browser.newPage({ viewport: { width: 1100, height: 720 }, deviceScaleFactor: 1 });
  fallbackPage.on('pageerror', (error) => errors.push(`fallback: ${error.stack || error.message}`));
  await fallbackPage.goto(`${base}?renderer=canvas`, { waitUntil: 'networkidle' });
  await fallbackPage.waitForFunction(() => window.__backrooms?.state.screen === 'landing');
  const fallback = await fallbackPage.evaluate(() => {
    const game = window.__backrooms.game;
    return { mode: game.rendererMode, voxel: Boolean(game.voxel), ctx2d: Boolean(game.ctx) };
  });
  console.log('forced Canvas fallback:', JSON.stringify(fallback));
  assert.equal(fallback.mode, 'canvas');
  assert.equal(fallback.voxel, false);
  assert.equal(fallback.ctx2d, true);
  assert.deepEqual(errors, [], `Browser errors:\n${errors.join('\n')}`);
  console.log('E2E_WEBGL_OK');
} catch (error) {
  console.error('E2E_WEBGL_FAILED', error);
  console.error('errors:', errors);
  await page.screenshot({ path: 'artifacts/e2e-webgl-failure.png' }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
