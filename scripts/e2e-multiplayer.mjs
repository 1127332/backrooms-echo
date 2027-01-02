import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { findLightsOutSolution } from '../shared/puzzles.js';
import { startTestServer } from './test-server.mjs';
import { installVirtualPointerLock } from './virtual-pointer-lock.mjs';

const started = await startTestServer();
const server = started.server;
const BASE = started.base;

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: [
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
  ],
});
const hostContext = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const guestContext = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
await installVirtualPointerLock(hostContext);
await installVirtualPointerLock(guestContext);
const hostPage = await hostContext.newPage();
const guestPage = await guestContext.newPage();
const pages = { host: hostPage, guest: guestPage };
const errors = [];
for (const [role, page] of Object.entries(pages)) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(20000);
  page.on('pageerror', (error) => errors.push(`${role} pageerror: ${error.stack || error.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`${role} console: ${msg.text()}`);
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const shot = async (page, name) => {
  await page.screenshot({ path: `artifacts/${name}.png` });
  console.log('screenshot', name);
};
const pageInfo = (page) =>
  page.evaluate(() => {
    const app = window.__backrooms;
    const hud = app.game.getHudState();
    return {
      screen: app.state.screen,
      paused: app.state.paused,
      runKind: app.state.runKind,
      selfId: app.state.selfId,
      level: app.game.level,
      locked: app.game.isPointerLocked(),
      active: app.game.controlActive,
      local: { x: app.game.local.x, z: app.game.local.z, yaw: app.game.local.yaw },
      objectives: hud.objectives,
      remoteCount: app.game.remoteMeshes.size,
      team: hud.team.map((member) => ({ id: member.id, name: member.name, alive: member.alive, isSelf: member.isSelf })),
      pauseOpen: document.getElementById('pause-overlay').classList.contains('is-open'),
      code: app.state.room?.code,
    };
  });

async function focusPlayer(page) {
  await page.bringToFront();
  const info = await pageInfo(page);
  if (!info.active && info.screen === 'playing') {
    const pauseOpen = await page.locator('#pause-overlay').evaluate((el) => el.classList.contains('is-open'));
    if (pauseOpen) {
      await page.locator('#resume-btn').click();
      await page.waitForFunction(() => window.__backrooms.game.controlActive, null, { timeout: 8000 });
    } else if (!(await page.evaluate(() => window.__backrooms.game.isPointerLocked()))) {
      // Some headless focus changes release the pointer without firing pointerlockchange first.
      await page.evaluate(() => document.exitPointerLock());
      await page.waitForFunction(() => window.__backrooms.state.paused === true, null, { timeout: 5000 }).catch(() => {});
      if (await page.locator('#pause-overlay').evaluate((el) => el.classList.contains('is-open'))) {
        await page.locator('#resume-btn').click();
        await page.waitForFunction(() => window.__backrooms.game.controlActive, null, { timeout: 8000 });
      }
    }
  }
}

let roomEntry = null;
let room = null;
let hostId = null;
let guestId = null;

async function teleportAndFace(page, playerId, worldX, worldZ, yaw, pitch = 0) {
  const player = room.players.get(playerId);
  player.spawnProtection = 9999;
  player.x = worldX;
  player.z = worldZ;
  player.yaw = yaw;
  player.pitch = pitch;
  player.lookX = Math.sin(yaw);
  player.lookZ = Math.cos(yaw);
  await page.evaluate(
    ({ x, z, yaw, pitch }) => {
      const app = window.__backrooms;
      app.game.local.x = x;
      app.game.local.z = z;
      app.game.local.yaw = yaw;
      app.game.local.pitch = pitch;
      app.game.forceState();
    },
    { x: worldX, z: worldZ, yaw, pitch },
  );
}

async function teleportNearItem(page, playerId, type, index = 0) {
  const items = room.items.filter((item) => item.type === type && !item.taken);
  const item = items[index];
  if (!item) throw new Error(`No ${type} available`);
  const map = room.map;
  const size = map.size;
  const walkable = (x, z) => {
    const r = 0.42;
    for (const [px, pz] of [[x - r, z - r], [x + r, z - r], [x - r, z + r], [x + r, z + r]]) {
      const gx = Math.floor(px / 4 + size / 2);
      const gz = Math.floor(pz / 4 + size / 2);
      if (map.grid[gz]?.[gx] !== 0) return false;
    }
    return true;
  };
  let cam = null;
  for (const distance of [1.7, 1.25, 0.8]) {
    for (const [ox, oz] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
      const x = item.x + ox * distance;
      const z = item.z + oz * distance;
      if (walkable(x, z)) {
        cam = { x, z };
        break;
      }
      if (cam) break;
    }
    if (cam) break;
  }
  if (!cam) cam = { x: item.x, z: item.z };
  await teleportAndFace(page, playerId, cam.x, cam.z, Math.atan2(item.x - cam.x, item.z - cam.z), -0.25);
  await sleep(250);
  return item;
}

async function pickup(page, playerId, type, index = 0) {
  const item = await teleportNearItem(page, playerId, type, index);
  await focusPlayer(page);
  await page.keyboard.press('e');
  // Wait until the server simulation reflects the pickup.
  const deadline = Date.now() + 6000;
  while (Date.now() < deadline) {
    const target = room.items.find((entry) => entry.id === item.id);
    if (target?.taken) break;
    await sleep(60);
  }
  assert.equal(room.items.find((entry) => entry.id === item.id).taken, true, `pickup ${type} should reach the server`);
  console.log(`picked ${type}`, item.id);
  return item;
}

async function drivePuzzle(page, puzzle) {
  if (puzzle.type === 'lightsout') {
    for (const cell of findLightsOutSolution(puzzle.board)) {
      await page.locator(`#puzzle-body [data-cell="${cell}"]`).click();
    }
  } else if (puzzle.type === 'keypad') {
    for (const digit of puzzle.answer) await page.locator(`#puzzle-body .keypad-key[data-key="${digit}"]`).click();
    await page.locator('#puzzle-submit').click();
  } else if (puzzle.type === 'pipes') {
    const clicks = puzzle.tiles.map((tile) => (4 - (tile.rot % 4)) % 4);
    let connected = false;
    for (let i = 0; i < clicks.length; i += 1) {
      for (let n = 0; n < clicks[i]; n += 1) {
        if (await page.locator('#puzzle-body').evaluate((el) => el.classList.contains('is-locked'))) {
          connected = true;
          break;
        }
        await page.locator(`#puzzle-body .pipe-cell[data-cell="${i}"]`).click();
      }
      if (connected) break;
    }
  } else if (puzzle.type === 'simon') {
    await page.waitForFunction(() => document.querySelector('#puzzle-body .simon-grid')?.dataset.ready === 'true', null, { timeout: 9000 });
    for (const color of puzzle.sequence) await page.locator(`#puzzle-body .simon-pad[data-pad="${color}"]`).click();
  } else if (puzzle.type === 'pairs') {
    const positions = {};
    puzzle.cards.forEach((symbol, i) => {
      (positions[symbol] ??= []).push(i);
    });
    for (const [first, second] of Object.values(positions)) {
      await page.locator(`#puzzle-body .pair-card[data-card="${first}"]`).click();
      await page.locator(`#puzzle-body .pair-card[data-card="${second}"]`).click();
      await page.waitForTimeout(140);
    }
  } else if (puzzle.type === 'mastermind') {
    for (const color of puzzle.secret) await page.locator(`#puzzle-body .mm-color[data-color="${color}"]`).click();
    await page.locator('#puzzle-submit').click();
  } else if (puzzle.type === 'balance') {
    for (const key of puzzle.sequence) {
      await page.locator(`#puzzle-body .balance-key[data-key="${key}"]`).click();
      await page.waitForTimeout(80);
    }
  } else if (puzzle.type === 'colorcopy') {
    for (const color of puzzle.sequence) {
      await page.locator(`#puzzle-body .colorcopy-key[data-color="${color}"]`).click();
      await page.waitForTimeout(80);
    }
  } else {
    throw new Error(`Unsupported puzzle: ${puzzle.type}`);
  }
}

