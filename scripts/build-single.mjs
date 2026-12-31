// Post-build step: inline the hashed CSS and JS into one self-contained HTML.
// The same HTML is written to dist/index.html (for the server), play.html and
// 后室回声_双击即玩.html (for double-click / offline use from disk).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const inputPath = path.join(dist, 'index.html');
let html = fs.readFileSync(inputPath, 'utf8');

const scriptMatch = html.match(/<script\b[^>]*\bsrc=["']([^"']+\.js)["'][^>]*><\/script>/i);
const linkTagMatch = html.match(/<link\b[^>]*\brel=["']stylesheet["'][^>]*>/i);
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
let css = readAsset(linkHrefMatch[1]);
// Prevent an accidental literal closing tag inside bundled strings from ending
// the inline script/style early. "<\/script" remains equivalent in JavaScript.
js = js.replace(/<\/script/gi, '<\\/script');
css = css.replace(/<\/style/gi, '<\\/style');

// Use function replacers: bundled JavaScript can contain "$&" / "$'" sequences
// which String.replace would otherwise treat as special replacement tokens.
html = html.replace(linkTagMatch[0], () => `<style>\n${css}\n</style>`);
html = html.replace(scriptMatch[0], () => `<script type="module">\n${js}\n</script>`);
html = html.replace(/\s*<!-- DEV_FILE_REDIRECT_START -->[\s\S]*?<!-- DEV_FILE_REDIRECT_END -->\s*/g, () => '\n');

// Only check real top-level references; bundled Three.js contains shader and
// documentation strings that can look like tags but live inside the inline JS.
const withoutInlined = html
  .replace(/<script type="module">[\s\S]*?<\/script>/i, '')
  .replace(/<style>[\s\S]*?<\/style>/i, '');
if (/<script\b[^>]*\bsrc=/i.test(withoutInlined) || /<link\b[^>]*\brel=["']stylesheet["']/i.test(withoutInlined)) {
  throw new Error('External script or stylesheet references remain after inlining.');
}

fs.writeFileSync(inputPath, html);
fs.writeFileSync(path.join(root, 'play.html'), html);
fs.writeFileSync(path.join(root, '后室回声_双击即玩.html'), html);

const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`[build-single] self-contained HTML written (${sizeKb} kB):`);
console.log('  dist/index.html, play.html, 后室回声_双击即玩.html');
console.log('  external JS/CSS references: 0');
