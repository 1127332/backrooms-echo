// v1.14.0: verify the offline single HTML can use a configured public server
// URL (the same mechanism as a Cloudflare/Render https tunnel): two file://
// pages, ?server=ws://…/ws, create/join room code over WebSocket.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const { server, base } = await startTestServer();
const port = new URL(base).port;
const htmlPath = path.resolve('后室回声_双击即玩.html');
assert.ok(fs.existsSync(htmlPath), 'build the single HTML first: npm run build');
const serverParam = encodeURIComponent(`ws://127.0.0.1:${port}/ws`);
const fileUrl = `${pathToFileURL(htmlPath).href}?server=${serverParam}`;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const errors = [];
try {
  const hostContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const guestContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  for (const [role, page] of [['host', host], ['guest', guest]]) {
    page.on('pageerror', (error) => errors.push(`${role}: ${error.message}`));
    await page.goto(fileUrl, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__backrooms?.state.screen === 'landing');
  }
  const saved = await host.evaluate(() => window.localStorage.getItem('backrooms.publicServerUrl.v1'));
  assert.equal(saved, `ws://127.0.0.1:${port}/ws`, '?server= should be saved as the custom endpoint');
  if (!(await host.locator('#server-config').evaluate((el) => el.open))) await host.locator('#server-config summary').click();
  await host.locator('#server-url').fill(`http://127.0.0.1:${port}`);
  await host.locator('#server-save-btn').click();
  await host.waitForFunction(() => document.getElementById('server-test-result').textContent.includes('已连接'), null, { timeout: 10000 });
  console.log('custom server health from file://:', await host.locator('#server-test-result').textContent());
  assert.equal(await guest.evaluate(() => window.localStorage.getItem('backrooms.publicServerUrl.v1')), `ws://127.0.0.1:${port}/ws`);

  await host.locator('#create-btn').click();
  await host.waitForFunction(() => window.__backrooms.state.screen === 'lobby' && window.__backrooms.state.room);
  const code = await host.evaluate(() => window.__backrooms.state.room.code);
  await guest.locator('#join-code').fill(code);
  await guest.locator('#join-btn').click();
  await guest.waitForFunction(() => window.__backrooms.state.screen === 'lobby' && window.__backrooms.state.room?.players.length === 2, null, { timeout: 10000 });
  console.log('public-URL room created and joined from offline HTML:', JSON.stringify({ code, players: 2 }));
  assert.deepEqual(errors, []);
  console.log('E2E_PUBLIC_URL_OK');
} finally {
  await browser.close();
  await server.close();
}
