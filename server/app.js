import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { MAX_PARTY } from '../shared/config.js';
import { randomSeed } from '../shared/mapgen.js';
import { Room, createRoomCode } from '../shared/room.js';
import { isRoomSave, remapPlayerId, restoreRoom, serializeRoom } from '../shared/room-save.js';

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

function sendText(ws, text, type) {
  if (ws?.readyState !== WebSocket.OPEN) return;
  if (type === 'snap' && ws.bufferedAmount > 96 * 1024) return;
  try {
    ws.send(text);
  } catch {
    // Closed/back-pressured sockets are cleaned up by the heartbeat.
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
  persist = false,
  saveDir = path.resolve(__dirname, '..', 'saves'),
  autosaveMs = 2000,
} = {}) {
  const rooms = new Map();
  let nextClientId = 1;
  // A per-process prefix keeps new connection ids from colliding with player
  // ids inside a room that was saved before a server restart.
  const instanceTag = Math.random().toString(36).slice(2, 8);
  const saveRoot = path.resolve(saveDir);
  const SAVE_EVENTS = new Set(['pickup', 'containerOpen', 'task', 'doorOpen', 'sideDoorOpened', 'slide', 'floorFall', 'failed']);
  const MAX_SAVE_FILES = 200;

  function cleanPlayerKey(value) {
    const text = typeof value === 'string' ? value.trim() : '';
    return /^[A-Za-z0-9_-]{8,80}$/.test(text) ? text : '';
  }

  function saveEntry(entry) {
    if (!persist || !entry?.room) return;
    const room = entry.room;
    if (room.phase !== 'playing' && room.phase !== 'failed') {
      removeSave(room.code);
      return;
    }
    try {
      fs.mkdirSync(saveRoot, { recursive: true });
      const record = serializeRoom(room, { reservedPlayers: [...entry.reservedPlayers.values()] });
      const target = path.join(saveRoot, `${room.code}.json`);
      const tmp = `${target}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(record), 'utf8');
      fs.renameSync(tmp, target);
      entry.lastSavedAt = Date.now();
    } catch (error) {
      console.error(`[save] failed to persist room ${room.code}:`, error.message);
    }
  }

  function removeSave(code) {
    if (!persist || !code) return;
    try {
      fs.rmSync(path.join(saveRoot, `${code}.json`), { force: true });
    } catch {
      // Saving is best-effort; a failed delete must never break the game loop.
    }
  }

  function loadSavedRooms() {
    if (!persist) return;
    let files;
    try {
      fs.mkdirSync(saveRoot, { recursive: true });
      files = fs.readdirSync(saveRoot).filter((name) => name.endsWith('.json'));
      if (files.length > MAX_SAVE_FILES) {
        const ranked = files
          .map((file) => ({ file, mtime: fs.statSync(path.join(saveRoot, file)).mtimeMs }))
          .sort((a, b) => b.mtime - a.mtime);
        for (const item of ranked.slice(MAX_SAVE_FILES)) {
          try {
            fs.rmSync(path.join(saveRoot, item.file), { force: true });
          } catch {
            // best-effort retention
          }
        }
        files = ranked.slice(0, MAX_SAVE_FILES).map((item) => item.file);
      }
    } catch (error) {
      console.error('[save] could not read the save folder:', error.message);
      return;
    }
    for (const file of files) {
      try {
        const filePath = path.join(saveRoot, file);
        const record = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        if (!isRoomSave(record)) continue;
        if (record.room.phase !== 'playing' && record.room.phase !== 'failed') continue;
        const code = String(record.room.code || '').toUpperCase();
        if (!/^[A-Z0-9]{4}$/.test(code) || rooms.has(code)) continue;
        const entry = { room: null, clients: new Map(), reservedPlayers: new Map(), lastSavedAt: 0 };
        entry.room = restoreRoom(record, makeTransport(entry));
        entry.lastSavedAt = Number(record.savedAt) || fs.statSync(filePath).mtimeMs || 0;
        for (const player of [...entry.room.players.values()]) {
          if (player?.resumeKey) {
            player.savedLevel = entry.room.level;
            entry.reservedPlayers.set(player.resumeKey, player);
          }
        }
        for (const player of record.reservedPlayers ?? []) {
          if (player?.resumeKey && !entry.reservedPlayers.has(player.resumeKey)) {
            if (player.savedLevel === undefined) player.savedLevel = entry.room.level;
            entry.reservedPlayers.set(player.resumeKey, player);
          }
        }
        // A loaded room has no live connections. Everyone is a resume slot
        // until that browser joins with the matching playerKey.
        entry.room.players.clear();
        entry.room.hostId = null;
        rooms.set(code, entry);
      } catch (error) {
        console.error(`[save] could not load ${file}:`, error.message);
      }
    }
  }

  function makeTransport(entry) {
    return {
      send(targetId, message) {
        if (targetId === null) {
          // Broadcast objects (20 Hz snapshots especially) are serialised once
          // and reused for every client instead of JSON.stringify per guest.
          const text = JSON.stringify(message);
          for (const client of entry.clients.values()) sendText(client, text, message?.t);
        } else {
          sendJson(entry.clients.get(targetId), message);
        }
        if (!persist || !entry.room) return;
        if (message.t === 'level' || (message.t === 'event' && SAVE_EVENTS.has(message.kind))) {
          saveEntry(entry);
        } else if (message.t === 'event' && message.kind === 'won') {
          removeSave(entry.room.code);
        }
      },
    };
  }

  function findResumePlayer(entry, key) {
    if (!key) return null;
    for (const player of entry.room.players.values()) {
      if (player.resumeKey === key) return { player, live: true };
    }
    const player = entry.reservedPlayers.get(key);
    return player ? { player, live: false } : null;
  }

  function saveEntryPlayers(entry, key) {
    const players = new Map();
    for (const player of entry.room.players.values()) {
      players.set(player.resumeKey || `live:${player.id}`, player);
    }
    for (const [slotKey, player] of entry.reservedPlayers) {
      if (!players.has(slotKey)) players.set(slotKey, player);
    }
    return [...players.values()].map((player) => ({
      name: player.name,
      color: player.color,
      alive: Boolean(player.alive),
      self: player.resumeKey === key,
    }));
  }

  function accessibleSaves(playerKey) {
    const key = cleanPlayerKey(playerKey);
    if (!key) return [];
    const saves = [];
    for (const entry of rooms.values()) {
      const room = entry.room;
      if (!room || (room.phase !== 'playing' && room.phase !== 'failed')) continue;
      if (!findResumePlayer(entry, key)) continue;
      saves.push({
        code: room.code,
        level: room.level,
        phase: room.phase,
        savedAt: entry.lastSavedAt || 0,
        active: entry.clients.size > 0,
        players: saveEntryPlayers(entry, key),
      });
    }
    return saves.sort((a, b) => b.savedAt - a.savedAt);
  }

  function resumeIntoRoom(ws, entry, match, key) {
    const room = entry.room;
    const slot = match.player;
    // A refreshed tab may briefly overlap its old socket. The new connection
    // takes over the seat; the old socket is closed without detaching it.
    if (match.live) {
      const oldWs = entry.clients.get(slot.id);
      if (oldWs) {
        sendJson(oldWs, { t: 'sessionReplaced', message: '这个存档已在另一个页面继续；本页面已断开。' });
        entry.clients.delete(oldWs.id);
        oldWs.roomEntry = null;
        try {
          oldWs.close(4001, 'replaced');
        } catch {
          // ignore
        }
      }
    }
    entry.reservedPlayers.delete(key);
    ws.roomEntry = entry;
    entry.clients.set(ws.id, ws);
    const oldId = slot.id;
    room.players.delete(oldId);
    remapPlayerId(room, oldId, ws.id);
    slot.id = ws.id;
    slot.resumeKey = key;
    slot.moving = false;
    slot.sprinting = false;
    slot.crouching = false;
    slot.wantFlash = false;
    slot.flash = false;
    // v1.22: never resume a stale LEVEL 188 back-turned timer from a previous
    // level / connection; window monsters are identified by per-level ids.
    slot.windowWatch = {};
    // If the party advanced to another level while this player was away,
    // bring them in the same way a level transition treats a present player:
    // alive, full vitals, at the new level start, inventory kept. Restoring
    // their old coordinates would put them inside the new map's geometry.
    if (room.phase === 'playing' && slot.savedLevel !== undefined && slot.savedLevel !== room.level) {
      const start = room.map.start;
      slot.x = start.x;
      slot.z = start.z;
      slot.yaw = start.yaw;
      slot.pitch = 0;
      slot.lookX = Math.sin(start.yaw);
      slot.lookZ = Math.cos(start.yaw);
      slot.hp = 100;
      slot.sanity = 100;
      slot.battery = 100;
      slot.alive = true;
      slot.spawnProtection = 2.2;
      slot._threat = false;
      slot.hallucinationTimer = 7;
      slot.phaseCooldown = 0;
    }
    slot.savedLevel = room.level;
    room.players.set(ws.id, slot);
    if (!room.hostId) room.hostId = ws.id;
    sendJson(ws, { t: 'welcome', id: ws.id, code: room.code, resumed: true });
    room._broadcastRoom();
    // Only the returning client gets the level snapshot; the other players
    // are already in this room and must not be reset.
    sendJson(ws, { t: 'level', ...room._buildLevelMessage() });
    room._sendSnapshots();
    if (room.phase === 'failed') {
      sendJson(ws, { t: 'event', kind: 'failed', level: room.level, autoRestartIn: room.restartTimer });
    } else if (!slot.alive) {
      // Re-entering as a spectator must not replay the original kill cam.
      sendJson(ws, {
        t: 'event',
        kind: 'death',
        targetId: ws.id,
        playerName: slot.name,
        cause: 'resumed',
        resumed: true,
        othersAlive: [...room.players.values()].some((entry) => entry.id !== ws.id && entry.alive),
      });
    }
    sendJson(ws, { t: 'toast', text: '已恢复上次保存的进度', tone: 'good' });
    saveEntry(entry);
  }

  function leaveRoom(ws) {
    const entry = ws.roomEntry;
    if (!entry) return;
    ws.roomEntry = null;
    entry.clients.delete(ws.id);
    const room = entry.room;
    if (!room) return;
    const player = room.players.get(ws.id);
    if (!player) {
      if (!entry.clients.size && ['lobby', 'won', 'closed'].includes(room.phase)) {
        rooms.delete(room.code);
        removeSave(room.code);
      }
      return;
    }
    const keepForResume = persist && (room.phase === 'playing' || room.phase === 'failed');
    if (keepForResume) {
      // The room stays alive without this player. Their full state becomes a
      // resume slot so the same browser can rejoin later (even after reboot).
      const saved = room.detachPlayer(ws.id);
      if (saved?.resumeKey) {
        saved.savedLevel = room.level;
        entry.reservedPlayers.set(saved.resumeKey, saved);
      }
      saveEntry(entry);
      if (!entry.clients.size && !entry.reservedPlayers.size) {
        rooms.delete(room.code);
        removeSave(room.code);
      }
      return;
    }
    room.removePlayer(ws.id);
    if (!entry.clients.size) {
      if (!room.players.size || room.phase === 'closed' || room.phase === 'lobby' || room.phase === 'won') {
        rooms.delete(room.code);
        removeSave(room.code);
      }
    }
  }

  function enterRoom(ws, name, requestedCode = null, playerKey = '') {
    leaveRoom(ws);
    const key = cleanPlayerKey(playerKey) || `anon-${ws.id}`;
    let entry;
    if (requestedCode) {
      const code = String(requestedCode).trim().toUpperCase();
      entry = rooms.get(code);
      if (!entry) {
        sendJson(ws, { t: 'error', code: 'ROOM_NOT_FOUND', message: '没有找到这个房间，请检查房间码' });
        return;
      }
      if (entry.room.phase !== 'lobby') {
        const match = persist ? findResumePlayer(entry, key) : null;
        if (!match) {
          sendJson(ws, { t: 'error', code: 'ROOM_IN_PROGRESS', message: '这间房已经开始探索，暂时无法加入' });
          return;
        }
        resumeIntoRoom(ws, entry, match, key);
        return;
      }
      if (entry.clients.size >= MAX_PARTY) {
        sendJson(ws, { t: 'error', code: 'ROOM_FULL', message: `房间已满（最多 ${MAX_PARTY} 人）` });
        return;
      }
    } else {
      const existingCodes = new Set(rooms.keys());
      const code = createRoomCode(existingCodes);
      entry = { room: null, clients: new Map(), reservedPlayers: new Map(), lastSavedAt: 0 };
      entry.room = new Room({ seed: randomSeed(), code, transport: makeTransport(entry) });
      rooms.set(code, entry);
    }

    ws.roomEntry = entry;
    entry.clients.set(ws.id, ws);
    sendJson(ws, { t: 'welcome', id: ws.id, code: entry.room.code });
    const player = entry.room.addPlayer(ws.id, name, key);
    if (!player) {
      entry.clients.delete(ws.id);
      ws.roomEntry = null;
      sendJson(ws, { t: 'error', code: 'JOIN_FAILED', message: '无法加入房间，请稍后再试' });
    }
  }

  loadSavedRooms();
  let autoSaveTimer = null;
  if (persist) {
    autoSaveTimer = setInterval(() => {
      for (const entry of rooms.values()) {
        if (!entry.clients.size) continue;
        saveEntry(entry);
      }
    }, Math.max(250, autosaveMs));
    autoSaveTimer.unref?.();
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
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: 64 * 1024,
    // Snapshots are repetitive JSON (4–6 KB raw) and are sent 20 times a
    // second to every player. Guest links (especially Tailscale Funnel over
    // WAN/DERP) paid for that full payload while the host on loopback did not.
    // Per-message deflate at low CPU level cuts snapshots to roughly 25–30%;
    // tiny control packets stay uncompressed via the threshold.
    perMessageDeflate: {
      threshold: 512,
      zlibDeflateOptions: { level: 1 },
      zlibInflateOptions: { chunkSize: 4096 },
      serverNoContextTakeover: true,
      clientNoContextTakeover: true,
    },
  });

  wss.on('connection', (ws) => {
    ws.id = `p${instanceTag}_${nextClientId++}`;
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
          enterRoom(ws, message.name, null, message.playerKey);
          return;
        }
        if (message.t === 'join') {
          enterRoom(ws, message.name, message.code, message.playerKey);
          return;
        }
        if (message.t === 'leave') {
          leaveRoom(ws);
          sendJson(ws, { t: 'left' });
          return;
        }
        if (message.t === 'listSaves') {
          sendJson(ws, { t: 'saves', saves: accessibleSaves(message.playerKey) });
          return;
        }
        if (message.t === 'deleteSave') {
          const key = cleanPlayerKey(message.playerKey);
          const code = String(message.code || '').trim().toUpperCase();
          const entry = rooms.get(code);
          if (!key || !entry || !entry.room || !['playing', 'failed'].includes(entry.room.phase) || !findResumePlayer(entry, key)) {
            sendJson(ws, { t: 'error', code: 'SAVE_NOT_FOUND', message: '没有找到这个存档' });
            return;
          }
          if (entry.clients.size > 0) {
            sendJson(ws, { t: 'error', code: 'SAVE_IN_USE', message: '这个房间正在游玩，暂时不能删除存档' });
            return;
          }
          rooms.delete(code);
          removeSave(code);
          sendJson(ws, { t: 'saves', saves: accessibleSaves(key), deleted: code });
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
      // Saved rooms with nobody connected are paused; their state must not
      // advance while the players are away.
      if (!entry.clients.size) continue;
      if (entry.room.phase === 'playing' || entry.room.phase === 'failed' || entry.room.phase === 'lobby') {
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
    if (autoSaveTimer) {
      clearInterval(autoSaveTimer);
      autoSaveTimer = null;
    }
    if (persist) {
      for (const entry of rooms.values()) saveEntry(entry);
    }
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
