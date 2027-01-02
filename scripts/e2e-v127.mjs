// v1.27 regression:
// 1. Under CPU throttling, zero-sanity WebGL stays on real-time simulation:
//    held sprint keeps its distance/game-time rate instead of slowing to a walk.
// 2. The heavy zero-sanity canvas/overlay CSS animations are not running.
// 3. Hidden loop triggers are boxes that fill their floor corner; entering the
//    far corner point (outside the old 0.95 m circle) predicts the same-level
//    departure locally, sends portal before the post-departure state packet and
//    preserves camera heading/pitch and vertical motion.
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const staticDir = path.resolve(process.env.E2E_STATIC_DIR || 'artifacts/v127-dist');
const { server, base } = await startTestServer({ staticDir });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
await page.emulateMedia({ reducedMotion: 'reduce' });
page.setDefaultTimeout(60000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.stack || error.message));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});
const cdp = await context.newCDPSession(page);

await page.goto(`${base}/?dev=1`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => Boolean(window.__backrooms?.game));

async function startDevLevel(level) {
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
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.level === index && app.game.controlActive;
  }, level);
  await page.waitForFunction(
    () => !document.getElementById('level-intro')?.classList.contains('is-visible'),
    null,
    { timeout: 9000 },
  );
}

async function measureSprint(zero, durationMs = 1200) {
  await page.evaluate((zero) => {
    const app = window.__backrooms;
    const { game, state } = app;
    const room = state.session.room;
    const player = room.players.get('solo');
    const start = room.map.start;
    player.spawnProtection = 9999;
    player.x = start.x;
    player.z = start.z;
    player.yaw = start.yaw;
    player.hp = 100;
    player.alive = true;
    game.local.x = start.x;
    game.local.z = start.z;
    game.local.yaw = start.yaw;
    game.local.pitch = 0;
    game.local.y = 0;
    game.local.stamina = 100;
    game.local.exhausted = false;
    game.local.energyBoost = 0;
    game.keys.clear();
    game.forceState();
    if (!game.__origApplyYou) {
      game.__origApplyYou = game.applyYou.bind(game);
      game.applyYou = (message) => {
        game.__origApplyYou(message);
        if (typeof window.__forceSanity === 'number') game.self.sanity = window.__forceSanity;
      };
    }
    if (!game.__origSend) {
      game.__origSend = game.callbacks.send;
      // The diagnostic holds W for several seconds under CPU throttling; keep
      // random floor falls out of the speed sample.
      game.callbacks.send = (message) => (message?.t === 'fall' ? undefined : game.__origSend(message));
    }
    window.__forceSanity = zero ? 0 : 100;
  }, zero);
  await page.waitForFunction((zero) => {
    const body = document.body.classList;
    return zero ? body.contains('is-glitch-zero') : !body.contains('is-glitching');
  }, zero);
  await page.waitForTimeout(350);
  const before = await page.evaluate(() => ({
    x: window.__backrooms.game.local.x,
    z: window.__backrooms.game.local.z,
    t: performance.now(),
    gameTime: window.__backrooms.game.time,
  }));
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await page.waitForTimeout(durationMs);
  const after = await page.evaluate(() => ({
    x: window.__backrooms.game.local.x,
    z: window.__backrooms.game.local.z,
    t: performance.now(),
    gameTime: window.__backrooms.game.time,
    stamina: window.__backrooms.game.local.stamina,
    sprinting: window.__backrooms.game.local.sprinting,
    fps: 1000 / Math.max(1, window.__backrooms.state.frameMs),
    sanity: window.__backrooms.game.self.sanity,
    canvasAnimation: getComputedStyle(document.getElementById('game-canvas')).animationName,
    glitchAnimation: getComputedStyle(document.getElementById('glitch-layer')).animationName,
    glitchPseudoAnimation: getComputedStyle(document.getElementById('glitch-layer'), '::before').animationName,
    glitchBlend: getComputedStyle(document.getElementById('glitch-layer')).mixBlendMode,
  }));
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  const wallSec = (after.t - before.t) / 1000;
  return {
    distance: Math.hypot(after.x - before.x, after.z - before.z),
    speed: Math.hypot(after.x - before.x, after.z - before.z) / wallSec,
    gameDt: after.gameTime - before.gameTime,
    wallSec,
    ...after,
  };
}

