// v1.21 targeted WebGL regression for the new content:
// 1. Level !'s horde picture no longer swivels with the camera (locked to the
//    corridor direction).
// 2. The Violet Cathedral exists as a real level: new theme, nave/aisle layout,
//    rose window, drifting stars, star-jelly and the new gate controls.
// 3. The four other new chapters load with their themes and entity models
//    (Bone Thief, Party Host, Killjoy, Kitty, Jester).
// 4. Canvas fallback can build the cathedral theme without crashing.
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const staticDir = path.resolve(process.env.E2E_STATIC_DIR || 'artifacts/v121-dist');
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
  await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    if (player) player.spawnProtection = 9999;
  });
}

async function levelInfo(page) {
  return page.evaluate(() => {
    const app = window.__backrooms;
    const game = app.game;
    const models = [...(game.voxel?.monsterGroups ?? new Map()).keys()]
      .map((id) => game.monsterMeshes.get(id)?.type)
      .filter(Boolean);
    return {
      level: game.level,
      theme: game.levelInfo?.theme,
      renderer: game.voxel ? 'webgl' : 'canvas',
      mapSize: game.map?.size,
      taskType: game.tasks?.[0]?.type,
      puzzleType: game.tasks?.[0]?.puzzle?.type,
      modelTypes: [...new Set(models)],
      modelCount: models.length,
      bodyClasses: document.body.className,
    };
  });
}

