// v1.25 online network diagnostics regression:
// - host and guest both use the same WebSocket/RemoteSession path;
// - permessage-deflate is negotiated for snapshots;
// - each client can see its RTT/jitter, snapshot rate, max gap, app payload/s
//   and local FPS;
// - the remote-only interpolation delay can be raised dynamically without
//   touching local input.
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const staticDir = path.resolve(process.env.E2E_STATIC_DIR || 'artifacts/v125-dist');
const { server, base } = await startTestServer({ staticDir });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const errors = [];
const pages = [];

async function openPage(label) {
  const context = await browser.newContext({ viewport: { width: 1100, height: 720 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(20000);
  page.on('pageerror', (error) => errors.push(`${label} pageerror: ${error.stack || error.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`${label} console: ${msg.text()}`);
  });
  await page.goto(`${base}/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__backrooms?.game));
  pages.push(page);
  return page;
}

async function netInfo(page) {
  return page.evaluate(() => {
    const app = window.__backrooms;
    const game = app.game;
    const session = app.state.session;
    const firstRemote = [...game.remoteMeshes.values()][0] ?? null;
    return {
      screen: app.state.screen,
      online: app.state.runKind === 'online',
      pingMs: app.state.pingMs,
      jitterMs: app.state.pingJitterMs,
      delay: game.interpolationDelayMs,
      remoteDelay: firstRemote?.motion?.delayMs ?? null,
      remoteCount: game.remoteMeshes.size,
      compressed: String(session?.ws?.extensions ?? '').includes('permessage-deflate'),
      stats: session?.getStats?.() ?? null,
      netDetail: document.getElementById('net-detail')?.textContent ?? '',
      badge: document.getElementById('net-badge-text')?.textContent ?? '',
      fps: 1000 / Math.max(1, app.state.frameMs || 16.7),
    };
  });
}

try {
  const host = await openPage('host');
  const guest = await openPage('guest');
  await host.locator('#name-input').fill('房主');
  await host.locator('#create-btn').click();
  await host.waitForFunction(() => window.__backrooms.state.screen === 'lobby' && window.__backrooms.state.room);
  const code = await host.evaluate(() => window.__backrooms.state.room.code);
  await guest.locator('#name-input').fill('访客');
  await guest.locator('#join-code').fill(code);
  await guest.locator('#join-btn').click();
  await guest.waitForFunction(() => window.__backrooms.state.screen === 'lobby' && window.__backrooms.state.room?.players.length === 2);
  await host.waitForFunction(() => window.__backrooms.state.room?.players.length === 2);
  await host.locator('#lobby-start-btn').click();
  await host.waitForFunction(() => window.__backrooms.state.screen === 'playing' && window.__backrooms.game.mode === 'playing');
  await guest.waitForFunction(() => window.__backrooms.state.screen === 'playing' && window.__backrooms.game.mode === 'playing');

  // Let several ping samples and a full 1-second receive-stat window accumulate.
  await host.waitForTimeout(6500);
  const hostInfo = await netInfo(host);
  const guestInfo = await netInfo(guest);
  for (const [role, info] of [['host', hostInfo], ['guest', guestInfo]]) {
    assert.equal(info.screen, 'playing', `${role} should be in game`);
    assert.equal(info.online, true);
    assert.equal(info.compressed, true, `${role} should negotiate permessage-deflate`);
    assert.ok(Number.isFinite(info.pingMs) && info.pingMs < 500, `${role} ping should be measured: ${info.pingMs}`);
    assert.ok(Number.isFinite(info.jitterMs) && info.jitterMs >= 0);
    assert.ok(info.delay >= 90 && info.delay <= 260, `${role} delay should stay in adaptive bounds`);
    assert.equal(info.remoteCount, 1, `${role} should render exactly one remote player`);
    assert.ok(info.stats.snapshotsPerSec >= 10 && info.stats.snapshotsPerSec <= 22, `${role} snapshot rate ${info.stats.snapshotsPerSec}`);
    assert.ok(info.stats.maxGapMs > 0 && info.stats.maxGapMs < 300, `${role} max snapshot gap ${info.stats.maxGapMs}`);
    assert.ok(info.stats.bytesPerSec > 5000, `${role} should measure app-level incoming payload`);
    assert.match(info.netDetail, /RTT/, 'net detail should show RTT');
    assert.match(info.netDetail, /抖动/, 'net detail should show jitter');
    assert.match(info.netDetail, /快照/, 'net detail should show snapshot rate');
    assert.match(info.netDetail, /FPS/, 'net detail should show local FPS');
  }
  console.log('host net', JSON.stringify(hostInfo));
  console.log('guest net', JSON.stringify(guestInfo));

  // Same code path for host and guest: raising the remote interpolation buffer
  // must update existing remote motion records, while local input stays local.
  const raisedGuest = await guest.evaluate(() => {
    const game = window.__backrooms.game;
    game.setInterpolationDelay(170);
    return { delay: game.interpolationDelayMs, remoteDelay: [...game.remoteMeshes.values()][0]?.motion?.delayMs };
  });
  const raisedHost = await host.evaluate(() => {
    const game = window.__backrooms.game;
    game.setInterpolationDelay(170);
    return { delay: game.interpolationDelayMs, remoteDelay: [...game.remoteMeshes.values()][0]?.motion?.delayMs };
  });
  assert.equal(raisedGuest.remoteDelay, 170);
  assert.equal(raisedHost.remoteDelay, 170);
  console.log('remote-only interpolation raised', JSON.stringify({ raisedHost, raisedGuest }));
  assert.deepEqual(errors, [], `browser errors:\n${errors.join('\n')}`);
  console.log('E2E_V125_OK');
} catch (error) {
  console.error('browser errors:', errors);
  console.error('E2E_V125_FAILED', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close().catch(() => {});
}