try {
  // ---------- 1. Zero-sanity sprint under a deliberately slow machine ----------
  await startDevLevel(0);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const normal = await measureSprint(false);
  const zero = await measureSprint(true);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log('throttled normal', JSON.stringify(normal));
  console.log('throttled zero', JSON.stringify(zero));
  assert.ok(normal.speed > 2.5, `normal sprint should move under throttle: ${normal.speed}`);
  assert.ok(zero.speed > 4.3, `zero-sanity sprint must not collapse to walk speed: ${zero.speed} m/s`);
  assert.ok(zero.speed / normal.speed > 0.72, 'zero sanity should not lose most of its real-time speed');
  assert.ok(zero.gameDt / zero.wallSec > 0.75, `game time must keep up with wall time: ${zero.gameDt}/${zero.wallSec}`);
  assert.equal(zero.canvasAnimation, 'none', 'WebGL canvas CSS shake is disabled at zero sanity');
  assert.equal(zero.glitchAnimation, 'none', 'the full-screen glitch layer must stay static at zero sanity');
  assert.equal(zero.glitchPseudoAnimation, 'none');
  assert.equal(zero.glitchBlend, 'normal', 'WebGL low-sanity overlay avoids expensive full-screen blend mode');
  await page.screenshot({ path: 'artifacts/v127-zero-sanity-sprint.png' });

  // ---------- 2. Whole-corner trigger box + local prediction ----------
  await page.evaluate(() => { window.__forceSanity = 100; });
  await startDevLevel(11);
  await page.waitForTimeout(400);
  const predicted = await page.evaluate(() => {
    const app = window.__backrooms;
    const { game, state } = app;
    const room = state.session.room;
    const player = room.players.get('solo');
    const portal = room.map.portals.find((entry) => entry.id === 'seam-loop-a');
    const target = room.map.portals.find((entry) => entry.id === portal.targetPortal);
    if (!portal?.trigger) throw new Error('seam-loop-a has no trigger box');
    const cx = (portal.trigger.x0 + portal.trigger.x1) / 2;
    const cz = (portal.trigger.z0 + portal.trigger.z1) / 2;
    const oldCircleDistance = Math.hypot(cx - portal.x, cz - portal.z);
    player.x = cx;
    player.z = cz;
    player.y = 0.3;
    player.vy = 1;
    player.grounded = false;
    player.yaw = 0.7;
    player.pitch = -0.33;
    player.lookX = Math.sin(0.7);
    player.lookZ = Math.cos(0.7);
    player.portalCooldown = 0;
    game.local.x = cx;
    game.local.z = cz;
    game.local.y = 0.3;
    game.local.vy = 1;
    game.local.grounded = false;
    game.local.yaw = 0.7;
    game.local.pitch = -0.33;
    game.controlActive = true;
    const sent = [];
    const original = game.callbacks.send;
    game.callbacks.send = (message) => {
      sent.push({ t: message.t, portalId: message.portalId });
      return original(message);
    };
    const ok = game._predictLocalLoopPortal();
    game.callbacks.send = original;
    return {
      ok,
      sent,
      portalId: portal.id,
      targetId: target.id,
      targetX: target.arriveX,
      targetZ: target.arriveZ,
      localX: game.local.x,
      localZ: game.local.z,
      yaw: game.local.yaw,
      pitch: game.local.pitch,
      y: game.local.y,
      vy: game.local.vy,
      grounded: game.local.grounded,
      prediction: game.lastPortalPrediction,
      triggerWidth: portal.trigger.x1 - portal.trigger.x0,
      triggerDepth: portal.trigger.z1 - portal.trigger.z0,
      oldCircleDistance,
      serverX: player.x,
      serverZ: player.z,
      cooldown: player.portalCooldown,
      roomElapsed: room.elapsed,
    };
  });
  console.log('local loop prediction', JSON.stringify(predicted));
  assert.equal(predicted.ok, true, 'the floor-filling trigger must predict locally');
  assert.equal(predicted.triggerWidth, 8);
  assert.equal(predicted.triggerDepth, 8);
  assert.ok(predicted.oldCircleDistance > 0.95, 'the tested point lies outside the old circular trigger');
  assert.equal(predicted.sent[0].t, 'portal', 'portal request must leave before the post-departure state');
  assert.equal(predicted.sent[0].portalId, predicted.portalId);
  assert.equal(predicted.sent[1].t, 'state');
  assert.ok(Math.abs(predicted.localX - predicted.targetX) < 0.001);
  assert.ok(Math.abs(predicted.localZ - predicted.targetZ) < 0.001);
  assert.ok(Math.abs(predicted.serverX - predicted.targetX) < 0.001, 'the solo authority accepts the same departure');
  assert.ok(Math.abs(predicted.serverZ - predicted.targetZ) < 0.001);
  assert.equal(predicted.prediction?.portalId, 'seam-loop-a');
  assert.equal(predicted.yaw, 0.7, 'camera heading survives a generated loop seam');
  assert.equal(predicted.pitch, -0.33, 'camera pitch survives');
  assert.equal(predicted.y, 0.3);
  assert.equal(predicted.vy, 1);
  assert.equal(predicted.grounded, false);
  assert.ok(predicted.cooldown > predicted.roomElapsed, 'server sets a post-arrival cooldown');

  // Visualise the whole-corner yellow trigger box. Stand outside it and face
  // the corner; the box must visibly fill the quadrant, not a tiny cylinder.
  const view = await page.evaluate(() => {
    const app = window.__backrooms;
    const { game, state } = app;
    const room = state.session.room;
    const player = room.players.get('solo');
    const portal = room.map.portals.find((entry) => entry.id === 'seam-loop-a');
    const trigger = portal.trigger;
    const ix = Math.sin(portal.yaw);
    const iz = Math.cos(portal.yaw);
    // Exit distance along the authored inward ray, plus a comfortable camera gap.
    let exit = Infinity;
    if (ix > 0) exit = Math.min(exit, (trigger.x1 - portal.x) / ix);
    else if (ix < 0) exit = Math.min(exit, (trigger.x0 - portal.x) / ix);
    if (iz > 0) exit = Math.min(exit, (trigger.z1 - portal.z) / iz);
    else if (iz < 0) exit = Math.min(exit, (trigger.z0 - portal.z) / iz);
    const distance = exit + 1.4;
    const x = portal.x + ix * distance;
    const z = portal.z + iz * distance;
    const yaw = portal.yaw + Math.PI;
    player.spawnProtection = 9999;
    player.x = x;
    player.z = z;
    player.yaw = yaw;
    player.lookX = Math.sin(yaw);
    player.lookZ = Math.cos(yaw);
    game.local.x = x;
    game.local.z = z;
    game.local.yaw = yaw;
    game.local.pitch = -0.08;
    game.local.y = 0;
    game.local.vy = 0;
    game.local.grounded = true;
    game.forceState();
    return { x, z, yaw };
  });
  await page.waitForTimeout(300);
  // Dev collision toggle lives on the landing dock; in-game use the API/hotkey.
  await page.evaluate(() => window.__backrooms.actions.setDevCollision(true));
  await page.waitForFunction(() => window.__backrooms.game.voxel?.debugGroup?.visible === true);
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'artifacts/v127-portal-corner-box.png' });
  console.log('corner debug view', JSON.stringify(view));

  assert.deepEqual(errors, [], `browser errors:\n${errors.join('\n')}`);
  console.log('E2E_V127_OK');
} catch (error) {
  console.error('browser errors:', errors);
  console.error('E2E_V127_FAILED', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close().catch(() => {});
}
