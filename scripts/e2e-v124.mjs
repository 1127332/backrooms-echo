// v1.24 targeted browser regression — invisible seam portals.
// 1. No portal models/sprites exist; no portal event or screen-tear class fires.
// 2. A normal main level (L1) has a hidden same-level loop: walking into the
//    corner with W held teleports to the opposite dead end, same heading, same
//    layer, with controlActive / pointer lock / pause state untouched.
// 3. Red room is prefetched while elsewhere; a hidden Level 0 corner enters it
//    via a cross-level hot swap with no title card, pause card or "entered
//    level" toast, and the prebuilt grid matches the live red-room grid.
// 4. A Level 0 -> Manila seam keeps W moving through the arrival corner.
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const staticDir = path.resolve(process.env.E2E_STATIC_DIR || 'artifacts/v124-dist');
const { server, base } = await startTestServer({ staticDir });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const errors = [];

async function openPage() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(30000);
  page.on('pageerror', (error) => errors.push(error.stack || error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.goto(`${base}/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__backrooms?.game));
  return page;
}

async function startDevLevel(page, level) {
  if (!(await page.evaluate(() => window.__backrooms.state.screen === 'landing'))) {
    await page.evaluate(() => window.__backrooms.actions.leaveRun());
    await page.waitForFunction(() => window.__backrooms.state.screen === 'landing');
  }
  await page.locator(`.level-tab[data-level="${level}"]`).click();
  await page.waitForFunction((index) => window.__backrooms.game.attractLevel === index, level);
  if (!(await page.evaluate(() => window.__backrooms.state.devMode))) {
    await page.locator('.dev-dock-head .dev-toggle').click();
    await page.waitForFunction(() => window.__backrooms.state.devMode === true);
  }
  await page.locator('#dev-start-btn').click();
  await page.waitForFunction((index) => {
    const app = window.__backrooms;
    return app.state.screen === 'playing'
      && app.game.mode === 'playing'
      && app.game.level === index
      && app.game.controlActive;
  }, level);
  // Let the ordinary entry title card finish so any later appearance is a
  // reliable seam-transition regression signal.
  await page.waitForFunction(() => !document.getElementById('level-intro')?.classList.contains('is-visible'), null, { timeout: 7000 });
}

async function installApproach(page) {
  await page.evaluate(() => {
    window.__v124Approach = (portalId) => {
      const app = window.__backrooms;
      const room = app.state.session.room;
      const game = app.game;
      const portal = room.map.portals.find((entry) => entry.id === portalId);
      if (!portal) throw new Error(`seam not found: ${portalId} at level ${room.level}`);
      const player = room.players.get('solo');
      const inwardX = Math.sin(portal.yaw);
      const inwardZ = Math.cos(portal.yaw);
      // Stand outside the trigger radius and walk straight into the corner.
      player.x = portal.x + inwardX * 2.2;
      player.z = portal.z + inwardZ * 2.2;
      player.yaw = portal.yaw + Math.PI;
      player.pitch = 0;
      player.lookX = Math.sin(player.yaw);
      player.lookZ = Math.cos(player.yaw);
      player.portalCooldown = 0;
      game.local.x = player.x;
      game.local.z = player.z;
      game.local.yaw = player.yaw;
      game.local.pitch = 0;
      game.local.y = 0;
      game.forceState();
      return {
        portalId,
        targetPortal: portal.targetPortal,
        targetLevel: portal.targetLevel,
        x: player.x,
        z: player.z,
        yaw: player.yaw,
        inwardX,
        inwardZ,
      };
    };
    window.__v124Ui = () => ({
      screen: window.__backrooms.state.screen,
      paused: window.__backrooms.state.paused,
      pauseOpen: document.getElementById('pause-overlay')?.classList.contains('is-open') ?? false,
      introVisible: document.getElementById('level-intro')?.classList.contains('is-visible') ?? false,
      bodyClass: document.body.className,
      pointerLocked: Boolean(document.pointerLockElement),
      controlActive: window.__backrooms.game.controlActive,
      toasts: [...document.querySelectorAll('#toasts .toast')].map((node) => node.textContent ?? ''),
    });
    document.getElementById('toasts')?.replaceChildren();
  });
}

async function waitForSeam(page, expectedLevel) {
  await page.waitForFunction((level) => {
    const app = window.__backrooms;
    return app.state.screen === 'playing'
      && app.game.level === level
      && app.state.session.room.level === level;
  }, expectedLevel, { timeout: 12000 });
}

try {
  const page = await openPage();

  // ---------- 1. Main level hidden infinite corridor. ----------
  await startDevLevel(page, 1);
  await installApproach(page);
  await page.waitForFunction(() => window.__backrooms.game.prefetchedMaps.has(14), null, { timeout: 8000 });
  const levelOne = await page.evaluate(() => {
    const app = window.__backrooms;
    const game = app.game;
    return {
      portals: game.map.portals.map((portal) => portal.id),
      modelCount: game.voxel?.portalGroups.size ?? 0,
      redRoomPrefetched: game.prefetchedMaps.has(14),
      redRoomSeedMatches: game.prefetchedMaps.get(14)?.seed ?? null,
    };
  });
  assert.ok(levelOne.portals.includes('seam-loop-a') && levelOne.portals.includes('seam-loop-b'));
  assert.equal(levelOne.modelCount, 0, 'no visible portal models are allowed');
  assert.equal(levelOne.redRoomPrefetched, true, 'the red room should be pre-generated while walking');
  const uiBeforeLoop = await page.evaluate(() => window.__v124Ui());
  const seamA = await page.evaluate(() => window.__v124Approach('seam-loop-a'));
  await page.waitForTimeout(120);
  await page.keyboard.down('KeyW');
  const targetB = await page.evaluate(() => {
    const portal = window.__backrooms.state.session.room.map.portals.find((entry) => entry.id === 'seam-loop-b');
    return { x: portal.arriveX, z: portal.arriveZ, arriveYaw: portal.arriveYaw, radius: portal.radius };
  });
  await page.waitForFunction((target) => {
    const app = window.__backrooms;
    const game = app.game;
    return app.state.session.room.level === 1
      && game.level === 1
      && Math.hypot(game.local.x - target.x, game.local.z - target.z) < 3.2;
  }, targetB, { timeout: 6000 });
  const afterArrival = await page.evaluate(() => ({
    x: window.__backrooms.game.local.x,
    z: window.__backrooms.game.local.z,
  }));
  // Keep W held through the destination: the player must keep advancing along
  // the destination corridor, not get stuck or turn around at the seam.
  await page.waitForTimeout(260);
  const afterContinue = await page.evaluate(() => ({
    x: window.__backrooms.game.local.x,
    z: window.__backrooms.game.local.z,
  }));
  await page.keyboard.up('KeyW');
  const uiAfterLoop = await page.evaluate(() => window.__v124Ui());
  const forwardDot = (afterContinue.x - afterArrival.x) * Math.sin(targetB.arriveYaw)
    + (afterContinue.z - afterArrival.z) * Math.cos(targetB.arriveYaw);
  assert.ok(forwardDot > 0.25, 'held W must continue down the destination corridor after a loop seam');
  assert.equal(uiAfterLoop.screen, 'playing');
  assert.equal(uiAfterLoop.controlActive, true, 'the seam loop must not deactivate controls');
  assert.equal(uiAfterLoop.paused, false);
  assert.equal(uiAfterLoop.pauseOpen, false, 'no pause card may appear on a seam loop');
  assert.equal(uiAfterLoop.introVisible, false, 'no title card may appear on a seam loop');
  assert.equal(uiAfterLoop.pointerLocked, uiBeforeLoop.pointerLocked, 'pointer lock must not be released by a hidden seam');
  assert.equal(uiAfterLoop.bodyClass.includes('is-portal-jump'), false, 'no portal screen-tear class');
  assert.equal(
    uiAfterLoop.toasts.some((text) => /进入 |传送|接缝|长廊/.test(text)),
    false,
    'no toast may announce a hidden seam',
  );
  assert.ok(Math.hypot(afterArrival.x - seamA.x, afterArrival.z - seamA.z) > 12, 'the loop pair should be far apart');
  console.log('L1 infinite seam', JSON.stringify({ seamA, targetB, forwardDot, uiAfterLoop }));
  await page.screenshot({ path: 'artifacts/v124-loop-continuous.png' });

  // ---------- 2. Level 0 -> Manila cross-level hot swap. ----------
  await startDevLevel(page, 0);
  await installApproach(page);
  await page.waitForFunction(() => {
    const game = window.__backrooms.game;
    return game.prefetchedMaps.has(14) && game.prefetchedMaps.has(21) && game.prefetchedMaps.has(22);
  }, null, { timeout: 10000 });
  const uiBeforeCross = await page.evaluate(() => window.__v124Ui());
  const sourceDoor = await page.evaluate(() => window.__v124Approach('manila-door-0'));
  const manilaTargetInfo = await page.evaluate(() => {
    const portal = window.__backrooms.state.session.room.map.portals.find((entry) => entry.id === 'manila-door-0');
    return { targetPortal: portal.targetPortal, targetLevel: portal.targetLevel };
  });
  await page.waitForTimeout(120);
  await page.keyboard.down('KeyW');
  await waitForSeam(page, 21);
  await page.waitForFunction((targetId) => {
    const app = window.__backrooms;
    const game = app.game;
    const portal = app.state.session.room.map.portals.find((entry) => entry.id === targetId);
    return portal && Math.hypot(game.local.x - portal.arriveX, game.local.z - portal.arriveZ) < 3.2;
  }, manilaTargetInfo.targetPortal, { timeout: 6000 });
  const manilaArrive = await page.evaluate((targetId) => {
    const app = window.__backrooms;
    const game = app.game;
    const portal = app.state.session.room.map.portals.find((entry) => entry.id === targetId);
    return { x: game.local.x, z: game.local.z, yaw: game.local.yaw, portalArriveYaw: portal.arriveYaw };
  }, manilaTargetInfo.targetPortal);
  await page.waitForTimeout(240);
  const manilaAfterContinue = await page.evaluate(() => ({ x: window.__backrooms.game.local.x, z: window.__backrooms.game.local.z }));
  await page.keyboard.up('KeyW');
  const uiAfterCross = await page.evaluate(() => window.__v124Ui());
  const expectedYaw = Math.atan2(Math.sin(sourceDoor.yaw), Math.cos(sourceDoor.yaw));
  const yawDelta = Math.abs(Math.atan2(Math.sin(manilaArrive.portalArriveYaw - expectedYaw), Math.cos(manilaArrive.portalArriveYaw - expectedYaw)));
  const crossForwardDot = (manilaAfterContinue.x - manilaArrive.x) * Math.sin(manilaArrive.portalArriveYaw)
    + (manilaAfterContinue.z - manilaArrive.z) * Math.cos(manilaArrive.portalArriveYaw);
  assert.equal(yawDelta < 0.08, true, 'cross-level arrival heading should continue the walk direction');
  assert.ok(crossForwardDot > 0.2, 'held W should continue through the cross-level seam');
  assert.equal(uiAfterCross.screen, 'playing');
  assert.equal(uiAfterCross.controlActive, true, 'cross-level seam must keep controls active');
  assert.equal(uiAfterCross.paused, false);
  assert.equal(uiAfterCross.pauseOpen, false, 'no pause overlay on a seamless layer change');
  assert.equal(uiAfterCross.introVisible, false, 'no title card on a seamless layer change');
  assert.equal(uiAfterCross.pointerLocked, uiBeforeCross.pointerLocked, 'pointer lock remains held');
  assert.equal(uiAfterCross.bodyClass.includes('is-portal-jump'), false);
  assert.equal(
    uiAfterCross.toasts.some((text) => /进入 LEVEL|进入 LEVEL 0|接缝|传送/.test(text)),
    false,
    'no entered-level/toast may announce a hidden cross-level seam',
  );
  console.log('L0 -> Manila seamless', JSON.stringify({ sourceDoor, manilaArrive, yawDelta, crossForwardDot, uiAfterCross }));
  await page.screenshot({ path: 'artifacts/v124-manila-seamless.png' });

  // ---------- 3. Red room prefetched, then entered via a hidden corner. ----------
  await startDevLevel(page, 0);
  await installApproach(page);
  await page.waitForFunction(() => window.__backrooms.game.prefetchedMaps.has(14), null, { timeout: 8000 });
  const redPrefetch = await page.evaluate(() => {
    const game = window.__backrooms.game;
    const info = window.__backrooms.game.levelInfo;
    const prefetched = game.prefetchedMaps.get(14);
    return {
      hasRed: Boolean(prefetched),
      seed: prefetched?.seed ?? null,
      currentSeed: game.map?.seed ?? null,
      redEnv: info?.theme ?? null,
    };
  });
  assert.equal(redPrefetch.hasRed, true);
  const uiBeforeRed = await page.evaluate(() => window.__v124Ui());
  const redSource = await page.evaluate(() => window.__v124Approach('red-door'));
  await page.waitForTimeout(120);
  await page.keyboard.down('KeyW');
  await waitForSeam(page, 14);
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return document.body.classList.contains('is-red-trap')
      && app.state.session.room.items.length === 0;
  }, null, { timeout: 6000 });
  await page.keyboard.up('KeyW');
  const redLive = await page.evaluate(() => {
    const app = window.__backrooms;
    const game = app.game;
    const prefetched = game.prefetchedMaps.get(14);
    return {
      seed: game.map.seed,
      prefetchedSeed: prefetched?.seed ?? null,
      gridMatches: Boolean(prefetched) && JSON.stringify(prefetched.grid) === JSON.stringify(game.map.grid),
      loopIds: game.map.portals.map((portal) => portal.id),
      modelCount: game.voxel?.portalGroups.size ?? 0,
      redTrap: game.self.redTrap === true,
      ui: window.__v124Ui(),
    };
  });
  assert.equal(redLive.gridMatches, true, 'the prefetched red-room grid must match the live room');
  assert.ok(redLive.loopIds.includes('seam-loop-a') && redLive.loopIds.includes('seam-loop-b'));
  assert.equal(redLive.modelCount, 0);
  assert.equal(redLive.redTrap, true);
  assert.equal(redLive.ui.screen, 'playing');
  assert.equal(redLive.ui.controlActive, true);
  assert.equal(redLive.ui.pauseOpen, false, 'red room entry must not show pause/loading');
  assert.equal(redLive.ui.introVisible, false, 'red room entry must not show a title card');
  assert.equal(redLive.ui.pointerLocked, uiBeforeRed.pointerLocked, 'red-room entry keeps pointer lock');
  assert.equal(redLive.ui.bodyClass.includes('is-portal-jump'), false);
  assert.equal(
    redLive.ui.toasts.some((text) => /进入 LEVEL|接缝|传送/.test(text)),
    false,
    'red room entry must be silent',
  );
  assert.equal(redLive.seed, redLive.prefetchedSeed);
  console.log('red room hot-entry', JSON.stringify({ redPrefetch, redLive }));
  await page.screenshot({ path: 'artifacts/v124-red-prefetched.png' });

  assert.deepEqual(errors, [], `browser errors: ${errors.join('\n')}`);
  console.log('E2E_V124_OK');
} catch (error) {
  console.error('browser errors:', errors);
  console.error('E2E_V124_FAILED', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close().catch(() => {});
}
