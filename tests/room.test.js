import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL, LEVELS, MAIN_LEVEL_INDICES, PLAYER, TASK_INFO, levelSeed } from '../shared/config.js';
import { cellToWorld, generateMap, hasLineOfSight, isWalkableWorld, worldToCell } from '../shared/mapgen.js';
import { portalCenter, portalContains } from '../shared/portal-geometry.js';
import { Room, createRoomCode } from '../shared/room.js';
import { expectedAnswer } from '../shared/puzzles.js';

function makeRoom(seed = 0x12345678) {
  const sent = [];
  const transport = {
    send(target, message) {
      sent.push({ target, message });
    },
  };
  const room = new Room({ seed, code: 'TEST', transport });
  return { room, sent };
}

function messagesOfType(sent, type, target = undefined) {
  return sent.filter((entry) => entry.message.t === type && (target === undefined || entry.target === target));
}

function teleportToItem(room, playerId, item) {
  const player = room.players.get(playerId);
  player.x = item.x;
  player.z = item.z;
}

function completeTasks(room, playerId) {
  const player = room.players.get(playerId);
  for (const task of room.tasks.filter((entry) => !entry.done)) {
    player.x = task.x;
    player.z = task.z;
    if (task.puzzle) {
      room.handle(playerId, { t: 'solvePuzzle', taskId: task.id, answer: expectedAnswer(task.puzzle) });
    } else if (task.type === 'keyturn') {
      for (let turn = 0; turn < 6; turn += 1) {
        room.elapsed += 0.15;
        room.handle(playerId, { t: 'interact', taskId: task.id });
      }
    } else {
      room.handle(playerId, { t: 'interact', taskId: task.id });
    }
  }
}

function completeObjectives(room, playerId) {
  const player = room.players.get(playerId);
  for (const item of room.items) {
    const wanted = (item.type === 'crt' && (room.objectives.tvs ?? 0) < (room.objectives.needTvs ?? 0))
      || (item.type === 'ladder_part' && (room.objectives.ladderParts ?? 0) < (room.objectives.needLadderParts ?? 0))
      || (item.type === 'elevator_key' && (room.objectives.elevatorKeys ?? 0) < (room.objectives.needElevatorKeys ?? 0))
      || (item.type === 'moth_jelly' && (room.objectives.mothJellies ?? 0) < (room.objectives.needMothJellies ?? 0))
      || (item.type === 'vhs' && (room.objectives.vhsTapes ?? 0) < (room.objectives.needVhsTapes ?? 0))
      || (item.type === 'fuse' && room.objectives.fuses < room.objectives.needFuses)
      || (item.type === 'keycard' && room.objectives.needKeycard && !room.objectives.hasKeycard);
    if (item.taken || !wanted) continue;
    player.x = item.x;
    player.z = item.z;
    if (item.container && !item.container.opened) {
      room.handle(playerId, { t: 'openContainer', itemId: item.id });
    }
    room.handle(playerId, { t: 'pickup', itemId: item.id });
  }
  completeTasks(room, playerId);
}

test('room creation, lobby membership, host transfer and capacity validation', () => {
  const { room, sent } = makeRoom();
  room.addPlayer('p1', '  阿明  ');
  room.addPlayer('p2', '小周');
  assert.equal(room.hostId, 'p1');
  assert.equal(room.players.get('p1').name, '阿明');
  assert.equal(room.phase, 'lobby');
  assert.equal(room.handle('p2', { t: 'start' }), undefined);
  assert.equal(room.phase, 'lobby');
  assert.ok(sent.some((entry) => entry.target === 'p2' && entry.message.t === 'toast' && entry.message.tone === 'warn'));
  room.removePlayer('p1');
  assert.equal(room.hostId, 'p2');
  for (let i = 3; i <= 8; i += 1) room.addPlayer(`p${i}`, `玩家${i}`);
  assert.equal(room.players.size, 6);
  assert.equal(room.addPlayer('overflow', '第七人'), null);
  room.removePlayer('p2');
  room.removePlayer('p3');
  room.removePlayer('p4');
  room.removePlayer('p5');
  room.removePlayer('p6');
  room.removePlayer('p7');
  assert.equal(room.phase, 'closed');
  const codes = new Set(Array.from({ length: 80 }, () => createRoomCode()));
  assert.ok(codes.size > 60);
  for (const code of codes) assert.match(code, /^[A-Z2-9]{4}$/);
});

test('co-op run completes all fourteen levels, shares objectives, and wins', () => {
  const { room, sent } = makeRoom(0xabc123);
  room.addPlayer('host', '房主');
  room.addPlayer('guest', '队友');
  assert.equal(room.start('host'), true);
  assert.equal(room.phase, 'playing');
  assert.equal(room.level, 0);
  let levelMessage = messagesOfType(sent, 'level').at(-1).message;
  assert.equal(levelMessage.map.size, 35);
  assert.ok(levelMessage.spawns.host && levelMessage.spawns.guest);
  assert.equal(levelMessage.items.filter((item) => item.type === 'fuse').length, 0);
  assert.equal(levelMessage.items.some((item) => item.type === 'keycard'), false);
  assert.equal(levelMessage.tasks.length, 2);
  assert.equal(levelMessage.tasks[0].type, 'ladder');
  assert.equal(levelMessage.tasks[0].done, false);
  assert.equal(levelMessage.tasks[0].puzzle, null);
  assert.equal(levelMessage.tasks[0].locked, true, 'ladder is locked until four pieces are carried');
  assert.equal(levelMessage.tasks[1].type, 'pitfalls');
  assert.equal(levelMessage.tasks[1].puzzle.type, 'balance');
  assert.equal(levelMessage.tasks[1].locked, true, 'pitfalls stays locked until the ladder yields the key');
  assert.deepEqual(Object.keys(room.objectives.tasks.byType), ['ladder', 'pitfalls']);
  assert.equal(room.objectives.tasks.total, 2);

  const guest = room.players.get('guest');
  const ladderTask = room.tasks[0];
  const pitfallTask = room.tasks[1];
  for (const item of room.items.filter((entry) => entry.type === 'ladder_part')) {
    teleportToItem(room, 'guest', item);
    if (item.container && !item.container.opened) room.handle('guest', { t: 'openContainer', itemId: item.id });
    room.handle('guest', { t: 'pickup', itemId: item.id });
  }
  assert.equal(room.objectives.ladderParts, 4);
  teleportToItem(room, 'guest', ladderTask);
  room.handle('guest', { t: 'interact', taskId: ladderTask.id });
  assert.equal(ladderTask.done, true, 'a direct E interaction builds the ladder');
  assert.equal(room.objectives.hasKeycard, true, 'building the ladder yields the exit key');
  assert.equal(room.objectives.tasks.done, 1);

  // Pressing E alone on the balance beam only opens the UI; the room accepts
  // the Q/E sequence through solvePuzzle. Wrong or distant answers fail.
  teleportToItem(room, 'guest', pitfallTask);
  room.handle('guest', { t: 'interact', taskId: pitfallTask.id });
  assert.equal(room.objectives.tasks.done, 1);
  room.handle('guest', { t: 'solvePuzzle', taskId: pitfallTask.id, answer: ['Q'] });
  assert.equal(room.objectives.tasks.done, 1, 'a wrong balance sequence must not power the exit');
  assert.ok(sent.some((entry) => entry.target === 'guest' && entry.message.t === 'puzzleReject'));
  guest.x = pitfallTask.x + 14;
  guest.z = pitfallTask.z;
  room.handle('guest', { t: 'solvePuzzle', taskId: pitfallTask.id, answer: expectedAnswer(pitfallTask.puzzle) });
  assert.equal(room.objectives.tasks.done, 1, 'a distant player cannot submit the balance answer');
  teleportToItem(room, 'guest', pitfallTask);
  room.handle('guest', { t: 'solvePuzzle', taskId: pitfallTask.id, answer: expectedAnswer(pitfallTask.puzzle) });
  assert.equal(room.objectives.tasks.done, 2);
  assert.equal(room.objectives.tasks.byType.pitfalls.done, 1);
  assert.equal(room.players.get('guest').inv.fuse, undefined);
  assert.equal(room.objectives.powered, true);
  assert.ok(sent.some((entry) => entry.message.t === 'event' && entry.message.kind === 'task' && entry.message.taskType === 'pitfalls'));
  assert.ok(sent.some((entry) => entry.message.t === 'event' && entry.message.kind === 'doorOpen'));
  assert.equal(room.handle('guest', { t: 'restart' }), undefined);
  assert.equal(room.phase, 'playing');

  // Door interaction advances the entire party to Level 1.
  const host = room.players.get('host');
  host.x = room.map.exit.x;
  host.z = room.map.exit.z;
  room.handle('host', { t: 'interact' });
  assert.equal(room.level, 1);
  assert.equal(room.phase, 'playing');
  levelMessage = messagesOfType(sent, 'level').at(-1).message;
  assert.equal(levelMessage.map.size, 37);
  assert.equal(levelMessage.items.filter((item) => item.type === 'keycard').length, 0);
  assert.equal(levelMessage.items.filter((item) => item.type === 'fuse').length, 0);
  assert.equal(levelMessage.tasks.length, 2);
  assert.equal(levelMessage.tasks[0].type, 'elevator');
  assert.equal(levelMessage.tasks[0].puzzle.type, 'colorcopy');
  assert.equal(levelMessage.tasks[1].type, 'keyturn');
  assert.equal(levelMessage.tasks[1].puzzle, null);
  assert.equal(levelMessage.spawns.guest.x, room.players.get('guest').x);
  assert.equal(room.players.get('guest').hp, 100);

  for (const level of MAIN_LEVEL_INDICES.slice(1)) {
    const config = LEVELS[level];
    if (config.escapeRun) {
      assert.equal(room.tasks.length, 0);
      assert.equal(config.puzzle, null);
      assert.equal(room.monsters.some((monster) => monster.type === 'partygoer'), true);
      assert.equal(room.monsters.some((monster) => monster.type === 'clump'), true);
      assert.equal(
        room.monsters.filter((monster) => monster.type !== 'smiler').every((monster) => monster.mode === 'chase'),
        true,
      );
    } else {
      assert.equal(room.tasks.length, (config.tasks ?? []).reduce((sum, definition) => sum + definition.count, 0));
      if (config.puzzle) assert.equal(room.tasks[0].puzzle?.type, config.puzzle);
    }
    completeObjectives(room, 'guest');
    if (config.kingSurvival) {
      room.objectives.kingRemaining = 0;
      room._checkPower(true);
    }
    if (config.endBlackout) {
      room.objectives.endBlackoutRemaining = 0;
      room._checkPower(true);
    }
    assert.equal(room.objectives.fuses, config.fuses);
    assert.equal(room.objectives.tasks.done, room.tasks.length);
    assert.equal(room.objectives.powered, true);
    host.x = room.map.exit.x;
    host.z = room.map.exit.z;
    room.handle('host', { t: 'interact' });
  }
  assert.equal(room.phase, 'won');
  assert.equal(room.level, LEVELS.length);
  assert.ok(sent.some((entry) => entry.message.t === 'event' && entry.message.kind === 'won'));

  // The host can start a fresh run from the victory state.
  const oldSeed = room.seed;
  room.handle('host', { t: 'restart' });
  assert.equal(room.phase, 'playing');
  assert.equal(room.level, 0);
  assert.notEqual(room.seed, oldSeed);
  assert.equal(room.players.get('host').inv.almond, 0);
});

