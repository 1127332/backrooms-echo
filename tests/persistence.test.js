import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { createGameServer } from '../server/app.js';
import { Room } from '../shared/room.js';
import { remapPlayerId, restoreRoom, serializeRoom } from '../shared/room-save.js';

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
        waitFor(predicate, timeoutMs = 4000) {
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

async function waitFor(predicate, timeoutMs = 2500) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (predicate()) return true;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  return false;
}

test('v1.19 a room snapshot restores full live state and remaps a reconnected player id', () => {
  const sent = [];
  const room = new Room({ seed: 0x5a7e, code: 'S4V1', transport: { send: (target, message) => sent.push({ target, message }) } });
  room.addPlayer('p1', '甲', 'key-one-1234');
  room.addPlayer('p2', '乙', 'key-two-5678');
  room.start('p1', 0);
  const p1 = room.players.get('p1');
  const item = room.items.find((entry) => entry.container);
  p1.x = item.x;
  p1.z = item.z;
  room.handle('p1', { t: 'openContainer', itemId: item.id });
  room.handle('p1', { t: 'pickup', itemId: item.id });
  p1.hp = 73;
  p1.x += 1.25;
  p1.z -= 0.5;
  room.monsters[0].x += 0.5;
  room.monsters[0].targetId = 'p1';
  room.floorFallLevelBangCount = 1;
  if (room.tasks[0]) room.tasks[0].doneBy = 'p1';
  room.slideVotes = { p1: 'slide-1' };
  const record = JSON.parse(
    JSON.stringify(serializeRoom(room, { reservedPlayers: [{ ...room.players.get('p2'), id: 'p2-offline' }] })),
  );
  assert.equal(record.reservedPlayers.length, 1);

  const restored = restoreRoom(record, null);
  assert.equal(restored.phase, 'playing');
  assert.equal(restored.level, 0);
  assert.equal(restored.players.size, 2);
  assert.equal(restored.players.get('p1').resumeKey, 'key-one-1234');
  assert.equal(restored.players.get('p1').hp, 73);
  assert.equal(restored.players.get('p1').inv.almond >= 0, true);
  const restoredItem = restored.items.find((entry) => entry.id === item.id);
  assert.equal(restoredItem.taken, true);
  assert.equal(restoredItem.container.opened, true);
  assert.equal(restoredItem.takenBy, 'p1');
  assert.deepEqual(restored.map.grid, room.map.grid);
  assert.equal(restored.floorFallLevelBangCount, 1);
  assert.equal(restored.monsters[0].x, room.monsters[0].x);
  assert.equal(restored.sideDoors.length, room.sideDoors.length);
  assert.equal(restored.slidesUsed, room.slidesUsed);
  assert.equal(typeof restored.aiRand, 'function');

  remapPlayerId(restored, 'p1', 'fresh-host');
  assert.equal(restored.players.has('p1'), false);
  assert.equal(restored.players.get('fresh-host').resumeKey, 'key-one-1234');
  assert.equal(restored.hostId, 'fresh-host');
  assert.equal(restored.items.find((entry) => entry.id === item.id).takenBy, 'fresh-host');
  assert.equal(restored.monsters[0].targetId, 'fresh-host');
  assert.equal(restored.slideVotes['fresh-host'], 'slide-1');
  assert.equal(restored.slideVotes.p1, undefined);
  if (restored.tasks[0]) assert.equal(restored.tasks[0].doneBy, 'fresh-host');
});

