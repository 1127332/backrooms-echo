// v1.18 regressions:
// 1. Level ! draws ONE all-entity horde picture (no ghost sprite, no separate
//    horde models) and the pack stays in chase mode and follows the runner.
// 2. The red-X room Smilers never give up after the door is opened.
// 3. Restarting Level ! restores the side-door geometry (including the door
//    opened in the previous attempt) and removes the old Smiler nest.
// 4. Restarting a level restores a looted container (closed, item back) and it
//    can be looted again.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';

const { server, base } = await startTestServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const errors = [];

async function openPage() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(20000);
  page.on('pageerror', (error) => errors.push(error.stack || error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__backrooms?.game));
  return page;
}

async function startDevLevel(page, level) {
  await page.locator(`.level-tab[data-level="${level}"]`).click();
  await page.waitForFunction((index) => window.__backrooms.game.attractLevel === index, level);
  await page.locator('.dev-dock-head .dev-toggle').click();
  await page.waitForFunction(() => window.__backrooms.state.devMode === true);
  await page.locator('#dev-start-btn').click();
  await page.waitForFunction((index) => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.level === index && app.game.controlActive;
  }, level);
}

async function startSolo(page) {
  await page.locator('#solo-btn').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing' && app.game.controlActive;
  });
}

async function protectPlayer(page) {
  await page.evaluate(() => {
    const room = window.__backrooms.state.session.room;
    const player = room.players.get('solo');
    if (player) player.spawnProtection = 9999;
  });
}

// Move the player's authoritative position at the real sprint speed along the
// same obstacle-aware route the full sprint E2E uses. This fast-forwards a
// Level ! chase without needing three minutes of keyboard input; the complete
// real-keyboard run remains covered by scripts/e2e-escape-run.mjs.
async function driveEscapeRunner(page, seconds) {
  return page.evaluate(async (duration) => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    const player = room.players.get('solo');
    const map = room.map;
    const size = map.size;
    const center = Math.floor(size / 2);
    const centerZ = (center + 0.5 - size / 2) * 4;
    const startX = player.x;
    const waypoints = [];
    for (const obstacle of [...(map.escapeObstacles ?? [])].sort((a, b) => a.x - b.x)) {
      if (obstacle.x <= startX + 1) continue;
      waypoints.push(
        { x: obstacle.x - obstacle.w / 2 - 0.95, z: centerZ },
        { x: obstacle.x, z: centerZ - obstacle.side * 1.32 },
        { x: obstacle.x + obstacle.w / 2 + 0.95, z: centerZ },
      );
    }
    waypoints.push({ x: map.exit.x, z: centerZ });
    let x = player.x;
    let z = player.z;
    let waypoint = 0;
    while (waypoint < waypoints.length - 1 && waypoints[waypoint].x < x + 0.5) waypoint += 1;
    return await new Promise((resolve) => {
      let last = performance.now();
      let remaining = duration;
      const timer = setInterval(() => {
        const now = performance.now();
        const dt = Math.min((now - last) / 1000, 0.12);
        last = now;
        let step = 5.8 * dt;
        while (step > 0) {
          const target = waypoints[Math.min(waypoint, waypoints.length - 1)];
          const dx = target.x - x;
          const dz = target.z - z;
          const distance = Math.hypot(dx, dz);
          if (waypoint < waypoints.length - 1 && distance < 0.35) {
            waypoint += 1;
            continue;
          }
          if (distance < 0.005) break;
          const move = Math.min(step, distance);
          x += (dx / distance) * move;
          z += (dz / distance) * move;
          step -= move;
        }
        const target = waypoints[Math.min(waypoint, waypoints.length - 1)];
        const yaw = Math.atan2(target.x - x, target.z - z);
        player.x = x;
        player.z = z;
        player.yaw = yaw;
        player.lookX = Math.sin(yaw);
        player.lookZ = Math.cos(yaw);
        game.local.x = x;
        game.local.z = z;
        game.local.yaw = yaw;
        game.forceState?.();
        remaining -= dt;
        if (remaining <= 0) {
          clearInterval(timer);
          resolve({ x, z, waypoint });
        }
      }, 30);
    });
  }, seconds);
}