test('consumables, inventory cap, locked door feedback and invalid pickups', () => {
  const { room, sent } = makeRoom(0xfeedbeef);
  room.addPlayer('p1', '测试员');
  room.start('p1');
  const player = room.players.get('p1');
  const exit = room.map.exit;
  player.x = exit.x;
  player.z = exit.z;
  room.handle('p1', { t: 'interact' });
  assert.equal(room.level, 0);
  assert.ok(messagesOfType(sent, 'toast', 'p1').at(-1).message.text.includes('出口仍被锁住'));

  const almond = room.items.find((item) => item.type === 'almond' && item.container?.style === 'drawer');
  player.x = almond.x;
  player.z = almond.z;
  player.inv.almond = 2;
  room.handle('p1', { t: 'pickup', itemId: almond.id });
  assert.equal(almond.taken, false, 'a closed drawer/cabinet cannot be looted directly');
  assert.ok(messagesOfType(sent, 'toast', 'p1').at(-1).message.text.includes('先拉开抽屉'));
  room.handle('p1', { t: 'openContainer', itemId: almond.id });
  assert.equal(almond.container.opened, true);
  assert.ok(
    messagesOfType(sent, 'event').some((entry) => entry.message.kind === 'containerOpen' && entry.message.itemId === almond.id),
    'opening furniture should broadcast a containerOpen event',
  );
  room.handle('p1', { t: 'pickup', itemId: almond.id });
  assert.equal(player.inv.almond, 3);
  const secondAlmond = room.items.find((item) => item.type === 'almond' && !item.taken);
  if (secondAlmond) {
    player.x = secondAlmond.x;
    player.z = secondAlmond.z;
    room.handle('p1', { t: 'openContainer', itemId: secondAlmond.id });
    room.handle('p1', { t: 'pickup', itemId: secondAlmond.id });
    assert.equal(player.inv.almond, 3);
    assert.equal(secondAlmond.taken, false);
  }
  player.hp = 70;
  player.sanity = 30;
  room.handle('p1', { t: 'use', item: 'almond' });
  assert.equal(player.inv.almond, 2);
  assert.equal(player.hp, 85);
  assert.equal(player.sanity, 75);
  player.battery = 20;
  player.inv.battery = 1;
  room.handle('p1', { t: 'use', item: 'battery' });
  assert.equal(player.inv.battery, 0);
  assert.equal(player.battery, 65);
  room.handle('p1', { t: 'use', item: 'battery' });
  assert.equal(player.battery, 65);

  player.hp = 50;
  player.inv.bandage = 1;
  room.handle('p1', { t: 'use', item: 'bandage' });
  assert.equal(player.hp, 85);
  assert.equal(player.inv.bandage, 0);
  room.handle('p1', { t: 'use', item: 'bandage' });
  assert.equal(player.hp, 85, 'using a missing bandage must not heal');
  player.sanity = 20;
  player.inv.sedative = 1;
  room.handle('p1', { t: 'use', item: 'sedative' });
  assert.equal(player.sanity, 60);
  assert.equal(player.inv.sedative, 0);
  player.inv.energy = 1;
  room.handle('p1', { t: 'use', item: 'energy' });
  assert.equal(player.inv.energy, 0);
  assert.ok(
    sent.some((entry) => entry.message.t === 'event' && entry.message.kind === 'use' && entry.message.itemType === 'energy'),
    'energy drink use should broadcast a use event for the client stamina boost',
  );

  const farItem = room.items.find((item) => !item.taken && !item.container.opened);
  assert.ok(farItem);
  player.x = farItem.x + 20;
  player.z = farItem.z;
  room.handle('p1', { t: 'openContainer', itemId: farItem.id });
  assert.equal(farItem.container.opened, false, 'opening furniture must also be proximity checked');
  room.handle('p1', { t: 'pickup', itemId: farItem.id });
  assert.equal(farItem.taken, false);
  assert.equal(room.objectives.fuses, 0);
});

test('items live in searchable furniture: open first, then collect, with a synced container state', () => {
  const { room, sent } = makeRoom(0xc017a1);
  room.addPlayer('p1', '测试员');
  room.start('p1', 0);
  const player = room.players.get('p1');
  const item = room.items.find((entry) => entry.type === 'almond');
  assert.ok(item);
  assert.equal(item.container.opened, false);
  assert.equal(item.x, item.container.x);
  assert.equal(item.z, item.container.z);
  player.x = item.x + 12;
  player.z = item.z;
  room.handle('p1', { t: 'openContainer', itemId: item.id });
  assert.equal(item.container.opened, false, 'a remote observer cannot open a container');
  player.x = item.x;
  player.z = item.z;
  room.handle('p1', { t: 'openContainer', itemId: item.id });
  assert.equal(item.container.opened, true);
  const snap = messagesOfType(sent, 'snap').at(-1).message;
  assert.equal(snap.items.find((entry) => entry.id === item.id).container.opened, true);
  room.handle('p1', { t: 'pickup', itemId: item.id });
  assert.equal(item.taken, true);
  assert.equal(player.inv.almond, 1);
  const finalSnap = messagesOfType(sent, 'snap').at(-1).message;
  assert.equal(finalSnap.items.find((entry) => entry.id === item.id).taken, true);
  assert.equal(finalSnap.items.find((entry) => entry.id === item.id).container.opened, true);
});

test('state validation blocks teleporting and out-of-level messages; flashlight drains and switches off', () => {
  const { room } = makeRoom(0x9999);
  room.addPlayer('p1', '测试员');
  room.start('p1');
  const player = room.players.get('p1');
  const spawn = { x: player.x, z: player.z };
  room.handle('p1', { t: 'state', level: 0, x: spawn.x + 50, z: spawn.z, yaw: 0 });
  assert.equal(player.x, spawn.x);
  room.handle('p1', { t: 'state', level: 3, x: spawn.x + 0.5, z: spawn.z, yaw: 0 });
  assert.equal(player.x, spawn.x);
  const nextX = spawn.x + 0.35;
  room.handle('p1', {
    t: 'state', level: 0, x: nextX, z: spawn.z, yaw: 0.7, pitch: 0.2,
    lookX: Math.sin(0.7), lookZ: Math.cos(0.7), moving: true, sprinting: true, crouching: false, flash: true,
  });
  assert.ok(Math.abs(player.x - nextX) < 1e-9);
  assert.equal(player.wantFlash, true);
  assert.equal(player.flash, false, 'flashlight switches on during the next simulation tick');
  assert.equal(player.sprinting, true);
  assert.ok(Math.abs(player.lookX - Math.sin(0.7)) < 1e-9);
  room.update(0.05);
  assert.equal(player.flash, true);
  assert.ok(player.battery < 100);
  player.battery = 0.01;
  room.update(0.05);
  assert.equal(player.battery, 0);
  assert.equal(player.flash, false);
  assert.equal(player.wantFlash, false);
});

test('hound detects, chases and bites a nearby player; death triggers failure and retry', () => {
  const { room, sent } = makeRoom(0x515151);
  room.addPlayer('p1', '测试员');
  room.start('p1');
  const player = room.players.get('p1');
  const hound = room.monsters.find((m) => m.type === 'hound');
  assert.ok(hound);
  const cell = worldToCell(hound.homeX, hound.homeZ, room.map.size);
  const center = { x: (cell.x + 0.5 - room.map.size / 2) * 4, z: (cell.z + 0.5 - room.map.size / 2) * 4 };
  hound.x = center.x;
  hound.z = center.z;
  player.x = center.x + 0.9;
  player.z = center.z;
  player.spawnProtection = 0;
  player.battery = 100;
  player.sanity = 100;
  player.hp = 30;
  player.flash = true;
  player.wantFlash = true;
  room.update(0.05);
  assert.equal(hound.mode, 'chase');
  assert.ok(sent.some((entry) => entry.message.t === 'event' && entry.message.kind === 'roar'));
  assert.ok(player.hp < 30, 'first bite should land immediately when in range');
  assert.ok(sent.some((entry) => entry.message.t === 'event' && entry.message.kind === 'attack'));
  let guard = 0;
  while (room.phase === 'playing' && guard < 80) {
    guard += 1;
    hound.x = player.x + 0.8;
    hound.z = player.z;
    room.update(0.05);
  }
  assert.equal(player.alive, false);
  assert.equal(room.phase, 'failed');
  assert.ok(sent.some((entry) => entry.message.t === 'event' && entry.message.kind === 'failed'));

  room.handle('p1', { t: 'restart' });
  assert.equal(room.phase, 'playing');
  assert.equal(room.level, 0);
  const respawned = room.players.get('p1');
  assert.equal(respawned.alive, true);
  assert.equal(respawned.hp, 100);
  assert.equal(respawned.inv.almond, 0);
});

test('smiler is repelled by sustained flashlight and stays hidden during retreat', () => {
  const { room, sent } = makeRoom(0x626262);
  room.addPlayer('p1', '测试员');
  room.start('p1');
  room.level = 1; // Seed the next level deterministically for a Smiler encounter.
  room.seed = 0x626263;
  room._loadLevel(true);
  const player = room.players.get('p1');
  const smiler = room.monsters.find((m) => m.type === 'smiler');
  assert.ok(smiler);
  const cell = worldToCell(smiler.homeX, smiler.homeZ, room.map.size);
  const center = { x: (cell.x + 0.5 - room.map.size / 2) * 4, z: (cell.z + 0.5 - room.map.size / 2) * 4 };
  smiler.x = center.x;
  smiler.z = center.z;
  player.x = center.x + 1.5;
  player.z = center.z;
  player.spawnProtection = 0;
  player.hp = 100;
  player.sanity = 100;
  player.battery = 100;
  player.lookX = -1;
  player.lookZ = 0;
  player.wantFlash = true;
  player.flash = true;
  // Keep hounds away from this controlled encounter.
  for (const monster of room.monsters) {
    if (monster.type === 'hound') {
      monster.x = center.x + 160;
      monster.z = center.z + 160;
    }
  }
  for (let i = 0; i < 42; i += 1) room.update(0.05);
  assert.ok(sent.some((entry) => entry.message.t === 'event' && entry.message.kind === 'smilerStun' && entry.message.by === 'p1'));
  assert.ok(smiler.retreat > 0);
  assert.equal(player.hp, 100, 'a lit Smiler must not land an attack');
  const snap = messagesOfType(sent, 'snap').at(-1).message;
  const publicSmiler = snap.monsters.find((m) => m.id === smiler.id);
  assert.equal(publicSmiler.hidden, true);

  // Light off, retreat expired: sanity aura and attacks resume.
  smiler.retreat = 0;
  smiler.mode = 'idle';
  player.wantFlash = false;
  player.flash = false;
  player.lookX = 1;
  for (let i = 0; i < 20; i += 1) {
    room.update(0.05);
    if (smiler.mode === 'chase') {
      smiler.x = player.x - 1.4;
      smiler.z = player.z;
    }
  }
  assert.equal(smiler.mode, 'chase');
  assert.ok(player.sanity < 100 || player.hp < 100);
});

test('two-player co-op handles a fallen teammate reviving on the next level', () => {
  const { room } = makeRoom(0x345678);
  room.addPlayer('p1', '一号');
  room.addPlayer('p2', '二号');
  room.start('p1');
  const p1 = room.players.get('p1');
  const p2 = room.players.get('p2');
  room._killPlayer(p1, 'hound');
  assert.equal(p1.alive, false);
  assert.equal(room.phase, 'playing', 'run continues while a teammate is alive');
  completeObjectives(room, 'p2');
  p2.x = room.map.exit.x;
  p2.z = room.map.exit.z;
  room.handle('p2', { t: 'interact' });
  assert.equal(room.level, 1);
  assert.equal(p1.alive, true);
  assert.equal(p1.hp, 100);
  assert.ok(Math.hypot(p1.x - p2.x, p1.z - p2.z) < 3, 'revived players spawn near the party');
  assert.equal(room.phase, 'playing');
});

