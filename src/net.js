import { Room } from '../shared/room.js';
import { randomSeed } from '../shared/mapgen.js';
import { restoreRoom } from '../shared/room-save.js';

/**
 * Single-player session. It runs the exact same authoritative Room simulation
 * in the browser, so there is no network requirement and no port forwarding.
 */
export class LocalSession {
  constructor(name, onMessage, options = {}) {
    this.selfId = 'solo';
    this.onMessage = onMessage;
    this.closed = false;
    this.flushing = false;
    this.queue = [];
    const transport = {
      send: (target, message) => {
        if (!this.closed) this.queue.push([target, message]);
      },
    };
    if (options.savedRoom) {
      this.room = restoreRoom(options.savedRoom, transport);
      if (!this.room.players.has(this.selfId)) throw new Error('solo save has no solo player');
      // Rebuild the client view from the saved live state without resetting
      // the room. This is the same level payload a fresh transition uses.
      this.room._send(this.selfId, { t: 'level', ...this.room._buildLevelMessage() });
      this.room._sendSnapshots();
      if (this.room.phase === 'failed') {
        this.queue.push([null, {
          t: 'event',
          kind: 'failed',
          level: this.room.level,
          autoRestartIn: this.room.restartTimer,
        }]);
      }
    } else {
      this.room = new Room({ seed: randomSeed(), code: 'SOLO', transport });
      this.room.addPlayer(this.selfId, name);
      this.room.start(this.selfId, options.startLevel ?? 0);
    }
  }

  send(message) {
    if (this.closed) return;
    this.room.handle(this.selfId, message);
  }

  pump(dt) {
    if (this.closed) return;
    // The room's failed phase still owns the automatic restart countdown
    // (2.4 s). Skipping update there froze solo failures forever and also
    // blocked the red room's death-to-Lobby return.
    // Consume a slow render frame in short simulation slices so the solo room
    // does not run in slow motion when the browser drops below ~16 fps.
    if (this.room.phase === 'playing' || this.room.phase === 'failed') {
      let remaining = Math.max(0, dt);
      let steps = 0;
      while (remaining > 0.00001 && steps < 4) {
        const step = Math.min(remaining, 0.12);
        this.room.update(step);
        remaining -= step;
        steps += 1;
      }
    }
    this.flush();
  }

  flush() {
    if (this.closed || this.flushing) return;
    this.flushing = true;
    let guard = 0;
    while (this.queue.length && guard < 400) {
      guard += 1;
      const [target, message] = this.queue.shift();
      if (target === null || target === this.selfId) {
        this.onMessage(message);
      }
      if (this.closed) break;
    }
    this.flushing = false;
  }

  close() {
    this.closed = true;
    this.queue = [];
    this.room.phase = 'closed';
  }
}

