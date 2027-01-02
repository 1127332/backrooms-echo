import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { createGameServer } from '../server/app.js';

function openClient(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const queue = [];
    const waiters = [];
    ws.on('message', (data) => {
      let message;
      try {
        message = JSON.parse(data.toString());
      } catch {
        return;
      }
      queue.push(message);
      for (const waiter of [...waiters]) {
        if (waiter.predicate(message)) {
          waiters.splice(waiters.indexOf(waiter), 1);
          clearTimeout(waiter.timer);
          waiter.resolve(message);
        }
      }
    });
    ws.once('open', () => {
      resolve({
        ws,
        send(message) {
          ws.send(JSON.stringify(message));
        },
        waitFor(predicate, timeoutMs = 3000) {
          const existingIndex = queue.findIndex(predicate);
          if (existingIndex >= 0) return Promise.resolve(queue.splice(existingIndex, 1)[0]);
          return new Promise((resolveWait, rejectWait) => {
            const waiter = {
              predicate,
              resolve: resolveWait,
              timer: setTimeout(() => {
                waiters.splice(waiters.indexOf(waiter), 1);
                rejectWait(new Error('Timed out waiting for WebSocket message'));
              }, timeoutMs),
            };
            waiters.push(waiter);
          });
        },
      });
    });
    ws.once('error', reject);
  });
}

test('HTTP health, room creation, joining, state sync, start and disconnect notifications', async (t) => {
  const server = createGameServer({ port: 0, host: '127.0.0.1' });
  const address = await server.start();
  t.after(async () => {
    await server.close();
  });
  const base = `http://127.0.0.1:${address.port}`;
  const wsUrl = `ws://127.0.0.1:${address.port}/ws`;
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.ok, true);
  assert.equal(health.name, 'backrooms-echo');

  const host = await openClient(wsUrl);
  const guest = await openClient(wsUrl);
  t.after(() => {
    host.ws.terminate();
    guest.ws.terminate();
  });
  host.send({ t: 'create', name: '房主' });
  const hostWelcome = await host.waitFor((m) => m.t === 'welcome');
  const hostRoom = await host.waitFor((m) => m.t === 'room');
  assert.equal(hostRoom.players.length, 1);
  host.send({ t: 'ping', at: 424242.5 });
  const pong = await host.waitFor((m) => m.t === 'pong');
  assert.equal(pong.at, 424242.5, 'the latency monitor receives its timestamp back');
  assert.equal(hostRoom.hostId, hostWelcome.id);
  assert.match(hostRoom.code, /^[A-Z0-9]{4}$/);

  guest.send({ t: 'join', name: '访客', code: hostRoom.code });
  const guestWelcome = await guest.waitFor((m) => m.t === 'welcome');
  const guestRoom = await guest.waitFor((m) => m.t === 'room' && m.players.length === 2);
  assert.equal(guestRoom.hostId, hostWelcome.id);
  assert.ok(guestRoom.players.some((p) => p.id === guestWelcome.id && p.name === '访客'));
  const hostRoomUpdate = await host.waitFor((m) => m.t === 'room' && m.players.length === 2);
  assert.equal(hostRoomUpdate.players.length, 2);

  // Non-host cannot start the run.
  guest.send({ t: 'start' });
  const denied = await guest.waitFor((m) => m.t === 'toast' && m.tone === 'warn');
  assert.match(denied.text, /房主/);

  host.send({ t: 'start' });
  const hostLevel = await host.waitFor((m) => m.t === 'level');
  const guestLevel = await guest.waitFor((m) => m.t === 'level');
  assert.equal(hostLevel.level, 0);
  assert.equal(guestLevel.map.size, 35);
  assert.ok(hostLevel.spawns[hostWelcome.id]);
  assert.ok(guestLevel.spawns[guestWelcome.id]);
  const hostSpawn = hostLevel.spawns[hostWelcome.id];
  const guestSpawn = guestLevel.spawns[guestWelcome.id];
  assert.ok(Math.hypot(hostSpawn.x - guestSpawn.x, hostSpawn.z - guestSpawn.z) < 3);

  // A valid state update appears in snapshots for everyone.
  host.send({
    t: 'state', level: 0, x: hostSpawn.x + 0.35, z: hostSpawn.z, yaw: 0.4, pitch: 0,
    lookX: Math.sin(0.4), lookZ: Math.cos(0.4), moving: true, sprinting: false, crouching: false, flash: false,
  });
  const guestSnap = await guest.waitFor(
    (m) => m.t === 'snap' && m.players.some((p) => p.id === hostWelcome.id && Math.abs(p.x - (hostSpawn.x + 0.35)) < 0.01),
  );
  assert.equal(guestSnap.phase, 'playing');
  assert.equal(guestSnap.objectives.needFuses, 0);
  assert.equal(guestSnap.tasks.length, 2);
  assert.equal(guestSnap.tasks[0].type, 'ladder');
  assert.equal(guestSnap.tasks[0].puzzle, null);
  assert.equal(guestSnap.tasks[1].puzzle.type, 'balance');
  assert.ok(guestSnap.items.length >= 5);

  // A non-host leaving updates the room and its snapshots.
  guest.ws.close();
  const hostAfterLeave = await host.waitFor((m) => m.t === 'room' && m.players.length === 1);
  assert.equal(hostAfterLeave.players[0].id, hostWelcome.id);
  assert.equal(hostAfterLeave.hostId, hostWelcome.id);
  const hostLeftEvent = await host.waitFor((m) => m.t === 'event' && m.kind === 'playerLeft');
  assert.equal(hostLeftEvent.playerId, guestWelcome.id);

  // Joining a room mid-run is rejected, and missing rooms produce a helpful error.
  const late = await openClient(wsUrl);
  t.after(() => late.ws.terminate());
  late.send({ t: 'join', name: '迟到者', code: hostRoom.code });
  const lateError = await late.waitFor((m) => m.t === 'error');
  assert.equal(lateError.code, 'ROOM_IN_PROGRESS');
  const missing = await openClient(wsUrl);
  t.after(() => missing.ws.terminate());
  missing.send({ t: 'join', name: '迷路者', code: 'ZZZZ' });
  const missingError = await missing.waitFor((m) => m.t === 'error');
  assert.equal(missingError.code, 'ROOM_NOT_FOUND');

  const healthAfter = await (await fetch(`${base}/api/health`)).json();
  assert.equal(healthAfter.rooms, 1);
});

