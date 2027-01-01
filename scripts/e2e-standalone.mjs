import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const standalonePath = path.join(root, '后室回声_双击即玩.html');
const playPath = path.join(root, 'play.html');
const sourceIndexPath = path.join(root, 'index.html');
const distIndexPath = path.join(root, 'dist', 'index.html');

for (const file of [standalonePath, playPath, distIndexPath]) {
  assert.ok(fs.existsSync(file), `Missing built file: ${file}. Run npm run build first.`);
}
const standaloneHtml = fs.readFileSync(standalonePath, 'utf8');
const distHtml = fs.readFileSync(distIndexPath, 'utf8');
assert.equal(/<script\b[^>]*\bsrc=/i.test(standaloneHtml), false, 'standalone HTML must not load external scripts');
assert.equal(/<link\b[^>]*\brel=["']stylesheet["']/i.test(standaloneHtml), false, 'standalone HTML must not load external stylesheets');
assert.ok(standaloneHtml.includes('<style>') && standaloneHtml.includes('<script type="module">'));
assert.ok(standaloneHtml.includes('data:audio/mpeg;base64,'), 'offline HTML must embed the Level ! MP3');
assert.equal(standaloneHtml.includes('DEV_FILE_REDIRECT_START'), false);
assert.equal(fs.readFileSync(playPath, 'utf8'), standaloneHtml, 'play.html should match the standalone build');
// v1.17: the web build keeps the 8 MB track external so the landing page
// stays ~1 MB; only entering Level ! fetches the cached MP3 asset.
assert.notEqual(distHtml, standaloneHtml, 'web and offline builds must differ in how the Level ! MP3 is supplied');
assert.equal(/<script\b[^>]*\bsrc=/i.test(distHtml), false, 'web HTML must still inline its script');
assert.equal(/<link\b[^>]*\brel=["']stylesheet["']/i.test(distHtml), false, 'web HTML must still inline its stylesheet');
const lazyAudio = distHtml.match(/(?:\.\/)?assets\/level-bang-[A-Za-z0-9_-]+\.mp3/);
assert.ok(lazyAudio, 'web HTML should reference the emitted Level ! MP3 asset lazily');
const audioAssetPath = path.join(path.dirname(distIndexPath), lazyAudio[0].replace(/^\.\//, ''));
assert.ok(fs.existsSync(audioAssetPath), 'the emitted Level ! MP3 asset must exist next to dist/index.html');
assert.equal(fs.readFileSync(audioAssetPath).length, 8022779, 'the emitted MP3 must be the full 8,022,779-byte user track');
assert.ok(fs.readFileSync(sourceIndexPath, 'utf8').includes('DEV_FILE_REDIRECT_START'), 'source index keeps the file:// redirect for development');
console.log(`build check: web HTML ${(Buffer.byteLength(distHtml, 'utf8') / 1024).toFixed(1)} kB + lazy ${lazyAudio[0]} (${fs.statSync(audioAssetPath).size} bytes); offline HTML ${(Buffer.byteLength(standaloneHtml, 'utf8') / 1024).toFixed(1)} kB with embedded audio`);

// Prefer the user's actual default browser (Edge on this machine), then Chrome.
const browserCandidates = [
  process.env.EDGE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].filter(Boolean);
const executablePath = browserCandidates.find((candidate) => fs.existsSync(candidate));
assert.ok(executablePath, 'No Edge or Chrome executable was found');

const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const page = await context.newPage();
await page.emulateMedia({ reducedMotion: 'reduce' });
page.setDefaultTimeout(20000);
const errors = [];
const externalRequests = [];
page.on('pageerror', (error) => errors.push(error.stack || error.message));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});
page.on('request', (request) => {
  const url = request.url();
  if (!url.startsWith('file:') && !url.startsWith('data:') && !url.startsWith('blob:')) externalRequests.push(url);
});

const fileUrl = (file) => pathToFileURL(file).href;

try {
  console.log('browser:', executablePath);
  // Simulate no network and no server: the single HTML file must be entirely self-sufficient.
  await context.setOffline(true);

  await page.goto(fileUrl(standalonePath), { waitUntil: 'load' });
  await page.waitForFunction(() => Boolean(window.__backrooms) && window.__backrooms.state.screen === 'landing');
  await page.waitForTimeout(700);
  const boot = await page.evaluate(() => {
    const bodyStyle = getComputedStyle(document.body);
    return {
      title: document.title,
      styleSheets: document.styleSheets.length,
      externalScripts: document.querySelectorAll('script[src]').length,
      externalStyles: document.querySelectorAll('link[rel="stylesheet"]').length,
      backgroundColor: bodyStyle.backgroundColor,
      overflow: bodyStyle.overflow,
      landingActive: document.getElementById('landing').classList.contains('is-active'),
      renderErrorOpen: document.getElementById('render-error').classList.contains('is-open'),
      hasApp: Boolean(window.__backrooms),
      quality: window.__backrooms.game.quality,
      W: window.__backrooms.game.W,
      H: window.__backrooms.game.H,
      dpr: window.devicePixelRatio,
    };
  });
  console.log('offline standalone boot:', JSON.stringify(boot));
  assert.equal(boot.hasApp, true);
  assert.ok(boot.styleSheets > 0, 'inline CSS must be applied');
  assert.equal(boot.externalScripts, 0);
  assert.equal(boot.externalStyles, 0);
  assert.equal(boot.backgroundColor, 'rgb(9, 11, 9)');
  assert.equal(boot.overflow, 'hidden');
  assert.equal(boot.landingActive, true);
  assert.equal(boot.renderErrorOpen, false);
  assert.deepEqual(externalRequests, [], 'standalone file must make no network requests before multiplayer is used');

  // Start single-player from the double-click HTML in offline mode.
  await page.locator('#solo-btn').click();
  await page.waitForFunction(() => {
    const app = window.__backrooms;
    return app.state.screen === 'playing' && app.game.mode === 'playing';
  });
  // Pointer lock usually succeeds from a trusted click under file://; if a policy
  // blocks it, the in-game card offers the same gesture again.
  if (!(await page.evaluate(() => window.__backrooms.game.controlActive))) {
    await page.locator('#resume-btn').click();
  }
  await page.waitForFunction(() => window.__backrooms.game.controlActive === true);
  await page.waitForTimeout(2700);
  await page.screenshot({ path: 'artifacts/standalone-offline.png' });

  const before = await page.evaluate(() => ({
    x: window.__backrooms.game.local.x,
    z: window.__backrooms.game.local.z,
    level: window.__backrooms.game.level,
    audio: window.__backrooms.audio.available,
  }));
  await page.keyboard.down('w');
  await page.waitForTimeout(850);
  await page.keyboard.up('w');
  const after = await page.evaluate(() => ({
    x: window.__backrooms.game.local.x,
    z: window.__backrooms.game.local.z,
    flash: window.__backrooms.game.self.wantFlash,
  }));
  const moved = Math.hypot(after.x - before.x, after.z - before.z);
  console.log('offline standalone movement:', moved.toFixed(2), 'm');
  assert.equal(before.level, 0);
  assert.ok(moved > 0.5, 'W must move the player in the standalone offline build');
  await page.keyboard.press('f');
  await page.waitForFunction(() => window.__backrooms.game.self.wantFlash === true);
  console.log('offline standalone gameplay works (move + flashlight)');

  // The source entry index.html, when double-clicked, redirects to play.html.
  const redirectPage = await context.newPage();
  redirectPage.setDefaultTimeout(20000);
  redirectPage.on('pageerror', (error) => errors.push(`redirect: ${error.stack || error.message}`));
  await redirectPage.goto(fileUrl(sourceIndexPath), { waitUntil: 'load' });
  await redirectPage.waitForURL('**/play.html', { timeout: 8000 });
  await redirectPage.waitForFunction(() => Boolean(window.__backrooms) && window.__backrooms.state.screen === 'landing');
  const redirectInfo = await redirectPage.evaluate(() => ({
    url: location.href,
    styled: document.styleSheets.length > 0,
    landingActive: document.getElementById('landing').classList.contains('is-active'),
  }));
  console.log('source index.html file:// redirect:', JSON.stringify(redirectInfo));
  assert.ok(redirectInfo.url.endsWith('/play.html'));
  assert.equal(redirectInfo.styled, true);
  assert.equal(redirectInfo.landingActive, true);

  assert.deepEqual(errors, [], `Browser errors:\n${errors.join('\n')}`);
  assert.deepEqual(externalRequests, [], `Unexpected network requests: ${externalRequests.join(', ')}`);
  console.log('E2E_STANDALONE_OK');
} catch (error) {
  console.error('E2E_STANDALONE_FAILED', error);
  console.error('errors', errors);
  await page.screenshot({ path: 'artifacts/e2e-standalone-failure.png' }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
