// Canvas fallback smoke test for the seven entity sprites: boot without WebGL,
// use developer mode to enter Level !, and verify all 11 monsters sync.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const { server, base } = await startTestServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--disable-3d-apis', '--disable-gpu', '--disable-software-rasterizer', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await page.emulateMedia({ reducedMotion: 'reduce' });
page.setDefaultTimeout(20000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.stack || error.message));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});

try {
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__backrooms?.game));
  assert.equal(await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2'))), false);
  await page.locator('.level-tab[data-level="7"]').click();
  await page.waitForFunction(() => window.__backrooms.game.attractLevel === 7);
  await page.locator('.dev-dock-head .dev-toggle').click();
  await page.waitForFunction(() => window.__backrooms.state.devMode === true);
  await page.locator('#dev-start-btn').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.level === 7 && app.game.controlActive;
  });
  await page.waitForTimeout(700);
  const info = await page.evaluate(() => {
    const app = window.__backrooms;
    const game = app.game;
    return {
      voxel: game.voxel,
      rendererMode: game.rendererMode,
      W: game.W,
      level: game.level,
      screen: app.state.screen,
      monsterTypes: [...game.monsterMeshes.values()].map((monster) => monster.type),
      rendererError: document.getElementById('render-error')?.classList.contains('is-open') ?? false,
    };
  });
  assert.equal(info.rendererMode, 'canvas', 'the forced fallback must use the Canvas renderer');
  assert.equal(info.voxel, null);
  assert.equal(info.rendererError, false);
  assert.equal(info.level, 7);
  assert.equal(info.monsterTypes.length, 11);
  for (const type of ['partygoer', 'hound', 'smiler', 'skinstealer', 'clump']) {
    assert.ok(info.monsterTypes.includes(type), `Canvas Level ! should include ${type}`);
  }
  console.log('Canvas Level ! entities:', JSON.stringify({ voxel: info.voxel, W: info.W, types: info.monsterTypes }));

  // v1.18: the ten-monster Level ! horde is drawn as ONE all-entity picture.
  // Turn around and let the pack close in so the Canvas fallback actually has
  // to draw that picture; spawn protection keeps the observer alive.
  await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    room.players.get('solo').spawnProtection = 9999;
    app.game.local.yaw = -Math.PI / 2;
    app.game.local.pitch = 0.02;
    document.getElementById('level-intro')?.classList.remove('is-visible');
    document.getElementById('toasts')?.replaceChildren();
  });
  await page.waitForTimeout(8500);
  const horde = await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const members = [...app.game.monsterMeshes.values()].filter((monster) => monster.horde);
    const gaps = members.map((monster) => Math.hypot(monster.target.x - player.x, monster.target.z - player.z));
    return {
      count: members.length,
      modes: members.map((monster) => monster.mode),
      nearest: Math.min(...gaps),
      farthest: Math.max(...gaps),
    };
  });
  console.log('Canvas Level ! horde after looking back:', JSON.stringify(horde));
  assert.equal(horde.count, 10, 'ten horde monsters must feed the single horde picture');
  assert.ok(horde.modes.every((mode) => mode === 'chase'), 'the Canvas-rendered horde must be chasing');
  assert.ok(horde.nearest < 8.5, `the Canvas horde must close in, nearest ${horde.nearest.toFixed(2)} m`);
  const lookBackYaw = await page.evaluate(() => window.__backrooms.game.local.yaw);
  assert.ok(Math.abs(lookBackYaw + Math.PI / 2) < 0.01, 'the camera must be looking back at the Canvas horde');
  await page.screenshot({ path: 'artifacts/canvas-level7-horde.png' });
  assert.deepEqual(errors, []);
  console.log('E2E_ENTITIES_CANVAS_OK');
} finally {
  await browser.close();
  server.close();
}