async function interactTask(page, playerId, index = 0) {
  const task = room.tasks.filter((entry) => !entry.done)[index];
  assert.ok(task, `pending task at index ${index}`);
  const size = room.map.size;
  const walkable = (x, z) => {
    const r = 0.45;
    for (const [px, pz] of [[x - r, z - r], [x + r, z - r], [x - r, z + r], [x + r, z + r]]) {
      const gx = Math.floor(px / 4 + size / 2);
      const gz = Math.floor(pz / 4 + size / 2);
      if (room.map.grid[gz]?.[gx] !== 0) return false;
    }
    return true;
  };
  let cam = null;
  for (const distance of [1.95, 1.6, 1.25, 1.0]) {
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
  if (!cam) cam = { x: task.x, z: task.z };
  await teleportAndFace(page, playerId, cam.x, cam.z, Math.atan2(task.x - cam.x, task.z - cam.z), -0.05);
  await sleep(300);
  await focusPlayer(page);
  await page.keyboard.press('e');
  await page.waitForFunction(() => document.getElementById('puzzle-modal')?.classList.contains('is-open'));
  await page.waitForFunction(() => (document.getElementById('puzzle-body')?.children.length ?? 0) > 0);
  await drivePuzzle(page, task.puzzle);
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline && !room.tasks.find((entry) => entry.id === task.id)?.done) await sleep(60);
  assert.equal(room.tasks.find((entry) => entry.id === task.id).done, true, `task ${task.type} should reach the server`);
  await page.waitForFunction((taskId) => window.__backrooms.game.tasks.find((entry) => entry.id === taskId)?.done === true, task.id);
  await page.waitForFunction(() => document.getElementById('puzzle-modal')?.dataset.solved === 'true');
  await page.locator('#puzzle-close').click();
  await page.waitForFunction(() => !document.getElementById('puzzle-modal')?.classList.contains('is-open'));
  await sleep(650);
  await focusPlayer(page);
  await page.waitForFunction(() => window.__backrooms.game.controlActive === true, null, { timeout: 6000 });
  console.log('solved puzzle', task.puzzle.type, task.type, task.id);
  return task;
}