test('if the last living teammate leaves, the remaining spectator can restart', () => {
  const { room, sent } = makeRoom(0x987654);
  room.addPlayer('p1', '一号');
  room.addPlayer('p2', '二号');
  room.start('p1');
  room._killPlayer(room.players.get('p2'), 'hound');
  assert.equal(room.players.get('p2').alive, false);
  assert.equal(room.phase, 'playing');
  room.removePlayer('p1');
  assert.equal(room.players.size, 1);
  assert.equal(room.hostId, 'p2');
  assert.equal(room.phase, 'failed');
  assert.ok(sent.some((entry) => entry.message.t === 'event' && entry.message.kind === 'failed'));
  room.handle('p2', { t: 'restart' });
  assert.equal(room.phase, 'playing');
  assert.equal(room.players.get('p2').alive, true);
  assert.equal(room.players.get('p2').hp, 100);
});

test('developer mode can start a solo room directly at any chosen level', () => {
  for (const [level, type, puzzleType] of [
    [8, 'terminal', 'mastermind'],
  ]) {
    const { room } = makeRoom(0x0de710 + level);
    room.addPlayer('dev', '开发者');
    assert.equal(room.start('dev', level), true);
    assert.equal(room.level, level);
    assert.equal(room.phase, 'playing');
    assert.equal(room.tasks.length, 1);
    assert.equal(room.tasks[0].type, type);
    assert.equal(room.tasks[0].puzzle.type, puzzleType);
    assert.equal(room.objectives.powered, false);
    assert.ok(room.map.grid[1][1] === 0, 'the solo player spawns on walkable floor');
  }

  const { room: fun } = makeRoom(0x0de705);
  fun.addPlayer('dev', '开发者');
  assert.equal(fun.start('dev', 5), true);
  assert.equal(fun.level, 5);
  assert.equal(fun.tasks.length, 0);
  assert.equal(LEVELS[5].layout, 'levelfun');
  assert.equal(LEVELS[5].autoPowered, true);
  assert.equal(fun.objectives.powered, true, 'Level Fun opens on the slide exit without a puzzle task');
  assert.equal(fun.monsters.filter((monster) => monster.type === 'partygoer').length, 4);
  assert.equal(fun.monsters.some((monster) => monster.type === 'hound'), false);

  const { room: chase } = makeRoom(0x0de777);
  chase.addPlayer('dev', '开发者');
  assert.equal(chase.start('dev', 7), true);
  assert.equal(chase.escapeRun, true);
  assert.equal(chase.tasks.length, 0);
  assert.equal(chase.objectives.powered, true, 'the Level ! exit is open from the start');
  assert.ok(chase.monsters.filter((monster) => monster.type === 'hound').every((monster) => monster.mode === 'chase'));

  const { room: clampLevel } = makeRoom(0x0de799);
  clampLevel.addPlayer('dev', '开发者');
  assert.equal(clampLevel.start('dev', 999), true);
  assert.equal(clampLevel.level, LEVELS.length - 1);

  const { room: normal } = makeRoom(0x0de700);
  normal.addPlayer('friend', '普通玩家');
  assert.equal(normal.start('friend'), true);
  assert.equal(normal.level, 0, 'the normal start is still level 0');
});

test('new entities have distinct behaviours: partygoers, skin-stealers, facelings, clumps, bacteria', () => {
  // Level Fun: a partygoer spots a nearby player and joins the chase.
  const { room: fun } = makeRoom(0xfa4e51);
  fun.addPlayer('p1', '测试员');
  fun.start('p1', 5);
  const player = fun.players.get('p1');
  player.spawnProtection = 0;
  assert.equal(fun.monsters.filter((m) => m.type === 'partygoer').length, 4);
  const partygoer = fun.monsters.find((m) => m.type === 'partygoer');
  partygoer.x = player.x + 1;
  partygoer.z = player.z;
  partygoer.mode = 'patrol';
  fun._updateHound(partygoer, 0.1);
  assert.equal(partygoer.mode, 'chase', 'a partygoer should chase after seeing the player');
  assert.equal(partygoer.type, 'partygoer');

  // Level 1: a disguised skin-stealer stays still until the player is close.
  const { room: office } = makeRoom(0x0ff1ce);
  office.addPlayer('p1', '测试员');
  office.start('p1', 1);
  const staff = office.players.get('p1');
  staff.spawnProtection = 0;
  const skinstealer = office.monsters.find((m) => m.type === 'skinstealer');
  assert.ok(skinstealer);
  assert.equal(skinstealer.mode, 'disguised');
  skinstealer.x = staff.x + 1.2;
  skinstealer.z = staff.z;
  office._updateHound(skinstealer, 0.1);
  assert.equal(skinstealer.mode, 'chase', 'a skin-stealer should reveal itself and charge when approached');

  // Lobby: the faceless wanderer approaches and silently drains sanity.
  const { room: lobby } = makeRoom(0xfac311);
  lobby.addPlayer('p1', '测试员');
  lobby.start('p1', 0);
  const tester = lobby.players.get('p1');
  tester.spawnProtection = 0;
  const faceling = lobby.monsters.find((m) => m.type === 'faceling');
  assert.ok(faceling);
  faceling.x = tester.x + 1.8;
  faceling.z = tester.z;
  const sanityBefore = tester.sanity;
  lobby._updateFaceling(faceling, 1);
  assert.equal(faceling.mode, 'stare');
  assert.ok(tester.sanity < sanityBefore, 'a faceling should drain sanity while staring');
  assert.equal(tester.hp, 100, 'a faceling does not bite');

  // Level !: a horde of 11 including partygoers, skin-stealer, smiler and a Clump.
  const { room: chase } = makeRoom(0x0ba4a4);
  chase.addPlayer('p1', '测试员');
  chase.start('p1', 7);
  const counts = {};
  for (const monster of chase.monsters) counts[monster.type] = (counts[monster.type] ?? 0) + 1;
  assert.equal(chase.monsters.length, 11);
  assert.equal(counts.partygoer, 6);
  assert.equal(counts.hound, 2);
  assert.equal(counts.smiler, 1);
  assert.equal(counts.skinstealer, 1);
  assert.equal(counts.clump, 1);
  assert.equal(chase.monsters.find((m) => m.type === 'clump').mode, 'chase');
  const { room: officeBacteria } = makeRoom(0xbac7e41a);
  officeBacteria.addPlayer('p1', '测试员');
  officeBacteria.start('p1', 8);
  assert.ok(officeBacteria.monsters.some((m) => m.type === 'bacteria'));
});

test('Level ! gives a real sprinting head start, but a stationary runner is caught', () => {
  const { room } = makeRoom(0x0e5ca9e);
  room.addPlayer('p1', '测试员');
  assert.equal(room.start('p1', 7), true);
  const runner = room.players.get('p1');
  assert.equal(runner.x, room.map.escapeSpawn.x, 'the runner starts 24 m ahead in the straight hall, on the seventh corridor cell');
  assert.equal(runner.z, room.map.escapeSpawn.z, 'the runner starts centered in the middle lane of the new straight corridor');
  assert.equal(runner.yaw, Math.PI / 2, 'the straight corridor runs east, so the runner faces +X');
  let ticks = 0;
  while (runner.alive && ticks < 1500) {
    room.update(1 / 30);
    ticks += 1;
  }
  assert.equal(runner.alive, false, 'standing still in Level ! must get the runner caught by the horde');
  assert.ok(ticks / 30 < 20, 'the horde should not take more than 20 simulated seconds to catch a stationary runner');
});

test('Level ! dossier description matches the actual 11-entity roster', () => {
  const level = LEVELS[7];
  assert.equal(level.escapeRun, true);
  assert.match(level.description, /十只追击者/);
  for (const phrase of ['派对客 ×6', '潜行者 ×2', '剥皮者 ×1', '肢丛 ×1', '笑魇']) {
    assert.ok(level.description.includes(phrase), `Level ! description should mention ${phrase}`);
  }
  assert.doesNotMatch(level.description, /两只潜行者/);
  const total =
    level.hounds + level.smilers + level.partygoers + level.skinstealers + level.clumps + level.facelings + level.bacterias;
  assert.equal(total, 11);
  assert.equal(total - level.smilers, 10, 'ten pursuers start in chase mode');
});

test('single-player entity cue events fire for the initial Level ! horde and for Facelings', () => {
  const { room, sent } = makeRoom(0x0a0d10);
  room.addPlayer('p1', '测试员');
  room.start('p1', 7);
  const roars = messagesOfType(sent, 'event')
    .map((entry) => entry.message)
    .filter((event) => event.kind === 'roar' && event.initial === true);
  assert.equal(roars.length, 10, 'every chaser should announce itself at the start of Level !');
  const byType = {};
  for (const event of roars) byType[event.monsterType] = (byType[event.monsterType] ?? 0) + 1;
  assert.deepEqual(byType, { hound: 2, partygoer: 6, skinstealer: 1, clump: 1 });
  assert.equal(roars.some((event) => event.monsterType === 'clump'), true, 'the relentless Clump must be audible from the first frame');

  const { room: lobby, sent: lobbySent } = makeRoom(0x0fac311);
  lobby.addPlayer('p1', '测试员');
  lobby.start('p1', 0);
  const player = lobby.players.get('p1');
  player.spawnProtection = 0;
  const faceling = lobby.monsters.find((monster) => monster.type === 'faceling');
  faceling.x = player.x + 1.8;
  faceling.z = player.z;
  lobbySent.length = 0;
  lobby._updateFaceling(faceling, 0.1);
  const whisper = messagesOfType(lobbySent, 'event')
    .map((entry) => entry.message)
    .filter((event) => event.kind === 'roar' && event.monsterType === 'faceling');
  assert.equal(whisper.length, 1, 'a Faceling should emit a cue when it starts staring at the player');
  lobby._updateFaceling(faceling, 0.1);
  const repeated = messagesOfType(lobbySent, 'event')
    .map((entry) => entry.message)
    .filter((event) => event.kind === 'roar' && event.monsterType === 'faceling');
  assert.equal(repeated.length, 1, 'the Faceling cue should not spam every frame while stare mode continues');
});

test('task terminal prompts do not repeat the terminal name', () => {
  for (const [type, info] of Object.entries(TASK_INFO)) {
    assert.notEqual(info.verb, info.name, `${type}: verb must not just repeat the name`);
    assert.equal(info.verb.includes(info.name), false, `${type}: verb must not contain the full terminal name`);
  }
});

test('v1.17 Level ! is a 1.16 km straight corridor with eight side doors; the marked door releases six Smilers', () => {
  const { room, sent } = makeRoom(0x13007);
  room.addPlayer('p1', '测试员');
  room.start('p1', 7);
  const map = room.map;
  assert.equal(map.size, 300);
  assert.equal(map.sideDoors.length, 8);
  assert.equal(map.sideDoors.filter((door) => door.marked).length, 1);
  // True single-cell-wide corridor: at a plain column only the center row is walkable.
  const center = Math.floor(map.size / 2);
  assert.equal(map.grid[center][1], 0);
  assert.equal(map.grid[center][map.size - 2], 0);
  assert.equal(map.grid[center - 1][13], 1, 'the corridor must be one cell wide, not a three-lane hall');
  assert.equal(map.grid[center + 1][13], 1);
  assert.ok(map.escapeObstacles.length >= 50, 'hospital beds/gurneys/carts must repeat along the whole corridor');
  const marked = map.sideDoors.find((door) => door.marked);
  const normal = map.sideDoors.find((door) => !door.marked);
  const player = room.players.get('p1');
  player.z = marked.z - marked.wallZ * 3.9;
  player.x = marked.x;
  const before = room.monsters.length;
  room.handle('p1', { t: 'interact' });
  assert.equal(marked.opened, true);
  assert.equal(map.grid[marked.cellZ][marked.cellX], 0);
  assert.equal(room.monsters.length, before + 6);
  assert.equal(room.monsters.slice(-6).every((monster) => monster.type === 'smiler'), true);
  assert.equal(room.monsters.slice(-6).every((monster) => monster.runChaser === true), true);
  assert.equal(room.monsters.slice(-6).every((monster) => monster.horde === false), true);
  assert.ok(messagesOfType(sent, 'event').some((entry) => entry.message.kind === 'sideDoorOpened' && entry.message.marked === true));
  player.z = normal.z - normal.wallZ * 3.9;
  player.x = normal.x;
  const beforeNormal = room.monsters.length;
  room.handle('p1', { t: 'interact' });
  assert.equal(normal.opened, true);
  assert.equal(room.monsters.length, beforeNormal, 'only the red-X door hides a Smiler nest');
});

