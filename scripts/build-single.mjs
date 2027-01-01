// Post-build step:
//   1. dist/index.html (served by the web server) keeps CSS + module JS inline,
//      but references the emitted Level ! MP3 as an external, lazily loaded and
//      cacheable asset. The landing page and every non-Level-! level stay small.
//   2. play.html / 后室回声_双击即玩.html are fully self-contained offline
//      copies: the emitted MP3 is replaced with a data URL inside the JS.
// Previously all three files embedded the 8 MB track, which made the public
// page ~11.6 MB and took ~27 s to first load over the Funnel. The web HTML is
// back to ~1.1 MB; only players entering Level ! fetch the MP3.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const inputPath = path.join(dist, 'index.html');
const sourceHtml = fs.readFileSync(inputPath, 'utf8');

const scriptMatch = sourceHtml.match(/<script\b[^>]*\bsrc=["']([^"']+\.js)["'][^>]*><\/script>/i);
const linkTagMatch = sourceHtml.match(/<link\b[^>]*\brel=["']stylesheet["'][^>]*>/i);
const linkHrefMatch = linkTagMatch?.[0].match(/\bhref=["']([^"']+\.css)["']/i);
if (!scriptMatch?.[1] || !linkTagMatch || !linkHrefMatch?.[1]) {
  throw new Error('Vite output did not contain the expected hashed JS and CSS references.');
}

function readAsset(href) {
  const relative = href.replace(/^https?:\/\/[^/]+/i, '').replace(/^\.?\//, '');
  const assetPath = path.join(dist, relative);
  if (!assetPath.startsWith(dist + path.sep)) throw new Error(`Asset escapes dist: ${href}`);
  return fs.readFileSync(assetPath, 'utf8');
}

let js = readAsset(scriptMatch[1]);
const css = readAsset(linkHrefMatch[1]);
// Prevent an accidental literal closing tag inside bundled strings from ending
// the inline script/style early. "<\/script" remains equivalent in JavaScript.
js = js.replace(/<\/script/gi, '<\\/script');
const safeCss = css.replace(/<\/style/gi, '<\\/style');

// Vite emits the MP3 as `new URL("level-bang-<hash>.mp3", import.meta.url)`.
// After inlining the JS into HTML, import.meta.url is the HTML location, so:
//   - the web copy must point at ./assets/<file> relative to dist/index.html;
//   - the offline copy replaces the quoted filename with a data URL.
const assetsDir = path.join(dist, 'assets');
const mp3Files = fs.readdirSync(assetsDir).filter((name) => /\.mp3$/i.test(name)).sort();
if (mp3Files.length === 0) throw new Error('Vite did not emit the Level ! MP3 asset.');

let webJs = js;
let offlineJs = js;
function replaceQuoted(source, name, replacement) {
  let result = source;
  let count = 0;
  for (const quote of ['"', "'"]) {
    const token = `${quote}${name}${quote}`;
    const parts = result.split(token);
    if (parts.length > 1) {
      count += parts.length - 1;
      result = parts.join(`${quote}${replacement}${quote}`);
    }
  }
  return { result, count };
}

for (const name of mp3Files) {
  const assetPath = path.join(assetsDir, name);
  const dataUrl = `data:audio/mpeg;base64,${fs.readFileSync(assetPath).toString('base64')}`;
  const web = replaceQuoted(webJs, name, `./assets/${name}`);
  if (!web.count) throw new Error(`Could not find the emitted MP3 reference for ${name} in the JS bundle.`);
  webJs = web.result;
  const offline = replaceQuoted(offlineJs, name, dataUrl);
  if (!offline.count) throw new Error(`Could not inline the MP3 reference for ${name} in the offline JS bundle.`);
  offlineJs = offline.result;
}

function renderHtml(jsText) {
  let html = sourceHtml.replace(linkTagMatch[0], () => `<style>\n${safeCss}\n</style>`);
  html = html.replace(scriptMatch[0], () => `<script type="module">\n${jsText}\n</script>`);
  html = html.replace(/\s*<!-- DEV_FILE_REDIRECT_START -->[\s\S]*?<!-- DEV_FILE_REDIRECT_END -->\s*/g, () => '\n');
  // Only check real top-level references; bundled Three.js contains shader and
  // documentation strings that can look like tags but live inside inline JS.
  const withoutInlined = html
    .replace(/<script type="module">[\s\S]*?<\/script>/i, '')
    .replace(/<style>[\s\S]*?<\/style>/i, '');
  if (/<script\b[^>]*\bsrc=/i.test(withoutInlined) || /<link\b[^>]*\brel=["']stylesheet["']/i.test(withoutInlined)) {
    throw new Error('External script or stylesheet references remain after inlining.');
  }
  return html;
}

const webHtml = renderHtml(webJs);
const offlineHtml = renderHtml(offlineJs);
fs.writeFileSync(inputPath, webHtml);
fs.writeFileSync(path.join(root, 'play.html'), offlineHtml);
fs.writeFileSync(path.join(root, '后室回声_双击即玩.html'), offlineHtml);

const webKb = (Buffer.byteLength(webHtml, 'utf8') / 1024).toFixed(1);
const offlineKb = (Buffer.byteLength(offlineHtml, 'utf8') / 1024).toFixed(1);
console.log(`[build-single] web build (external lazy MP3): ${webKb} kB -> dist/index.html`);
console.log(`[build-single] offline single-file (MP3 embedded): ${offlineKb} kB -> play.html, 后室回声_双击即玩.html`);
console.log(`[build-single] emitted MP3 asset(s): ${mp3Files.join(', ')}`);
console.log('  external JS/CSS references: 0');
