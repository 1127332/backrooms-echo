// Docs captures for v1.17: a closed/open drawer container with its item,
// the extended Level ! corridor at the start of the chase, and the Canvas 2D
// fallback furniture. Real built game; no compositing or retouching.
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const { server, base } = await startTestServer();
const errors = [];

async function placeInFrontOfFirstContainer(page) {
  return page.evaluate(() => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    const player = room.players.get('solo');
    const item = room.items.find((entry) => entry.type === 'almond' && entry.container);
    if (!item) throw new Error('no container item found');
    room.monsters = [];
    player.spawnProtection = 9999;
    const x = item.x - item.container.wallX * 1.12;
    const z = item.z - item.container.wallZ * 1.12;
    const yaw = Math.atan2(item.container.wallX, item.container.wallZ);
    player.x = x;
    player.z = z;
    game.local.x = x;
    game.local.z = z;
    game.local.yaw = yaw;
    game.local.pitch = -0.14;
    game.local.y = 0;
    game.local.eye = 1.65;
    game.forceState();
    return { id: item.id, type: item.type, style: item.container.style, itemX: item.x, itemZ: item.z, x, z };
  });
}

async function freezeRoom(page) {
  await page.evaluate(() => {
    const session = window.__backrooms.state.session;
    session.pump = () => {};
    session.flush = () => {};
    document.getElementById('level-intro')?.classList.remove('is-visible');
    document.getElementById('toasts')?.replaceChildren();
  });
}

async function openForCapture(page, itemId) {
  await page.evaluate((id) => {
    const { game, state } = window.__backrooms;
    const item = state.session.room.items.find((entry) => entry.id === id);
    item.container.opened = true;
    game.openContainer(id);
  }, itemId);
}

let browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(20000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('#solo-btn').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.controlActive && app.game.mode === 'playing';
  });
  await page.waitForTimeout(500);
  const info = await placeInFrontOfFirstContainer(page);
  await freezeRoom(page);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'artifacts/v117-container-closed.png' });
  await openForCapture(page, info.id);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'artifacts/v117-container-open.png' });
  console.log('container capture', JSON.stringify(info));
  await page.close();

  const bang = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await bang.emulateMedia({ reducedMotion: 'reduce' });
  bang.setDefaultTimeout(20000);
  bang.on('pageerror', (error) => errors.push(error.message));
  await bang.goto(base, { waitUntil: 'networkidle' });
  await bang.waitForFunction(() => Boolean(window.__backrooms?.game));
  await bang.locator('.level-tab[data-level="7"]').click();
  await bang.waitForFunction(() => window.__backrooms.game.attractLevel === 7);
  await bang.locator('.dev-dock-head .dev-toggle').click();
  await bang.waitForFunction(() => window.__backrooms.state.devMode === true);
  await bang.locator('#dev-start-btn').click();
  await bang.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.level === 7 && app.game.controlActive;
  });
  await bang.waitForFunction(() => {
    const audio = window.__backrooms.audio;
    return Boolean(audio.levelMusic) && audio.levelMusic.readyState >= 1 && !audio.levelMusic.paused;
  });
  await bang.waitForTimeout(900);
  await bang.evaluate(() => document.getElementById('level-intro')?.classList.remove('is-visible'));
  await bang.waitForTimeout(250);
  await bang.screenshot({ path: 'artifacts/v117-levelbang-start.png' });
  console.log('Level ! capture', JSON.stringify(await bang.evaluate(() => {
    const app = window.__backrooms;
    const audio = app.audio;
    return {
      level: app.game.level,
      sideDoors: app.game.sideDoors?.length,
      obstacles: app.game.escapeObstacles?.length,
      mapSize: app.game.map?.size,
      musicDuration: audio.levelMusic?.duration,
      musicPaused: audio.levelMusic?.paused,
      musicLoop: audio.levelMusic?.loop,
      musicRouted: Boolean(audio.levelMusicSource),
      alarmActive: Boolean(audio._alarmActive),
    };
  })));
  await bang.close();
} finally {
  await browser.close();
}

// Canvas 2D fallback capture.
browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--disable-3d-apis', '--disable-gpu', '--disable-software-rasterizer', '--autoplay-policy=no-user-gesture-required'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(20000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('#solo-btn').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing';
  });
  await page.waitForTimeout(600);
  const info = await placeInFrontOfFirstContainer(page);
  await freezeRoom(page);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'artifacts/v117-container-canvas.png' });
  await openForCapture(page, info.id);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'artifacts/v117-container-canvas-open.png' });
  console.log('canvas container capture', JSON.stringify(info));
  await page.close();
} finally {
  await browser.close();
  server.close();
}

if (errors.length) {
  console.error('capture errors', errors);
  process.exitCode = 1;
} else {
  console.log('V117_CAPTURE_OK');
}
