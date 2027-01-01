import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { MAX_PARTY } from '../shared/config.js';
import { randomSeed } from '../shared/mapgen.js';
import { Room, createRoomCode } from '../shared/room.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_STATIC_DIR = path.resolve(__dirname, '..', 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

function sendJson(ws, message) {
  if (ws?.readyState !== WebSocket.OPEN) return;
  // If a client cannot keep up, drop the next periodic snapshot instead of
  // queueing a backlog that would add seconds of latency. Control messages
  // and events are always delivered.
  if (message?.t === 'snap' && ws.bufferedAmount > 96 * 1024) return;
  try {
    ws.send(JSON.stringify(message));
  } catch {
    // A closed or back-pressured socket is cleaned up by the heartbeat.
  }
}

function sendHttpJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(body);
}

export function createGameServer({
  port = Number(process.env.PORT) || 8787,
  host = process.env.HOST || '0.0.0.0',
  staticDir = DEFAULT_STATIC_DIR,
} = {}) {
  const rooms = new Map();
  let nextClientId = 1;

  function leaveRoom(ws) {
    const entry = ws.roomEntry;
    if (!entry) return;
    ws.roomEntry = null;
    entry.clients.delete(ws.id);
    entry.room.removePlayer(ws.id);
    if (!entry.room.players.size || entry.room.phase === 'closed') {
      rooms.delete(entry.room.code);
    }
  }

  function enterRoom(ws, name, requestedCode = null) {
    leaveRoom(ws);
    let entry;
    if (requestedCode) {
      const code = String(requestedCode).trim().toUpperCase();
      entry = rooms.get(code);
      if (!entry) {
        sendJson(ws, { t: 'error', code: 'ROOM_NOT_FOUND', message: '没有找到这个房间，请检查房间码' });
        return;
      }
      if (entry.room.phase !== 'lobby') {
        sendJson(ws, { t: 'error', code: 'ROOM_IN_PROGRESS', message: '这间房已经开始探索，暂时无法加入' });
        return;
      }
      if (entry.clients.size >= MAX_PARTY) {
        sendJson(ws, { t: 'error', code: 'ROOM_FULL', message: `房间已满（最多 ${MAX_PARTY} 人）` });
        return;
      }
    } else {
      const existingCodes = new Set(rooms.keys());
      const code = createRoomCode(existingCodes);
      const clients = new Map();
      entry = { room: null, clients };
      entry.room = new Room({
        seed: randomSeed(),
        code,
        transport: {
          send(targetId, message) {
            if (targetId === null) {
              for (const client of clients.values()) sendJson(client, message);
            } else {
              sendJson(clients.get(targetId), message);
            }
          },
        },
      });
      rooms.set(code, entry);
    }

    ws.roomEntry = entry;
    entry.clients.set(ws.id, ws);
    sendJson(ws, { t: 'welcome', id: ws.id, code: entry.room.code });
    const player = entry.room.addPlayer(ws.id, name);
    if (!player) {
      entry.clients.delete(ws.id);
      ws.roomEntry = null;
      sendJson(ws, { t: 'error', code: 'JOIN_FAILED', message: '无法加入房间，请稍后再试' });
    }
  }

  async function handleHttp(req, res) {
    const url = new URL(req.url || '/', 'http://localhost');
    if (url.pathname === '/api/health') {
      let connected = 0;
      for (const entry of rooms.values()) connected += entry.clients.size;
      sendHttpJson(res, 200, {
        ok: true,
        name: 'backrooms-echo',
        rooms: rooms.size,
        players: connected,
        uptimeSeconds: Math.round(process.uptime()),
      });
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendHttpJson(res, 405, { ok: false, message: 'Method not allowed' });
      return;
    }
    if (!fs.existsSync(staticDir)) {
      const body = 'Backrooms Echo server is running. Frontend dist/ is not built yet: run "npm run build" or use "npm run dev".';
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      sendHttpJson(res, 400, { ok: false, message: 'Bad request' });
      return;
    }
    if (pathname === '/') pathname = '/index.html';
    let filePath = path.resolve(staticDir, `.${pathname}`);
    const rootPrefix = path.resolve(staticDir) + path.sep;
    if (filePath !== path.resolve(staticDir, 'index.html') && !filePath.startsWith(rootPrefix)) {
      sendHttpJson(res, 403, { ok: false, message: 'Forbidden' });
      return;
    }
    try {
      let stat = await fs.promises.stat(filePath);
      if (stat.isDirectory()) {
        filePath = path.join(filePath, 'index.html');
        stat = await fs.promises.stat(filePath);
      }
      const ext = path.extname(filePath).toLowerCase();
      const isAsset = pathname.startsWith('/assets/');
      const headers = {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
        'Accept-Ranges': 'bytes',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'same-origin',
      };
      // v1.17: the Level ! MP3 is a real media asset. Audio elements issue
      // Range requests for seeking/looping; support single byte ranges and
      // send the proper MIME type instead of octet-stream.
      const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
      if (rangeHeader) {
        const range = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
        let start = 0;
        let end = stat.size - 1;
        let valid = Boolean(range) && stat.size > 0;
        if (valid) {
          if (range[1] === '' && range[2] !== '') {
            const suffixLength = Number(range[2]);
            start = Math.max(0, stat.size - suffixLength);
          } else {
            start = Number(range[1]);
            if (range[2] !== '') end = Math.min(stat.size - 1, Number(range[2]));
          }
          valid = Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < stat.size;
        }
        if (!valid) {
          res.writeHead(416, { ...headers, 'Content-Range': `bytes */${stat.size}`, 'Content-Length': 0 });
          res.end();
          return;
        }
        res.writeHead(206, {
          ...headers,
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Content-Length': end - start + 1,
        });
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
      res.writeHead(200, { ...headers, 'Content-Length': stat.size });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath).pipe(res);
    } catch (error) {
      if (error.code === 'ENOENT' && !path.extname(pathname)) {
        const fallback = path.join(staticDir, 'index.html');
        if (fs.existsSync(fallback)) {
          const body = await fs.promises.readFile(fallback);
          res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Length': body.length,
            'Cache-Control': 'no-cache',
          });
          res.end(req.method === 'HEAD' ? undefined : body);
          return;
        }
      }
      sendHttpJson(res, 404, { ok: false, message: 'Not found' });
    }
  }

  const httpServer = http.createServer((req, res) => {
    handleHttp(req, res).catch((error) => {
      console.error('[http] request failed:', error);
      if (!res.headersSent) sendHttpJson(res, 500, { ok: false, message: 'Internal server error' });
      else res.end();
    });
  });
  const wss = new WebSocketServer({ server: httpServer, path: '/ws', maxPayload: 64 * 1024 });

  wss.on('connection', (ws) => {
    ws.id = `p${nextClientId++}`;
    ws.isAlive = true;
    ws.roomEntry = null;
    ws.on('pong', () => {
      ws.isAlive = true;
    });
    ws.on('message', (buffer, isBinary) => {
      if (isBinary) {
        sendJson(ws, { t: 'error', code: 'BAD_MESSAGE', message: '不支持二进制消息' });
        return;
      }
      let message;
      try {
        message = JSON.parse(buffer.toString('utf8'));
      } catch {
        sendJson(ws, { t: 'error', code: 'BAD_JSON', message: '消息格式错误' });
        return;
      }
      if (!message || typeof message !== 'object') return;
      try {
        if (message.t === 'ping') {
          sendJson(ws, { t: 'pong', at: message.at ?? Date.now() });
          return;
        }
        if (message.t === 'create') {
          enterRoom(ws, message.name, null);
          return;
        }
        if (message.t === 'join') {
          enterRoom(ws, message.name, message.code);
          return;
        }
        if (message.t === 'leave') {
          leaveRoom(ws);
          sendJson(ws, { t: 'left' });
          return;
        }
        if (!ws.roomEntry) {
          sendJson(ws, { t: 'error', code: 'NOT_IN_ROOM', message: '请先创建或加入一个房间' });
          return;
        }
        ws.roomEntry.room.handle(ws.id, message);
      } catch (error) {
        console.error('[ws] message handler failed:', error);
        sendJson(ws, { t: 'error', code: 'INTERNAL', message: '房间处理消息时出错' });
      }
    });
    ws.on('close', () => {
      leaveRoom(ws);
    });
    ws.on('error', () => {
      leaveRoom(ws);
    });
  });

  let lastTickAt = performance.now();
  const tickTimer = setInterval(() => {
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0.001, (now - lastTickAt) / 1000));
    lastTickAt = now;
    for (const entry of rooms.values()) {
      if (entry.room.phase === 'playing' || entry.room.phase === 'lobby') {
        try {
          entry.room.update(dt);
        } catch (error) {
          console.error(`[room ${entry.room.code}] simulation failed:`, error);
        }
      }
    }
  }, 50);

  const heartbeatTimer = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      try {
        ws.ping();
      } catch {
        ws.terminate();
      }
    }
  }, 30000);

  function start() {
    return new Promise((resolve, reject) => {
      httpServer.once('error', reject);
      httpServer.listen(port, host, () => {
        httpServer.off('error', reject);
        const address = httpServer.address();
        resolve({ port: address.port, host: address.address });
      });
    });
  }

  async function close() {
    clearInterval(tickTimer);
    clearInterval(heartbeatTimer);
    for (const ws of wss.clients) {
      try {
        ws.terminate();
      } catch {
        // ignore
      }
    }
    await new Promise((resolve) => wss.close(() => resolve()));
    await new Promise((resolve) => httpServer.close(() => resolve()));
    rooms.clear();
  }

  return { httpServer, wss, rooms, start, close, port };
}