try {
  // -------------------------------------------------------------------------
  // 1. Level ! billboard orientation must be independent of the camera.
  // -------------------------------------------------------------------------
  const page = await openPage();
  await startDevLevel(page, 7);
  await page.waitForFunction(() => Boolean(window.__backrooms.game.voxel?.hordeGroup), null, { timeout: 15000 });
  const hordeBefore = await page.evaluate(() => {
    const app = window.__backrooms;
    const group = app.game.voxel.hordeGroup;
    return {
      rotationY: group.rotation.y,
      expectedYaw: app.game.map.escapeSpawn.yaw,
      viewYaw: app.game.view.yaw,
      hordeCount: [...app.game.monsterMeshes.values()].filter((monster) => monster.horde).length,
    };
  });
  await page.evaluate(() => {
    const app = window.__backrooms;
    app.game.local.yaw += Math.PI;
    app.game.local.lookX = Math.sin(app.game.local.yaw);
    app.game.local.lookZ = Math.cos(app.game.local.yaw);
    app.game.forceState();
  });
  await page.waitForFunction((previous) => Math.abs(window.__backrooms.game.view.yaw - previous) > 0.2, hordeBefore.viewYaw, { timeout: 10000 });
  const hordeAfter = await page.evaluate(() => {
    const app = window.__backrooms;
    return {
      rotationY: app.game.voxel.hordeGroup.rotation.y,
      viewYaw: app.game.view.yaw,
      localYaw: app.game.local.yaw,
    };
  });
  assert.ok(Math.abs(hordeBefore.rotationY - hordeBefore.expectedYaw) < 0.0001, 'horde faces down the corridor');
  assert.ok(Math.abs(hordeAfter.rotationY - hordeBefore.rotationY) < 0.0001, 'horde must not rotate with the camera');
  assert.ok(Math.abs(hordeAfter.viewYaw - hordeBefore.viewYaw) > 0.2, 'the camera really turned');
  assert.ok(hordeBefore.hordeCount >= 10, 'the Level ! pack is still present');
  await page.screenshot({ path: 'artifacts/v121-levelbang-fixed.png' });
  console.log('level ! horde orientation locked', JSON.stringify({ hordeBefore, hordeAfter }));

  // -------------------------------------------------------------------------
  // 2. Violet Cathedral.
  // -------------------------------------------------------------------------
  await startDevLevel(page, 15);
  await page.waitForTimeout(1200);
  const cathedral = await page.evaluate(() => {
    const app = window.__backrooms;
    const game = app.game;
    const fx = game.voxel?.cathedralFx;
    return {
      theme: game.levelInfo.theme,
      hasRose: Boolean(fx?.rose),
      hasStars: Boolean(fx?.stars),
      hasJelly: Boolean(fx?.jelly),
      domeY: fx?.jelly?.position?.y ?? null,
      mapSize: game.map.size,
      exitCell: [game.map.exit.cellX, game.map.exit.cellZ],
      centerRow: game.map.grid[Math.floor(game.map.size / 2)][Math.floor(game.map.size / 2)],
    };
  });
  assert.equal(cathedral.theme, 'cathedral');
  assert.equal(cathedral.mapSize, 39);
  assert.equal(cathedral.hasRose && cathedral.hasStars && cathedral.hasJelly, true, 'cathedral set dressing is present');
  assert.equal(cathedral.centerRow, 0);
  const cathedralInfo = await levelInfo(page);
  assert.equal(cathedralInfo.renderer, 'webgl');
  assert.ok(cathedralInfo.modelTypes.includes('killjoy'));
  assert.ok(cathedralInfo.modelTypes.includes('kitty'));
  assert.equal(cathedralInfo.taskType, 'rosewindow');
  assert.equal(cathedralInfo.puzzleType, 'simon');
  await page.screenshot({ path: 'artifacts/v121-cathedral.png' });
  // Step into the nave and face the chancel for the hero screenshot (after the
  // level title card has faded). Arches, rose window, star points and the
  // star-jelly should all be in view.
  await page.evaluate(() => {
    const app = window.__backrooms;
    const game = app.game;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const size = room.map.size;
    const cellX = Math.floor(size / 2);
    const cellZ = 22;
    const x = (cellX + 0.5 - size / 2) * 4;
    const z = (cellZ + 0.5 - size / 2) * 4;
    player.x = x;
    player.z = z;
    player.yaw = 0;
    player.lookX = 0;
    player.lookZ = 1;
    game.local.x = x;
    game.local.z = z;
    game.local.yaw = 0;
    game.local.lookX = 0;
    game.local.lookZ = 1;
    game.local.pitch = 0;
    game.forceState();
  });
  await page.waitForTimeout(4700);
  await page.screenshot({ path: 'artifacts/v121-cathedral-nave.png' });
  console.log('violet cathedral', JSON.stringify({ cathedral, cathedralInfo }));

  // -------------------------------------------------------------------------
  // 3. The other four new chapters and their video-roster entities.
  // -------------------------------------------------------------------------
  const chapters = [
    [16, 'ossuary', ['bone_thief'], 'bonelock', 'keypad'],
    [17, 'partyhall', ['party_host', 'jester'], 'eternalcake', 'sliding'],
    [18, 'toyroom', ['kitty'], 'toypairs', 'pairs'],
    [19, 'circus', ['jester', 'killjoy'], 'mirrorframes', 'frames'],
  ];
  for (const [level, theme, expectedModels, taskType, puzzleType] of chapters) {
    await startDevLevel(page, level);
    await page.waitForTimeout(900);
    const info = await levelInfo(page);
    assert.equal(info.level, level);
    assert.equal(info.theme, theme);
    assert.equal(info.taskType, taskType);
    assert.equal(info.puzzleType, puzzleType);
    for (const type of expectedModels) {
      assert.ok(info.modelTypes.includes(type), `${theme} should render a ${type} model`);
    }
    await page.screenshot({ path: `artifacts/v121-${theme}.png` });
    console.log(`chapter ${level} ${theme}`, JSON.stringify(info));
  }
  assert.deepEqual(errors, [], `browser errors: ${errors.join('\n')}`);
  await page.close();

  // -------------------------------------------------------------------------
  // 4. Canvas fallback builds the new cathedral textures without errors.
  // -------------------------------------------------------------------------
  const canvasPage = await openPage('?renderer=canvas');
  await startDevLevel(canvasPage, 15);
  await canvasPage.waitForTimeout(900);
  const canvasInfo = await levelInfo(canvasPage);
  assert.equal(canvasInfo.renderer, 'canvas');
  assert.equal(canvasInfo.theme, 'cathedral');
  await canvasPage.screenshot({ path: 'artifacts/v121-cathedral-canvas.png' });
  assert.deepEqual(errors, [], `browser errors: ${errors.join('\n')}`);
  await canvasPage.close();
  console.log('canvas cathedral', JSON.stringify(canvasInfo));
  console.log('E2E_V121_OK');
} catch (error) {
  console.error('browser errors:', errors);
  console.error('E2E_V121_FAILED', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close().catch(() => {});
}