test('Level ! corridor length is matched to the embedded 200.5-second Level! track', () => {
  const level = LEVELS[7];
  const map = generateMap(424242, 7);
  assert.equal(level.music, 'level-bang');
  assert.ok(Math.abs(level.musicDuration - 200.517) < 0.01);
  const runDistance = Math.hypot(map.exit.x - map.escapeSpawn.x, map.exit.z - map.escapeSpawn.z);
  const sprintSeconds = runDistance / PLAYER.SPRINT_SPEED;
  assert.ok(runDistance > 1150 && runDistance < 1175, `corridor run should be about 1.16 km, got ${runDistance}`);
  assert.ok(
    Math.abs(sprintSeconds - level.musicDuration) < 1.5,
    `sprint time ${sprintSeconds.toFixed(2)} s should match the ${level.musicDuration} s track`,
  );
  assert.equal(map.escapeSpawn.x, cellToWorld(7, Math.floor(map.size / 2), map.size).x);
  assert.match(level.description, /3 分 20 秒/);
  assert.match(level.description, /1160 米/);
});

test('v1.17 a full 3.3-minute sprint past every obstacle reaches the Level ! elevator alive', () => {
  const { room } = makeRoom(0x0e5ca9e);
  room.addPlayer('runner', '测试员');
  room.start('runner', 7);
  const map = room.map;
  const runner = room.players.get('runner');
  const center = Math.floor(map.size / 2);
  const centerZ = (center + 0.5 - map.size / 2) * CELL;
  // Follow the same waypoint strategy as the browser sprint regression: center
  // the lane in front of and behind each half-lane obstacle, and use the free
  // lane while passing it.
  const waypoints = [];
  for (const obstacle of [...map.escapeObstacles].sort((a, b) => a.x - b.x)) {
    if (obstacle.x <= runner.x + 1) continue;
    waypoints.push(
      { x: obstacle.x - obstacle.w / 2 - 0.95, z: centerZ },
      { x: obstacle.x, z: centerZ - obstacle.side * 1.32 },
      { x: obstacle.x + obstacle.w / 2 + 0.95, z: centerZ },
    );
  }
  waypoints.push({ x: map.exit.x, z: centerZ });
  const dt = 1 / 30;
  let waypoint = 0;
  let seconds = 0;
  while (runner.alive && room.level === 7 && seconds < 225) {
    const target = waypoints[Math.min(waypoint, waypoints.length - 1)];
    const dx = target.x - runner.x;
    const dz = target.z - runner.z;
    const distance = Math.hypot(dx, dz);
    if (waypoint < waypoints.length - 1 && distance < 0.35) {
      waypoint += 1;
      continue;
    }
    const step = Math.min(distance, PLAYER.SPRINT_SPEED * dt);
    runner.x += (dx / Math.max(distance, 1e-9)) * step;
    runner.z += (dz / Math.max(distance, 1e-9)) * step;
    const yaw = Math.atan2(dx, dz);
    room.handle('runner', {
      t: 'state', level: 7, x: runner.x, z: runner.z, yaw, pitch: 0,
      lookX: Math.sin(yaw), lookZ: Math.cos(yaw), moving: true, sprinting: true, crouching: false, flash: false,
    });
    room.update(dt);
    seconds += dt;
    if (room.level !== 7) break;
    if (Math.hypot(runner.x - map.exit.x, runner.z - map.exit.z) < 1.2) {
      runner.x = map.exit.x;
      runner.z = map.exit.z;
      room.handle('runner', { t: 'interact' });
      break;
    }
  }
  assert.equal(runner.alive, true, 'the runner must survive the whole horde chase');
  assert.notEqual(room.level, 7, 'the runner must reach the elevator at the far end');
  assert.equal(room.phase, 'playing');
  assert.ok(seconds > 200 && seconds < 215, `full sprint should take about the 200.5 s song length, got ${seconds.toFixed(1)} s`);
});

test('v1.18 Level ! horde is relentless and stays close behind a sprinting runner', () => {
  const { room } = makeRoom(0x0e5ca9e);
  room.addPlayer('runner', '测试员');
  room.start('runner', 7);
  const map = room.map;
  const runner = room.players.get('runner');
  const horde = room.monsters.filter((monster) => monster.horde);
  assert.equal(horde.length, 10, 'the opening pack must be marked as ten horde monsters');
  assert.ok(horde.every((monster) => monster.runChaser === true), 'every horde monster must be relentless');
  assert.ok(horde.every((monster) => monster.mode === 'chase'));
  const center = Math.floor(map.size / 2);
  const centerZ = (center + 0.5 - map.size / 2) * CELL;
  const waypoints = [];
  for (const obstacle of [...map.escapeObstacles].sort((a, b) => a.x - b.x)) {
    if (obstacle.x <= runner.x + 1) continue;
    waypoints.push(
      { x: obstacle.x - obstacle.w / 2 - 0.95, z: centerZ },
      { x: obstacle.x, z: centerZ - obstacle.side * 1.32 },
      { x: obstacle.x + obstacle.w / 2 + 0.95, z: centerZ },
    );
  }
  waypoints.push({ x: map.exit.x, z: centerZ });
  const dt = 1 / 30;
  let waypoint = 0;
  let seconds = 0;
  let worstGap = 0;
  while (runner.alive && seconds < 40) {
    const target = waypoints[Math.min(waypoint, waypoints.length - 1)];
    const dx = target.x - runner.x;
    const dz = target.z - runner.z;
    const distance = Math.hypot(dx, dz);
    if (waypoint < waypoints.length - 1 && distance < 0.35) {
      waypoint += 1;
      continue;
    }
    const step = Math.min(distance, PLAYER.SPRINT_SPEED * dt);
    runner.x += (dx / Math.max(distance, 1e-9)) * step;
    runner.z += (dz / Math.max(distance, 1e-9)) * step;
    const yaw = Math.atan2(dx, dz);
    room.handle('runner', {
      t: 'state', level: 7, x: runner.x, z: runner.z, yaw, pitch: 0,
      lookX: Math.sin(yaw), lookZ: Math.cos(yaw), moving: true, sprinting: true, crouching: false, flash: false,
    });
    room.update(dt);
    seconds += dt;
    if (seconds > 10) {
      const gaps = horde.map((monster) => Math.hypot(monster.x - runner.x, monster.z - runner.z));
      worstGap = Math.max(worstGap, ...gaps);
      assert.ok(horde.every((monster) => monster.mode === 'chase'), `a horde monster gave up at ${seconds.toFixed(1)} s`);
    }
  }
  assert.ok(seconds >= 39.5, 'the 40 s observation should complete without the runner dying');
  assert.equal(runner.alive, true);
  assert.equal(runner.hp, 100, 'a clean sprint should not be hit while the pack stays behind');
  assert.ok(worstGap < 9, `the whole pack must stay within 9 m of the runner; worst gap ${worstGap.toFixed(2)} m`);
});

test('v1.18 the red-X Smiler nest never gives up and closes on a stopped runner', () => {
  const { room } = makeRoom(0x13007);
  room.addPlayer('p1', '测试员');
  room.start('p1', 7);
  // Isolate the nest: remove the opening horde so only the six trap Smilers
  // are measured.
  room.monsters = room.monsters.filter((monster) => !monster.horde);
  const map = room.map;
  const player = room.players.get('p1');
  const marked = map.sideDoors.find((door) => door.marked);
  player.x = marked.x;
  player.z = marked.z - marked.wallZ * 3.9;
  room.handle('p1', { t: 'interact' });
  room.update(1 / 30);
  const traps = room.monsters.filter((monster) => monster.id.startsWith('trap-'));
  assert.equal(traps.length, 6);
  assert.ok(traps.every((monster) => monster.runChaser === true && monster.horde === false));
  assert.ok(traps.every((monster) => monster.mode === 'chase'), 'the nest wakes immediately');
  player.spawnProtection = 0;
  const centerZ = (Math.floor(map.size / 2) + 0.5 - map.size / 2) * CELL;
  const dt = 1 / 30;
  let seconds = 0;
  while (seconds < 12) {
    player.x += PLAYER.SPRINT_SPEED * dt;
    player.z = centerZ;
    room.handle('p1', {
      t: 'state', level: 7, x: player.x, z: player.z, yaw: Math.PI / 2, pitch: 0,
      lookX: 1, lookZ: 0, moving: true, sprinting: true, crouching: false, flash: false,
    });
    room.update(dt);
    seconds += dt;
    assert.ok(
      traps.every((monster) => monster.mode === 'chase'),
      `the Smiler nest gave up ${seconds.toFixed(1)} s after the door opened`,
    );
  }
  const runningGaps = traps.map((monster) => Math.hypot(monster.x - player.x, monster.z - player.z));
  assert.ok(Math.max(...runningGaps) < 8, `the whole nest must keep up; farthest gap ${Math.max(...runningGaps).toFixed(2)} m`);
  assert.equal(player.alive, true);
  // Stop. Give the player a large HP pool just to observe the approach and
  // the first hits without ending the room simulation.
  player.hp = 1000;
  seconds = 0;
  while (seconds < 3) {
    room.update(dt);
    seconds += dt;
    assert.ok(traps.every((monster) => monster.mode === 'chase'));
  }
  const stoppedGaps = traps.map((monster) => Math.hypot(monster.x - player.x, monster.z - player.z));
  assert.ok(Math.min(...stoppedGaps) <= 2.2, `a Smiler must close to attack range; nearest ${Math.min(...stoppedGaps).toFixed(2)} m`);
  assert.ok(player.hp < 1000, 'the nest must land attacks once it catches the stopped runner');
});

test('v1.18 restarting Level ! closes the side doors again and removes the old Smiler nest', () => {
  const { room, sent } = makeRoom(0x13007);
  room.addPlayer('p1', '测试员');
  room.start('p1', 7);
  const oldMap = room.map;
  const oldMarked = oldMap.sideDoors.find((door) => door.marked);
  const player = room.players.get('p1');
  player.x = oldMarked.x;
  player.z = oldMarked.z - oldMarked.wallZ * 3.9;
  room.handle('p1', { t: 'interact' });
  assert.equal(oldMarked.opened, true);
  assert.equal(oldMap.grid[oldMarked.cellZ][oldMarked.cellX], 0);
  assert.equal(room.monsters.filter((monster) => monster.id.startsWith('trap-')).length, 6);
  room.handle('p1', { t: 'restartLevel' });
  assert.equal(room.level, 7, 'restarting keeps the same level');
  assert.notEqual(room.map, oldMap, 'the map is rebuilt');
  const freshMarked = room.map.sideDoors.find((door) => door.marked);
  assert.equal(room.map.sideDoors.every((door) => !door.opened), true);
  assert.equal(room.map.grid[freshMarked.cellZ][freshMarked.cellX], 1, 'the door cell must be solid wall again');
  assert.equal(room.monsters.filter((monster) => monster.id.startsWith('trap-')).length, 0, 'the old nest must be gone');
  assert.equal(room.monsters.filter((monster) => monster.horde).length, 10);
  assert.ok(room.items.every((item) => !item.taken && (!item.container || !item.container.opened)));
  assert.ok(
    messagesOfType(sent, 'event').some((entry) => entry.message.kind === 'sideDoorOpened' && entry.message.doorId === oldMarked.id),
    'the first attempt really opened the marked door',
  );
  // The fresh red-X door can be opened again and spawns a new nest of six.
  const again = room.players.get('p1');
  again.x = freshMarked.x;
  again.z = freshMarked.z - freshMarked.wallZ * 3.9;
  room.handle('p1', { t: 'interact' });
  assert.equal(freshMarked.opened, true);
  assert.equal(room.monsters.filter((monster) => monster.id.startsWith('trap-')).length, 6);
  assert.ok(room.monsters.slice(-6).every((monster) => monster.runChaser === true));
});

