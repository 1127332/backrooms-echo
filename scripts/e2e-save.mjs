// v1.19 targeted browser regression for auto-save:
// 1. solo progress is written to localStorage and "继续单人" restores it;
// 2. a two-player room survives all clients leaving and a full server restart;
//    each browser resumes by the same playerKey and keeps its hp/inventory.
// This is intentionally small (no FPS or long sprint loops) to keep the
// verification cheap while the game is in use.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createGameServer } from '../server/app.js';

const saveDir = await fs.mkdtemp(path.join(os.tmpdir(), 'backrooms-e2e-save-'));
const staticDir = process.env.E2E_STATIC_DIR ? path.resolve(process.env.E2E_STATIC_DIR) : null;
const serverOptions = { host: '127.0.0.1', persist: true, saveDir, autosaveMs: 300, ...(staticDir ? { staticDir } : {}) };
const makeServer = (portArg) => createGameServer({ port: portArg, ...serverOptions });
let server = makeServer(0);
let address = await server.start();
let base = `http://127.0.0.1:${address.port}`;
const port = address.port;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const hostContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const guestContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const soloContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const errors = [];
let hostPage = null;
let guestPage = null;
let soloPage = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(predicate, timeoutMs = 6000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (predicate()) return true;
    await sleep(40);
  }
  return false;
}
async function openPage(context, url = base) {
  const page = await context.newPage();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(20000);
  page.on('pageerror', (error) => errors.push(error.stack || error.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__backrooms?.game));
  return page;
}
async function waitPlaying(page) {
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && Boolean(app.game.map);
  });
}

