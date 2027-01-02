// v1.26 regression for the chapter formerly covered by v1.22:
// 1. LEVEL 188 now loads as the rebuilt warm hotel floor (not the old blinds
//    office), with four CRT TVs, a Mastermind TV-wall puzzle and one spider.
// 2. Client-only sanity hallucinations still work below 50 and at zero.
// 3. Canvas fallback builds the new hotel188 surface theme and spider sprite.
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const staticDir = path.resolve(process.env.E2E_STATIC_DIR || 'artifacts/v126-dist');
const { server, base } = await startTestServer({ staticDir });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const errors = [];

async function openPage(query = '') {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(30000);
  page.on('pageerror', (error) => errors.push(error.stack || error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.goto(`${base}/${query}`, { waitUntil: 'networkidle' });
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
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.level === index && app.game.controlActive;
  }, level);
}

try {
  const page = await openPage();
  await startDevLevel(page, 20);
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const app = window.__backrooms;
    const game = app.game;
    const room = app.state.session.room;
    const modelTypes = [...(game.voxel?.monsterGroups ?? new Map()).keys()]
      .map((id) => game.monsterMeshes.get(id)?.type)
      .filter(Boolean);
    return {
      level: game.level,
      theme: game.levelInfo?.theme,
      renderer: game.voxel ? 'webgl' : 'canvas',
      mapSize: game.map.size,
      taskType: game.tasks?.[0]?.type,
      puzzleType: game.tasks?.[0]?.puzzle?.type,
      taskLocked: game.tasks?.[0]?.locked,
      spiderCount: room.monsters.filter((monster) => monster.type === 'spider').length,
      windowCount: room.monsters.filter((monster) => monster.type === 'window').length,
      modelTypes: [...new Set(modelTypes)],
      crtCount: room.items.filter((item) => item.type === 'crt').length,
      portalIds: room.map.portals.map((portal) => portal.id),
      exit: { x: room.map.exit.cellX, z: room.map.exit.cellZ },
    };
  });
  assert.equal(info.level, 20);
  assert.equal(info.theme, 'hotel188');
  assert.equal(info.renderer, 'webgl');
  assert.equal(info.mapSize, 45);
  assert.equal(info.taskType, 'tvwall');
  assert.equal(info.puzzleType, 'mastermind');
  assert.equal(info.taskLocked, true, 'the TV wall must start locked until four CRT TVs are collected');
  assert.equal(info.spiderCount, 1);
  assert.equal(info.windowCount, 0, 'the old window-face mechanic must be gone');
  assert.ok(info.modelTypes.includes('spider'), 'the glass-gallery spider should be rendered as a WebGL model');
  assert.equal(info.crtCount, 4);
  assert.ok(info.portalIds.includes('cheat-seam'));
  assert.deepEqual(info.exit, { x: 21, z: 43 });
  await page.screenshot({ path: 'artifacts/v126-level188-hotel.png' });
  console.log('level 188 info', JSON.stringify(info));

  // --- Client-side sanity hallucinations and screen glitch. ---
  await startDevLevel(page, 20);
  await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    player.spawnProtection = 9999;
    const game = app.game;
    if (!game.__originalApplyYou) {
      game.__originalApplyYou = game.applyYou.bind(game);
      game.applyYou = (message) => {
        game.__originalApplyYou(message);
        if (typeof window.__forceSanity === 'number') game.self.sanity = window.__forceSanity;
      };
    }
    window.__forceSanity = 48;
  });
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    const game = app.game;
    return game.self.sanity === 48 && game.phantoms.size > 0 && game.glitchLevel > 0 && game.glitchLevel < 0.99 && document.body.classList.contains('is-glitching');
  }, null, { timeout: 15000 });
  const low = await page.evaluate(() => {
    const app = window.__backrooms;
    const game = app.game;
    return {
      sanity: game.self.sanity,
      phantomCount: game.phantoms.size,
      phantomTypes: [...game.phantoms.values()].map((phantom) => phantom.type),
      glitchLevel: game.glitchLevel,
      bodyClass: document.body.className,
      glitchOpacity: getComputedStyle(document.getElementById('glitch-layer')).opacity,
    };
  });
  assert.ok(low.phantomCount > 0, 'below half sanity should show monster hallucinations');
  assert.equal(low.bodyClass.includes('is-glitching'), true);
  assert.equal(low.bodyClass.includes('is-glitch-zero'), false);
  assert.ok(low.glitchLevel > 0 && low.glitchLevel < 0.99);
  await page.screenshot({ path: 'artifacts/v122-hallucination-glitch.png' });
  console.log('low sanity', JSON.stringify(low));

  await page.evaluate(() => {
    window.__forceSanity = 0;
  });
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    const game = app.game;
    return game.self.sanity === 0 && game.glitchLevel >= 0.99 && game.phantoms.size > 0 && document.body.classList.contains('is-glitch-zero');
  }, null, { timeout: 15000 });
  const samples = [];
  for (let i = 0; i < 6; i += 1) {
    await page.waitForTimeout(320);
    samples.push(await page.evaluate(() => {
      const app = window.__backrooms;
      const game = app.game;
      return { phantoms: game.phantoms.size, glitchLevel: game.glitchLevel, classes: document.body.className, glitchVar: document.documentElement.style.getPropertyValue('--glitch') };
    }));
  }
  for (const sample of samples) {
    assert.ok(sample.phantoms >= 1, 'zero sanity should keep at least one phantom present');
    assert.ok(sample.glitchLevel >= 0.99);
    assert.equal(sample.classes.includes('is-glitch-zero'), true);
  }
  await page.screenshot({ path: 'artifacts/v122-zero-sanity.png' });
  console.log('zero sanity samples', JSON.stringify(samples));
  assert.deepEqual(errors, [], `browser errors: ${errors.join('\n')}`);
  await page.close();

  // --- Canvas fallback builds the new hotel theme and spider sprite. ---
  const canvasPage = await openPage('?renderer=canvas');
  await startDevLevel(canvasPage, 20);
  await canvasPage.waitForTimeout(1100);
  const canvasInfo = await canvasPage.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    return {
      level: app.game.level,
      theme: app.game.levelInfo?.theme,
      renderer: app.game.voxel ? 'webgl' : 'canvas',
      spiders: room.monsters.filter((monster) => monster.type === 'spider').length,
      taskType: room.tasks?.[0]?.type,
      crts: room.items.filter((item) => item.type === 'crt').length,
    };
  });
  assert.equal(canvasInfo.renderer, 'canvas');
  assert.equal(canvasInfo.theme, 'hotel188');
  assert.equal(canvasInfo.spiders, 1);
  assert.equal(canvasInfo.taskType, 'tvwall');
  assert.equal(canvasInfo.crts, 4);
  await canvasPage.screenshot({ path: 'artifacts/v126-level188-canvas.png' });
  assert.deepEqual(errors, [], `browser errors: ${errors.join('\n')}`);
  console.log('canvas level 188', JSON.stringify(canvasInfo));
  console.log('E2E_V126_LEVEL188_OK');
} catch (error) {
  console.error('browser errors:', errors);
  console.error('E2E_V126_LEVEL188_FAILED', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close().catch(() => {});
}
