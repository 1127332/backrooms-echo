// v1.13.2 Red Room proof shot + smoke for its special theme.
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';
const { server, base } = await startTestServer();
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));
await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__backrooms?.state.screen === 'landing');
await page.locator('.level-tab[data-level="14"]').click();
await page.waitForTimeout(450);
await page.screenshot({ path: 'artifacts/red-room-dossier.png' });
await page.locator('.dev-dock-head .dev-toggle').click();
await page.waitForFunction(() => window.__backrooms.state.devMode === true);
await page.locator('#dev-start-btn').click();
await page.waitForFunction(() => {
  const app = window.__backrooms;
  return app.state.screen === 'playing' && app.game.level === 14 && app.game.controlActive;
});
await page.evaluate(() => {
  document.getElementById('level-intro')?.classList.remove('is-visible');
  document.querySelectorAll('#toasts > *').forEach((node) => node.remove());
});
await page.waitForTimeout(900);
await page.screenshot({ path: 'artifacts/red-room-explore.png' });
// Walk the camera to a real mushroom/mould corner so the themed decor is visible.
const decorShot = await page.evaluate(() => {
  const app = window.__backrooms;
  const game = app.game;
  const room = app.state.session.room;
  const props = game.decor ?? [];
  const target = props.find((entry) => entry.type === 'mushroomCluster') ?? props.find((entry) => entry.type === 'moldColony') ?? props[0];
  if (!target) return { types: [], placed: false };
  const cell = room.map.grid;
  const size = room.map.size;
  const cx = Math.floor(target.x / 4 + size / 2);
  const cz = Math.floor(target.z / 4 + size / 2);
  const spots = [[1, 1], [1, 0], [0, 1], [1, 2], [2, 1], [2, 2]].filter(([dx, dz]) => cell[cz + dz]?.[cx + dx] === 0);
  const [dx, dz] = spots[0] ?? [-1, 0];
  const px = (cx + dx + 0.5 - size / 2) * 4;
  const pz = (cz + dz + 0.5 - size / 2) * 4;
  const yaw = Math.atan2(target.x - px, target.z - pz);
  const p = room.players.get('solo');
  p.x = px; p.z = pz; p.yaw = yaw; p.lookX = Math.sin(yaw); p.lookZ = Math.cos(yaw);
  game.local.x = px; game.local.z = pz; game.local.yaw = yaw; game.local.pitch = -0.22;
  game.forceState();
  return { types: [...new Set(props.map((entry) => entry.type))], placed: true, count: props.length };
});
await page.waitForTimeout(650);
await page.screenshot({ path: 'artifacts/red-room-mushrooms.png' });
console.log('red room decor:', JSON.stringify(decorShot));
const info = await page.evaluate(() => {
  const app = window.__backrooms;
  const room = app.state.session.room;
  const player = room.players.get('solo');
  return { level: app.game.level, tasks: room.tasks.length, monsters: room.monsters.length, powered: room.objectives.powered, hint: app.game.getHudState().hint };
});
console.log('red room:', JSON.stringify(info), 'page errors:', errors.length);
await browser.close();
await server.close();