export const SERVER_STORAGE_KEY = 'backrooms.publicServerUrl.v1';
export const PLAYER_KEY_STORAGE_KEY = 'backrooms.playerKey.v1';
const FALLBACK_PLAYER_KEY = `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** A stable browser-local identity. The server stores it only to let this
 *  browser reclaim its own seat when an online room is resumed. */
export function getOrCreatePlayerKey() {
  try {
    const stored = window.localStorage.getItem(PLAYER_KEY_STORAGE_KEY);
    if (stored && /^[A-Za-z0-9_-]{8,80}$/.test(stored)) return stored;
    const generated = (globalThis.crypto?.randomUUID?.() ?? FALLBACK_PLAYER_KEY).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
    window.localStorage.setItem(PLAYER_KEY_STORAGE_KEY, generated);
    return generated;
  } catch {
    return FALLBACK_PLAYER_KEY;
  }
}

/** Accept a public base URL (https://game.example.com), a full ws(s) URL, or
 *  host:port; normalize to the /ws endpoint used by server/app.js. */
export function normalizeServerUrl(value) {
  let text = String(value ?? '').trim();
  if (!text) return '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = `https://${text}`;
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new Error('服务器地址格式不正确');
  }
  if (!['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol)) throw new Error('只支持 http(s):// 或 ws(s):// 地址');
  if (url.protocol === 'https:') url.protocol = 'wss:';
  else if (url.protocol === 'http:') url.protocol = 'ws:';
  const path = url.pathname.replace(/\/+$/, '');
  url.pathname = path === '' ? '/ws' : /\/ws$/i.test(path) ? path : `${path}/ws`;
  url.search = '';
  url.hash = '';
  return url.toString();
}

export function getStoredServerUrl() {
  try {
    const saved = window.localStorage.getItem(SERVER_STORAGE_KEY);
    return saved ? normalizeServerUrl(saved) : '';
  } catch {
    return '';
  }
}

/** Save (or clear, with an empty value) the public server endpoint. Returns
 *  the normalized ws(s) URL, or '' when returning to the default. */
export function saveServerUrl(value) {
  const normalized = normalizeServerUrl(value);
  try {
    if (normalized) window.localStorage.setItem(SERVER_STORAGE_KEY, normalized);
    else window.localStorage.removeItem(SERVER_STORAGE_KEY);
  } catch {
    // Private mode / storage disabled: still usable for this page load via ?server=
  }
  return normalized;
}

export function getWebSocketUrl() {
  // A configured public server wins everywhere — including the offline HTML.
  const custom = getStoredServerUrl();
  if (custom) return custom;
  // Otherwise: same-origin when the page is served by the game server, and
  // localhost when the single HTML file is opened directly from disk.
  if (window.location.protocol === 'file:') return 'ws://127.0.0.1:8787/ws';
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export function getHttpHealthUrl() {
  const url = new URL(getWebSocketUrl());
  url.protocol = url.protocol === 'wss:' ? 'https:' : 'http:';
  url.pathname = url.pathname.replace(/\/ws\/?$/i, '') + '/api/health';
  return url.toString();
}

/**
 * Multiplayer transport. All state comes from the server-side Room.
 */
export class RemoteSession {
  constructor({ onMessage, onClose }) {
    this.onMessage = onMessage;
    this.onClose = onClose;
    this.ws = null;
    this.opened = false;
    this.closedByUser = false;
    this.stats = {
      messages: 0,
      snapshots: 0,
      bytesIn: 0,
      snapBytesIn: 0,
      snapshotsPerSec: 0,
      bytesPerSec: 0,
      gapMs: null,
      maxGapMs: 0,
      lastSnapAt: 0,
      windowStart: performance.now(),
      windowBytes: 0,
      windowSnaps: 0,
      windowGapMax: 0,
    };
  }

  _recordIncoming(bytes, type, now) {
    const s = this.stats;
    s.messages += 1;
    s.bytesIn += bytes;
    s.windowBytes += bytes;
    if (type === 'snap') {
      s.snapshots += 1;
      s.snapBytesIn += bytes;
      s.windowSnaps += 1;
      if (s.lastSnapAt) {
        const gap = now - s.lastSnapAt;
        s.gapMs = s.gapMs == null ? gap : s.gapMs * 0.8 + gap * 0.2;
        s.windowGapMax = Math.max(s.windowGapMax, gap);
      }
      s.lastSnapAt = now;
    }
    const elapsed = now - s.windowStart;
    if (elapsed >= 1000) {
      const seconds = elapsed / 1000;
      s.bytesPerSec = Math.round(s.windowBytes / seconds);
      s.snapshotsPerSec = Number((s.windowSnaps / seconds).toFixed(2));
      s.maxGapMs = Math.round(s.windowGapMax);
      s.windowStart = now;
      s.windowBytes = 0;
      s.windowSnaps = 0;
      s.windowGapMax = 0;
    }
  }

  getStats() {
    return { ...this.stats };
  }

  connect() {
    return new Promise((resolve, reject) => {
      let settled = false;
      const custom = getStoredServerUrl();
      const offlineFile = window.location.protocol === 'file:' && !custom;
      const failureMessage = offlineFile
        ? '当前是离线单文件模式：先在主菜单「联机服务器」填入房主给的公网 https:// 或 wss:// 地址；或者让房主开好公网服务后把页面链接发给你'
        : `无法连接联机服务器 ${getWebSocketUrl()}，请确认公网服务在线，且 wss:// 地址可访问`;
      let socket;
      try {
        socket = new WebSocket(getWebSocketUrl());
      } catch (error) {
        reject(new Error('当前浏览器无法建立 WebSocket 连接'));
        return;
      }
      this.ws = socket;
      const fail = (message) => {
        if (settled) return;
        settled = true;
        reject(new Error(message));
      };
      socket.addEventListener('open', () => {
        if (settled) {
          this.opened = true;
          return;
        }
        settled = true;
        this.opened = true;
        resolve();
      });
      socket.addEventListener('message', (event) => {
        let message;
        try {
          message = JSON.parse(event.data);
        } catch {
          return;
        }
        const bytes = typeof event.data === 'string' ? event.data.length : Number(event.data?.byteLength) || 0;
        this._recordIncoming(bytes, message?.t, performance.now());
        this.onMessage?.(message);
      });
      socket.addEventListener('error', () => {
        fail(failureMessage);
      });
      socket.addEventListener('close', () => {
        if (!settled) fail(failureMessage);
        if (!this.closedByUser) this.onClose?.(this);
      });
    });
  }

  send(message) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    try {
      this.ws.send(JSON.stringify(message));
      return true;
    } catch {
      return false;
    }
  }

  leave() {
    this.send({ t: 'leave' });
    this.closedByUser = true;
  }

  close() {
    this.closedByUser = true;
    try {
      if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
        if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ t: 'leave' }));
        this.ws.close(1000, 'left');
      }
    } catch {
      // Socket may already be closing.
    }
  }
}