async function teleportToSideDoor(page) {
  return page.evaluate(() => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    const player = room.players.get('solo');
    const marked = room.map.sideDoors.find((door) => door.marked);
    const x = marked.x;
    const z = marked.z - marked.wallZ * 3.9;
    player.spawnProtection = 9999;
    player.x = x;
    player.z = z;
    game.local.x = x;
    game.local.z = z;
    game.local.yaw = Math.atan2(marked.wallX, marked.wallZ);
    game.local.pitch = 0;
    game.forceState?.();
    return { id: marked.id, x, z };
  });
}

async function waitForRestart(page) {
  await page.waitForFunction(
    () => {
      const app = window.__backrooms;
      const room = app.state.session?.room;
      return Boolean(room) && room.elapsed < 0.8 && app.game.mode === 'playing' && app.game.controlActive;
    },
    null,
    { timeout: 8000 },
  );
  await page.waitForTimeout(700);
}

const pageA = await openPage();
try {
  // -----------------------------------------------------------------------
  // 1. The Level ! horde picture
  // -----------------------------------------------------------------------
  await startDevLevel(pageA, 7);
  await protectPlayer(pageA);
  await pageA.waitForTimeout(500);
  const visualAtStart = await pageA.evaluate(() => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    const monsters = [...game.monsterMeshes.values()];
    const group = game.voxel?.world?.getObjectByName('level-bang-horde') ?? null;
    const plane = group?.userData?.plane ?? null;
    return {
      monsterCount: monsters.length,
      hordeCount: monsters.filter((monster) => monster.horde).length,
      runChasers: room.monsters.filter((monster) => monster.runChaser).length,
      hordeModes: room.monsters.filter((monster) => monster.horde).map((monster) => monster.mode),
      hordeGroups: game.voxel?.world?.children.filter((child) => child.name === 'level-bang-horde').length ?? 0,
      individualMonsterGroups: game.voxel?.monsterGroups.size ?? -1,
      plane: plane ? {
        width: plane.geometry.parameters.width,
        height: plane.geometry.parameters.height,
        textureWidth: plane.material.map?.image?.width,
        textureHeight: plane.material.map?.image?.height,
      } : null,
      rendererMode: game.rendererMode,
    };
  });
  console.log('Level ! horde visual:', JSON.stringify(visualAtStart));
  assert.equal(visualAtStart.rendererMode, 'webgl');
  assert.equal(visualAtStart.monsterCount, 11);
  assert.equal(visualAtStart.hordeCount, 10, 'the opening Level ! horde must be ten monsters');
  assert.equal(visualAtStart.runChasers, 10);
  assert.ok(visualAtStart.hordeModes.every((mode) => mode === 'chase'));
  assert.equal(visualAtStart.hordeGroups, 1, 'exactly ONE all-entity horde picture must exist');
  assert.equal(visualAtStart.individualMonsterGroups, 1, 'only the map Smiler keeps an individual model');
  assert.equal(visualAtStart.plane.textureWidth, 512, 'the horde picture must be the new 512px roster image');
  assert.equal(visualAtStart.plane.textureHeight, 320);
  assert.ok(visualAtStart.plane.width > 3.7, 'the horde picture must span the corridor');

  await driveEscapeRunner(pageA, 9);
  const chase = await pageA.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const horde = room.monsters.filter((monster) => monster.horde);
    const gaps = horde.map((monster) => Math.hypot(monster.x - player.x, monster.z - player.z));
    return {
      modes: horde.map((monster) => monster.mode),
      nearest: Math.min(...gaps),
      farthest: Math.max(...gaps),
      alive: player.alive,
      hp: player.hp,
      x: player.x,
    };
  });
  console.log('Level ! horde after 9 s sprint:', JSON.stringify(chase));
  assert.ok(chase.modes.every((mode) => mode === 'chase'), 'the horde must still be chasing');
  assert.ok(chase.nearest < 8.5, `the horde must close in behind the runner, nearest gap ${chase.nearest.toFixed(2)} m`);
  assert.ok(chase.farthest < 9, `the whole pack must keep up, farthest gap ${chase.farthest.toFixed(2)} m`);
  assert.equal(chase.alive, true);

  // Freeze the simulation for a clean look back at the pack.
  await pageA.evaluate(() => {
    const session = window.__backrooms.state.session;
    window.__savedPump = session.pump;
    window.__savedFlush = session.flush;
    session.pump = () => {};
    session.flush = () => {};
    const { game } = window.__backrooms;
    game.local.yaw = -Math.PI / 2;
    game.local.pitch = 0.03;
    document.getElementById('level-intro')?.classList.remove('is-visible');
    document.getElementById('toasts')?.replaceChildren();
  });
  await pageA.waitForTimeout(250);
  await pageA.screenshot({ path: 'artifacts/v118-horde-chase.png' });
  console.log('screenshot artifacts/v118-horde-chase.png');
} finally {
  await pageA.close();
}