test('v1.19 online rooms autosave to disk and resume with the same player keys after a server restart', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'backrooms-save-'));
  let server = null;
  let server2 = null;
  const clients = [];
  t.after(async () => {
    for (const client of clients) {
      try {
        client.ws.terminate();
      } catch {
        // ignore
      }
    }
    await server?.close().catch(() => {});
    await server2?.close().catch(() => {});
    await fs.rm(dir, { recursive: true, force: true });
  });

  server = createGameServer({ port: 0, host: '127.0.0.1', persist: true, saveDir: dir, autosaveMs: 5000 });
  const address = await server.start();
  const wsUrl = `ws://127.0.0.1:${address.port}/ws`;
  const host = await openClient(wsUrl);
  const guest = await openClient(wsUrl);
  clients.push(host, guest);
  host.send({ t: 'create', name: '房主', playerKey: 'host-key-1234' });
  const hostWelcome = await host.waitFor((message) => message.t === 'welcome');
  const hostRoom = await host.waitFor((message) => message.t === 'room');
  const code = hostRoom.code;
  guest.send({ t: 'join', name: '访客', code, playerKey: 'guest-key-5678' });
  const guestWelcome = await guest.waitFor((message) => message.t === 'welcome');
  await guest.waitFor((message) => message.t === 'room' && message.players.length === 2);
  await host.waitFor((message) => message.t === 'room' && message.players.length === 2);
  host.send({ t: 'start' });
  await host.waitFor((message) => message.t === 'level');
  await guest.waitFor((message) => message.t === 'level');
  const entry = server.rooms.get(code);
  assert.ok(entry);
  const room = entry.room;
  const hostPlayer = room.players.get(hostWelcome.id);
  const item = room.items.find((candidate) => candidate.container);
  hostPlayer.x = item.x;
  hostPlayer.z = item.z;
  hostPlayer.hp = 73;
  hostPlayer.spawnProtection = 999;
  room.handle(hostWelcome.id, { t: 'openContainer', itemId: item.id });
  room.handle(hostWelcome.id, { t: 'pickup', itemId: item.id });
  assert.equal(item.taken, true);
  hostPlayer.x += 1.25;
  hostPlayer.z -= 0.5;
  const expected = {
    x: hostPlayer.x,
    z: hostPlayer.z,
    hp: hostPlayer.hp,
    inv: { ...hostPlayer.inv },
    itemTakenBy: hostPlayer.id,
    elapsed: room.elapsed,
  };
  const savedType = item.type;

  // Leaving stores each player as a resume slot; the room stays on disk.
  host.ws.close();
  guest.ws.close();
  assert.equal(await waitFor(() => server.rooms.get(code)?.clients.size === 0), true, 'both clients should detach');
  const suspended = server.rooms.get(code);
  assert.ok(suspended, 'the room must remain in memory while suspended');
  assert.equal(suspended.room.phase, 'playing');
  assert.equal(suspended.reservedPlayers.size, 2, 'both players keep a resume slot');
  assert.equal(existsSync(path.join(dir, `${code}.json`)), true, 'the room save file must exist on disk');
  assert.equal(suspended.room.players.size, 0, 'no offline player stays in the live simulation');

  // Full server restart on a fresh game-server instance.
  await server.close();
  server = null;
  server2 = createGameServer({ port: address.port, host: '127.0.0.1', persist: true, saveDir: dir, autosaveMs: 5000 });
  await server2.start();
  const loaded = server2.rooms.get(code);
  assert.ok(loaded, 'the saved room was loaded at startup');
  assert.equal(loaded.room.phase, 'playing');
  assert.equal(loaded.reservedPlayers.size, 2);
  assert.equal(loaded.room.players.size, 0);

  const wsUrl2 = `ws://127.0.0.1:${address.port}/ws`;
  const host2 = await openClient(wsUrl2);
  clients.push(host2);
  host2.send({ t: 'join', name: '房主', code, playerKey: 'host-key-1234' });
  const host2Welcome = await host2.waitFor((message) => message.t === 'welcome');
  assert.equal(host2Welcome.resumed, true);
  const host2Room = await host2.waitFor((message) => message.t === 'room' && message.players.length === 1);
  assert.equal(host2Room.hostId, host2Welcome.id);
  const host2Level = await host2.waitFor((message) => message.t === 'level');
  assert.equal(host2Level.level, 0);
  assert.ok(host2Level.elapsed >= expected.elapsed, 'the level timestamp continues from the save');
  assert.ok(host2Level.spawns[host2Welcome.id]);
  assert.equal(host2Level.items.find((candidate) => candidate.id === item.id).taken, true);
  assert.equal(loaded.room.players.get(host2Welcome.id).hp, expected.hp);
  assert.equal(loaded.room.players.get(host2Welcome.id).x, expected.x);
  assert.equal(loaded.room.players.get(host2Welcome.id).z, expected.z);
  assert.equal(loaded.room.players.get(host2Welcome.id).inv[savedType], expected.inv[savedType]);
  assert.equal(loaded.room.items.find((candidate) => candidate.id === item.id).takenBy, host2Welcome.id);
  assert.equal(loaded.reservedPlayers.size, 1);

  const guest2 = await openClient(wsUrl2);
  clients.push(guest2);
  guest2.send({ t: 'join', name: '访客', code, playerKey: 'guest-key-5678' });
  const guest2Welcome = await guest2.waitFor((message) => message.t === 'welcome');
  assert.equal(guest2Welcome.resumed, true);
  await guest2.waitFor((message) => message.t === 'level');
  assert.equal(loaded.room.players.size, 2);
  assert.ok(loaded.room.players.has(host2Welcome.id));
  assert.ok(loaded.room.players.has(guest2Welcome.id));
  assert.equal(loaded.room.players.has(hostWelcome.id), false, 'old connection ids are gone after remapping');
  assert.equal(loaded.room.players.has(guestWelcome.id), false);
  assert.equal(loaded.reservedPlayers.size, 0);
});