async function enterExit(page, playerId, expectedLevel) {
  const exit = room.map.exit;
  const x = exit.x - exit.doorWallX * 1.15;
  const z = exit.z - exit.doorWallZ * 1.15;
  await teleportAndFace(page, playerId, x, z, Math.atan2(exit.doorWallX, exit.doorWallZ), 0);
  await sleep(300);
  await focusPlayer(page);
  await page.keyboard.press('e');
  await hostPage.waitForFunction(
    (level) => {
      const app = window.__backrooms;
      return app.game.level === level || app.state.screen === 'victory';
    },
    expectedLevel,
    { timeout: 8000 },
  );
  const deadline = Date.now() + 6000;
  while (Date.now() < deadline && room.level !== expectedLevel && room.phase !== 'won') await sleep(60);
  assert.equal(room.level, expectedLevel);
  await sleep(400);
}

async function makeGuestVisibleInFront() {
  // Put both players in the starting corridor, facing each other.
  const start = room.map.start;
  const fx = Math.sin(start.yaw);
  const fz = Math.cos(start.yaw);
  await teleportAndFace(hostPage, hostId, start.x, start.z, start.yaw, -0.03);
  await teleportAndFace(guestPage, guestId, start.x + fx * 2.55, start.z + fz * 2.55, start.yaw + Math.PI, -0.02);
  await sleep(900);
}

async function leaveViaPause(page) {
  await page.bringToFront();
  const locked = await page.evaluate(() => window.__backrooms.game.isPointerLocked());
  if (locked) await page.evaluate(() => document.exitPointerLock());
  await sleep(250);
  if (await page.locator('#pause-overlay').evaluate((el) => el.classList.contains('is-open'))) {
    await page.locator('#pause-leave-btn').click();
  } else {
    await page.evaluate(() => window.__backrooms.actions.leaveRun());
  }
  await page.waitForFunction(() => window.__backrooms.state.screen === 'landing');
}

