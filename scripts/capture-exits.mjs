// v1.13.1 proof shots for the physical exits: pool drain pipe and office elevator.
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';
const { server, base } = await startTestServer();
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__backrooms?.state.screen === 'landing');
await page.locator('.dev-dock-head .dev-toggle').click();
await page.waitForFunction(() => window.__backrooms.state.devMode === true);
for (const [level, file] of [[2, 'exit-pool-pipe.png'], [6, 'exit-office-elevator.png'], [3, 'exit-courtyard-door.png']]) {
  if (level !== 2) {
    await page.evaluate(() => window.__backrooms.actions.leaveRun());
    await page.waitForFunction(() => window.__backrooms.state.screen === 'landing');
  }
  await page.locator(`.level-tab[data-level="${level}"]`).click();
  await page.waitForFunction((index) => window.__backrooms.game.attractLevel === index, level);
  await page.locator('#dev-start-btn').click();
  await page.waitForFunction((index) => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.level === index && app.game.controlActive;
  }, level);
  await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const exit = room.map.exit;
    const p = room.players.get('solo');
    const yaw = Math.atan2(exit.doorWallX, exit.doorWallZ);
    p.spawnProtection = 9999;
    p.x = exit.x - exit.doorWallX * 5.2;
    p.z = exit.z - exit.doorWallZ * 5.2;
    p.yaw = yaw; p.lookX = Math.sin(yaw); p.lookZ = Math.cos(yaw);
    app.game.local.x = p.x; app.game.local.z = p.z; app.game.local.yaw = yaw; app.game.local.pitch = 0.02;
    app.game.forceState();
    document.getElementById('level-intro')?.classList.remove('is-visible');
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `artifacts/${file}` });
  console.log('captured', level, file);
}
await browser.close();
await server.close();
