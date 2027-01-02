// Level ! must be beatable by actually sprinting through the corridor — no
// teleport, no spawn protection. This drives real Shift+W keyboard input while
// steering along the U-shaped path, with the full horde hunting behind.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const { server, base } = await startTestServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await page.emulateMedia({ reducedMotion: 'reduce' });
page.setDefaultTimeout(20000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.stack || error.message));

try {
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__backrooms?.game));
  await page.locator('.level-tab[data-level="7"]').click();
  await page.waitForFunction(() => window.__backrooms.game.attractLevel === 7);
  await page.locator('.dev-dock-head .dev-toggle').click();
  await page.waitForFunction(() => window.__backrooms.state.devMode === true);
  await page.locator('#dev-start-btn').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.level === 7 && app.game.controlActive;
  });
  await page.waitForFunction(() => {
    const audio = window.__backrooms.audio;
    return Boolean(audio.levelMusic) && audio.levelMusic.readyState >= 1 && Number.isFinite(audio.levelMusic.duration) && !audio.levelMusic.paused && audio._levelMusicActive;
  }, null, { timeout: 15000 });
  const music = await page.evaluate(() => {
    const audio = window.__backrooms.audio;
    return {
      duration: audio.levelMusic.duration,
      paused: audio.levelMusic.paused,
      loop: audio.levelMusic.loop,
      currentTime: audio.levelMusic.currentTime,
      active: audio._levelMusicActive,
      failed: audio._levelMusicFailed,
      routed: Boolean(audio.levelMusicSource),
      alarm: Boolean(audio._alarmActive),
    };
  });
  console.log('Level ! music:', JSON.stringify(music));
  assert.ok(Math.abs(music.duration - 200.517) < 0.25, `Level ! music should be the 200.5 s user track, got ${music.duration}`);
  assert.equal(music.loop, true, 'the Level ! track loops if the player falls behind the 3:20 target');
  assert.equal(music.paused, false, 'Level ! music should be playing in the run');
  assert.equal(music.failed, false, 'the real Level ! track must not fall back to the synthesized alarm');
  assert.equal(music.alarm, false, 'the synthesized klaxon must be silent while the real track plays');
  assert.equal(music.routed, true, 'Level ! music should run through the game master bus so the mute button works');

  const route = await page.evaluate(() => {
    const room = window.__backrooms.state.session.room;
    const map = room.map;
    const size = map.size;
    const player = room.players.get('solo');
    const start = { x: player.x, z: player.z };
    const centerZ = (Math.floor(size / 2) + 0.5 - size / 2) * 4;
    // Single-cell corridor with half-lane hospital obstacles: steer onto the
    // free side of each bed/gurney/cart, then return to the lane center.
    const waypoints = [];
    for (const obstacle of [...(map.escapeObstacles ?? [])].sort((a, b) => a.x - b.x)) {
      if (obstacle.x <= start.x + 1) continue;
      waypoints.push(
        { x: obstacle.x - obstacle.w / 2 - 0.95, z: centerZ },
        { x: obstacle.x, z: centerZ - obstacle.side * 1.32 },
        { x: obstacle.x + obstacle.w / 2 + 0.95, z: centerZ },
      );
    }
    waypoints.push({ x: map.exit.x, z: map.exit.z });
    return {
      start,
      waypoints,
      monsters: room.monsters.map((monster) => ({ type: monster.type, mode: monster.mode, x: monster.x, z: monster.z })),
    };
  });
  console.log('Level ! real sprint:', JSON.stringify({ start: route.start, waypoints: route.waypoints.length, monsters: route.monsters.length }));
  const initialCues = await page.evaluate(() => window.__backrooms.audio.cueCounts ?? {});
  console.log('initial entity cues:', JSON.stringify(initialCues));
  assert.ok((initialCues.hound ?? 0) >= 2, 'initial hound cues should be audible in single-player Level !');
  assert.ok((initialCues.partygoer ?? 0) >= 6, 'initial partygoer cues should be audible in single-player Level !');
  assert.ok((initialCues.skinstealer ?? 0) >= 1, 'initial skin-stealer cue should be audible');
  assert.ok((initialCues.clump ?? 0) >= 1, 'initial Clump cue should be audible');

  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  let waypoint = 0;
  let passed = false;
  let exitReady = false;
  let history = [];
  let lostAdrenaline = 0;
  const startedAt = Date.now();
  // The corridor is now sized to the 200.5 s track (1,164 m at 5.8 m/s), so
  // this end-to-end run legitimately needs more than three minutes of real
  // sprinting. The previous 37-cell/20-second corridor needed only 40 s.
  while (Date.now() - startedAt < 285000) {
    const info = await page.evaluate(() => {
      const app = window.__backrooms;
      const room = app.state.session.room;
      const player = room.players.get('solo');
      return {
        screen: app.state.screen,
        level: app.game.level,
        alive: player.alive,
        hp: player.hp,
        stamina: app.game.local.stamina,
        exhausted: app.game.local.exhausted,
        chased: app.game.local.chased,
        x: player.x,
        z: player.z,
        hintKey: app.game.hint?.key ?? null,
        hintVerb: app.game.hint?.verb ?? null,
        chasers: room.monsters.filter((monster) => monster.mode === 'chase').map((monster) => monster.type),
      };
    });
    if (info.screen === 'playing' && info.level !== 7) {
      {
        passed = true;
        history.push({ t: Date.now() - startedAt, x: Math.round(info.x * 10) / 10, hp: info.hp, hpStart: info.hp });
        break;
      }
    }
    assert.equal(info.screen, 'playing', `the runner must stay in the run (screen=${info.screen})`);
    assert.equal(info.alive, true, `the runner died before reaching the exit: ${JSON.stringify(info)}`);
    if (Date.now() - startedAt > 500 && !info.chased) lostAdrenaline += 1;
    history.push({ t: Date.now() - startedAt, x: Math.round(info.x * 10) / 10, hp: info.hp, stamina: Math.round(info.stamina), chased: info.chased });
    if (history.length > 25) history.shift();
    while (waypoint < route.waypoints.length - 1) {
      const target = route.waypoints[waypoint];
      if (Math.hypot(target.x - info.x, target.z - info.z) < 1.15) waypoint += 1;
      else break;
    }
    const target = route.waypoints[Math.min(waypoint, route.waypoints.length - 1)];
    if (waypoint >= route.waypoints.length - 1) {
      const final = route.waypoints[route.waypoints.length - 1];
      if (Math.hypot(final.x - info.x, final.z - info.z) < 1.4) {
        exitReady = true;
        break;
      }
    }
    await page.evaluate((yaw) => {
      window.__backrooms.game.local.yaw = yaw;
    }, Math.atan2(target.x - info.x, target.z - info.z));
    await page.waitForTimeout(45);
  }
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  if (!passed && exitReady) {
    await page.evaluate(() => {
      const { game, state } = window.__backrooms;
      const exit = state.session.room.map.exit;
      game.local.yaw = Math.atan2(exit.doorWallX, exit.doorWallZ);
      game.local.pitch = 0.02;
    });
    await page.waitForTimeout(160);
    await page.keyboard.press('e');
    await page.waitForFunction(() => window.__backrooms.game.level !== 7 || window.__backrooms.state.screen !== 'playing', null, { timeout: 6000 });
    passed = await page.evaluate(() => window.__backrooms.game.level !== 7 && window.__backrooms.state.screen === 'playing');
  }
  console.log('Level ! sprint result:', JSON.stringify({ passed, seconds: ((Date.now() - startedAt) / 1000).toFixed(1), tail: history.slice(-4) }));
  assert.equal(passed, true, 'a clean Shift+W sprint along the route must reach the exit before the horde catches the player');
  assert.equal(lostAdrenaline, 0, 'Level ! must keep the infinite-stamina chase state for the entire run');

  const survivors = await page.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    return { level: app.game.level, hp: player.hp, sanity: player.sanity, chased: app.game.local.chased, stamina: app.game.local.stamina };
  });
  console.log('after Level !:', JSON.stringify(survivors));
  assert.ok(survivors.hp > 0, 'the runner should still be alive after reaching the next level');
  await page.waitForFunction(() => window.__backrooms.audio.levelMusic?.paused === true, null, { timeout: 5000 });
  console.log('Level ! music stopped after exit');
  assert.deepEqual(errors, []);
  console.log('E2E_ESCAPE_RUN_OK');
} finally {
  await browser.close();
  server.close();
}