try {
  console.log('server', BASE);
  await hostPage.goto(BASE, { waitUntil: 'networkidle' });
  await guestPage.goto(BASE, { waitUntil: 'networkidle' });
  await hostPage.waitForTimeout(400);
  await guestPage.waitForTimeout(400);

  // Host creates a room.
  await hostPage.locator('#name-input').fill('阿明');
  await hostPage.locator('#create-btn').click();
  await hostPage.waitForFunction(() => window.__backrooms.state.screen === 'lobby' && window.__backrooms.state.room);
  let hostInfo = await pageInfo(hostPage);
  hostId = hostInfo.selfId;
  const code = hostInfo.code;
  assert.match(code, /^[A-Z0-9]{4}$/);
  roomEntry = server.rooms.get(code);
  room = roomEntry.room;
  assert.equal(room.players.size, 1);
  assert.equal(await hostInfo.remoteCount, 0);
  assert.equal(await hostPage.locator('#lobby-code').textContent(), code);
  assert.ok(await hostPage.locator('#lobby-start-btn').isVisible());
  await shot(hostPage, 'game-lobby-host');

  // Guest joins using the visible code and their chosen name.
  await guestPage.locator('#name-input').fill('小周');
  await guestPage.locator('#join-code').fill(code);
  await guestPage.locator('#join-btn').click();
  await guestPage.waitForFunction(() => window.__backrooms.state.screen === 'lobby' && window.__backrooms.state.room?.players.length === 2);
  await hostPage.waitForFunction(() => window.__backrooms.state.room?.players.length === 2);
  const guestInfo = await pageInfo(guestPage);
  guestId = guestInfo.selfId;
  assert.notEqual(guestId, hostId);
  assert.equal(await guestPage.locator('#lobby-code').textContent(), code);
  assert.equal(await hostPage.locator('#lobby-count').textContent(), '2 / 6');
  assert.equal(await guestPage.locator('#lobby-start-btn').isVisible(), false);
  assert.equal(await hostPage.locator('#lobby-start-btn').isVisible(), true);
  const lobbyNames = await hostPage.locator('.lobby-player:not(.is-empty) .player-copy b').allTextContents();
  assert.deepEqual(lobbyNames.sort(), ['小周', '阿明'].sort());
  await shot(hostPage, 'game-lobby-two');
  console.log('host + guest in lobby', code);

  // A wrong code is rejected without leaving the landing screen.
  const extraContext = await browser.newContext({ viewport: { width: 900, height: 600 } });
  const extraPage = await extraContext.newPage();
  await extraPage.goto(BASE, { waitUntil: 'networkidle' });
  await extraPage.locator('#join-code').fill('ZZZZ');
  await extraPage.locator('#join-btn').click();
  await extraPage.waitForFunction(() => window.__backrooms.state.pendingKind === null && !window.__backrooms.state.connectBusy);
  assert.equal(await extraPage.evaluate(() => window.__backrooms.state.screen), 'landing');
  const errorToasts = await extraPage.locator('#toasts').textContent();
  assert.match(errorToasts, /没有找到这个房间/);
  await extraContext.close();
  console.log('invalid room code rejected in UI');

  // Host starts the co-op run.
  await hostPage.bringToFront();
  await hostPage.locator('#lobby-start-btn').click();
  await hostPage.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.level === 0;
  });
  await guestPage.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.level === 0;
  });
  assert.equal(room.phase, 'playing');
  // The guest has not interacted yet, so they get the "click to enter" pause card.
  await guestPage.bringToFront();
  await guestPage.waitForFunction(() => window.__backrooms.state.paused === true);
  assert.ok(await guestPage.locator('#pause-overlay').evaluate((el) => el.classList.contains('is-open')));
  await guestPage.locator('#resume-btn').click();
  await guestPage.waitForFunction(() => window.__backrooms.game.controlActive === true);
  await hostPage.bringToFront();
  if (!(await hostPage.evaluate(() => window.__backrooms.game.controlActive))) {
    if (await hostPage.locator('#pause-overlay').evaluate((el) => el.classList.contains('is-open'))) {
      await hostPage.locator('#resume-btn').click();
    }
    await hostPage.waitForFunction(() => window.__backrooms.game.controlActive === true);
  }
  await hostPage.waitForTimeout(3000);
  assert.equal(room.players.size, 2);
  assert.equal((await pageInfo(hostPage)).remoteCount, 1);
  assert.equal((await pageInfo(guestPage)).remoteCount, 1);
  console.log('both clients entered level 0');

  // v1.17: the host opens a drawer and auto-collects the item. The guest must
  // receive the opened container, then keep the now-open empty furniture after
  // the item disappears from the interactable list.
  room.players.get(hostId).spawnProtection = 9999;
  const foundItem = await pickup(hostPage, hostId, 'almond');
  await guestPage.waitForFunction(
    (id) => {
      const app = window.__backrooms;
      const mesh = app.game.itemMeshes.get(id);
      return Boolean(mesh && mesh.taken && mesh.container?.opened && !app.game.items.some((entry) => entry.id === id));
    },
    foundItem.id,
    { timeout: 5000 },
  );
  const guestContainer = await guestPage.evaluate((id) => {
    const mesh = window.__backrooms.game.itemMeshes.get(id);
    return { style: mesh?.container?.style, opened: mesh?.opened, taken: mesh?.taken };
  }, foundItem.id);
  console.log('drawer open/pickup synced to guest:', JSON.stringify({ id: foundItem.id, ...guestContainer }));
  assert.equal(guestContainer.opened, true);
  assert.equal(guestContainer.taken, true);
  assert.ok(guestContainer.style);
  await hostPage.bringToFront();

  await makeGuestVisibleInFront();
  await hostPage.bringToFront();
  await hostPage.waitForFunction(() => {
    const app = window.__backrooms;
    const remote = [...app.game.remoteMeshes.values()][0];
    return Boolean(remote) && !remote.label?.style.display.includes('none');
  });
  assert.match(await hostPage.locator('.nameplate-name').first().textContent(), /小周/);
  await shot(hostPage, 'game-coop-host');
  await guestPage.bringToFront();
  await guestPage.waitForTimeout(400);
  assert.match(await guestPage.locator('.nameplate-name').first().textContent(), /阿明/);
  await shot(guestPage, 'game-coop-guest');
  console.log('remote avatars and nameplates rendered');

  // Guest movement is reflected on the host through server snapshots.
  await focusPlayer(guestPage);
  const guestBefore = await pageInfo(guestPage);
  const hostRemoteBefore = await hostPage.evaluate(() => {
    const remote = [...window.__backrooms.game.remoteMeshes.values()][0];
    return { x: remote.target.x, z: remote.target.z };
  });
  await guestPage.keyboard.down('w');
  await guestPage.waitForTimeout(650);
  await guestPage.keyboard.up('w');
  await sleep(500);
  const hostRemoteAfter = await hostPage.evaluate(() => {
    const remote = [...window.__backrooms.game.remoteMeshes.values()][0];
    return { x: remote.target.x, z: remote.target.z };
  });
  const guestMovedOnHost = Math.hypot(hostRemoteAfter.x - hostRemoteBefore.x, hostRemoteAfter.z - hostRemoteBefore.z);
  console.log('guest movement observed on host:', guestMovedOnHost.toFixed(2));
  assert.ok(guestMovedOnHost > 0.25, 'guest movement should replicate to host');
  assert.ok(
    Math.hypot((await pageInfo(guestPage)).local.x - guestBefore.local.x, (await pageInfo(guestPage)).local.z - guestBefore.local.z) > 0.2,
  );

  // Jump height is part of the replicated state, so the teammate visibly hops too.
  await focusPlayer(hostPage);
  await hostPage.keyboard.press('Space');
  await hostPage.waitForFunction(() => window.__backrooms.game.local.y > 0.25, null, { timeout: 3000 });
  await guestPage.waitForFunction(
    () => [...window.__backrooms.game.remoteMeshes.values()].some((remote) => remote.target.y > 0.12),
    null,
    { timeout: 3000 },
  );
  const remoteJumpPeak = await guestPage.evaluate(() =>
    Math.max(...[...window.__backrooms.game.remoteMeshes.values()].map((remote) => remote.target.y)),
  );
  await hostPage.waitForFunction(() => window.__backrooms.game.local.grounded === true, null, { timeout: 3000 });
  await guestPage.waitForFunction(
    () => [...window.__backrooms.game.remoteMeshes.values()].every((remote) => remote.target.y <= 0.01),
    null,
    { timeout: 3000 },
  );
  console.log('jump replicated to guest, peak observed:', remoteJumpPeak.toFixed(2));

  // Shared objective progress: pre-complete the ladder prerequisite through the
  // authoritative room, then host solves the Level 0 balance beam in the real
  // overlay; the guest sees completion and unlocked door without touching it.
  room.objectives.ladderParts = room.objectives.needLadderParts;
  const ladderTask = room.tasks.find((entry) => entry.type === 'ladder');
  ladderTask.done = true;
  ladderTask.doneBy = hostId;
  room.objectives.hasKeycard = true;
  room.objectives.tasks = room._taskSummary();
  room._sendSnapshots();
  await hostPage.waitForFunction(() => {
    const game = window.__backrooms.game;
    return game.objectives.tasks.done === 1 && game.tasks.find((task) => task.type === 'pitfalls')?.locked === false;
  });
  await guestPage.waitForFunction(() => window.__backrooms.game.objectives.tasks.done === 1);
  // v1.64 — the balance trap is a physical room now. Stand the host on the
  // far-side beam goal; the Room completes the pitfalls task without a modal.
  const pitfallsTask = room.tasks.find((entry) => entry.type === 'pitfalls');
  await teleportAndFace(hostPage, hostId, pitfallsTask.x, pitfallsTask.z, Math.PI, -0.05);
  await sleep(300);
  await hostPage.waitForFunction(() => window.__backrooms.game.objectives.tasks.done === 2);
  await guestPage.waitForFunction(() => window.__backrooms.game.objectives.tasks.done === 2);
  console.log('host balance room crossing synced to guest');
  // v1.71 — real co-op rescue from the reference video: host is on the vent
  // side, guest is put on the lower landing, host lowers the rope, guest climbs.
  const lower = room.map.balanceRoom.lower;
  const lowerSize = room.map.size;
  const lowerX = (lower.start.x + 0.5 - lowerSize / 2) * 4;
  const lowerZ = (lower.start.z + 0.5 - lowerSize / 2) * 4;
  await teleportAndFace(guestPage, guestId, lowerX, lowerZ, 0, 0);
  await sleep(250);
  await hostPage.bringToFront();
  await focusPlayer(hostPage);
  await hostPage.keyboard.press('e');
  await hostPage.waitForFunction(() => window.__backrooms.game.objectives.pitRopeLowered === true);
  await guestPage.waitForFunction(() => window.__backrooms.game.self.ropeCanClimb === true);
  await guestPage.bringToFront();
  await focusPlayer(guestPage);
  await guestPage.keyboard.press('e');
  await guestPage.waitForFunction(() => {
    const game = window.__backrooms.game;
    return game.self.ropeCanLower === true
      && game.objectives.pitRopeLowered === true
      && game.level === 0;
  }, null, { timeout: 5000 });
  assert.equal(room.players.get(guestId).alive, true);
  console.log('pit rope lowered by host; guest climbed back to the vent side');
  await hostPage.bringToFront();
  await Promise.all([
    hostPage.waitForFunction(() => window.__backrooms.game.objectives.powered === true && window.__backrooms.game.door.open === true),
    guestPage.waitForFunction(() => window.__backrooms.game.objectives.powered === true && window.__backrooms.game.door.open === true),
  ]);
  console.log('exit powered on both clients');
  await hostPage.waitForTimeout(600);
  await enterExit(hostPage, hostId, 1);
  await Promise.all([
    guestPage.waitForFunction(() => window.__backrooms.game.level === 1),
    hostPage.waitForFunction(() => window.__backrooms.game.level === 1),
  ]);
  assert.equal(room.level, 1);
  assert.equal(room.players.get(hostId).alive, true);
  assert.equal(room.players.get(guestId).alive, true);
  await hostPage.waitForTimeout(2800);
  if (!(await hostPage.evaluate(() => window.__backrooms.game.controlActive))) {
    await focusPlayer(hostPage);
  }
  await makeGuestVisibleInFront();
  await shot(hostPage, 'game-coop-warehouse');
  console.log('both clients advanced to warehouse');

  // Host is killed by the Level 1 Skin-Stealer; guest keeps playing and can carry the run.
  await hostPage.bringToFront();
  // v1.21 regression: the host's roster can be one snapshot stale/empty at the
  // exact moment of death. Keep clearing it so handleSelfDeath must trust the
  // server's othersAlive flag and the remote-mesh fallback instead of the HUD
  // list; without the fix the host would land on the dead-end overlay.
  await hostPage.evaluate(() => {
    window.__teamClear = setInterval(() => {
      window.__backrooms.game.team = [];
    }, 5);
  });
  const hostPlayer = room.players.get(hostId);
  hostPlayer.spawnProtection = 0;
  hostPlayer.hp = 1;
  room._damagePlayer(hostPlayer, 60, 0, 'skinstealer');
  await hostPage.waitForFunction(
    (guestId) => {
      const app = window.__backrooms;
      return app.state.screen === 'playing' && app.state.spectateId === guestId && Boolean(app.game.spectateTarget);
    },
    guestId,
    { timeout: 10000 },
  );
  await hostPage.evaluate(() => {
    clearInterval(window.__teamClear);
    window.__teamClear = null;
  });
  await hostPage.waitForTimeout(500);
  assert.ok(await hostPage.locator('#spectator-bar').isVisible(), 'fallen host should see the third-person spectator bar');
  assert.match(await hostPage.locator('#spectator-name').textContent(), /观战|桃|阿|队友|[^\s]/);
  assert.ok(await hostPage.evaluate(() => document.body.classList.contains('is-spectating')));
  assert.equal(await hostPage.locator('#dead-overlay').evaluate((el) => el.classList.contains('is-active')), false);
  const spectatorCamera = await pageInfo(hostPage);
  assert.equal(room.phase, 'playing');
  await shot(hostPage, 'game-coop-dead');
  // v1.17: an observer camera may pull in, but must never end up outside the
  // map/inside a wall. Reproduce the worst case synchronously: a teammate
  // standing against the west wall and facing east, so the third-person offset
  // behind them would be outside the map.
  const spectatorCheck = await hostPage.evaluate(() => {
    const { game } = window.__backrooms;
    const map = game.map;
    const size = map.size;
    const centerX = (1 + 0.5 - size / 2) * 4;
    const centerZ = (1 + 0.5 - size / 2) * 4;
    const target = {
      x: centerX - (2 - 0.42 - 0.02),
      z: centerZ,
      yaw: Math.PI / 2,
      pitch: 0,
    };
    const saved = game.spectateTarget;
    game.spectateTarget = target;
    game._updateCamera(0.016);
    const view = { ...game.view };
    const cellX = Math.floor(view.x / 4 + size / 2);
    const cellZ = Math.floor(view.z / 4 + size / 2);
    const cameraCell = map.grid[cellZ]?.[cellX];
    let blockedSamples = 0;
    const steps = Math.max(1, Math.ceil(Math.hypot(view.x - target.x, view.z - target.z) / 0.22));
    for (let i = 1; i < steps; i += 1) {
      const t = i / steps;
      const sx = Math.floor((target.x + (view.x - target.x) * t) / 4 + size / 2);
      const sz = Math.floor((target.z + (view.z - target.z) * t) / 4 + size / 2);
      if (map.grid[sz]?.[sx] !== 0) blockedSamples += 1;
    }
    const half = (size * 4) / 2;
    game.spectateTarget = saved;
    return {
      view,
      target,
      inside: view.x > -half && view.x < half && view.z > -half && view.z < half,
      cameraCell,
      blockedSamples,
      spectating: window.__backrooms.game.getHudState().spectating,
    };
  });
  assert.equal(spectatorCheck.inside, true, 'the observer camera must stay inside the map');
  assert.equal(spectatorCheck.cameraCell, 0, 'the observer camera must never be placed inside a wall');
  assert.equal(spectatorCheck.blockedSamples, 0, 'no wall may sit between the teammate and the observer camera');
  assert.ok(Math.hypot(spectatorCheck.view.x - spectatorCheck.target.x, spectatorCheck.view.z - spectatorCheck.target.z) < 0.01, 'with every offset blocked the camera falls back to the teammate');
  assert.equal(spectatorCheck.spectating, true);

  // Hallucinations belong to a living, low-sanity player. A dead observer must
  // not hear low-sanity pulses (the old bug passed its frozen sanity=0 to the
  // audio fear mix) and the HUD sanity bar is hidden.
  await hostPage.bringToFront();
  await hostPage.evaluate(async () => {
    const app = window.__backrooms;
    await app.audio.ctx?.resume();
    app.game.self.sanity = 0;
    app.audio.lowSanityClock = 0;
    app.__spectatePulsesBefore = app.audio.lowSanityPulses;
  });
  await sleep(6800);
  const observerFx = await hostPage.evaluate(() => {
    const app = window.__backrooms;
    const vitals = document.querySelector('.vitals');
    return {
      sanity: app.game.self.sanity,
      spectating: app.game.getHudState().spectating,
      pulsesBefore: app.__spectatePulsesBefore,
      pulsesAfter: app.audio.lowSanityPulses,
      hallucinating: document.body.classList.contains('is-hallucinating'),
      vitalsVisibility: vitals ? getComputedStyle(vitals).visibility : null,
      audioState: app.audio.ctx?.state,
    };
  });
  assert.equal(observerFx.spectating, true);
  assert.equal(observerFx.audioState, 'running');
  assert.equal(observerFx.pulsesAfter, observerFx.pulsesBefore, 'a spectating corpse must not trigger low-sanity audio pulses');
  assert.equal(observerFx.hallucinating, false, 'the low-sanity visual layer must be cleared for spectators');
  assert.equal(observerFx.vitalsVisibility, 'hidden', 'the dead observer should not see a frozen sanity meter');
  console.log('spectator camera/hallucination checks:', JSON.stringify({ spectatorCheck, observerFx }));
  await guestPage.waitForFunction(
    (id) => window.__backrooms.game.getHudState().team.some((member) => member.id === id && member.alive === false),
    hostId,
  );
  console.log('host fell; guest still in the run');

  // Guest completes Habitable Zone objectives and pulls the fallen host into
  // The Hub, then the server-side prerequisite for this multiplayer regression
  // is completed so the party can continue to Level 2.
  const guestPlayer = room.players.get(guestId);
  guestPlayer.spawnProtection = 9999;
  room.players.get(hostId).spawnProtection = 9999;
  room.objectives.elevatorKeys = room.objectives.needElevatorKeys;
  room._sendSnapshots();
  await guestPage.waitForFunction(() => {
    const game = window.__backrooms.game;
    return game.objectives.elevatorKeys === 4 && game.tasks.find((task) => task.type === 'elevator')?.locked === false;
  });
  await interactTask(guestPage, guestId);
  // v1.53 — Level 1 now also has a direct key-turn task behind the white key
  // room door; complete it server-side before waiting for elevator power.
  const keyturnTask = room.tasks.find((task) => task.type === 'keyturn' && !task.done);
  if (keyturnTask) {
    room._completeTask(guestPlayer, keyturnTask);
    room._checkPower(true);
    room._sendSnapshots();
  }
  await guestPage.waitForFunction(() => window.__backrooms.game.objectives.powered === true);
  await enterExit(guestPage, guestId, 31);
  await Promise.all([
    hostPage.waitForFunction(() => window.__backrooms.game.level === 31),
    guestPage.waitForFunction(() => window.__backrooms.game.level === 31),
  ]);
  // v1.76 — first Floor 4 visit: take the Hub door portal, then return here
  // after Gate.exe. This regression focuses on revival, so the portal hop is
  // driven server-side; e2e-single exercises the real Hub door.
  const hubPortal = room.map.portals.find((entry) => entry.id === 'floor4-hub');
  assert.ok(hubPortal);
  guestPlayer.x = hubPortal.x;
  guestPlayer.z = hubPortal.z;
  guestPlayer.portalCooldown = 0;
  room._usePortal(guestPlayer, hubPortal);
  await Promise.all([
    hostPage.waitForFunction(() => window.__backrooms.game.level === 22),
    guestPage.waitForFunction(() => window.__backrooms.game.level === 22),
  ]);
  for (const task of room.tasks) {
    task.done = true;
    task.doneBy = guestId;
  }
  room.hubGateCompleted = true;
  room.objectives.tasks = room._taskSummary();
  room._checkPower(true);
  room._sendSnapshots();
  await guestPage.waitForFunction(() => window.__backrooms.game.objectives.powered === true);
  await enterExit(guestPage, guestId, 31);
  await Promise.all([
    hostPage.waitForFunction(() => window.__backrooms.game.level === 31),
    guestPage.waitForFunction(() => window.__backrooms.game.level === 31),
  ]);
  const overrideTask = room.tasks.find((entry) => entry.type === 'huboverride');
  assert.ok(overrideTask, 'Floor 4 must have its green gate paddle');
  room._completeTask(guestPlayer, overrideTask);
  room._checkPower(true);
  room._sendSnapshots();
  await guestPage.waitForFunction(() => window.__backrooms.game.objectives.powered === true);
  await enterExit(guestPage, guestId, 2);
  await Promise.all([
    hostPage.waitForFunction(() => {
      const app = window.__backrooms;
      return app.game.level === 2 && app.state.screen === 'playing';
    }),
    guestPage.waitForFunction(() => window.__backrooms.game.level === 2),
  ]);
  await sleep(500);
  assert.equal(room.players.get(hostId).alive, true);
  assert.equal(room.players.get(hostId).hp, 100);
  const revivedInfo = await pageInfo(hostPage);
  assert.equal(revivedInfo.screen, 'playing');
  await hostPage.waitForTimeout(2800);
  await focusPlayer(hostPage);
  await makeGuestVisibleInFront();
  await shot(hostPage, 'game-coop-pool');
  console.log('host revived in poolrooms level');

  // Guest leaves; host sees the teammate removed.
  await leaveViaPause(guestPage);
  await hostPage.waitForFunction(() => window.__backrooms.game.remoteMeshes.size === 0);
  assert.equal(room.players.size, 1);
  console.log('guest left; host sees empty party');

  // Host leaves too and returns to the landing screen.
  await leaveViaPause(hostPage);
  await sleep(250);
  assert.equal(server.rooms.has(code), false);

  assert.deepEqual(errors, [], `Browser errors:\n${errors.join('\n')}`);
  console.log('E2E_MULTIPLAYER_OK');
} catch (error) {
  console.error('E2E_MULTIPLAYER_FAILED', error);
  console.error('errors', errors);
  try {
    await shot(hostPage, 'e2e-multiplayer-host-failure');
    await shot(guestPage, 'e2e-multiplayer-guest-failure');
    console.log('host', JSON.stringify(await pageInfo(hostPage), null, 2));
    console.log('guest', JSON.stringify(await pageInfo(guestPage), null, 2));
    if (room) {
      console.log('room', JSON.stringify({ phase: room.phase, level: room.level, players: [...room.players.values()].map((p) => ({ id: p.id, name: p.name, x: p.x, z: p.z, hp: p.hp, alive: p.alive, flash: p.flash })), objectives: room.objectives }, null, 2));
    }
  } catch {
    // ignore diagnostics errors
  }
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
