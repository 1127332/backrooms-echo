import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const started = await startTestServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await page.emulateMedia({ reducedMotion: 'reduce' });
page.on('pageerror', (error) => console.error('PAGEERROR', error.message));
await page.goto(started.base, { waitUntil: 'networkidle' });
await page.waitForTimeout(900);
await page.screenshot({ path: 'artifacts/docs-landing.png' });
console.log('captured landing');
for (const level of [1, 2]) {
  await page.locator(`.level-tab[data-level="${level}"]`).click();
  await page.waitForFunction(
    (index) => window.__backrooms?.game.attractLevel === index && !document.getElementById('dossier-body').classList.contains('is-switching'),
    level,
  );
  await page.waitForTimeout(500);
  await page.screenshot({ path: `artifacts/docs-preview-${level}.png` });
  console.log('captured preview', level);
}
await page.locator('#help-btn').click();
await page.waitForFunction(() => document.getElementById('help-modal').classList.contains('is-open'));
await page.waitForTimeout(300);
await page.screenshot({ path: 'artifacts/docs-handbook.png' });
console.log('captured handbook');
await browser.close();
await started.server.close();
