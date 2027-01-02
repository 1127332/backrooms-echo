// v1.13 Level ! proof shots: the red-X side door closed, then opened onto a
// room crowded with Smilers. Uses the real developer-mode flow.
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

fs.mkdirSync('artifacts', { recursive: true });
const { server, base } = await startTestServer();
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));
await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__backrooms?.state.screen === 'landing');
await page.locator('.level-tab[data-level="7"]').click();
await page.locator('.dev-dock-head .dev-toggle').click();
await page.waitForFunction(() => window.__backrooms.state.devMode === true);
await page.locator('#dev-start-btn').click();
await page.waitForFunction(() => {
  const app = window.__backrooms;
  return app.state.screen === 'playing' && app.game.level === 7 && app.game.controlActive;
});
await page.evaluate(() => document.getElementById('level-intro')?.classList.remove('is-visible'));
await page.waitForTimeout(650);
await page.screenshot({ path: 'artifacts/level7-straight-corridor.png' });
const doorInfo = await page.evaluate(() => {
  const app = window.__backrooms;
  const room = app.state.session.room;
  const door = room.map.sideDoors.find((entry) => entry.marked);
  const yaw = door.wallZ < 0 ? Math.PI : 0;
  const p = room.players.get('solo');
  p.spawnProtection = 9999;
  p.x = door.x;
  p.z = door.z - door.wallZ * 3.8;
  p.yaw = yaw; p.lookX = Math.sin(yaw); p.lookZ = Math.cos(yaw);
  app.game.local.x = p.x; app.game.local.z = p.z; app.game.local.yaw = yaw; app.game.local.pitch = -0.02;
  app.game.forceState();
  return { doorId: door.id, x: door.x, z: door.z };
});
await page.waitForTimeout(550);
await page.locator('#game-canvas').screenshot({ path: 'artifacts/level7-xdoor-closed.png' });
await page.keyboard.press('e');
await page.waitForFunction(() => {
  const room = window.__backrooms.state.session.room;
  return room.map.sideDoors.find((door) => door.marked).opened === true && room.monsters.filter((m) => m.id.startsWith('trap-')).length === 6;
});
await page.evaluate(({ x, z }) => {
  const app = window.__backrooms;
  const room = app.state.session.room;
  const door = room.map.sideDoors.find((entry) => entry.marked);
  const p = room.players.get('solo');
  p.x = x; p.z = z - door.wallZ * 0.8; p.yaw = door.wallZ < 0 ? Math.PI : 0; p.lookX = Math.sin(p.yaw); p.lookZ = Math.cos(p.yaw);
  app.game.local.x = p.x; app.game.local.z = p.z; app.game.local.yaw = p.yaw; app.game.local.pitch = -0.03;
  app.game.forceState();
}, doorInfo);
await page.waitForTimeout(900);
await page.locator('#game-canvas').screenshot({ path: 'artifacts/level7-xdoor-smilers.png' });
await page.evaluate(() => {
  const app = window.__backrooms;
  const room = app.state.session.room;
  const p = room.players.get('solo');
  const centerZ = room.map.escapeSpawn.z;
  p.x = room.map.exit.x - 8.4;
  p.z = centerZ;
  p.yaw = Math.PI / 2; p.lookX = 1; p.lookZ = 0;
  app.game.local.x = p.x; app.game.local.z = p.z; app.game.local.yaw = p.yaw; app.game.local.pitch = 0.02;
  app.game.forceState();
});
await page.waitForTimeout(850);
await page.screenshot({ path: 'artifacts/level7-elevator-exit.png' });
console.log('captured X door closed/opened; page errors:', errors.length);
await browser.close();
await server.close();