// -------------------------------------------------------------------------
// 2 + 3. Red-X Smilers keep chasing; restart restores side doors
// -------------------------------------------------------------------------
const pageB = await openPage();
try {
  await startDevLevel(pageB, 7);
  await protectPlayer(pageB);
  await teleportToSideDoor(pageB);
  await pageB.waitForTimeout(250);
  const doorsBefore = await pageB.evaluate(() => ({
    groups: window.__backrooms.game.voxel.world.children.filter((child) => child.name === 'side-door').length,
    markedClosed: !window.__backrooms.state.session.room.map.sideDoors.find((door) => door.marked).opened,
  }));
  assert.equal(doorsBefore.groups, 8, 'all eight side doors should be modelled at first');
  assert.equal(doorsBefore.markedClosed, true);
  await pageB.keyboard.press('e');
  await pageB.waitForFunction(() => {
    const room = window.__backrooms.state.session.room;
    return room.map.sideDoors.find((door) => door.marked).opened === true;
  });
  await pageB.waitForTimeout(400);
  const opened = await pageB.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const traps = room.monsters.filter((monster) => monster.id.startsWith('trap-'));
    return {
      traps: traps.length,
      allRunChasers: traps.every((monster) => monster.runChaser === true),
      allSmilers: traps.every((monster) => monster.type === 'smiler'),
      modes: traps.map((monster) => monster.mode),
      doorGroups: app.game.voxel.world.children.filter((child) => child.name === 'side-door').length,
    };
  });
  console.log('red-X nest opened:', JSON.stringify(opened));
  assert.equal(opened.traps, 6);
  assert.equal(opened.allSmilers, true);
  assert.equal(opened.allRunChasers, true, 'every red-X Smiler must be a relentless runner');
  assert.ok(opened.modes.every((mode) => mode === 'chase'), 'the nest wakes immediately');
  assert.equal(opened.doorGroups, 7, 'the opened door visual is replaced after the world rebuild');

  await driveEscapeRunner(pageB, 8);
  const smilersRunning = await pageB.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const traps = room.monsters.filter((monster) => monster.id.startsWith('trap-'));
    const gaps = traps.map((monster) => Math.hypot(monster.x - player.x, monster.z - player.z));
    return {
      modes: traps.map((monster) => monster.mode),
      idle: traps.filter((monster) => monster.mode === 'idle').length,
      nearest: Math.min(...gaps),
      farthest: Math.max(...gaps),
      hp: player.hp,
      alive: player.alive,
      x: player.x,
    };
  });
  console.log('red-X Smilers after 8 s sprint:', JSON.stringify(smilersRunning));
  assert.equal(smilersRunning.idle, 0, 'no Smiler may give up after the red-X door opens');
  assert.ok(smilersRunning.modes.every((mode) => mode === 'chase'));
  assert.ok(smilersRunning.nearest < 7.5, `the Smiler nest must keep up, nearest gap ${smilersRunning.nearest.toFixed(2)} m`);

  // Stand still: they must close right in instead of stopping outside the room.
  await pageB.waitForTimeout(3000);
  const smilersClose = await pageB.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const player = room.players.get('solo');
    const traps = room.monsters.filter((monster) => monster.id.startsWith('trap-'));
    const gaps = traps.map((monster) => Math.hypot(monster.x - player.x, monster.z - player.z));
    return {
      modes: traps.map((monster) => monster.mode),
      nearest: Math.min(...gaps),
      alive: player.alive,
      hp: player.hp,
    };
  });
  console.log('red-X Smilers after standing still:', JSON.stringify(smilersClose));
  assert.ok(smilersClose.modes.every((mode) => mode === 'chase'));
  assert.ok(smilersClose.nearest <= 2.2, `the Smilers must close to attack range, got ${smilersClose.nearest.toFixed(2)} m`);

  // Restart the SAME level. The old buggy renderer reused its world: the door
  // opened above stayed missing and the containers stayed looted.
  await pageB.evaluate(() => window.__backrooms.state.session.send({ t: 'restartLevel' }));
  await waitForRestart(pageB);
  const restarted = await pageB.evaluate(() => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const groups = app.game.voxel.world.children.filter((child) => child.name === 'side-door');
    const marked = room.map.sideDoors.find((door) => door.marked);
    return {
      level: app.game.level,
      sideDoors: app.game.sideDoors.length,
      doorGroups: groups.length,
      markedGroup: groups.some((group) => group.userData.doorId === marked.id),
      allClosed: app.game.sideDoors.every((door) => !door.opened),
      trapCount: room.monsters.filter((monster) => monster.id.startsWith('trap-')).length,
      monsterGroups: app.game.voxel.monsterGroups.size,
      hordeGroup: app.game.voxel.world.getObjectByName('level-bang-horde') ? 1 : 0,
      itemsAllFresh: room.items.every((item) => !item.taken && (!item.container || !item.container.opened)),
    };
  });
  console.log('Level ! restart:', JSON.stringify(restarted));
  assert.equal(restarted.level, 7);
  assert.equal(restarted.sideDoors, 8);
  assert.equal(restarted.doorGroups, 8, 'restarting must restore all eight side-door models');
  assert.equal(restarted.markedGroup, true, 'the previously opened red-X door must be modelled again');
  assert.equal(restarted.allClosed, true);
  assert.equal(restarted.trapCount, 0, 'the old Smiler nest must not survive a restart');
  assert.equal(restarted.monsterGroups, 1);
  assert.equal(restarted.hordeGroup, 1);
  assert.equal(restarted.itemsAllFresh, true);

  // The restored red-X door can be opened again and spawns a fresh nest.
  await teleportToSideDoor(pageB);
  await pageB.waitForTimeout(200);
  await pageB.keyboard.press('e');
  await pageB.waitForFunction(() => window.__backrooms.state.session.room.monsters.filter((monster) => monster.id.startsWith('trap-')).length === 6);
  await pageB.waitForTimeout(400);
  const reopened = await pageB.evaluate(() => ({
    traps: window.__backrooms.state.session.room.monsters.filter((monster) => monster.id.startsWith('trap-')).length,
    doorGroups: window.__backrooms.game.voxel.world.children.filter((child) => child.name === 'side-door').length,
  }));
  console.log('red-X door reopened after restart:', JSON.stringify(reopened));
  assert.equal(reopened.traps, 6);
  assert.equal(reopened.doorGroups, 7);
} finally {
  await pageB.close();
}

