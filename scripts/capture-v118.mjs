// Docs captures for v1.18: the red-X side door after opening and after the
// same level is restarted, plus a looted drawer before and after restart.
// Real built game, real state changes — only the page chrome is cleaned up.
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const { server, base } = await startTestServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const errors = [];

async function newPage() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(20000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__backrooms?.game));
  return page;
}

async function cleanChrome(page) {
  await page.evaluate(() => {
    document.getElementById('level-intro')?.classList.remove('is-visible');
    document.getElementById('toasts')?.replaceChildren();
  });
}

async function startDev(page, level) {
  await page.locator(`.level-tab[data-level="${level}"]`).click();
  await page.waitForFunction((index) => window.__backrooms.game.attractLevel === index, level);
  await page.locator('.dev-dock-head .dev-toggle').click();
  await page.waitForFunction(() => window.__backrooms.state.devMode === true);
  await page.locator('#dev-start-btn').click();
  await page.waitForFunction((index) => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.level === index && app.game.controlActive;
  }, level);
}

async function startSolo(page) {
  await page.locator('#solo-btn').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.controlActive;
  });
}

async function waitRestart(page) {
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    const room = app.state.session?.room;
    return Boolean(room) && room.elapsed < 0.8 && app.game.mode === 'playing' && app.game.controlActive;
  }, null, { timeout: 8000 });
  await page.waitForTimeout(700);
}

async function placeAtSideDoor(page) {
  return page.evaluate(() => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    const player = room.players.get('solo');
    const marked = room.map.sideDoors.find((door) => door.marked);
    const x = marked.x;
    const z = marked.z - marked.wallZ * 3.9;
    player.spawnProtection = 9999;
    player.x = x;
    player.z = z;
    game.local.x = x;
    game.local.z = z;
    game.local.yaw = Math.atan2(marked.wallX, marked.wallZ);
    game.local.pitch = 0.02;
    game.forceState?.();
    return { id: marked.id, x, z };
  });
}

async function placeAtContainer(page, container) {
  return page.evaluate(({ x, z }) => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    const player = room.players.get('solo');
    const map = room.map;
    const size = map.size;
    const walkable = (px, pz) => {
      const r = 0.42;
      for (const [qx, qz] of [[px - r, pz - r], [px + r, pz - r], [px - r, pz + r], [px + r, pz + r]]) {
        const gx = Math.floor(qx / 4 + size / 2);
        const gz = Math.floor(qz / 4 + size / 2);
        if (map.grid[gz]?.[gx] !== 0) return false;
      }
      return true;
    };
    let spot = null;
    for (const distance of [1.7, 1.3, 0.9]) {
      for (const [ox, oz] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
        if (walkable(x + ox * distance, z + oz * distance)) {
          spot = { x: x + ox * distance, z: z + oz * distance };
          break;
        }
      }
      if (spot) break;
    }
    if (!spot) throw new Error('no walkable spot by the container');
    player.spawnProtection = 9999;
    player.x = spot.x;
    player.z = spot.z;
    game.local.x = spot.x;
    game.local.z = spot.z;
    game.local.yaw = Math.atan2(x - spot.x, z - spot.z);
    game.local.pitch = -0.2;
    game.forceState?.();
    return spot;
  }, container);
}

try {
  // --- Side door on Level ! ------------------------------------------------
  const doorPage = await newPage();
  await startDev(doorPage, 7);
  await cleanChrome(doorPage);
  const door = await placeAtSideDoor(doorPage);
  await doorPage.waitForTimeout(500);
  await doorPage.keyboard.press('e');
  await doorPage.waitForFunction(() => {
    const room = window.__backrooms.state.session.room;
    return room.map.sideDoors.find((entry) => entry.marked).opened === true;
  });
  await doorPage.waitForTimeout(700);
  await cleanChrome(doorPage);
  await doorPage.screenshot({ path: 'artifacts/v118-door-opened.png' });
  await doorPage.evaluate(() => window.__backrooms.state.session.send({ t: 'restartLevel' }));
  await waitRestart(doorPage);
  await placeAtSideDoor(doorPage);
  await doorPage.waitForTimeout(700);
  await cleanChrome(doorPage);
  await doorPage.screenshot({ path: 'artifacts/v118-door-restarted.png' });
  console.log('door captures', JSON.stringify(door));
  await doorPage.close();

  // --- Container on Level 0 -------------------------------------------------
  const boxPage = await newPage();
  await startSolo(boxPage);
  const container = await boxPage.evaluate(() => {
    const { state } = window.__backrooms;
    const room = state.session.room;
    room.monsters = [];
    const item = room.items.find((entry) => entry.container);
    return { id: item.id, x: item.x, z: item.z, style: item.container.style };
  });
  await placeAtContainer(boxPage, container);
  await boxPage.waitForTimeout(400);
  await boxPage.keyboard.press('e');
  await boxPage.waitForFunction((id) => window.__backrooms.state.session.room.items.find((item) => item.id === id)?.taken === true, container.id);
  await boxPage.waitForTimeout(500);
  await cleanChrome(boxPage);
  await boxPage.screenshot({ path: 'artifacts/v118-drawer-looted.png' });
  await boxPage.evaluate(() => window.__backrooms.state.session.send({ t: 'restartLevel' }));
  await waitRestart(boxPage);
  await placeAtContainer(boxPage, container);
  await boxPage.waitForTimeout(700);
  await cleanChrome(boxPage);
  await boxPage.screenshot({ path: 'artifacts/v118-drawer-restarted.png' });
  console.log('container captures', JSON.stringify(container));
  await boxPage.close();
} finally {
  await browser.close();
  server.close();
}

if (errors.length) {
  console.error('capture errors', errors);
  process.exitCode = 1;
} else {
  console.log('V118_CAPTURE_OK');
}
