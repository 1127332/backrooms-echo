// Capture the developer-mode landing panel and a directly started L5 run.
// Requires a running local server at http://127.0.0.1:8787 (npm start).
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await page.emulateMedia({ reducedMotion: 'reduce' });
await page.goto('http://127.0.0.1:8787/', { waitUntil: 'networkidle' });
await page.waitForFunction(() => Boolean(window.__backrooms?.game));
await page.locator('.level-tab[data-level="5"]').click();
await page.waitForFunction(() => window.__backrooms.game.attractLevel === 5);
await page.locator('.dev-dock-head .dev-toggle').click();
await page.waitForFunction(() => window.__backrooms.state.devMode === true);
await page.waitForTimeout(450);
await page.screenshot({ path: 'artifacts/dev-mode-landing.png' });
await page.locator('#dev-start-btn').click();
await page.waitForFunction(() => window.__backrooms.state.screen === 'playing' && window.__backrooms.game.level === 5);
await page.waitForTimeout(2400);
await page.screenshot({ path: 'artifacts/dev-mode-start.png' });
console.log('captured developer-mode landing and direct L5 start');
await browser.close();