// -------------------------------------------------------------------------
// 4. Container reset on restart (Level 0)
// -------------------------------------------------------------------------
const pageC = await openPage();
try {
  await startSolo(pageC);
  const container = await pageC.evaluate(() => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    const player = room.players.get('solo');
    room.monsters = [];
    player.spawnProtection = 9999;
    const item = room.items.find((entry) => entry.container);
    if (!item) throw new Error('no container item in Level 0');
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
    let spot = null;
    for (const distance of [1.7, 1.3, 0.9]) {
      for (const [ox, oz] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
        if (walkable(item.x + ox * distance, item.z + oz * distance)) {
          spot = { x: item.x + ox * distance, z: item.z + oz * distance };
          break;
        }
      }
      if (spot) break;
    }
    if (!spot) throw new Error('no walkable spot by the container');
    player.x = spot.x;
    player.z = spot.z;
    game.local.x = spot.x;
    game.local.z = spot.z;
    game.local.yaw = Math.atan2(item.x - spot.x, item.z - spot.z);
    game.local.pitch = -0.2;
    game.forceState?.();
    return { id: item.id, style: item.container.style, x: item.x, z: item.z };
  });
  await pageC.waitForFunction((id) => {
    const game = window.__backrooms.game;
    return game.getHudState().hint && Math.hypot(game.local.x - game.items.find((item) => item.id === id)?.x, game.local.z - game.items.find((item) => item.id === id)?.z) < 2.7;
  }, container.id);
  await pageC.waitForTimeout(300);
  await pageC.keyboard.press('e');
  await pageC.waitForFunction((id) => window.__backrooms.state.session.room.items.find((item) => item.id === id)?.taken === true, container.id);
  await pageC.waitForTimeout(500);
  const looted = await pageC.evaluate((id) => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const item = room.items.find((entry) => entry.id === id);
    const group = app.game.voxel.itemGroups.get(id);
    window.__containerGroupBefore = group;
    return {
      taken: item.taken,
      opened: item.container.opened,
      groupOpen: group?.userData.open,
      itemVisible: group?.userData.itemModel?.visible,
      groupCount: app.game.voxel.itemGroups.size,
      roomContainers: room.items.filter((entry) => entry.container).length,
    };
  }, container.id);
  console.log('container looted before restart:', JSON.stringify(looted));
  assert.equal(looted.taken, true);
  assert.equal(looted.opened, true);
  assert.ok(looted.groupOpen > 0.9, 'the looted container should be open');
  assert.equal(looted.itemVisible, false);

  await pageC.evaluate(() => window.__backrooms.state.session.send({ t: 'restartLevel' }));
  await waitForRestart(pageC);
  const reset = await pageC.evaluate((id) => {
    const app = window.__backrooms;
    const room = app.state.session.room;
    const item = room.items.find((entry) => entry.id === id);
    const clientItem = app.game.items.find((entry) => entry.id === id);
    const group = app.game.voxel.itemGroups.get(id);
    return {
      roomTaken: item.taken,
      roomOpened: item.container.opened,
      clientTaken: clientItem?.taken,
      clientOpened: clientItem?.container?.opened,
      groupExists: Boolean(group),
      groupOpen: group?.userData.open,
      itemVisible: group?.userData.itemModel?.visible,
      groupRebuilt: group !== window.__containerGroupBefore,
      groupCount: app.game.voxel.itemGroups.size,
      roomContainers: room.items.filter((entry) => entry.container).length,
      worldLevelKey: app.game.voxel.levelKey,
    };
  }, container.id);
  console.log('container after restart:', JSON.stringify(reset));
  assert.equal(reset.roomTaken, false);
  assert.equal(reset.roomOpened, false);
  assert.equal(reset.clientTaken, false);
  assert.equal(reset.clientOpened, false);
  assert.equal(reset.groupExists, true);
  assert.equal(reset.groupRebuilt, true, 'the container mesh must be rebuilt, not reused from the old world');
  assert.ok(reset.groupOpen < 0.05, 'the restored container must be closed again');
  assert.equal(reset.itemVisible, false);
  assert.equal(reset.groupCount, reset.roomContainers);

  // And it can be looted again in the new attempt.
  await pageC.evaluate(({ x, z }) => {
    const { game, state } = window.__backrooms;
    const room = state.session.room;
    const player = room.players.get('solo');
    const map = room.map;
    const size = map.size;
    const walkable = (px, pz) => {
      const r = 0.42;
      for (const [qx, qz] of [[px - r, pz - r], [px + r, pz - r], [px - r, pz + r], [px + r, pz + r]]) {
        const gx = Math.floor(qx / 4 + size / 2);
        const gz = Math.floor(qz / 4 + size / 2);
        if (map.grid[gz]?.[gx] !== 0) return false;
      }
      return true;
    };
    let spot = null;
    for (const distance of [1.7, 1.3, 0.9]) {
      for (const [ox, oz] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
        if (walkable(x + ox * distance, z + oz * distance)) {
          spot = { x: x + ox * distance, z: z + oz * distance };
          break;
        }
      }
      if (spot) break;
    }
    if (!spot) throw new Error('no walkable spot by the container after restart');
    player.spawnProtection = 9999;
    player.x = spot.x;
    player.z = spot.z;
    game.local.x = spot.x;
    game.local.z = spot.z;
    game.local.yaw = Math.atan2(x - spot.x, z - spot.z);
    game.local.pitch = -0.2;
    game.forceState?.();
  }, container);
  await pageC.waitForTimeout(300);
  await pageC.keyboard.press('e');
  await pageC.waitForFunction((id) => window.__backrooms.state.session.room.items.find((item) => item.id === id)?.taken === true, container.id);
  console.log('container can be looted again after restart');
} finally {
  await pageC.close();
}

assert.deepEqual(errors, [], `Browser errors:\n${errors.join('\n')}`);
console.log('E2E_V118_OK');
await browser.close();
server.close();