test('v1.13 sanity collapse causes hallucinations but never hidden HP drain', () => {
  const { room, sent } = makeRoom(0x5a117e);
  room.addPlayer('p1', '测试员');
  room.start('p1', 0);
  const player = room.players.get('p1');
  room.monsters = [];
  player.spawnProtection = 0;
  player.hp = 100;
  player.sanity = 0;
  for (let index = 0; index < 110; index += 1) room.update(0.1);
  assert.equal(player.hp, 100, 'low sanity must not directly drain health');
  assert.equal(player.alive, true);
  assert.ok(player.sanity > 0, 'sanity should recover slowly when safe');
  assert.ok(messagesOfType(sent, 'event').some((entry) => entry.message.kind === 'hallucination' && entry.message.playerId === 'p1'));
});

test('v1.13 team wipe restarts the same level automatically', () => {
  const { room } = makeRoom(0x11e5);
  room.addPlayer('p1', '甲');
  room.addPlayer('p2', '乙');
  room.start('p1', 1);
  const levelBefore = room.level;
  room.players.get('p1').alive = false;
  room.players.get('p2').alive = false;
  room._checkPartyState();
  assert.equal(room.phase, 'failed');
  assert.ok(room.restartTimer > 0);
  for (let index = 0; index < 30; index += 1) room.update(0.1);
  assert.equal(room.phase, 'playing');
  assert.equal(room.level, levelBefore, 'wipe restarts the current level, never back to Lv0');
  assert.equal(room.players.get('p1').alive, true);
  assert.equal(room.players.get('p2').alive, true);
});

test('v1.13 slides spawn once in L1/pool, require unanimous voting, kill on the trap and teleport on the rest', () => {
  const { room, sent } = makeRoom(0x51de);
  room.addPlayer('p1', '甲');
  room.addPlayer('p2', '乙');
  room.start('p1', 1);
  assert.equal(room.slides.length, 3);
  assert.equal(room.slidesUsed, true, 'slides exist only once per run');
  const slides = room.slides.map((slide) => ({ ...slide }));
  const p1 = room.players.get('p1');
  const p2 = room.players.get('p2');
  room.slideTrapIndex = 2;
  p1.x = slides[0].x; p1.z = slides[0].z;
  p2.x = slides[1].x; p2.z = slides[1].z;
  room.handle('p1', { t: 'slide', slideId: slides[0].id });
  assert.equal(room.level, 1, 'one vote is not enough');
  room.handle('p2', { t: 'slide', slideId: slides[1].id });
  assert.equal(room.level, 1, 'different votes must not resolve');
  p2.x = slides[0].x; p2.z = slides[0].z;
  room.handle('p1', { t: 'slide', slideId: slides[0].id });
  room.handle('p2', { t: 'slide', slideId: slides[0].id });
  assert.notEqual(room.level, 1, 'a safe slide teleports to another level');
  assert.equal(room.slides.length, 0);
  room.level = 2;
  room._loadLevel(false);
  assert.equal(room.slides.length, 0, 'slides must not respawn later in the same run');

  const trap = makeRoom(0x7a9);
  trap.room.addPlayer('p3', '丙');
  trap.room.start('p3', 1);
  trap.room.slideTrapIndex = 0;
  const victim = trap.room.players.get('p3');
  const trapSlide = trap.room.slides[0];
  victim.x = trapSlide.x; victim.z = trapSlide.z;
  trap.room.handle('p3', { t: 'slide', slideId: trapSlide.id });
  assert.equal(trap.room.phase, 'failed');
  assert.equal(trap.room.players.get('p3').alive, false);
  assert.equal(trap.room.level, 1, 'the trap wipes the team on the same level before auto restart');
  void sent;
});

test('v1.13 wall phase is low-probability, advances to the next level and is rate-limited', () => {
  const { room } = makeRoom(0x9a11);
  room.addPlayer('p1', '撞墙者');
  room.start('p1', 0);
  const player = room.players.get('p1');
  player.x = room.map.start.x - 1.6; // pressed up against the west wall
  player.z = room.map.start.z;
  player.lookX = -1; player.lookZ = 0; player.yaw = -Math.PI / 2;
  player.spawnProtection = 0;
  room.elapsed = 10;
  room.aiRand = () => 0.5;
  room.handle('p1', { t: 'phase' });
  assert.equal(room.level, 0, 'a high random roll must fail the low-probability phase attempt');
  room.elapsed = 20;
  room.aiRand = () => 0;
  room.handle('p1', { t: 'phase' });
  assert.equal(room.level, 1, 'a successful wall phase enters the next level');
});

test('v1.13.2 mainline skips Level ! and Red Room; dev can still start them', () => {
  const { room } = makeRoom(0x1302);
  room.addPlayer('p1', '甲');
  room.addPlayer('p2', '乙');
  room.start('p1', 6);
  completeObjectives(room, 'p1');
  const p1 = room.players.get('p1');
  p1.x = room.map.exit.x;
  p1.z = room.map.exit.z;
  room.handle('p1', { t: 'interact' });
  assert.equal(room.level, 8, 'L6 exit jumps over the now-special Level ! to the mall');
  assert.equal(room.tasks[0].puzzle.type, 'mastermind');

  room.level = MAIN_LEVEL_INDICES.at(-1);
  room._loadLevel(false);
  completeObjectives(room, 'p1');
  p1.x = room.map.exit.x;
  p1.z = room.map.exit.z;
  room.handle('p1', { t: 'interact' });
  assert.equal(room.phase, 'won', 'finishing the final mainline chapter wins the run');
  assert.equal(room.level, LEVELS.length);

  // Developer starts remain available for both special layers.
  const { room: dev } = makeRoom(0x7777);
  dev.addPlayer('p1', '测试员');
  assert.equal(dev.start('p1', 7), true);
  assert.equal(dev.level, 7);
  assert.equal(dev.escapeRun, true);
  dev.phase = 'lobby';
  dev.level = 0;
  assert.equal(dev.start('p1', 14), true);
  assert.equal(dev.level, 14);
  assert.equal(dev.noEscape, true);
});

test('v1.13.2 Red Room is a no-exit dead zone with no entities or puzzles', () => {
  const { room, sent } = makeRoom(0x0a01);
  room.addPlayer('p1', '甲');
  room.start('p1', 14);
  const config = LEVELS[14];
  assert.equal(config.displayIndex, '0.1');
  assert.equal(config.survivalLevel, 3);
  assert.equal(config.environment, '死区');
  assert.equal(room.level, 14);
  assert.equal(room.tasks.length, 0);
  assert.equal(room.monsters.length, 0);
  assert.equal(room.escapeRun, false);
  assert.equal(room.noEscape, true);
  assert.equal(room.objectives.powered, false);
  const p = room.players.get('p1');
  p.x = room.map.exit.x;
  p.z = room.map.exit.z;
  sent.length = 0;
  room.handle('p1', { t: 'interact' });
  assert.equal(room.level, 14, 'the Red Room exit must not advance');
  assert.equal(room.phase, 'playing');
  assert.equal(room._checkPower(true), false);
  assert.ok(messagesOfType(sent, 'toast').some((entry) => entry.message.text.includes('无路可逃')));
});

test('v1.13.2 walking floor-fall drops the WHOLE party into Level ! or Red Room', () => {
  const { room } = makeRoom(0xfa11);
  room.addPlayer('p1', '甲');
  room.addPlayer('p2', '乙');
  room.start('p1', 0);
  room.elapsed = 10;
  room.aiRand = () => 0.9;
  room.handle('p1', { t: 'fall' });
  assert.equal(room.level, 0, 'a high roll fails the low-probability fall');
  room.elapsed = 20;
  let call = 0;
  room.aiRand = () => (call++ === 0 ? 0 : 0.9);
  room.handle('p1', { t: 'fall' });
  assert.equal(room.level, 14, 'floor fall only chooses special dangerous layers; roll 0.9 picks Red Room');
  assert.equal(room.returnMainLevel, 0, 'the main chapter is remembered for the way back');
  assert.ok([...room.players.values()].every((player) => player.alive), 'all teammates are teleported together and remain alive');
  const bothSpawnInSpecial = [...room.players.values()].every((player) => Math.hypot(player.x - room.map.start.x, player.z - room.map.start.z) < 8);
  assert.equal(bothSpawnInSpecial, true);
  const after = room.level;
  room.elapsed = 30;
  room.handle('p1', { t: 'fall' });
  assert.equal(room.level, after, 'walking inside a special layer cannot chain-fall again');
});

test('v1.18 after Level ! becomes a main chapter, floor falls only choose Red Room', () => {
  const { room } = makeRoom(0xfa11);
  room.addPlayer('p1', '甲');
  room.addPlayer('p2', '乙');
  room.start('p1', 0);
  const player = room.players.get('p1');
  const visited = [];
  // Record the destination without actually leaving the normal level, so the
  // same run can take several falls in a row.
  room._enterSpecialLevel = (dangerIndex, source, playerId) => {
    visited.push({ dangerIndex, source, playerId });
  };
  const fall = (roll) => {
    room.elapsed = 0;
    room.fallCooldown = 0;
    room.aiRand = typeof roll === 'function' ? roll : () => roll;
    room._triggerFall(player);
  };
  fall(0);
  fall(0);
  assert.deepEqual(visited.map((entry) => entry.dangerIndex), [14, 14]);
  assert.equal(room.floorFallLevelBangCount, 0, 'Level ! is no longer a floor-fall target');
  const before = visited.length;
  fall(0.005);
  assert.equal(visited.length, before + 1, 'the 1.8% band still succeeds');
  assert.equal(visited.at(-1).dangerIndex, 14);
  fall(0.5);
  assert.equal(visited.length, before + 1, 'a roll above 1.8% fails');
  assert.ok(visited.every((entry) => entry.source === 'fall'));
});

test('v1.13.2 Level ! is now a main chapter and its elevator advances to The End', () => {
  const { room } = makeRoom(0xbab3);
  room.addPlayer('p1', '甲');
  room.start('p1', 7);
  room.returnMainLevel = 3;
  const p = room.players.get('p1');
  p.x = room.map.exit.x;
  p.z = room.map.exit.z;
  room.handle('p1', { t: 'interact' });
  assert.equal(room.level, 26, 'mainline Level ! advances to The End (index 26)');
});

test('v1.13.2 host restart-level revives everyone, refreshes loot/entities and clears inventories', () => {
  const { room, sent } = makeRoom(0x2e57);
  room.addPlayer('p1', '房主');
  room.addPlayer('p2', '客人');
  room.start('p1', 1);
  const p1 = room.players.get('p1');
  const p2 = room.players.get('p2');
  p1.inv.almond = 2;
  p2.alive = false;
  p2.hp = 0;
  room.items[0].taken = true;
  const beforeItems = room.items.length;
  const beforeMonsters = room.monsters.length;
  room.handle('p2', { t: 'restartLevel' });
  assert.equal(room.players.get('p1').inv.almond, 2, 'non-host may not restart the level');
  room.handle('p1', { t: 'restartLevel' });
  assert.equal(room.level, 1, 'restart-level keeps the current level');
  assert.equal(room.phase, 'playing');
  assert.ok([...room.players.values()].every((player) => player.alive && player.hp === 100), 'everyone is revived');
  assert.ok([...room.players.values()].every((player) => Object.values(player.inv).every((count) => count === 0)), 'carried items are cleared');
  assert.equal(room.items.every((item) => !item.taken), true, 'level loot is refreshed');
  assert.equal(room.items.length, beforeItems);
  assert.equal(room.monsters.length, beforeMonsters, 'entities are refreshed from the map');
  assert.ok(messagesOfType(sent, 'toast').some((entry) => entry.message.text.includes('重启了本层')));
});

