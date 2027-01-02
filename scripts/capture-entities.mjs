// Docs capture for the seven entities and the Level ! horde.
// Renders real voxel models in the live WebGL game; no retouching.
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const { server, base } = await startTestServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await page.emulateMedia({ reducedMotion: 'reduce' });
page.setDefaultTimeout(20000);
await page.goto(base, { waitUntil: 'networkidle' });
await page.locator('#solo-btn').click();
await page.waitForFunction(() => window.__backrooms.state.screen === 'playing' && window.__backrooms.game.controlActive);
await page.waitForTimeout(2200);

// Freeze the local Room and frame a clean stretch of the Lobby corridor.
const setup = await page.evaluate(() => {
  const { game, state } = window.__backrooms;
  const room = state.session.room;
  room.update = () => {};
  const player = room.players.get('solo');
  const start = room.map.escapeSpawn ?? room.map.start;
  const fx = Math.sin(start.yaw);
  const fz = Math.cos(start.yaw);
  const size = room.map.size;
  const walkable = (distance) => {
    for (let s = 0.5; s <= distance; s += 0.5) {
      const gx = Math.floor((start.x + fx * s + size * 2) / 4);
      const gz = Math.floor((start.z + fz * s + size * 2) / 4);
      if (room.map.grid[gz]?.[gx] !== 0) return false;
    }
    return true;
  };
  let distance = 3.1;
  for (const candidate of [5.2, 4.7, 4.2, 3.7, 3.2]) {
    if (walkable(candidate)) {
      distance = candidate;
      break;
    }
  }
  player.spawnProtection = 9999;
  player.x = start.x;
  player.z = start.z;
  player.hp = 100;
  player.sanity = 100;
  game.local.x = start.x;
  game.local.z = start.z;
  game.local.yaw = start.yaw;
  game.local.pitch = -0.055;
  game.forceState();
  return { x: start.x + fx * distance, z: start.z + fz * distance, yaw: start.yaw + Math.PI, distance };
});
await page.waitForTimeout(450);

for (const type of ['hound', 'smiler', 'partygoer', 'skinstealer', 'faceling', 'bacteria', 'clump']) {
  await page.evaluate(({ type, spot }) => {
    window.__backrooms.game.syncMonsters([
      { id: `showcase-${type}`, type, x: spot.x, z: spot.z, yaw: spot.yaw, mode: 'idle' },
    ]);
  }, { type, spot: setup });
  await page.waitForTimeout(550);
  await page.screenshot({ path: `artifacts/entity-${type}.png` });
  console.log(`captured entity ${type}`);
}

// Level !: start via developer mode, freeze the horde, then turn around to
// look back at all eleven pursuers packed into the red corridor.
await page.evaluate(() => window.__backrooms.actions.leaveRun());
await page.waitForFunction(() => window.__backrooms.state.screen === 'landing');
await page.locator('.level-tab[data-level="7"]').click();
await page.waitForFunction(() => window.__backrooms.game.attractLevel === 7);
await page.locator('.dev-dock-head .dev-toggle').click();
await page.waitForFunction(() => window.__backrooms.state.devMode === true);
await page.locator('#dev-start-btn').click();
await page.waitForFunction(() => {
  const app = window.__backrooms;
  return app.state.screen === 'playing' && app.game.level === 7 && app.game.controlActive;
});
await page.waitForTimeout(120);
await page.evaluate(() => {
  const { game, state } = window.__backrooms;
  const room = state.session.room;
  room.update = () => {};
  const player = room.players.get('solo');
  const start = room.map.escapeSpawn ?? room.map.start;
  player.spawnProtection = 9999;
  // Use the exact v1.13 straight-hall spawn (middle lane, 24 m ahead of the
  // horde). The camera looks back from where the player really starts.
  player.x = start.x;
  player.z = start.z;
  const yaw = start.yaw + Math.PI;
  player.lookX = Math.sin(yaw);
  player.lookZ = Math.cos(yaw);
  game.local.x = player.x;
  game.local.z = player.z;
  game.local.yaw = yaw;
  game.local.pitch = -0.03;
  game.forceState();
  document.getElementById('level-intro')?.classList.remove('is-visible');
  document.querySelectorAll('#toasts > *').forEach((node) => node.remove());
});
await page.waitForTimeout(700);
await page.screenshot({ path: 'artifacts/level7-horde.png' });
console.log('captured Level ! horde');
// Close-up of the new CC0 chase sprites (still frozen) for the art/credits docs.
await page.evaluate(() => {
  const { game, state } = window.__backrooms;
  const room = state.session.room;
  const player = room.players.get('solo');
  const escape = room.map.escapeSpawn;
  const yaw = escape.yaw + Math.PI;
  player.x = escape.x - 19;
  player.z = escape.z;
  player.lookX = Math.sin(yaw);
  player.lookZ = Math.cos(yaw);
  game.local.x = player.x;
  game.local.z = player.z;
  game.local.yaw = yaw;
  game.local.pitch = -0.02;
  game.forceState();
});
await page.waitForTimeout(400);
await page.screenshot({ path: 'artifacts/level7-chase-sprites.png' });
console.log('captured Level ! chase sprites close-up');

await browser.close();
server.close();