test('v1.19 a player who was away while the party advanced levels rejoins alive at the new level start', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'backrooms-save-level-'));
  let server = null;
  const clients = [];
  t.after(async () => {
    for (const client of clients) {
      try {
        client.ws.terminate();
      } catch {
        // ignore
      }
    }
    await server?.close().catch(() => {});
    await fs.rm(dir, { recursive: true, force: true });
  });
  server = createGameServer({ port: 0, host: '127.0.0.1', persist: true, saveDir: dir, autosaveMs: 5000 });
  const address = await server.start();
  const wsUrl = `ws://127.0.0.1:${address.port}/ws`;
  const host = await openClient(wsUrl);
  const guest = await openClient(wsUrl);
  clients.push(guest);
  host.send({ t: 'create', name: '房主', playerKey: 'away-host-1234' });
  const hostWelcome = await host.waitFor((message) => message.t === 'welcome');
  const roomInfo = await host.waitFor((message) => message.t === 'room');
  const code = roomInfo.code;
  guest.send({ t: 'join', name: '访客', code, playerKey: 'staying-guest-5678' });
  const guestWelcome = await guest.waitFor((message) => message.t === 'welcome');
  await host.waitFor((message) => message.t === 'room' && message.players.length === 2);
  host.send({ t: 'start' });
  await host.waitFor((message) => message.t === 'level');
  await guest.waitFor((message) => message.t === 'level');
  const entry = server.rooms.get(code);
  const room = entry.room;
  const hostPlayer = room.players.get(hostWelcome.id);
  hostPlayer.inv.almond = 2;
  hostPlayer.spawnProtection = 0;
  hostPlayer.hp = 0;
  hostPlayer.alive = false;
  host.ws.close();
  assert.equal(await waitFor(() => !room.players.has(hostWelcome.id) && entry.reservedPlayers.has('away-host-1234')), true);
  // The rest of the party advances while the host is away.
  room.level = 1;
  room._loadLevel(false);
  assert.equal(room.level, 1);
  assert.equal(room.players.has(guestWelcome.id), true);
  assert.equal(entry.reservedPlayers.get('away-host-1234').savedLevel, 0);

  const host2 = await openClient(wsUrl);
  clients.push(host2);
  host2.send({ t: 'join', name: '房主', code, playerKey: 'away-host-1234' });
  const host2Welcome = await host2.waitFor((message) => message.t === 'welcome');
  const host2Level = await host2.waitFor((message) => message.t === 'level');
  assert.equal(host2Level.level, 1);
  const resumed = room.players.get(host2Welcome.id);
  assert.ok(resumed);
  assert.equal(resumed.alive, true, 'a level transition revives an absent player');
  assert.equal(resumed.hp, 100);
  assert.equal(resumed.sanity, 100);
  assert.equal(resumed.inv.almond, 2, 'inventory still carries over');
  assert.ok(Math.abs(resumed.x - room.map.start.x) < 0.001, 'an old-level position is not reused on the new map');
  assert.ok(Math.abs(resumed.z - room.map.start.z) < 0.001);
  assert.equal(resumed.savedLevel, 1);
});