test('v1.15 snapshots run at 20 Hz and carry timestamps for client interpolation', () => {
  const { room, sent } = makeRoom();
  room.addPlayer('p1', 'A');
  room.addPlayer('p2', 'B');
  room.start('p1');
  sent.length = 0;
  for (let index = 0; index < 40; index += 1) room.update(0.05);
  const snaps = messagesOfType(sent, 'snap');
  assert.ok(snaps.length >= 39 && snaps.length <= 40, `expected ~40 snapshots in 2 seconds, got ${snaps.length}`);
  assert.ok(snaps.every((entry) => entry.target === null), 'snapshots are broadcast to everyone');
  assert.ok(snaps.every((entry) => typeof entry.message.serverTime === 'number'));
  assert.ok(snaps.every((entry) => Array.isArray(entry.message.players) && entry.message.players.length === 2));
  assert.ok(snaps.every((entry) => Array.isArray(entry.message.monsters)));
});

test('v1.16 new entities spawn in their levels and follow their ambush / hunter profiles', () => {
  const expectations = [
    [1, 'skinstealer'],
    [3, 'hound'],
    [6, 'wretch'],
    [8, 'scratcher'],
    [10, 'deathmoth'],
    [12, 'watcher'],
    [13, 'wretch'],
  ];
  for (const [levelIndex, type] of expectations) {
    const { room } = makeRoom(0x1600 + levelIndex * 97);
    room.addPlayer('p1', '测试员');
    room.start('p1', levelIndex);
    assert.ok(room.monsters.some((monster) => monster.type === type), `LEVEL ${levelIndex} should contain ${type}`);
  }

  // The Watcher waits like the Skin-Stealer, then springs when approached.
  const { room: pool } = makeRoom(0x604ce);
  pool.addPlayer('p1', '测试员');
  pool.start('p1', 12);
  const player = pool.players.get('p1');
  player.spawnProtection = 0;
  const watcher = pool.monsters.find((monster) => monster.type === 'watcher');
  assert.ok(watcher);
  assert.equal(watcher.mode, 'disguised');
  watcher.x = player.x + 1.2;
  watcher.z = player.z;
  pool._updateHound(watcher, 0.1);
  assert.equal(watcher.mode, 'chase', 'a Watcher should ambush a nearby player');
});

test('v1.21 the five new chapters use the new themes and spawn their video-roster entities', () => {
  const expectations = [
    [15, 'cathedral', { killjoys: 1, kitties: 1 }],
    [16, 'ossuary', { bone_thieves: 2 }],
    [17, 'partyhall', { party_hosts: 1, jesters: 1 }],
    [18, 'toyroom', { kitties: 2 }],
    [19, 'circus', { jesters: 2, killjoys: 1 }],
  ];
  const typeOf = {
    bone_thieves: 'bone_thief',
    party_hosts: 'party_host',
    killjoys: 'killjoy',
    kitties: 'kitty',
    jesters: 'jester',
  };
  for (const [levelIndex, theme, counts] of expectations) {
    const config = LEVELS[levelIndex];
    assert.equal(config.theme, theme);
    const { room } = makeRoom(0x2100 + levelIndex * 13);
    room.addPlayer('p1', '测试员');
    room.start('p1', levelIndex);
    for (const [key, count] of Object.entries(counts)) {
      assert.equal(
        room.monsters.filter((monster) => monster.type === typeOf[key]).length,
        count,
        `LEVEL ${levelIndex} ${key}`,
      );
    }
  }
  // The Violet Cathedral is a real basilica layout: narthex, nave, aisles,
  // transept crossing and a narrow chancel whose north wall holds the exit.
  const { room: cathedral } = makeRoom(0x12121);
  cathedral.addPlayer('p1', '测试员');
  cathedral.start('p1', 15);
  const map = cathedral.map;
  const size = map.size;
  const cx = Math.floor(size / 2);
  assert.equal(size, 39);
  assert.equal(map.grid[1][1], 0);
  assert.equal(map.grid[6][cx - 3], 0, 'narthex opens west of the nave');
  assert.equal(map.grid[19][cx], 0, 'nave center floor');
  assert.equal(map.grid[19][cx - 4], 0, 'west side aisle');
  assert.equal(map.grid[19][6], 0, 'transept crossing');
  assert.equal(map.exit.cellX, cx, 'exit is centered in the chancel');
  assert.equal(map.exit.cellZ, size - 5, 'exit sits at the far chancel cell');
  assert.equal(map.grid[map.exit.cellZ][map.exit.cellX], 0);
  // The party hall is mostly open, with pillar/kiosk islands instead of maze walls.
  const { room: hall } = makeRoom(0x12122);
  hall.addPlayer('p1', '测试员');
  hall.start('p1', 17);
  let walkable = 0;
  for (const row of hall.map.grid) for (const cell of row) if (cell === 0) walkable += 1;
  const ratio = walkable / (hall.map.size * hall.map.size);
  assert.ok(ratio > 0.55 && ratio < 0.95, `party hall should be broadly open (got ${ratio.toFixed(2)})`);
});

test('v1.21 Kitty freezes while watched and advances when the player looks away', () => {
  const { room } = makeRoom(0x12123);
  room.addPlayer('p1', '测试员');
  room.start('p1', 18);
  room.monsters = room.monsters.filter((monster) => monster.type === 'kitty');
  assert.equal(room.monsters.length, 2);
  const player = room.players.get('p1');
  const kitty = room.monsters[0];
  player.spawnProtection = 0;
  player.hp = 100;
  kitty.attackCd = 99;
  const size = room.map.size;
  let pair = null;
  for (let z = 2; z < size - 2 && !pair; z += 1) {
    for (let x = 2; x < size - 3; x += 1) {
      if (room.map.grid[z][x] === 0 && room.map.grid[z][x + 1] === 0) {
        pair = { x, z };
        break;
      }
    }
  }
  assert.ok(pair, 'map needs a two-cell open corridor');
  const a = cellToWorld(pair.x, pair.z, size);
  const b = cellToWorld(pair.x + 1, pair.z, size);
  player.x = a.x;
  player.z = a.z;
  player.lookX = 1;
  player.lookZ = 0;
  kitty.x = b.x;
  kitty.z = b.z;
  kitty.mode = 'patrol';
  kitty.targetId = null;
  room.update(0.05);
  assert.equal(kitty.mode, 'frozen', "a Kitty in the player's view must freeze");
  const frozenX = kitty.x;
  player.lookX = -1;
  player.lookZ = 0;
  room.update(0.05);
  assert.equal(kitty.mode, 'chase', 'looking away lets the Kitty move again');
  assert.ok(kitty.x < frozenX - 0.05, 'the Kitty should close the gap while unobserved');
});

test('v1.21 Bone Thief steals one supply and flees; Killjoy douses the torch', () => {
  const { room: crypt, sent: cryptSent } = makeRoom(0x12124);
  crypt.addPlayer('p1', '测试员');
  crypt.start('p1', 16);
  crypt.monsters = crypt.monsters.filter((monster) => monster.type === 'bone_thief');
  const thief = crypt.monsters[0];
  const prey = crypt.players.get('p1');
  prey.spawnProtection = 0;
  prey.hp = 100;
  prey.inv.almond = 2;
  prey.inv.battery = 0;
  prey.inv.bandage = 0;
  prey.inv.sedative = 0;
  prey.inv.energy = 0;
  thief.x = prey.x + 1;
  thief.z = prey.z;
  thief.mode = 'chase';
  thief.targetId = prey.id;
  thief.attackCd = 0;
  thief.flee = 0;
  crypt._updateHound(thief, 0.016);
  assert.equal(prey.inv.almond, 1, 'the thief should take one supply');
  assert.equal(thief.mode, 'flee');
  assert.ok(thief.flee > 5, 'the thief should run for several seconds');
  const steal = messagesOfType(cryptSent, 'event').find((entry) => entry.message.kind === 'steal');
  assert.ok(steal, 'a steal event should inform the party');

  const { room: circus } = makeRoom(0x12125);
  circus.addPlayer('p1', '测试员');
  circus.start('p1', 19);
  circus.monsters = circus.monsters.filter((monster) => monster.type === 'killjoy');
  const killjoy = circus.monsters[0];
  const victim = circus.players.get('p1');
  victim.spawnProtection = 0;
  victim.hp = 100;
  victim.sanity = 100;
  victim.wantFlash = true;
  victim.flash = true;
  killjoy.x = victim.x + 1;
  killjoy.z = victim.z;
  circus._updateKilljoy(killjoy, 0.2);
  assert.equal(victim.flash, false, 'the Killjoy snuffs the active flashlight');
  assert.ok(victim.sanity < 100, 'the Killjoy drains sanity at close range');
});

test('v1.21 Party Host buffs nearby Partygoers and hunters alert their pack', () => {
  const { room } = makeRoom(0x12126);
  room.addPlayer('p1', '测试员');
  room.start('p1', 17);
  const partygoer = room.monsters.find((monster) => monster.type === 'partygoer');
  const host = room.monsters.find((monster) => monster.type === 'party_host');
  const ally = room.monsters.find((monster) => monster.type === 'jester');
  assert.ok(partygoer && host);
  partygoer.x = host.x + 2;
  partygoer.z = host.z;
  partygoer.hostBuff = 0;
  room._updatePartyHost(host, 0.016);
  assert.ok(partygoer.hostBuff > 0, 'Party Host aura should mark nearby Partygoers');
  if (ally) {
    const player = room.players.get('p1');
    ally.mode = 'patrol';
    ally.x = host.x + 3;
    ally.z = host.z;
    host.mode = 'chase';
    const allyDistance = Math.hypot(ally.x - host.x, ally.z - host.z);
    assert.ok(allyDistance < 14);
    room._alertPack(host, player);
    assert.equal(ally.mode, 'chase', 'a pack hunter within earshot should join the chase');
    assert.equal(ally.targetId, player.id);
    assert.ok(ally.alert > 0 && ally.alert <= 2.4, 'pack alert should be a short investigation window');
  }
});

test('v1.21 a hunter that keeps a chase gets a short surge instead of being outrun forever', () => {
  const { room, sent } = makeRoom(0x12128);
  room.addPlayer('p1', '测试员');
  room.start('p1', 0);
  room.monsters = room.monsters.filter((monster) => monster.type === 'hound');
  const hound = room.monsters[0];
  const player = room.players.get('p1');
  player.spawnProtection = 0;
  hound.x = player.x + 6;
  hound.z = player.z;
  hound.mode = 'chase';
  hound.targetId = player.id;
  hound.alert = 5;
  hound.lastSeenX = player.x;
  hound.lastSeenZ = player.z;
  hound.attackCd = 99;
  hound.surgeCd = 0;
  hound.growlCd = 99;
  hound.surge = 0;
  room._updateHound(hound, 0.016);
  assert.ok(hound.surge > 0, 'a sustained chase should trigger a surge window');
  assert.ok(hound.surgeCd > 5, 'the next surge is gated by a cooldown');
  assert.ok(
    messagesOfType(sent, 'event').some((entry) => entry.message.kind === 'roar' && entry.message.monsterId === hound.id),
    'the surge should announce itself with a roar/cue event',
  );
});

