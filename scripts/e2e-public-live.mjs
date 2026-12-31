// Live public-URL smoke test. Usage: node scripts/e2e-public-live.mjs https://xxx.loca.lt
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const BASE = process.argv[2];
assert.ok(BASE && /^https:\/\//.test(BASE), 'pass the public https URL as the first argument');
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const errors = [];
try {
  // LocalTunnel shows a one-time warning page to real browsers. For this
  // automated live smoke only, use its documented programmatic bypass header.
  const headers = process.env.PUBLIC_BYPASS_TUNNEL_REMINDER === '1' ? { 'bypass-tunnel-reminder': 'true' } : undefined;
  const a = await browser.newContext({ viewport: { width: 1280, height: 800 }, extraHTTPHeaders: headers });
  const b = await browser.newContext({ viewport: { width: 1280, height: 800 }, extraHTTPHeaders: headers });
  const host = await a.newPage();
  const guest = await b.newPage();
  for (const [role, page] of [['host', host], ['guest', guest]]) {
    page.on('pageerror', (error) => errors.push(`${role}: ${error.message}`));
    await page.goto(BASE, { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForFunction(() => window.__backrooms?.state.screen === 'landing', null, { timeout: 45000 });
  }
  const health = await host.evaluate(async () => {
    const response = await fetch('/api/health', { cache: 'no-store' });
    return response.json();
  });
  console.log('public health:', JSON.stringify(health));
  assert.equal(health.ok, true);
  await host.locator('#name-input').fill('公网房主');
  await guest.locator('#name-input').fill('异地朋友');
  await host.locator('#create-btn').click();
  await host.waitForFunction(() => window.__backrooms.state.screen === 'lobby' && window.__backrooms.state.room, null, { timeout: 20000 });
  const code = await host.evaluate(() => window.__backrooms.state.room.code);
  await guest.locator('#join-code').fill(code);
  await guest.locator('#join-btn').click();
  await guest.waitForFunction(() => window.__backrooms.state.screen === 'lobby' && window.__backrooms.state.room?.players.length === 2, null, { timeout: 20000 });
  await host.waitForFunction(() => window.__backrooms.state.room?.players.length === 2, null, { timeout: 20000 });
  console.log('public room joined:', JSON.stringify({ code, players: 2 }));
  await host.locator('#lobby-start-btn').click();
  await host.waitForFunction(() => window.__backrooms.state.screen === 'playing' && window.__backrooms.game.level === 0, null, { timeout: 20000 });
  await guest.waitForFunction(() => window.__backrooms.state.screen === 'playing' && window.__backrooms.game.level === 0, null, { timeout: 20000 });
  await host.waitForFunction(() => window.__backrooms.game.remoteMeshes?.size >= 1, null, { timeout: 15000 });
  console.log('public game started with both clients in L0');
  assert.deepEqual(errors, []);
  console.log('E2E_PUBLIC_LIVE_OK');
  await a.close();
  await b.close();
} finally {
  await browser.close();
}
