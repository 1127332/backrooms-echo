// Docs capture: the five late-wing task devices in their real themed worlds.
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
const errors = [];
page.on('pageerror', (error) => errors.push(error.stack || error.message));
await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForFunction(() => Boolean(window.__backrooms?.game));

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
  await page.waitForTimeout(350);
  const info = await page.evaluate(() => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    room.update = () => {};
    const player = room.players.get('solo');
    const task = room.tasks.find((entry) => !entry.done);
    const map = room.map;
    const walkable = (x, z) => {
      const r = 0.45;
      for (const [px, pz] of [[x - r, z - r], [x + r, z - r], [x - r, z + r], [x + r, z + r]]) {
        const gx = Math.floor(px / 4 + map.size / 2);
        const gz = Math.floor(pz / 4 + map.size / 2);
        if (map.grid[gz]?.[gx] !== 0) return false;
      }
      return true;
    };
    let cam = null;
    for (const distance of [2.5, 2.15, 1.8, 1.4, 1.05]) {
      for (const [ox, oz] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
        const x = task.x + ox * distance;
        const z = task.z + oz * distance;
        if (walkable(x, z)) {
          cam = { x, z };
          break;
        }
      }
      if (cam) break;
    }
    if (!cam) cam = { x: task.x + 1.2, z: task.z };
    player.spawnProtection = 9999;
    player.x = cam.x;
    player.z = cam.z;
    game.local.x = cam.x;
    game.local.z = cam.z;
    game.local.yaw = Math.atan2(task.x - cam.x, task.z - cam.z);
    game.local.pitch = -0.04;
    game.forceState();
    document.getElementById('level-intro')?.classList.remove('is-visible');
    document.querySelectorAll('#toasts > *').forEach((node) => node.remove());
    return { taskType: task.type, puzzleType: task.puzzle?.type };
  });
  await page.waitForTimeout(700);
  const name = `task-${level}-${info.taskType}.png`;
  await page.screenshot({ path: `artifacts/${name}` });
  console.log('captured', name, JSON.stringify(info));
  await page.evaluate(() => window.__backrooms.actions.leaveRun());
  await page.waitForFunction(() => window.__backrooms.state.screen === 'landing');
  await page.waitForTimeout(200);
}
if (errors.length) throw new Error(errors.join('\n'));
console.log('E2E_CAPTURE_LATE_WING_OK');
await browser.close();
server.close();
