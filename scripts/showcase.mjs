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
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await page.emulateMedia({ reducedMotion: 'reduce' });
page.setDefaultTimeout(20000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.stack || error.message));
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.locator('#solo-btn').click();
await page.waitForFunction(() => {
  const app = window.__backrooms;
  return app.state.screen === 'playing' && app.game.controlActive;
});
await page.waitForTimeout(2900);

async function setup(monsterType) {
  await page.evaluate((type) => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    const player = room.players.get('solo');
    const start = room.map.start;
    const fx = Math.sin(start.yaw);
    const fz = Math.cos(start.yaw);
    const size = room.map.size;
    const safeAt = (distance) => {
      for (let s = 0.5; s <= distance; s += 0.5) {
        const gx = Math.floor((start.x + fx * s + size * 2) / 4);
        const gz = Math.floor((start.z + fz * s + size * 2) / 4);
        if (room.map.grid[gz]?.[gx] !== 0) return false;
      }
      return true;
    };
    let distance = 2.9;
    for (const candidate of [5.2, 4.7, 4.2, 3.7, 3.2]) {
      if (safeAt(candidate)) {
        distance = candidate;
        break;
      }
    }
    player.spawnProtection = 9999;
    player.x = start.x;
    player.z = start.z;
    game.local.x = start.x;
    game.local.z = start.z;
    game.local.yaw = start.yaw;
    game.local.pitch = -0.07;
    for (const monster of room.monsters) {
      if (monster.type === type) {
        monster.x = start.x + fx * distance;
        monster.z = start.z + fz * distance;
        monster.yaw = start.yaw + Math.PI;
        monster.mode = 'idle';
        monster.targetId = null;
        monster.alert = 0;
        monster.retreat = 0;
        monster.path = [];
        monster.repath = 0;
        monster.attackCd = 5;
        monster.patrolX = monster.x;
        monster.patrolZ = monster.z;
        monster.wait = 999;
      } else {
        monster.x = start.x - fx * 30;
        monster.z = start.z - fz * 30;
      }
    }
    game.forceState();
  }, monsterType);
}

// Hound in the Level 0 corridor.
await setup('hound');
await page.evaluate(() => {
  const { game, state } = window.__backrooms;
  const room = state.session.room;
  const map = room.map;
  const size = map.size;
  let spot = null;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let cz = 1; cz < size - 1 && !spot; cz += 1) {
    for (let cx = 1; cx < size - 1 && !spot; cx += 1) {
      if (map.grid[cz][cx] !== 0) continue;
      for (const [dx, dz] of dirs) {
        const clear = [1, 2, 3, 4, 5].every((step) => map.grid[cz + dz * step]?.[cx + dx * step] === 0);
        if (clear) {
          spot = { cx, cz, dx, dz };
          break;
        }
      }
    }
  }
  if (!spot) spot = { cx: 1, cz: 1, dx: 0, dz: 1 };
  const sx = (spot.cx + 0.5 - size / 2) * 4;
  const sz = (spot.cz + 0.5 - size / 2) * 4;
  const yaw = Math.atan2(spot.dx, spot.dz);
  const hound = room.monsters.find((m) => m.type === 'hound');
  const player = room.players.get('solo');
  player.x = sx;
  player.z = sz;
  game.local.x = sx;
  game.local.z = sz;
  game.local.yaw = yaw;
  game.local.pitch = -0.03;
  hound.mode = 'patrol';
  hound.targetId = null;
  hound.alert = 0;
  hound.patrolX = hound.x;
  hound.patrolZ = hound.z;
  hound.wait = 999;
  hound.attackCd = 5;
  hound.x = sx + spot.dx * 4.0;
  hound.z = sz + spot.dz * 4.0;
  hound.patrolX = hound.x;
  hound.patrolZ = hound.z;
  hound.yaw = yaw + Math.PI;
  player.spawnProtection = 9999;
  for (const monster of room.monsters) {
    if (monster !== hound) {
      monster.x = sx - spot.dx * 30;
      monster.z = sz - spot.dz * 30;
    }
  }
  game.forceState();
});
await page.keyboard.press('f');
await page.waitForTimeout(180);
await page.screenshot({ path: 'artifacts/game-hound.png' });
console.log('hound screenshot');

// Jump directly to Level 1 to frame a Smiler in the warehouse.
await page.evaluate(() => {
  const room = window.__backrooms.state.session.room;
  room.level = 1;
  room._loadLevel(true);
});
await page.waitForFunction(() => window.__backrooms.game.level === 1 && window.__backrooms.game.mode === 'playing');
await page.waitForTimeout(2900);
await setup('smiler');
await page.evaluate(() => {
  const { game, state } = window.__backrooms;
  const room = state.session.room;
  const player = room.players.get('solo');
  game.local.x = player.x;
  game.local.z = player.z;
  game.forceState();
});
await page.waitForTimeout(1000);
await page.screenshot({ path: 'artifacts/game-smiler-dark.png' });
console.log('smiler dark screenshot');
await page.keyboard.press('f');
await page.waitForTimeout(750);
await page.screenshot({ path: 'artifacts/game-smiler-lit.png' });
console.log('smiler lit screenshot');

// Jump to the new sunlit Level 3 courtyard.
await page.evaluate(() => {
  const room = window.__backrooms.state.session.room;
  room.level = 3;
  room._loadLevel(true);
});
await page.waitForFunction(() => window.__backrooms.game.level === 3 && window.__backrooms.game.mode === 'playing');
await page.waitForTimeout(2800);
await page.screenshot({ path: 'artifacts/game-courtyard.png' });
console.log('courtyard screenshot');
console.log('errors', errors);
await browser.close();
if (embeddedServer) await embeddedServer.close();
