// Browser regression for the original first-person kill-cam system and the
// real death-event integration (LocalSession → death event → kill-cam).
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const TYPES = [
  'hound',
  'smiler',
  'skinstealer',
  'partygoer',
  'faceling',
  'bacteria',
  'clump',
  'watcher',
  'scratcher',
  'deathmoth',
  'wretch',
];
const { server, base } = await startTestServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()}`);
});

try {
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__backrooms?.state.screen === 'landing');
  for (const type of TYPES) {
    await page.evaluate((name) => window.__backrooms.actions.previewKillCam(name, 1900), type);
    await page.waitForFunction(() => window.__backrooms.killCam.active === true);
    await page.waitForTimeout(850);
    const stats = await page.evaluate(() => {
      const camera = window.__backrooms.killCam;
      const { canvas, ctx } = camera;
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const stepX = Math.max(1, Math.floor(canvas.width / 90));
      const stepY = Math.max(1, Math.floor(canvas.height / 60));
      let bright = 0;
      let colored = 0;
      let total = 0;
      for (let y = 0; y < canvas.height; y += stepY) {
        for (let x = 0; x < canvas.width; x += stepX) {
          const offset = (y * canvas.width + x) * 4;
          const r = data[offset];
          const g = data[offset + 1];
          const b = data[offset + 2];
          total += 1;
          if (r + g + b > 80) bright += 1;
          if (Math.max(r, g, b) - Math.min(r, g, b) > 24) colored += 1;
        }
      }
      return { type: camera.type, bright: bright / total, colored: colored / total, w: canvas.width, h: canvas.height };
    });
    assert.equal(stats.type, type);
    assert.ok(stats.bright > 0.005, `${type} kill-cam has visible lit shapes (${stats.bright})`);
    await page.screenshot({ path: `artifacts/killcam-${type}.png` });
    await page.waitForFunction(() => window.__backrooms.killCam.active === false, null, { timeout: 5000 });
    console.log(`kill-cam preview ok: ${type}`);
  }

  // Real death event through the solo Room and the client event handler.
  await page.locator('#solo-btn').click();
  await page.waitForFunction(() => window.__backrooms.state.screen === 'playing' && window.__backrooms.game.controlActive);
  await page.waitForTimeout(350);
  const killed = await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    player.spawnProtection = 0;
    room._damagePlayer(player, 9999, 0, 'scratcher');
    app.state.session.flush();
    return { alive: player.alive, phase: room.phase };
  });
  assert.equal(killed.alive, false);
  await page.waitForFunction(() => window.__backrooms.killCam.active === true && window.__backrooms.killCam.type === 'scratcher');
  assert.ok(await page.locator('#kill-cam.is-active').isVisible(), 'kill-cam canvas must cover the screen after a lethal hit');
  console.log('real lethal event triggers the Scratcher kill-cam');
  await page.waitForFunction(() => window.__backrooms.killCam.active === false, null, { timeout: 5000 });
  assert.deepEqual(errors, []);
  console.log('E2E_KILLCAMS_OK');
} catch (error) {
  console.error('E2E_KILLCAMS_FAILED', error);
  console.error('page errors:', errors);
  try {
    await page.screenshot({ path: 'artifacts/killcam-failure.png' });
  } catch {
    // ignore diagnostic failures
  }
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
