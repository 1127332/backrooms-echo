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
      let delivered = false;
      for (const waiter of [...waiters]) {
        if (waiter.predicate(message)) {
          waiters.splice(waiters.indexOf(waiter), 1);
          clearTimeout(waiter.timer);
          waiter.resolve(message);
          delivered = true;
          break;
        }
      }
      if (!delivered) queue.push(message);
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
  assert.ok(
    Math.abs(loaded.room.players.get(host2Welcome.id).hp - expected.hp) < 0.5,
    'persisted HP should resume (a fraction may recover inside the physical safe room)',
  );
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

test('v1.20 save manager lists only this browser\'s saves and deletes suspended rooms', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'backrooms-save-list-'));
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
  const observer = await openClient(wsUrl);
  clients.push(host, observer);
  const key = 'save-list-host-1234';
  host.send({ t: 'create', name: '房主', playerKey: key });
  const welcome = await host.waitFor((message) => message.t === 'welcome');
  const room = await host.waitFor((message) => message.t === 'room');
  const code = room.code;
  host.send({ t: 'start' });
  await host.waitFor((message) => message.t === 'level');
  observer.send({ t: 'listSaves', playerKey: key });
  const listed = await observer.waitFor((message) => message.t === 'saves');
  assert.equal(listed.saves.length, 1);
  assert.equal(listed.saves[0].code, code);
  assert.equal(listed.saves[0].level, 0);
  assert.equal(listed.saves[0].active, true);
  assert.equal(listed.saves[0].players.length, 1);
  assert.equal(listed.saves[0].players[0].self, true);
  assert.equal(listed.saves[0].players[0].name, '房主');
  observer.send({ t: 'listSaves', playerKey: 'not-this-player-9999' });
  const hidden = await observer.waitFor((message) => message.t === 'saves');
  assert.deepEqual(hidden.saves, []);

  observer.send({ t: 'deleteSave', code, playerKey: 'not-this-player-9999' });
  const forbidden = await observer.waitFor((message) => message.t === 'error');
  assert.equal(forbidden.code, 'SAVE_NOT_FOUND');
  observer.send({ t: 'deleteSave', code, playerKey: key });
  const inUse = await observer.waitFor((message) => message.t === 'error');
  assert.equal(inUse.code, 'SAVE_IN_USE', 'a live room cannot be deleted from the save manager');

  host.ws.close();
  assert.equal(await waitFor(() => server.rooms.get(code)?.clients.size === 0), true);
  assert.equal(server.rooms.get(code).reservedPlayers.size, 1);
  observer.send({ t: 'listSaves', playerKey: key });
  const suspended = await observer.waitFor((message) => message.t === 'saves');
  assert.equal(suspended.saves.length, 1);
  assert.equal(suspended.saves[0].active, false);
  assert.equal(suspended.saves[0].players[0].alive, true);

  observer.send({ t: 'deleteSave', code, playerKey: key });
  const deleted = await observer.waitFor((message) => message.t === 'saves' && message.deleted === code);
  assert.deepEqual(deleted.saves, []);
  assert.equal(server.rooms.has(code), false);
  assert.equal(existsSync(path.join(dir, `${code}.json`)), false);
  assert.ok(welcome.id);
});

test('v1.20 an online room where everyone is down auto-restarts the same level', async (t) => {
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
  });
  server = createGameServer({ port: 0, host: '127.0.0.1' });
  const address = await server.start();
  const host = await openClient(`ws://127.0.0.1:${address.port}/ws`);
  clients.push(host);
  host.send({ t: 'create', name: '房主', playerKey: 'auto-restart-1234' });
  const welcome = await host.waitFor((message) => message.t === 'welcome');
  const roomInfo = await host.waitFor((message) => message.t === 'room');
  host.send({ t: 'start' });
  await host.waitFor((message) => message.t === 'level');
  const entry = server.rooms.get(roomInfo.code);
  const room = entry.room;
  const player = room.players.get(welcome.id);
  player.alive = false;
  player.hp = 0;
  room.phase = 'failed';
  room.restartTimer = 0.1;
  assert.equal(await waitFor(() => room.phase === 'playing' && room.players.get(welcome.id)?.alive === true, 2000), true);
  assert.equal(room.level, 0, 'the same level is restarted');
});

test('v1.20 continuing the same save from a second page tells the old page and takes over', async (t) => {
  let server = null;
  const clients = [];
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'backrooms-persist-v120-'));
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
  const first = await openClient(wsUrl);
  clients.push(first);
  const key = 'same-page-key-1234';
  first.send({ t: 'create', name: '房主', playerKey: key });
  const firstWelcome = await first.waitFor((message) => message.t === 'welcome');
  const roomInfo = await first.waitFor((message) => message.t === 'room');
  first.send({ t: 'start' });
  await first.waitFor((message) => message.t === 'level');

  const second = await openClient(wsUrl);
  clients.push(second);
  second.send({ t: 'join', code: roomInfo.code, name: '房主', playerKey: key });
  const replaced = await first.waitFor((message) => message.t === 'sessionReplaced');
  assert.match(replaced.message, /另一个页面/);
  const welcome = await second.waitFor((message) => message.t === 'welcome');
  assert.ok(welcome.id);
  const entry = server.rooms.get(roomInfo.code);
  assert.equal(await waitFor(() => entry.clients.size === 1 && entry.room.players.has(welcome.id), 2000), true);
  assert.equal(entry.room.players.has(firstWelcome.id), false, 'the old page player slot is replaced, not duplicated');
});