test('v1.21 the death event tells a dead host whether a living teammate remains', () => {
  const { room, sent } = makeRoom(0x12127);
  room.addPlayer('p1', '房主');
  room.addPlayer('p2', '客人');
  room.start('p1', 0);
  const host = room.players.get('p1');
  const guest = room.players.get('p2');
  host.spawnProtection = 0;
  guest.spawnProtection = 0;
  host.hp = 1;
  room._damagePlayer(host, 50, 0, 'hound');
  const firstDeath = messagesOfType(sent, 'event').find((entry) => entry.message.kind === 'death' && entry.message.targetId === 'p1');
  assert.equal(firstDeath.message.othersAlive, true, 'the host can still spectate a living guest');
  guest.hp = 1;
  room._damagePlayer(guest, 50, 0, 'hound');
  const secondDeath = messagesOfType(sent, 'event').find((entry) => entry.message.kind === 'death' && entry.message.targetId === 'p2');
  assert.equal(secondDeath.message.othersAlive, false, 'the last survivor has nobody to spectate');
  assert.equal(room.phase, 'failed');
});

test('v1.26 Level 188 is a hotel floor: collect four CRT TVs, then solve the Mastermind TV wall', () => {
  const config = LEVELS[20];
  assert.equal(config.name, '百叶窗');
  assert.equal(config.displayIndex, '188');
  assert.equal(config.theme, 'hotel188');
  assert.equal(config.layout, 'hotel188');
  assert.equal(config.puzzle, 'mastermind');
  assert.equal(config.tasks[0].type, 'tvwall');
  assert.equal(config.crtTvs, 4);
  assert.equal(config.spiders, 1);
  assert.equal(config.special, undefined);

  const { room, sent } = makeRoom(0x12600);
  room.addPlayer('p1', '测试员');
  room.start('p1', 20);
  const player = room.players.get('p1');
  const task = room.tasks[0];
  assert.equal(task.puzzle.type, 'mastermind');
  assert.equal(room.map.exit.cellX, 21);
  assert.equal(room.map.exit.cellZ, 43, 'the exit belongs to the southern TV room');
  assert.equal(room._publicTask(task).locked, true);
  assert.equal(room._publicTask(task).lockReason, '电视墙还缺 4 台 CRT 电视机');
  assert.equal(room.monsters.filter((monster) => monster.type === 'spider').length, 1);
  assert.equal(room.monsters.some((monster) => monster.type === 'window'), false);

  player.x = task.x;
  player.z = task.z;
  room.handle('p1', { t: 'solvePuzzle', taskId: task.id, answer: expectedAnswer(task.puzzle) });
  assert.equal(room.tasks[0].done, false, 'the TV wall rejects answers before the four CRT sets arrive');
  assert.ok(messagesOfType(sent, 'toast', 'p1').at(-1).message.text.includes('还缺 4 台 CRT'));

  const crts = room.items.filter((item) => item.type === 'crt');
  assert.equal(crts.length, 4);
  for (const item of crts) {
    teleportToItem(room, 'p1', item);
    if (item.container && !item.container.opened) room.handle('p1', { t: 'openContainer', itemId: item.id });
    room.handle('p1', { t: 'pickup', itemId: item.id });
  }
  assert.equal(room.objectives.tvs, 4);
  assert.equal(room._publicTask(task).locked, false);
  assert.equal(room.objectives.powered, false, 'TVs alone do not open the exit');

  teleportToItem(room, 'p1', task);
  room.handle('p1', { t: 'solvePuzzle', taskId: task.id, answer: expectedAnswer(task.puzzle) });
  assert.equal(room.tasks[0].done, true);
  assert.equal(room.objectives.powered, true);
  player.x = room.map.exit.x;
  player.z = room.map.exit.z;
  room.handle('p1', { t: 'interact' });
  assert.equal(room.phase, 'won', 'Level 188 now closes the mainline run');
});

test('v1.26 the glass-gallery spider ignores a crouched player in the hide lane and patrols its zone', () => {
  const { room } = makeRoom(0x12601);
  room.addPlayer('p1', '测试员');
  room.start('p1', 20);
  const player = room.players.get('p1');
  const spider = room.monsters.find((monster) => monster.type === 'spider');
  assert.ok(spider);
  const size = room.map.size;
  const hideSpot = cellToWorld(37, 4, size);
  player.spawnProtection = 0;
  player.x = hideSpot.x;
  player.z = hideSpot.z;
  player.crouching = true;
  player.moving = true;
  player.sprinting = true;
  player.flash = true;
  spider.mode = 'patrol';
  spider.targetId = null;
  spider.alert = 0;
  spider.attackCd = 0;
  room._updateHound(spider, 0.05);
  assert.notEqual(spider.mode, 'chase', 'crouching behind the glass breaks the spider lock');
  assert.equal(spider.targetId, null);

  const zone = room.map.spiderZone;
  assert.ok(zone);
  for (let i = 0; i < 24; i += 1) {
    const cell = room._randomSpiderPatrolCell(spider);
    assert.ok(cell, 'a patrol target must exist inside the glass gallery');
    assert.ok(cell.x >= zone.x0 && cell.x <= zone.x1 && cell.z >= zone.z0 && cell.z <= zone.z1);
  }

  player.crouching = false;
  spider.mode = 'patrol';
  spider.targetId = null;
  spider.alert = 0;
  room._updateHound(spider, 0.05);
  assert.equal(spider.mode, 'chase', 'standing in the same spot lets the spider hear and lock on');
  assert.equal(spider.targetId, 'p1');
});

test('v1.26 the hidden seam at the end of the glass gallery enters Level 363 and Level 363 is inescapable', () => {
  const { room } = makeRoom(0x12602);
  room.addPlayer('p1', '测试员');
  room.addPlayer('p2', '队友');
  room.start('p1', 20);
  const player = room.players.get('p1');
  const seam = room.map.portals.find((portal) => portal.id === 'cheat-seam');
  assert.ok(seam, 'Level 188 has a dedicated glass-gallery seam');
  assert.equal(seam.targetLevel, 23);
  assert.equal(seam.targetPortal, 'cheat-arrival');
  assert.equal(seam.oneWay, true);
  player.portalCooldown = 0;
  assert.equal(room._usePortal(player, seam, true), 'level');
  assert.equal(room.level, 23);
  assert.equal(LEVELS[room.level].name, '你作弊了');
  assert.equal(room.entryInfo?.seamless, true);
  assert.equal(room.entryInfo?.source, 'seam');
  assert.equal(room.items.length, 0, 'the cheat room has no supplies');
  assert.equal(room.tasks.length, 0, 'the cheat room has no puzzles');
  assert.equal(room.monsters.length, 0, 'the cheat room has no entities');
  assert.equal(room.noEscape, true);
  assert.equal(room.phase, 'playing');
  assert.equal(room.map.portals.some((portal) => portal.id === 'cheat-arrival'), true);
  const arrival = room.map.portals.find((portal) => portal.id === 'cheat-arrival');
  assert.ok(Math.hypot(player.x - arrival.arriveX, player.z - arrival.arriveZ) < 1.2);
  assert.ok(Math.hypot(player.x - arrival.x, player.z - arrival.z) > arrival.radius, 'arrival does not bounce straight back');
  assert.equal(room._usePortal(player, arrival, true), 'none', 'the arrival anchor is one-way and has no return target');
  assert.equal(room.level, 23);
});

test('v1.28 physical Level 0 Manila room, liminal mirror, loop and double-sided portals', () => {
  const { room, sent } = makeRoom(0x12801);
  room.addPlayer('p1', '测试员');
  room.start('p1', 0);
  const player = room.players.get('p1');
  const manila = room.map.manilaRoom;
  assert.ok(manila);
  const center = cellToWorld(16, 16, room.map.size);
  player.x = center.x;
  player.z = center.z;
  player.hp = 40;
  player.sanity = 40;
  player.spawnProtection = 0;
  const hound = room.monsters.find((monster) => monster.type === 'hound');
  hound.mode = 'patrol';
  hound.targetId = null;
  hound.alert = 0;
  hound.attackCd = 0;
  hound.x = center.x + 5.5;
  hound.z = center.z;
  room.update(0.5);
  assert.equal(room.level, 0, 'entering Manila never leaves Level 0');
  assert.ok(player.hp > 40 && player.hp < 41, 'physical Manila room restores HP slowly');
  assert.ok(player.sanity > 40 && player.sanity < 42, 'physical Manila room restores sanity slowly');
  assert.notEqual(hound.mode, 'chase', 'hostile hunters do not lock onto a player inside Manila');
  assert.ok(messagesOfType(sent, 'toast', 'p1').some((entry) => entry.message.text.includes('马尼拉房间')));

  const gridWrong = room.map.portals.find((entry) => entry.id === 'liminal-grid-wrong');
  const mirrorArrive = room.map.portals.find((entry) => entry.id === gridWrong.targetPortal);
  assert.equal(room._usePortal(player, gridWrong, true), 'same');
  assert.equal(room.level, 0);
  assert.equal(player.gravityFlipped, true, 'the wrong wooden cell flips gravity');
  assert.ok(Math.abs(player.x - mirrorArrive.arriveX) < 0.001);
  assert.ok(Math.abs(player.z - mirrorArrive.arriveZ) < 0.001);

  const mirrorExit = room.map.portals.find((entry) => entry.id === 'liminal-mirror-exit');
  const loopStart = room.map.portals.find((entry) => entry.id === 'liminal-loop-start');
  room._usePortal(player, mirrorExit, true);
  assert.equal(room.level, 0);
  assert.equal(player.gravityFlipped, false, 'leaving the mirror room restores gravity');
  assert.ok(Math.abs(player.x - loopStart.arriveX) < 0.001);
  assert.ok(Math.abs(player.z - loopStart.arriveZ) < 0.001);

  const loopEnd = room.map.portals.find((entry) => entry.id === 'liminal-loop-end');
  room._usePortal(player, loopEnd, true);
  assert.equal(room.level, 0);
  assert.ok(Math.abs(player.x - loopStart.arriveX) < 0.001, 'the fault corridor loops back to its west end');
  assert.ok(Math.abs(player.z - loopStart.arriveZ) < 0.001);

  const doubleA = room.map.portals.find((entry) => entry.id === 'liminal-double-a');
  const doubleB = room.map.portals.find((entry) => entry.id === 'liminal-double-b');
  assert.equal(room._usePortal(player, doubleA, true), 'same');
  assert.ok(Math.abs(player.x - doubleB.arriveX) < 0.001);
  assert.ok(Math.abs(player.z - doubleB.arriveZ) < 0.001);
  assert.equal(room._usePortal(player, doubleB, true), 'same');
  assert.ok(Math.abs(player.x - doubleA.arriveX) < 0.001);
  assert.ok(Math.abs(player.z - doubleA.arriveZ) < 0.001);
  assert.deepEqual(room.map.specialProps.map((entry) => entry.type), ['portalGrid', 'portalPlane', 'portalPlane']);
});

test('v1.23 the red door is one-way, strips supplies, drains vitals and sends the party back on death', () => {
  const { room, sent } = makeRoom(0x654321);
  room.addPlayer('p1', '测试员');
  room.start('p1', 0);
  const player = room.players.get('p1');
  const redDoor = room.map.portals.find((portal) => portal.kind === 'red');
  assert.equal(room._usePortal(player, redDoor, true), 'level');
  assert.equal(room.level, 14);
  assert.equal(room.returnMainLevel, 0);
  assert.equal(room.items.length, 0, 'the red trap has no supplies');
  assert.equal(room.monsters.length, 0, 'the room kills with hunger/exhaustion, not entities');
  player.spawnProtection = 0;
  player.hp = 1.4;
  player.sanity = 100;
  room.update(0.25);
  room.update(0.25);
  room.update(0.25);
  assert.equal(player.alive, false, 'hunger/exhaustion eventually kills');
  assert.equal(player.hp, 0);
  assert.equal(
    messagesOfType(sent, 'event').filter((entry) => entry.message.kind === 'portal').length,
    0,
    'hidden seams must not announce themselves with a portal event',
  );
  for (let i = 0; i < 12; i += 1) room.update(0.25);
  assert.equal(room.level, 0, 'death wakes the party back in the main level');
  assert.equal(room.phase, 'playing');
  assert.equal(player.alive, true);
  assert.equal(player.hp, 100);
});