try {
  // -------------------------------------------------------------------------
  // Online: create, join, start, auto-save while connected, then restart
  // -------------------------------------------------------------------------
  hostPage = await openPage(hostContext);
  await hostPage.locator('#create-btn').click();
  await hostPage.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'lobby' && Boolean(app.state.room);
  });
  const code = await hostPage.evaluate(() => window.__backrooms.state.room.code);
  guestPage = await openPage(guestContext, `${base}/?room=${code}`);
  await guestPage.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'lobby' && app.state.room?.players.length === 2;
  });
  console.log('guest joined via invite link', code);
  await hostPage.waitForFunction(() => window.__backrooms.state.room?.players.length === 2);
  await hostPage.locator('#lobby-start-btn').click();
  await waitPlaying(hostPage);
  await waitPlaying(guestPage);
  const hostId = await hostPage.evaluate(() => window.__backrooms.state.selfId);
  const guestId = await guestPage.evaluate(() => window.__backrooms.state.selfId);
  const entry = server.rooms.get(code);
  assert.ok(entry, 'server room exists');
  const room = entry.room;
  for (const id of [hostId, guestId]) room.players.get(id).spawnProtection = 9999;
  room.players.get(hostId).hp = 61;
  room.players.get(hostId).inv.almond = 2;
  room.players.get(guestId).hp = 88;
  room.players.get(guestId).inv.bandage = 1;

  const saveFile = path.join(saveDir, `${code}.json`);
  const autosaved = await waitFor(() => {
    try {
      if (!existsSync(saveFile)) return false;
      const record = JSON.parse(readFileSync(saveFile, 'utf8'));
      const host = record.room.players.find((player) => player.id === hostId);
      return host?.hp === 61 && host?.inv?.almond === 2;
    } catch {
      return false;
    }
  }, 3000);
  assert.equal(autosaved, true, 'periodic autosave must write the live online room to disk');
  console.log('online autosave file:', saveFile, 'bytes', (await fs.stat(saveFile)).size);

  // Leaving the pages stores both players as resume slots.
  await hostPage.close();
  await guestPage.close();
  hostPage = null;
  guestPage = null;
  assert.equal(await waitFor(() => entry.clients.size === 0 && entry.reservedPlayers.size === 2, 10000), true, 'both player slots should be reserved after disconnect');
  const hostKey = [...entry.reservedPlayers.keys()][0];
  assert.ok(hostKey);
  await server.close();
  server = null;

  // A new process on the same port + save folder (localStorage stays per origin).
  server = makeServer(port);
  address = await server.start();
  base = `http://127.0.0.1:${address.port}`;
  const loaded = server.rooms.get(code);
  assert.ok(loaded, 'the restart must load the saved online room');
  assert.equal(loaded.reservedPlayers.size, 2);
  assert.equal(loaded.room.players.size, 0);
  console.log('server restarted on', base, 'loaded room', code);

  hostPage = await openPage(hostContext);
  assert.equal(await hostPage.locator('#continue-online-btn').isVisible(), true, 'host should see 继续联机');
  assert.match(await hostPage.locator('#continue-online-code').textContent(), new RegExp(code));
  await hostPage.locator('#continue-online-btn').click();
  await waitPlaying(hostPage);
  await hostPage.waitForFunction(() => window.__backrooms.game.self.hp === 61);
  const hostResumed = server.rooms.get(code).room;
  const newHostId = await hostPage.evaluate(() => window.__backrooms.state.selfId);
  assert.equal(hostResumed.players.get(newHostId).inv.almond, 2);
  console.log('host resumed:', JSON.stringify({ id: newHostId, hp: hostResumed.players.get(newHostId).hp }));

  guestPage = await openPage(guestContext);
  await guestPage.locator('#saves-btn').click();
  await guestPage.waitForFunction((roomCode) => Boolean(document.querySelector(`button[data-save-action="resume-online"][data-code="${roomCode}"]`)), code);
  const savedRowText = await guestPage.locator(`button[data-save-action="resume-online"][data-code="${code}"]`).locator('xpath=ancestor::div[contains(@class,"save-item")]').innerText();
  assert.match(savedRowText, /2 名玩家/);
  assert.match(savedRowText, /（你）/);
  assert.match(savedRowText, /联机/);
  await guestPage.screenshot({ path: 'artifacts/v120-save-manager.png' });
  await guestPage.locator(`button[data-save-action="resume-online"][data-code="${code}"]`).click();
  await waitPlaying(guestPage);
  await guestPage.waitForFunction(() => window.__backrooms.game.self.hp === 88);
  const newGuestId = await guestPage.evaluate(() => window.__backrooms.state.selfId);
  assert.equal(hostResumed.players.size, 2);
  assert.equal(hostResumed.players.get(newGuestId).inv.bandage, 1);
  assert.equal(hostResumed.hostId, newHostId);
  console.log('guest resumed:', JSON.stringify({ id: newGuestId, hp: hostResumed.players.get(newGuestId).hp }));

  // Restart the server underneath two connected pages: both must reconnect by
  // themselves and keep their saved hp. The page-local ids change.
  const oldHostId = newHostId;
  const oldGuestId = newGuestId;
  await server.close();
  server = null;
  await hostPage.waitForFunction(() => window.__backrooms.state.reconnecting === true, null, { timeout: 6000 });
  await guestPage.waitForFunction(() => window.__backrooms.state.reconnecting === true, null, { timeout: 6000 });
  assert.equal(await hostPage.locator('#reconnect-overlay').evaluate((el) => el.classList.contains('is-open')), true);
  await sleep(500);
  server = makeServer(port);
  await server.start();
  await Promise.all([
    hostPage.waitForFunction(() => {
      const app = window.__backrooms;
      return app.state.reconnecting === false && app.state.screen === 'playing' && app.game.mode === 'playing';
    }, null, { timeout: 20000 }),
    guestPage.waitForFunction(() => {
      const app = window.__backrooms;
      return app.state.reconnecting === false && app.state.screen === 'playing' && app.game.mode === 'playing';
    }, null, { timeout: 20000 }),
  ]);
  assert.equal(await waitFor(() => server.rooms.get(code)?.room.players.size === 2, 5000), true, 'both players should auto-reconnect');
  const afterReconnect = server.rooms.get(code).room;
  const hostIdAfter = await hostPage.evaluate(() => window.__backrooms.state.selfId);
  const guestIdAfter = await guestPage.evaluate(() => window.__backrooms.state.selfId);
  assert.notEqual(hostIdAfter, oldHostId);
  assert.notEqual(guestIdAfter, oldGuestId);
  assert.equal(afterReconnect.players.get(hostIdAfter).hp, 61);
  assert.equal(afterReconnect.players.get(guestIdAfter).hp, 88);
  console.log('auto reconnect:', JSON.stringify({ code, hostIdAfter, guestIdAfter }));

  // Host migration: closing the host's page hands the room to the guest, and
  // host-only controls must update live without a reload.
  await guestPage.evaluate(() => {
    window.__migrationToastSeen = false;
    const root = document.getElementById('toasts');
    const scan = () => {
      if (/你现在是房主/.test(root?.innerText ?? '')) window.__migrationToastSeen = true;
    };
    if (root) new MutationObserver(scan).observe(root, { childList: true, subtree: true, characterData: true });
    scan();
  });
  await hostPage.close();
  hostPage = null;
  // Register both waits together: the host-change toast is short-lived, and
  // waiting for the controls first could let it expire before the second poll.
  await Promise.all([
    guestPage.waitForFunction(() => {
      const app = window.__backrooms;
      return app.state.hostId === app.state.selfId && !document.getElementById('restart-level-btn').hidden;
    }, null, { timeout: 8000 }),
    guestPage.waitForFunction(
      () => window.__migrationToastSeen === true,
      null,
      { timeout: 8000 },
    ),
  ]);
  console.log('host migrated to guest', await guestPage.evaluate(() => window.__backrooms.state.selfId));
  await guestPage.close();
  guestPage = null;
  assert.equal(await waitFor(() => {
    const current = server.rooms.get(code);
    return current && current.clients.size === 0 && current.reservedPlayers.size === 2;
  }, 8000), true, 'the room should be suspended again after the pages close');

  // Save manager can delete a suspended room (the confirm dialog is accepted).
  hostPage = await openPage(hostContext);
  await hostPage.locator('#saves-btn').click();
  await hostPage.waitForFunction((roomCode) => Boolean(document.querySelector(`button[data-save-action="delete-online"][data-code="${roomCode}"]:not([disabled])`)), code);
  hostPage.on('dialog', (dialog) => dialog.accept());
  await hostPage.locator(`button[data-save-action="delete-online"][data-code="${code}"]`).click();
  assert.equal(await waitFor(() => server.rooms.has(code) === false, 5000), true, 'deleting a suspended save removes the room');
  await hostPage.waitForFunction((roomCode) => !document.querySelector(`button[data-save-action="resume-online"][data-code="${roomCode}"]`), code);
  console.log('save manager deleted suspended room', code);
  await hostPage.close();
  hostPage = null;

  // -------------------------------------------------------------------------
  // Solo: local auto-save survives a page reload
  // -------------------------------------------------------------------------
  soloPage = await openPage(soloContext);
  await soloPage.locator('#solo-btn').click();
  await waitPlaying(soloPage);
  await soloPage.evaluate(() => {
    const app = window.__backrooms;
    const player = app.state.session.room.players.get('solo');
    player.spawnProtection = 9999;
    player.hp = 57;
    player.inv.almond = 2;
    player.x += 0.25;
    app.game.local.x = player.x;
    app.state.soloDirty = true;
    app.state.soloSaveAt = 0;
  });
  const soloSaved = await soloPage.waitForFunction(() => {
    try {
      const record = JSON.parse(localStorage.getItem('backrooms.soloSave.v1') || 'null');
      const player = record?.room?.players?.find((entry) => entry.id === 'solo');
      return player?.hp === 57 && player?.inv?.almond === 2;
    } catch {
      return false;
    }
  }, null, { timeout: 4000 }).then(() => true).catch(() => false);
  assert.equal(soloSaved, true, 'solo auto-save must reach localStorage');
  const savedX = await soloPage.evaluate(() => JSON.parse(localStorage.getItem('backrooms.soloSave.v1')).room.players.find((p) => p.id === 'solo').x);
  await soloPage.reload({ waitUntil: 'networkidle' });
  await soloPage.waitForFunction(() => Boolean(window.__backrooms?.game));
  assert.equal(await soloPage.locator('#continue-solo-btn').isVisible(), true, 'the landing page should offer 继续单人');
  assert.match(await soloPage.locator('#continue-solo-level').textContent(), /L0/);
  await soloPage.locator('#continue-solo-btn').click();
  await waitPlaying(soloPage);
  await soloPage.waitForFunction(() => window.__backrooms.game.self.hp === 57);
  const restoredSolo = await soloPage.evaluate(() => {
    const app = window.__backrooms;
    const player = app.state.session.room.players.get('solo');
    return { hp: player.hp, inv: player.inv.almond, x: player.x, yaw: player.yaw };
  });
  assert.equal(restoredSolo.inv, 2);
  assert.ok(Math.abs(restoredSolo.x - savedX) < 0.01);
  console.log('solo resumed:', JSON.stringify(restoredSolo));
  await soloPage.close();
  soloPage = null;

  assert.deepEqual(errors, [], `browser errors:\n${errors.join('\n')}`);
  console.log('E2E_SAVE_OK');
} catch (error) {
  console.error('E2E_SAVE_FAILED', error);
  console.error('browser errors:', errors);
  throw error;
} finally {
  for (const page of [hostPage, guestPage, soloPage]) {
    try {
      await page?.close();
    } catch {
      // ignore
    }
  }
  await browser.close();
  await server?.close().catch(() => {});
  await fs.rm(saveDir, { recursive: true, force: true });
}