test('v1.17 static MP3 assets use audio/mpeg and support byte ranges for Level ! streaming', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'backrooms-echo-static-'));
  const payload = Buffer.alloc(4096);
  for (let i = 0; i < payload.length; i += 1) payload[i] = i % 251;
  await fs.mkdir(path.join(dir, 'assets'), { recursive: true });
  await fs.writeFile(path.join(dir, 'assets', 'level-bang-test.mp3'), payload);
  const server = createGameServer({ port: 0, host: '127.0.0.1', staticDir: dir });
  const address = await server.start();
  t.after(async () => {
    await server.close();
    await fs.rm(dir, { recursive: true, force: true });
  });
  const url = `http://127.0.0.1:${address.port}/assets/level-bang-test.mp3`;

  const full = await fetch(url);
  assert.equal(full.status, 200);
  assert.equal(full.headers.get('content-type'), 'audio/mpeg');
  assert.equal(full.headers.get('accept-ranges'), 'bytes');
  assert.match(full.headers.get('cache-control'), /immutable/);
  assert.equal(full.headers.get('content-length'), '4096');
  assert.deepEqual(Buffer.from(await full.arrayBuffer()), payload);

  const partial = await fetch(url, { headers: { Range: 'bytes=100-199' } });
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get('content-range'), 'bytes 100-199/4096');
  assert.equal(partial.headers.get('content-length'), '100');
  assert.deepEqual(Buffer.from(await partial.arrayBuffer()), payload.subarray(100, 200));

  const suffix = await fetch(url, { headers: { Range: 'bytes=-256' } });
  assert.equal(suffix.status, 206);
  assert.equal(suffix.headers.get('content-range'), 'bytes 3840-4095/4096');
  assert.deepEqual(Buffer.from(await suffix.arrayBuffer()), payload.subarray(3840));

  const openEnded = await fetch(url, { headers: { Range: 'bytes=4000-' } });
  assert.equal(openEnded.status, 206);
  assert.deepEqual(Buffer.from(await openEnded.arrayBuffer()), payload.subarray(4000));

  const unsatisfiable = await fetch(url, { headers: { Range: 'bytes=5000-6000' } });
  assert.equal(unsatisfiable.status, 416);
  assert.equal(unsatisfiable.headers.get('content-range'), 'bytes */4096');

  const head = await fetch(url, { method: 'HEAD', headers: { Range: 'bytes=0-99' } });
  assert.equal(head.status, 206);
  assert.equal(head.headers.get('content-type'), 'audio/mpeg');
  assert.equal(head.headers.get('content-length'), '100');
  assert.equal((await head.arrayBuffer()).byteLength, 0);
});
