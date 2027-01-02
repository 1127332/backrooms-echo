import { chromium } from 'playwright-core';
import { startTestServer } from './test-server.mjs';
const { server, base } = await startTestServer();
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__backrooms?.state.screen === 'landing');
await page.locator('.level-tab[data-level="13"]').click();
await page.locator('.dev-dock-head .dev-toggle').click();
await page.waitForFunction(() => window.__backrooms.state.devMode === true);
await page.locator('#dev-start-btn').click();
await page.waitForFunction(() => {
  const a = window.__backrooms;
  return a.state.screen === 'playing' && a.game.level === 13 && a.game.controlActive;
});
await page.evaluate(() => { document.getElementById('level-intro')?.classList.remove('is-visible'); document.querySelectorAll('#toasts > *').forEach(n=>n.remove()); });
for (const wait of [600, 1500, 3000]) {
  await page.waitForTimeout(wait);
  const info = await page.evaluate(async () => {
    const app = window.__backrooms; const g = app.game;
    const frame = () => new Promise(r => requestAnimationFrame(r));
    const start = performance.now(); let frames = 0;
    while (performance.now() - start < 1500) { await frame(); frames += 1; }
    const info = g.voxel.renderer.info;
    let meshes = 0, lights = 0, pointLights = 0;
    g.voxel.world?.traverse(o => { if (o.isMesh) meshes += 1; if (o.isLight) { lights += 1; if (o.isPointLight) pointLights += 1; } });
    return {
      fps: +(frames / ((performance.now() - start) / 1000)).toFixed(1),
      calls: info.render.calls, tris: info.render.triangles,
      quality: g.quality, W: g.W, H: g.H, meshes, lights, pointLights,
      visibleLights: g.voxel.lights.filter(l => l.visible).length,
      paused: app.state.paused, controlActive: g.controlActive,
      playerPos: { x: g.local.x, z: g.local.z }, flash: g.self?.flash,
      geometry: info.memory.geometries, textures: info.memory.textures,
    };
  });
  console.log('wait', wait, JSON.stringify(info));
}
await page.evaluate(() => window.__backrooms.game.setQuality('low'));
await page.waitForTimeout(500);
console.log('low', await page.evaluate(async () => {
  const g = window.__backrooms.game; let frames = 0; const s = performance.now();
  await new Promise(resolve => { const step = (now) => { frames += 1; if (now - s >= 1500) resolve(); else requestAnimationFrame(step); }; requestAnimationFrame(step); });
  return { fps: +(frames / ((performance.now() - s) / 1000)).toFixed(1), quality: g.quality, W: g.W, H: g.H, calls: g.voxel.renderer.info.render.calls };
}));
await browser.close(); server.close();
