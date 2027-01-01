import { createGameServer } from './app.js';

const port = Number(process.env.PORT) || 8787;
const host = process.env.HOST || '0.0.0.0';
const server = createGameServer({ port, host, persist: true });

server
  .start()
  .then(({ port: actualPort }) => {
    const shownHost = host === '0.0.0.0' ? 'localhost' : host;
    console.log(`[backrooms-echo] 服务已启动: http://${shownHost}:${actualPort}`);
    console.log(`[backrooms-echo] WebSocket: ws://${shownHost}:${actualPort}/ws`);
    console.log('[backrooms-echo] 同一局域网内的玩家可通过本机 IP 加入房间。');
  })
  .catch((error) => {
    console.error('[backrooms-echo] 启动失败:', error);
    process.exit(1);
  });

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[backrooms-echo] 收到 ${signal}，正在关闭服务…`);
  try {
    await server.close();
  } finally {
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