test('v1.23 Manila food heals immediately and M.E.G. files are delivered only to the picker', () => {
  const { room, sent } = makeRoom(0xabcdef);
  room.addPlayer('p1', '读者');
  room.addPlayer('p2', '旁观者');
  room.start('p1', 21);
  const reader = room.players.get('p1');
  const fileItem = room.items.find((item) => item.type === 'megfile');
  assert.ok(fileItem);
  reader.x = fileItem.x;
  reader.z = fileItem.z;
  room.handle('p1', { t: 'openContainer', itemId: fileItem.id });
  room.handle('p1', { t: 'pickup', itemId: fileItem.id });
  const megEvents = messagesOfType(sent, 'event', 'p1').filter((entry) => entry.message.kind === 'megfile');
  assert.equal(megEvents.length, 1);
  assert.match(megEvents[0].message.title, /M\.E\.G\./);
  assert.ok(megEvents[0].message.body.length > 40);
  assert.equal(room.items.find((entry) => entry.id === fileItem.id).taken, true);

  const food = room.items.find((item) => item.type === 'ration');
  assert.ok(food);
  reader.x = food.x;
  reader.z = food.z;
  reader.hp = 40;
  reader.sanity = 40;
  room.handle('p1', { t: 'openContainer', itemId: food.id });
  room.handle('p1', { t: 'pickup', itemId: food.id });
  assert.equal(reader.hp, 58);
  assert.equal(reader.sanity, 45);
  assert.equal(food.taken, true);
  assert.ok(Object.values(reader.inv).every(Number.isFinite), 'instant food never corrupts the inventory counters');
  assert.equal(room.monsters.length, 0);

  // Re-entering Manila must not respawn a document this run already read.
  // Level 22 is The Hub since v1.31, so re-entry is simulated by reloading the
  // same level rather than through the retired gallery portal.
  const takenDoc = fileItem.docId;
  assert.equal(room._usePortal(reader, room.map.portals.find((entry) => entry.id === 'manila-return-0'), true), 'level');
  assert.equal(room.level, 0);
  room.level = 21;
  room._loadLevel(true);
  const remainingFiles = room.items.filter((item) => item.type === 'megfile');
  assert.equal(remainingFiles.length, 1);
  assert.notEqual(remainingFiles[0].docId, takenDoc);
});

test('v1.24 every-level hidden seams loop locally, silently and without swapping layers', () => {
  for (const levelIndex of [1, 3, 7, 14]) {
    const { room, sent } = makeRoom(0x1a2b3c + levelIndex);
    room.addPlayer('p1', '测试员');
    room.start('p1', levelIndex);
    const player = room.players.get('p1');
    const first = room.map.portals.find((portal) => portal.id === 'seam-loop-a');
    const second = room.map.portals.find((portal) => portal.id === 'seam-loop-b');
    assert.ok(first && second, `L${levelIndex} should expose its generic seam pair`);
    assert.equal(first.hidden, true);
    assert.equal(first.seamless, true);
    player.spawnProtection = 999;
    player.x = first.x;
    player.z = first.z;
    player.portalCooldown = 0;
    sent.length = 0;
    const beforeLevel = room.level;
    room.update(0.05);
    assert.equal(room.level, beforeLevel, 'a loop seam never swaps the layer');
    assert.ok(Math.abs(player.x - second.arriveX) < 0.001);
    assert.ok(Math.abs(player.z - second.arriveZ) < 0.001);
    assert.equal(
      messagesOfType(sent, 'event').filter((entry) => entry.message.kind === 'portal').length,
      0,
      'hidden seams must not announce themselves',
    );
    assert.equal(
      messagesOfType(sent, 'toast').filter((entry) => /进入 /.test(entry.message.text)).length,
      0,
      'no level-entered toast should reveal a local seam',
    );
  }
});

test('v1.44 straight-corridor seam triggers preserve heading and arrive two cells behind', () => {
  const { room } = makeRoom(0x12701);
  room.addPlayer('p1', '测试员');
  room.start('p1', 11);
  const player = room.players.get('p1');
  const portal = room.map.portals.find((entry) => entry.id === 'seam-loop-a');
  const target = room.map.portals.find((entry) => entry.id === portal.targetPortal);
  assert.ok(portal.trigger && target);
  // A straight corridor slice: the trigger fills exactly one 4 m cell, not a
  // 2×2 corner quadrant.
  assert.equal(portal.trigger.x1 - portal.trigger.x0, CELL);
  assert.equal(portal.trigger.z1 - portal.trigger.z0, CELL);
  const center = portalCenter(portal);
  assert.ok(Math.abs(center.x - portal.x) < 0.001 && Math.abs(center.z - portal.z) < 0.001);
  assert.equal(portal.seamArrival, true);
  assert.equal(target.seamArrival, true);
  assert.ok(
    Math.abs(Math.hypot(target.arriveX - target.x, target.arriveZ - target.z) - CELL * 2) < 0.01,
    'the destination arrival point sits two cells behind its trigger',
  );

  player.x = portal.x;
  player.z = portal.z;
  player.y = 0.3;
  player.vy = 1;
  player.grounded = false;
  player.yaw = 0.7;
  player.pitch = -0.33;
  player.portalCooldown = 0;

  room.handle('p1', { t: 'portal', level: 11, portalId: portal.id });
  assert.equal(room.level, 11, 'a loop prediction never changes the layer');
  assert.ok(Math.abs(player.x - target.arriveX) < 0.001);
  assert.ok(Math.abs(player.z - target.arriveZ) < 0.001);
  assert.equal(portalContains(target, player.x, player.z), false, 'arrival starts outside the destination box');
  assert.equal(player.yaw, 0.7, 'generated seam pairs keep the source heading');
  assert.equal(player.pitch, -0.33, 'the camera pitch is not snapped on a loop seam');
  assert.equal(player.y, 0.3, 'vertical motion survives the seam');
  assert.equal(player.vy, 1);
  assert.equal(player.grounded, false);

  // The destination trigger is 10 m from the arrival point to its far edge.
  // During the 1.35 s cooldown no allowed speed can clear that span, so a
  // player walking straight must cross the trigger again: the seam loops.
  for (const speed of [PLAYER.CROUCH_SPEED, PLAYER.WALK_SPEED, PLAYER.SPRINT_SPEED]) {
    assert.ok(
      speed * 1.35 < CELL * 2 + CELL / 2,
      `speed ${speed} m/s must not leave the trigger box before the cooldown ends`,
    );
  }
  // Sprinting diagonal/north along the destination corridor: after the
  // cooldown the player is still inside the trigger box and the server sends
  // them back to the original seam's arrival point, not through the corridor.
  const heading = target.yaw + Math.PI; // from arrival toward the trigger
  player.x = target.arriveX + Math.sin(heading) * PLAYER.SPRINT_SPEED * 1.35;
  player.z = target.arriveZ + Math.cos(heading) * PLAYER.SPRINT_SPEED * 1.35;
  assert.equal(portalContains(target, player.x, player.z), true, 'sprinters are still inside the trigger at cooldown end');
  player.portalCooldown = 0;
  room.elapsed += 2;
  assert.equal(room._updatePortals(), false, 'a same-level loop does not replace the map');
  assert.ok(Math.abs(player.x - portal.arriveX) < 0.001, 'looping returns to the paired seam arrival');
  assert.ok(Math.abs(player.z - portal.arriveZ) < 0.001);
  assert.equal(portalContains(portal, player.x, player.z), false, 'looping arrival starts outside the paired box');

  // Server fallback without the prediction packet: standing on the trigger's
  // edge still counts as inside the whole corridor cell.
  const edge = { x: portal.trigger.x0 + 0.25, z: portal.trigger.z0 + 0.25 };
  player.x = edge.x;
  player.z = edge.z;
  player.portalCooldown = 0;
  room.elapsed += 2;
  assert.equal(room._updatePortals(), false, 'a same-level loop does not replace the map');
  assert.ok(Math.abs(player.x - target.arriveX) < 0.001);
  assert.ok(Math.abs(player.z - target.arriveZ) < 0.001);
});

test('v1.44 sprinting straight through paired seams loops for the whole run', () => {
  const { room } = makeRoom(0x14401);
  room.addPlayer('p1', '循环测试员');
  room.start('p1', 11);
  const player = room.players.get('p1');
  player.alive = true;
  const first = room.map.portals.find((entry) => entry.id === 'seam-loop-a');
  const second = room.map.portals.find((entry) => entry.id === 'seam-loop-b');
  assert.ok(first && second);
  assert.ok(Math.abs(first.yaw - second.yaw) < 1e-9, 'both seams face the same way');
  // Arrival sits behind each trigger. Walking opposite the inward vector from
  // an arrival point reaches that corridor's trigger, and after teleporting it
  // reaches the paired corridor's trigger the same way.
  const heading = first.yaw + Math.PI;
  const vx = Math.sin(heading) * PLAYER.SPRINT_SPEED;
  const vz = Math.cos(heading) * PLAYER.SPRINT_SPEED;
  player.x = first.arriveX;
  player.z = first.arriveZ;
  player.y = 0;
  player.portalCooldown = 0;
  room.elapsed = 0;
  const arrivals = [];
  const dt = 0.02;
  for (let step = 0; step < 500; step += 1) {
    room.elapsed += dt;
    player.x += vx * dt;
    player.z += vz * dt;
    const beforeX = player.x;
    const beforeZ = player.z;
    const levelBefore = room.level;
    assert.equal(room._updatePortals(), false, 'a same-level seam never replaces the map');
    assert.equal(room.level, levelBefore);
    if (player.x !== beforeX || player.z !== beforeZ) {
      const toFirst = Math.hypot(player.x - first.arriveX, player.z - first.arriveZ);
      const toSecond = Math.hypot(player.x - second.arriveX, player.z - second.arriveZ);
      assert.ok(Math.min(toFirst, toSecond) < 0.001, 'each teleport lands on a paired seam arrival');
      arrivals.push(toFirst < toSecond ? 'a' : 'b');
    }
    assert.ok(
      isWalkableWorld(room.map.grid, player.x, player.z, PLAYER.RADIUS),
      `player stays on a walkable corridor cell at step ${step}`,
    );
  }
  assert.ok(arrivals.length >= 5, `ten seconds of sprinting must loop repeatedly, got ${arrivals.length} hops`);
  assert.equal(new Set(arrivals).size, 2, 'the loop alternates between both seam corridors');
  for (let index = 1; index < arrivals.length; index += 1) {
    assert.notEqual(arrivals[index], arrivals[index - 1], 'consecutive hops alternate seams');
  }
  // The player must never escape to the corridor's far end after the first
  // teleport: a final position belongs to one of the two arrival zones.
  const finalToFirst = Math.hypot(player.x - first.arriveX, player.z - first.arriveZ);
  const finalToSecond = Math.hypot(player.x - second.arriveX, player.z - second.arriveZ);
  assert.ok(
    Math.min(finalToFirst, finalToSecond) < PLAYER.SPRINT_SPEED * 1.35 + CELL,
    'after ten seconds the player is still cycling within the seam corridors',
  );
});
