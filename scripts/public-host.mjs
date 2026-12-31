// Host the game on the public internet from this PC using a Cloudflare quick
// tunnel. Requires `cloudflared` (https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/).
// The URL is temporary and only lives while this process + the game server run.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 8787;
const HEALTH = `http://127.0.0.1:${PORT}/api/health`;

async function isHealthy() {
  try {
    const response = await fetch(HEALTH, { signal: AbortSignal.timeout(1500) });
    return response.ok;
  } catch {
    return false;
  }
}

function findCloudflared() {
  const names = [
    process.env.CLOUDFLARED_PATH,
    path.join(ROOT, '.tools', process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared'),
    'cloudflared',
  ].filter(Boolean);
  for (const name of names) {
    const check = spawnSync(name, ['--version'], { stdio: 'ignore', shell: false });
    if (!check.error && check.status === 0) return name;
  }
  return null;
}

let serverChild = null;
let tunnelChild = null;

function cleanup(signal = 'SIGINT') {
  try {
    tunnelChild?.kill(signal);
  } catch {}
  try {
    serverChild?.kill(signal);
  } catch {}
}
process.on('SIGINT', () => { cleanup(); process.exit(0); });
process.on('SIGTERM', () => { cleanup(); process.exit(0); });

if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) {
  console.error('缺少 dist/：请先运行 npm run build（或 npm ci && npm run build）。');
  process.exit(1);
}
if (!(await isHealthy())) {
  console.log(`[public] 正在启动本地服务器 http://127.0.0.1:${PORT} …`);
  serverChild = spawn(process.execPath, ['server/index.js'], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, PORT: String(PORT) },
  });
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    if (await isHealthy()) {
      ready = true;
      break;
    }
  }
  if (!ready) {
    console.error('[public] 本地服务器没有就绪，请检查端口是否被占用。');
    cleanup();
    process.exit(1);
  }
}

const cloudflared = findCloudflared();
if (!cloudflared) {
  console.error('[public] 没有找到 cloudflared。请先安装 Cloudflare Tunnel 客户端（免费）：');
  console.error('  https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/');
  console.error('  Windows 可下载 cloudflared-windows-amd64.exe 放到 .tools/cloudflared.exe，');
  console.error('  或加到 PATH；也可以改为部署 Dockerfile 到 Render/Railway（见 docs/DEPLOY_PUBLIC.md）。');
  cleanup();
  process.exit(1);
}

console.log('[public] 正在创建 Cloudflare 临时公网隧道（*.trycloudflare.com）…');
tunnelChild = spawn(cloudflared, ['tunnel', '--url', `http://127.0.0.1:${PORT}`, '--no-autoupdate'], {
  cwd: ROOT,
  stdio: ['ignore', 'pipe', 'pipe'],
});

let publicUrl = null;
let buffered = '';
const consume = (chunk) => {
  buffered += chunk.toString('utf8');
  const match = buffered.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
  if (match && !publicUrl) {
    publicUrl = match[0];
    console.log('\n============================================================');
    console.log(`  公网地址：${publicUrl}`);
    console.log('  把上面这个 https:// 地址和房间码发给朋友（异地也能加入）。');
    console.log('  这个地址只在本窗口运行期间有效；关闭窗口/断网即失效。');
    console.log('  也可以把它填进单文件 HTML 主菜单的「联机服务器」。');
    console.log('============================================================\n');
  }
  if (process.env.DEBUG_PUBLIC) process.stderr.write(chunk);
};
tunnelChild.stdout.on('data', consume);
tunnelChild.stderr.on('data', consume);
tunnelChild.on('exit', (code) => {
  if (!publicUrl) console.error(`[public] cloudflared 退出（code ${code}）。请检查网络或是否被防火墙拦截。`);
  cleanup();
  process.exit(code ?? 0);
});
serverChild?.on('exit', (code) => {
  console.error(`[public] 本地服务器退出（code ${code}）。`);
  cleanup();
  process.exit(code ?? 1);
});
