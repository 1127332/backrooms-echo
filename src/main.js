import './styles.css';
import { FINAL_MAIN_INDEX, ITEM_CAP, ITEM_INFO, LEVELS, MAIN_LEVELS, MONSTER_INFO, PLAYER, TASK_INFO } from '../shared/config.js';
import { AudioEngine } from './audio.js';
import { Game } from './game.js';
import { LocalSession, RemoteSession, getHttpHealthUrl, getOrCreatePlayerKey, getStoredServerUrl, getWebSocketUrl, saveServerUrl } from './net.js';
import { PuzzleUI } from './puzzle-ui.js';
import { KillCam } from './kill-cam.js';
import { makeNoiseDataUrl } from './textures.js';
import { isRoomSave, serializeRoom } from '../shared/room-save.js';
import { recommendedInterpolationDelay } from './net-smoothing.js';

const $ = (id) => document.getElementById(id);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const QUALITY_LABELS = { low: '低配', medium: '均衡', high: '清晰' };
const SOLO_SAVE_KEY = 'backrooms.soloSave.v1';
const LAST_ONLINE_ROOM_KEY = 'backrooms.lastOnlineRoom.v1';
const SOLO_SAVE_EVENTS = new Set(['pickup', 'containerOpen', 'task', 'doorOpen', 'sideDoorOpened', 'slide', 'floorFall', 'balanceFall', 'balanceClimb', 'failed']);
const RECONNECT_DELAYS = [400, 900, 1600, 2600, 4000, 5500];
const RECONNECT_MAX_ATTEMPTS = 6;

const state = {
  screen: 'landing',
  runKind: null, // 'solo' | 'online'
  session: null,
  pendingSession: null,
  pendingKind: null,
  pendingTimer: null,
  selfId: 'local',
  room: null,
  hostId: null,
  phase: 'lobby',
  level: 0,
  previewLevel: 0,
  paused: false,
  puzzleOpen: false,
  puzzleTaskId: null,
  inventoryOpen: false,
  devMode: false,
  devCollision: false,
  touch: false,
  audioMuted: false,
  hudMinimal: true,
  hudAccum: 0,
  compassNodes: [],
  teamSignature: '',
  levelIntroTimer: null,
  lastHud: null,
  spectateId: null,
  cutInId: null,
  cutInUntil: 0,
  keybinds: {},
  capturingKeybind: null,
  lockAttemptToken: 0,
  lockFallbackTimer: null,
  pingTimer: null,
  pingPendingAt: 0,
  pingMs: null,
  pingLastAt: 0,
  pingLastRttMs: null,
  pingJitterMs: 0,
  frameMs: 16.7,
  lastNetRefreshAt: 0,
  soloDirty: false,
  soloSaveAt: 0,
  soloSaveMeta: null,
  soloSaveWarned: false,
  saveSession: null,
  saves: { online: [], loaded: false, loading: false, error: null },
  reconnecting: false,
  reconnectAttempt: 0,
  reconnectSession: null,
  reconnectTimer: null,
  reconnectResponseTimer: null,
  reconnectRunId: 0,
  wasHunted: false,
};

const audio = new AudioEngine();
let game = null;
let puzzleUI = null;
let killCam = null;

const ui = {};

function cacheUi() {
  const ids = [
    'game-canvas', 'global-audio-btn', 'audio-btn-label', 'audio-mute-slash',
    'net-badge', 'net-badge-text', 'net-detail',
    'kill-cam',
    'landing', 'lobby', 'hud', 'pause-overlay', 'dead-overlay', 'failed-overlay', 'victory-overlay', 'help-modal', 'render-error',
    'name-input', 'solo-btn', 'create-btn', 'join-form', 'join-code', 'join-btn', 'help-btn', 'level-tabs',
    'dossier-num', 'dossier-tag', 'dossier-title', 'dossier-tagline', 'dossier-desc', 'dossier-objective', 'dossier-danger',
    'dossier-entities', 'dossier-items', 'dossier-index', 'dossier-body',
    'lobby-code', 'copy-code-btn', 'copy-invite-btn', 'lobby-players', 'lobby-count', 'lobby-status', 'lobby-start-btn', 'lobby-leave-btn',
    'hud-level-num', 'hud-level-total', 'hud-level-name', 'objective-main', 'obj-fuse', 'obj-fuse-text', 'obj-key', 'obj-key-text',
  'obj-tv', 'obj-tv-text', 'obj-ladder', 'obj-ladder-text',
    'objective-tasks', 'target-hint', 'target-arrow', 'target-label', 'target-distance',
    'exit-chip', 'exit-arrow', 'exit-distance', 'hud-room', 'hud-timer', 'team-strip', 'minimap-wrap',
    'compass-strip', 'level-intro', 'level-intro-code', 'level-intro-name', 'level-intro-tag', 'toasts',
    'interact-prompt', 'interact-key', 'interact-verb', 'interact-name', 'interact-detail',
    'hp-fill', 'hp-value', 'sanity-fill', 'sanity-value', 'stamina-fill', 'stamina-value', 'battery-fill', 'battery-value',
    'vitals-panel', 'inv-almond', 'inv-almond-count', 'inv-battery', 'inv-battery-count',
    'inv-bandage', 'inv-bandage-count', 'inv-sedative', 'inv-sedative-count', 'inv-energy', 'inv-energy-count',
    'flash-chip', 'flash-chip-text',
    'signal-state', 'signal-readout', 'damage-flash',
    'puzzle-modal', 'puzzle-kicker', 'puzzle-title', 'puzzle-intro', 'puzzle-body', 'puzzle-status', 'puzzle-submit', 'puzzle-close',
    'pause-eyebrow', 'pause-title', 'pause-desc', 'pause-foot', 'resume-btn', 'pause-leave-btn', 'quality-btn', 'quality-label',
    'hud-mode-btn', 'hud-mode-label',
    'dev-dock', 'dev-mode-toggle', 'dev-mode-hint', 'dev-start-btn',
    'dev-collision-toggle',
    'pause-dev-tools', 'pause-dev-level', 'pause-dev-jump',
    'dead-title', 'dead-desc', 'dead-leave-btn', 'failed-level', 'failed-team', 'retry-btn', 'failed-wait', 'failed-leave-btn',
    'victory-time', 'victory-levels', 'victory-party-count', 'victory-team', 'again-btn', 'victory-wait', 'victory-leave-btn',
    'help-close-btn', 'join-form', 'touch-controls', 'joystick', 'joystick-knob', 'look-pad',
    'continue-online-btn', 'continue-online-code', 'continue-solo-btn', 'continue-solo-level',
    'saves-btn', 'saves-modal', 'saves-close-btn', 'saves-refresh-btn', 'saves-status', 'saves-list',
    'reconnect-overlay', 'reconnect-status', 'reconnect-leave-btn',
    'hunt-banner', 'hunt-banner-text',
    'window-warning', 'window-warning-text',
    'anomaly-banner', 'anomaly-banner-text', 'red-room-layer',
    'meg-modal', 'meg-title', 'meg-body', 'meg-close-btn',
    'inventory-modal', 'inventory-grid', 'inventory-sanity-bar', 'inventory-sanity-fill', 'inventory-brain',
    'inventory-sanity-label', 'inventory-open-btn', 'inventory-close-btn',
    'touch-e', 'touch-f', 'touch-q', 'touch-r', 'touch-crouch', 'touch-sprint', 'touch-jump', 'touch-pause',
  ];
  for (const id of ids) ui[id.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = $(id);
  // The vitals panel is located by class; the dedicated id is optional.
  ui.vitalsPanel = document.querySelector('.vitals');
  ui.signalReadout = document.querySelector('.signal-readout');
}

function randomExplorerName() {
  return `流浪者${100 + Math.floor(Math.random() * 900)}`;
}

function loadSavedName() {
  try {
    const saved = localStorage.getItem('backrooms-echo-name');
    if (saved && saved.trim()) return saved.trim().slice(0, 12);
  } catch {
    // Storage can be unavailable in private or embedded contexts.
  }
  return randomExplorerName();
}

function saveName() {
  try {
    localStorage.setItem('backrooms-echo-name', currentName());
  } catch {
    // ignore
  }
}

function currentName() {
  const value = ui.nameInput?.value?.trim().slice(0, 12);
  return value || '无名流浪者';
}

function formatTime(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function refreshQualityLabel() {
  if (!game || !ui.qualityLabel) return;
  const quality = game.getQuality?.() ?? 'medium';
  ui.qualityLabel.textContent = game.voxel
    ? `画质：${QUALITY_LABELS[quality] ?? quality} · WebGL 3D 方块世界`
    : `画质：${QUALITY_LABELS[quality] ?? quality} · 内部分辨率 ${game.W}×${game.H}`;
}

function applyHudMode(announce = false) {
  document.getElementById('hud')?.classList.toggle('is-minimal', state.hudMinimal);
  if (ui.hudModeLabel) ui.hudModeLabel.textContent = `界面：${state.hudMinimal ? '清爽' : '完整'}`;
  if (announce) {
    showToast(
      state.hudMinimal ? '界面：清爽模式（按 H 可显示完整信息）' : '界面：完整模式（按 H 切回清爽界面）',
      'info',
      2400,
    );
  }
}

function toggleHudMode() {
  state.hudMinimal = !state.hudMinimal;
  applyHudMode(true);
  audio.uiClick();
}

function initAudio() {
  audio.init();
  audio.resume();
}

// ---------------------------------------------------------------------------
// Toasts and cinematic feedback
// ---------------------------------------------------------------------------

function showToast(text, tone = 'info', duration = 3800) {
  if (!ui.toasts || !text) return;
  while (ui.toasts.children.length >= 5) {
    ui.toasts.firstElementChild?.remove();
  }
  const node = document.createElement('div');
  node.className = `toast toast-${tone}`;
  const span = document.createElement('span');
  span.textContent = text;
  node.append(span);
  ui.toasts.append(node);
  window.setTimeout(() => {
    node.classList.add('is-leaving');
    window.setTimeout(() => node.remove(), 360);
  }, duration);
}

function showMegDocument(title, body) {
  if (!ui.megModal) return;
  // Reading a document is a deliberate interruption: release the pointer so
  // the close button is clickable, and pause behind the modal. Closing the
  // document reveals the normal resume card, so touch and drag-look players
  // keep a reliable way back into the run as well.
  game?.exitPointerLock?.();
  game?.setControlActive(false);
  if (state.screen === 'playing') showPauseOverlay('paused');
  ui.megTitle.textContent = title || 'M.E.G. 文件';
  ui.megBody.textContent = body || '';
  ui.megModal.classList.add('is-open');
  ui.megModal.setAttribute('aria-hidden', 'false');
}

function hideMegDocument() {
  if (!ui.megModal) return;
  ui.megModal.classList.remove('is-open');
  ui.megModal.setAttribute('aria-hidden', 'true');
}

function triggerDamageFlash() {
  if (!ui.damageFlash) return;
  ui.damageFlash.classList.remove('is-hit');
  // Force a reflow so repeated hits restart the CSS animation.
  void ui.damageFlash.offsetWidth;
  ui.damageFlash.classList.add('is-hit');
}

function resetFx() {
  const style = document.documentElement.style;
  style.setProperty('--fear', '0');
  style.setProperty('--pain', '0');
  clearHallucinationVisuals();
}

// ---------------------------------------------------------------------------
// Dossier / attract backdrop
// ---------------------------------------------------------------------------

function levelCode(info) {
  if (info.displayIndex === '0.1') return 'L0.1';
  if (info.displayIndex === '!') return 'L!';
  if (info.displayIndex === 'HUB') return 'HUB';
  if (info.displayIndex) return `L${info.displayIndex}`;
  const rank = MAIN_LEVELS.findIndex((level) => level.index === info.index);
  return `L${rank >= 0 ? rank : info.index}`;
}

function fillDossier(info) {
  const index = LEVELS.indexOf(info);
  const config = info;
  ui.dossierNum.textContent = config.displayIndex ? (config.displayIndex === '!' ? 'L!' : config.displayIndex) : String(config.index).padStart(2, '0');
  ui.dossierTag.textContent = config.subtitle.split('·')[1]?.trim() || config.subtitle;
  ui.dossierIndex.textContent = `${String(index + 1).padStart(2, '0')} / ${String(LEVELS.length).padStart(2, '0')}`;
  ui.dossierTitle.textContent = config.name;
  ui.dossierTagline.textContent = `“${config.tagline}”`;
  ui.dossierDesc.textContent = config.description;
  if (config.safeRoom) {
    ui.dossierObjective.textContent = '安全屋 · 没有怪物，搜刮食物与 M.E.G. 文件；墙角接缝会无缝带回大厅或通往回廊。';
  } else if (config.portalComplex) {
    ui.dossierObjective.textContent = '空间异常 · 走进回环，找到长廊中段的侧门，或从镜像房倒着重力走回枢纽。';
  } else if (config.redTrap) {
    ui.dossierObjective.textContent = '无路可逃 · 单向红室没有物资与出口，死亡是唯一离开方式。';
  } else if (config.cheatRoom) {
    ui.dossierObjective.textContent = '永恒监禁 · 无限重复的白色空房间，没有谜题，也没有出口。';
  } else if (config.noEscape) {
    ui.dossierObjective.textContent = '无路可逃 · 死区里没有谜题，也没有出口。';
  } else if (config.layout === 'levelfun') {
    ui.dossierObjective.textContent = '享乐层 · 蹲到蛋糕桌下躲开派对客，找到白瓷砖房的彩色滑梯去 Poolrooms。';
  } else if (config.wretchBlind) {
    ui.dossierObjective.textContent = '熄灯层 · 按 M 打开 LiDAR 看墙与红点；蹲下不动让盲眼 Wretch 失去目标，找到亮灯走廊。';
  } else if (config.autoPowered) {
    ui.dossierObjective.textContent = `无需解谜 · 沿大厅前进，找到${config.exitName ?? '出口'}前往下一层。`;
  } else if (config.chaseRun) {
    ui.dossierObjective.textContent = '管道梦 · 沿笔直管道向东跑，出口在走廊东端；不要回头。';
  } else if (config.escapeRun) {
    ui.dossierObjective.textContent = '警报已拉响 · 一路狂奔到回廊尽头，别回头。';
  } else {
    const objectiveParts = (config.tasks ?? []).map(
      (task) => `${TASK_INFO[task.type]?.action ?? task.type} ×${task.count}`,
    );
    if (config.fuses) objectiveParts.push(`保险丝 ×${config.fuses}`);
    if (config.crtTvs) objectiveParts.push(`搬运 CRT 电视机 ×${config.crtTvs}`);
    if (config.ladderParts) objectiveParts.push(`梯子零件 ×${config.ladderParts}`);
    if (config.elevatorKeys) objectiveParts.push(`电梯钥匙 ×${config.elevatorKeys}`);
    if (config.mothJellies) objectiveParts.push(`飞蛾果冻 ×${config.mothJellies}`);
    if (config.vhsTapes) objectiveParts.push(`录像带 ×${config.vhsTapes}`);
    if (config.kingSurvival) objectiveParts.push(`撑过 Animated King ${config.kingSurvival} 秒`);
    if (config.keycard) objectiveParts.push('门禁卡 ×1');
    ui.dossierObjective.textContent = `${objectiveParts.join(' + ')}，解除出口门锁。`;
  }
  const entityCounts = {
    hound: config.hounds ?? 0,
    smiler: config.smilers ?? 0,
    partygoer: config.partygoers ?? 0,
    skinstealer: config.skinstealers ?? 0,
    faceling: config.facelings ?? 0,
    bacteria: config.bacterias ?? 0,
    clump: config.clumps ?? 0,
    watcher: config.watchers ?? 0,
    scratcher: config.scratchers ?? 0,
    deathmoth: config.deathmoths ?? 0,
    wretch: config.wretches ?? 0,
    bone_thief: config.bone_thieves ?? 0,
    party_host: config.party_hosts ?? 0,
    killjoy: config.killjoys ?? 0,
    kitty: config.kitties ?? 0,
    jester: config.jesters ?? 0,
    window: config.windows ?? 0,
    spider: config.spiders ?? 0,
  };
  const threats = [];
  for (const [type, count] of Object.entries(entityCounts)) {
    if (count) threats.push(`${MONSTER_INFO[type].name} ×${count}`);
  }
  ui.dossierDanger.innerHTML = '';
  const dangerStrong = document.createElement('strong');
  dangerStrong.textContent = config.safeRoom
    ? '安全屋 · 无敌对实体 · 持续恢复'
    : config.portalComplex
      ? '空间异常 · 无敌对实体 · 小心单向循环'
      : config.cheatRoom
        ? '永恒监禁 · 没有出口 · 什么都没有'
        : config.noEscape
        ? '生存等级 3 · 死区 · 无敌对实体'
        : `${config.danger}风险`;
  dangerStrong.style.color = config.noEscape || ['高', '极高'].includes(config.danger) ? '#ff9b84' : config.danger === '中' ? '#f3cd82' : '#b5d99d';
  ui.dossierDanger.append(dangerStrong);
  if (threats.length) {
    const detail = document.createElement('span');
    detail.textContent = ` · ${threats.join(' / ')}`;
    detail.style.color = '#a69e8a';
    detail.style.fontSize = '0.75rem';
    ui.dossierDanger.append(detail);
  }

  ui.dossierEntities.replaceChildren();
  for (const [type, count] of Object.entries(entityCounts)) {
    if (count) ui.dossierEntities.append(makeEntityCard(type, count));
  }
  if (!threats.length) {
    const none = document.createElement('span');
    none.className = 'entity-card';
    none.textContent = '未侦测到实体信号';
    ui.dossierEntities.append(none);
  }

  ui.dossierItems.replaceChildren();
  const items = [
    ['fuse', config.fuses],
    ['keycard', config.keycard ? 1 : 0],
    ['crt', config.crtTvs ?? 0],
    ['ladder_part', config.ladderParts ?? 0],
    ['almond', config.almonds],
    ['battery', config.batteries],
    ['bandage', config.bandages ?? 1],
    ['sedative', config.sedatives ?? 1],
    ['energy', config.energies ?? 1],
  ];
  for (const [type, count] of items) {
    if (!count) continue;
    const chip = document.createElement('span');
    chip.className = 'item-chip';
    chip.textContent = `${ITEM_INFO[type].name} ×${count}`;
    ui.dossierItems.append(chip);
  }
  for (const type of config.foods ?? []) {
    const chip = document.createElement('span');
    chip.className = 'item-chip';
    chip.textContent = `${ITEM_INFO[type].name} ×1`;
    ui.dossierItems.append(chip);
  }
  if (config.megfiles) {
    const chip = document.createElement('span');
    chip.className = 'item-chip';
    chip.textContent = `${ITEM_INFO.megfile.name} ×${config.megfiles}`;
    ui.dossierItems.append(chip);
  }
}

function makeEntityCard(type, count) {
  const info = MONSTER_INFO[type];
  const card = document.createElement('span');
  card.className = 'entity-card';
  const orb = document.createElement('i');
  orb.className = 'entity-orb';
  orb.style.color = info.color;
  const name = document.createElement('span');
  name.textContent = info.name;
  const small = document.createElement('small');
  small.textContent = `×${count} · ${info.subtitle}`;
  card.append(orb, name, small);
  return card;
}

function updateDossier(info, animate = true) {
  const tabButtons = [...ui.levelTabs.querySelectorAll('.level-tab')];
  const index = LEVELS.indexOf(info);
  for (const button of tabButtons) {
    const active = Number(button.dataset.level) === index;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', active ? 'true' : 'false');
  }
  if (!animate) {
    fillDossier(info);
    return;
  }
  ui.dossierBody.classList.add('is-switching');
  window.setTimeout(() => {
    fillDossier(info);
    ui.dossierBody.classList.remove('is-switching');
  }, 130);
}

function selectPreview(index, withSound = true) {
  const info = LEVELS[index];
  if (!info || !game) return;
  if (withSound) {
    initAudio();
    audio.uiClick();
  }
  state.previewLevel = index;
  game.previewLevel(index);
  audio.setTheme(info.theme);
  updateDossier(info, true);
  updateDevUI();
}

// ---------------------------------------------------------------------------
// Screens and overlays
// ---------------------------------------------------------------------------

function setScreen(screen) {
  state.screen = screen;
  document.body.dataset.screen = screen;
  if (screen !== 'playing') {
    document.body.classList.remove('is-spectating');
    document.body.classList.remove('is-hunted');
    document.body.classList.remove('is-glitching', 'is-glitch-zero');
    document.body.classList.remove('is-gravity-flipped', 'is-red-trap');
    document.documentElement.style.setProperty('--glitch', '0');
    if (ui.huntBanner) ui.huntBanner.hidden = true;
    if (ui.windowWarning) ui.windowWarning.hidden = true;
    if (ui.anomalyBanner) ui.anomalyBanner.hidden = true;
    hideMegDocument();
    state.wasHunted = false;
    const spectatorBar = document.getElementById('spectator-bar');
    if (spectatorBar) spectatorBar.hidden = true;
  }
  for (const layer of document.querySelectorAll('[data-screen-layer]')) {
    layer.classList.toggle('is-active', layer.dataset.screenLayer === screen);
  }
  if (screen !== 'playing') {
    hidePauseOverlay();
    clearLockFallbackTimer();
    game?.setDragLook(false);
  }
  if (screen !== 'playing' && state.puzzleOpen) puzzleUI?.close();
  if (screen !== 'playing' && state.inventoryOpen) closeInventory({ relock: false });
}

function showPauseOverlay(reason = 'paused') {
  state.paused = true;
  game?.setControlActive(false);
  ui.touchCrouch?.classList.remove('is-active');
  ui.touchSprint?.classList.remove('is-active');
  document.body.classList.add('is-paused');
  ui.pauseOverlay.classList.add('is-open');
  const online = state.runKind === 'online';
  if (reason === 'start') {
    ui.pauseEyebrow.textContent = 'READY / 准备进入';
    ui.pauseTitle.textContent = '点击下方按钮，开始探索。';
    ui.pauseDesc.textContent = state.touch
      ? '使用左侧摇杆移动，在右侧空白区域拖动视角。准备好后就开始吧。'
      : '鼠标会被锁定用于观察四周；按 Esc 可随时暂停。进入后先低头看一眼墙纸，再决定往哪走。';
    ui.pauseFoot.textContent = state.touch ? '触屏操作时请保持横屏或竖屏舒适握持。' : '点击“进入探索”后浏览器会请求锁定鼠标指针。';
    ui.resumeBtn.innerHTML = '进入探索 <span aria-hidden="true">→</span>';
  } else if (online) {
    ui.pauseEyebrow.textContent = 'PAUSED / 联机进行中';
    ui.pauseTitle.textContent = '队友还在等你。';
    ui.pauseDesc.textContent = state.touch
      ? '你已经暂停了操作，但联机房间仍在继续运行。怪物不会等任何人。'
      : '你已经松开了鼠标，但联机房间仍在服务器上继续运行。潜行者不会暂停脚步，准备好就立刻回到走廊。';
    ui.pauseFoot.textContent = state.touch ? '点击“继续探索”关闭本面板。' : '点击“继续探索”重新锁定鼠标指针；按 Esc 可再次暂停。';
    ui.resumeBtn.innerHTML = '继续探索 <span aria-hidden="true">→</span>';
  } else {
    ui.pauseEyebrow.textContent = 'PAUSED / 探索暂停';
    ui.pauseTitle.textContent = '先喘口气。';
    ui.pauseDesc.textContent = state.touch
      ? '单人探索已经暂停。检查一下物品，准备好后继续。'
      : '荧光灯的嗡鸣暂时停了下来。准备好后，点击下方按钮重新接管鼠标。';
    ui.pauseFoot.textContent = state.touch ? '点击“继续探索”即可返回游戏。' : '点击“继续探索”后会重新锁定鼠标指针；按 Esc 可再次暂停。';
    ui.resumeBtn.innerHTML = '继续探索 <span aria-hidden="true">→</span>';
  }
  const restartLevelBtn = document.getElementById('restart-level-btn');
  if (restartLevelBtn) {
    restartLevelBtn.hidden = !isRunHost();
    restartLevelBtn.disabled = !isRunHost() || !state.session;
    restartLevelBtn.textContent = state.runKind === 'online' ? '重启本层（仅房主）' : '重启本层';
  }
  if (game?.dragLook) {
    ui.pauseEyebrow.textContent = 'PAUSED / 拖拽视角';
    ui.pauseDesc.textContent =
      reason === 'start'
        ? '当前浏览器没有锁定鼠标，已使用拖拽视角：按住鼠标左键拖动观察四周，WASD 移动，Esc 暂停。'
        : '当前为拖拽视角模式。按住鼠标左键拖动观察四周；联机时房间仍在服务器上继续运行。';
    ui.pauseFoot.textContent = '点击“继续探索”会再次尝试锁定鼠标；锁定不可用时会自动回到拖拽视角。';
  }
  refreshNetBadge();
  refreshQualityLabel();
  updateDevUI();
}

function hidePauseOverlay() {
  state.paused = false;
  document.body.classList.remove('is-paused');
  ui.pauseOverlay?.classList.remove('is-open');
}

function openPuzzleOverlay(task) {
  if (!task?.puzzle || state.puzzleOpen || state.screen !== 'playing' || !game || game.dead) return;
  initAudio();
  audio.uiClick();
  state.puzzleOpen = true;
  state.puzzleTaskId = task.id;
  state.paused = true;
  game.setControlActive(false);
  game.setTouchMove?.(0, 0);
  game.setTouchState?.('sprint', false);
  game.setTouchState?.('crouch', false);
  ui.touchCrouch?.classList.remove('is-active');
  ui.touchSprint?.classList.remove('is-active');
  ui.pauseOverlay?.classList.remove('is-open');
  document.body.classList.remove('is-paused');
  if (document.pointerLockElement) document.exitPointerLock();
  puzzleUI.open(task, {
    onSubmit: (taskId, answer) => {
      game.submitPuzzle(taskId, answer);
    },
    onClose: () => {
      state.puzzleOpen = false;
      state.puzzleTaskId = null;
      if (state.reconnecting) return;
      if (state.screen !== 'playing' || !game || game.dead || !game.self.alive) return;
      state.paused = false;
      if (state.touch) {
        game.setControlActive(true);
        audio.resume?.();
        return;
      }
      game.requestPointerLock();
      window.setTimeout(() => {
        if (state.screen === 'playing' && !state.puzzleOpen && !game.isPointerLocked() && !state.paused) {
          showPauseOverlay('paused');
        }
      }, 520);
    },
  });
}

function openHelp() {
  initAudio();
  audio.uiClick();
  ui.helpModal.classList.add('is-open');
}

function closeHelp() {
  ui.helpModal.classList.remove('is-open');
}

// ---------------------------------------------------------------------------
// v1.70 — official-style inventory. Press I to open; 12 slots on the left and
// the sanity bar + brain icon on the right. Sanity is no longer a permanent
// HUD bar: this panel is the only place it is shown.
// ---------------------------------------------------------------------------
const INVENTORY_ITEM_ORDER = ['almond', 'battery', 'bandage', 'sedative', 'energy'];

function renderInventory(force = false) {
  if (!ui.inventoryGrid || !game || !state.inventoryOpen) return;
  const inv = game.self?.inv ?? {};
  const entries = INVENTORY_ITEM_ORDER
    .map((type) => [type, Number(inv[type]) || 0])
    .filter(([, count]) => count > 0);
  if (game.self?.hasFlashlight) entries.push(['flashlight', 1]);
  const keySignature = entries
    .map(([type]) => `${type}:${state.keybinds?.[type === 'flashlight' ? 'flash' : type] ?? ''}`)
    .join('|');
  const signature = `${entries.map(([type, count]) => `${type}:${count}`).join('|')}#${keySignature}#${game.self?.wantFlash ? 'on' : 'off'}`;
  if (!force && ui.inventoryGrid.dataset.signature === signature) return;
  ui.inventoryGrid.dataset.signature = signature;
  ui.inventoryGrid.replaceChildren();
  for (let index = 0; index < 12; index += 1) {
    const entry = entries[index];
    if (!entry) {
      const empty = document.createElement('div');
      empty.className = 'inventory-slot is-empty';
      empty.setAttribute('aria-hidden', 'true');
      ui.inventoryGrid.append(empty);
      continue;
    }
    const [type, count] = entry;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `inventory-slot${type === 'flashlight' ? ' is-flashlight' : ''}`;
    button.dataset.item = type;
    button.title = type === 'flashlight'
      ? `${ITEM_INFO.flashlight.name} · 点击开/关`
      : `${ITEM_INFO[type]?.name ?? type} · 点击使用`;
    const key = document.createElement('kbd');
    key.textContent = keyLabel(state.keybinds?.[type === 'flashlight' ? 'flash' : type]);
    const glyph = document.createElement('span');
    glyph.className = `inv-glyph glyph-${type}`;
    glyph.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span');
    name.className = 'inventory-slot-name';
    name.textContent = ITEM_INFO[type]?.short ?? type;
    const amount = document.createElement('span');
    amount.className = 'inventory-slot-count';
    amount.textContent = type === 'flashlight' ? (game.self?.wantFlash ? 'ON' : 'OFF') : `×${count}`;
    button.append(key, glyph, name, amount);
    ui.inventoryGrid.append(button);
  }
}

function updateInventorySanity(hud = null) {
  if (!ui.inventoryBrain) return;
  const current = hud ?? state.lastHud ?? game?.getHudState?.();
  const sanity = clamp(Number(current?.sanity ?? game?.self?.sanity ?? 100), 0, 100);
  const stage = sanity < 25 ? 'collapse' : sanity < 50 ? 'shaken' : 'stable';
  ui.inventoryBrain.dataset.stage = stage;
  ui.inventoryBrain.setAttribute('aria-label', `理智 ${Math.round(sanity)} / 100`);
  if (ui.inventorySanityFill) ui.inventorySanityFill.style.width = `${sanity.toFixed(1)}%`;
  if (ui.inventorySanityBar) ui.inventorySanityBar.setAttribute('aria-valuenow', String(Math.round(sanity)));
  if (ui.inventorySanityLabel) {
    ui.inventorySanityLabel.textContent = stage === 'collapse'
      ? 'CRITICAL / 崩溃边缘'
      : stage === 'shaken'
        ? 'UNSTABLE / 开始失真'
        : 'STABLE / 稳定';
  }
}

function openInventory() {
  if (state.inventoryOpen || state.screen !== 'playing' || state.paused || state.puzzleOpen || state.reconnecting) return;
  if (!game || game.dead || !game.self?.alive) return;
  state.inventoryOpen = true;
  game.setControlActive(false);
  game.setTouchMove?.(0, 0);
  game.setTouchState?.('sprint', false);
  game.setTouchState?.('crouch', false);
  ui.touchCrouch?.classList.remove('is-active');
  ui.touchSprint?.classList.remove('is-active');
  if (document.pointerLockElement) document.exitPointerLock();
  ui.inventoryModal?.classList.add('is-open');
  ui.inventoryModal?.setAttribute('aria-hidden', 'false');
  document.body.classList.add('is-inventory-open');
  renderInventory(true);
  updateInventorySanity();
}

function closeInventory({ relock = true } = {}) {
  if (!state.inventoryOpen) return;
  state.inventoryOpen = false;
  ui.inventoryModal?.classList.remove('is-open');
  ui.inventoryModal?.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('is-inventory-open');
  if (!relock) return;
  if (state.screen !== 'playing' || state.puzzleOpen || state.paused || state.reconnecting) return;
  if (!game || game.dead || !game.self?.alive) return;
  if (state.touch) {
    game.setControlActive(true);
    audio.resume?.();
    return;
  }
  if (game.dragLook) {
    game.setControlActive(true);
    return;
  }
  game.requestPointerLock();
  window.setTimeout(() => {
    if (state.screen === 'playing' && !state.inventoryOpen && !state.puzzleOpen
      && !game.isPointerLocked() && !state.paused) {
      showPauseOverlay('paused');
    }
  }, 520);
}

function toggleInventory() {
  if (state.inventoryOpen) closeInventory();
  else openInventory();
}

function setupInventoryUi() {
  ui.inventoryOpenBtn?.addEventListener('click', () => {
    initAudio();
    audio.uiClick();
    openInventory();
  });
  ui.inventoryCloseBtn?.addEventListener('click', () => {
    audio.uiClick?.();
    closeInventory();
  });
  ui.inventoryModal?.addEventListener('click', (event) => {
    if (event.target.closest?.('[data-close-inventory]')) closeInventory();
  });
  ui.inventoryGrid?.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-item]');
    if (!button || !game) return;
    const type = button.dataset.item;
    if (type === 'flashlight') {
      game.toggleFlash();
    } else {
      game.useItem(type);
      audio.use?.(type);
    }
    window.setTimeout(() => renderInventory(true), 120);
  });
}

function renderResultTeam(container, team) {
  if (!container) return;
  container.replaceChildren();
  for (const member of team || []) {
    const chip = document.createElement('span');
    chip.className = `result-team-chip${member.alive ? '' : ' is-dead'}`;
    const dot = document.createElement('i');
    dot.className = 'result-team-dot';
    dot.style.setProperty('--team-color', member.color || '#ddd');
    const name = document.createElement('span');
    name.textContent = member.isSelf ? `${member.name}（你）` : member.name;
    chip.append(dot, name);
    container.append(chip);
  }
}

function isRunHost() {
  return state.runKind === 'solo' || !state.hostId || state.hostId === state.selfId;
}

function syncHostControls() {
  const host = isRunHost();
  const restartLevelBtn = document.getElementById('restart-level-btn');
  if (restartLevelBtn) {
    restartLevelBtn.hidden = !host;
    restartLevelBtn.disabled = !host || !state.session;
    restartLevelBtn.textContent = state.runKind === 'online' ? '重启本层（仅房主）' : '重启本层';
  }
  if (state.screen === 'failed') {
    ui.retryBtn.style.display = host ? '' : 'none';
    ui.failedWait.classList.toggle('is-visible', !host);
    if (ui.retryBtn) ui.retryBtn.disabled = false;
    ui.failedLeaveBtn.textContent = state.runKind === 'solo' ? '返回主菜单' : '离开房间';
  } else if (state.screen === 'victory') {
    ui.againBtn.style.display = host ? '' : 'none';
    ui.victoryWait.classList.toggle('is-visible', !host);
    if (ui.againBtn) ui.againBtn.disabled = false;
    ui.victoryLeaveBtn.textContent = state.runKind === 'solo' ? '返回主菜单' : '离开房间';
  }
}

// ---------------------------------------------------------------------------
// Lobby rendering
// ---------------------------------------------------------------------------

function renderLobby(room) {
  ui.lobbyCode.textContent = room.code;
  ui.lobbyCount.textContent = `${room.players.length} / ${room.maxPlayers}`;
  ui.lobbyPlayers.replaceChildren();
  for (let index = 0; index < room.maxPlayers; index += 1) {
    const player = room.players[index];
    const card = document.createElement('div');
    if (!player) {
      card.className = 'lobby-player is-empty';
      card.textContent = '等待新的探索者…';
      ui.lobbyPlayers.append(card);
      continue;
    }
    card.className = `lobby-player${player.id === state.selfId ? ' is-self' : ''}`;
    const avatar = document.createElement('div');
    avatar.className = 'player-avatar';
    avatar.style.setProperty('--avatar-color', player.color);
    avatar.textContent = (player.name || '?').slice(0, 1).toUpperCase();
    const copy = document.createElement('div');
    copy.className = 'player-copy';
    const name = document.createElement('b');
    name.textContent = player.name;
    const status = document.createElement('small');
    status.textContent = player.isHost ? '房主 · 正在主持探索' : player.id === state.selfId ? '已准备就绪' : '已进入准备室';
    copy.append(name, status);
    card.append(avatar, copy);
    if (player.isHost) {
      const badge = document.createElement('span');
      badge.className = 'player-badge host';
      badge.textContent = '房主';
      card.append(badge);
    }
    if (player.id === state.selfId) {
      const badge = document.createElement('span');
      badge.className = 'player-badge you';
      badge.textContent = '你';
      card.append(badge);
    }
    ui.lobbyPlayers.append(card);
  }
  const host = room.hostId === state.selfId && room.phase === 'lobby';
  ui.lobbyStartBtn.style.display = host ? '' : 'none';
  ui.lobbyStartBtn.disabled = false;
  ui.lobbyStartBtn.innerHTML = '进入后室 <span aria-hidden="true">→</span>';
  if (host) {
    ui.lobbyStatus.textContent =
      room.players.length > 1
        ? `${room.players.length} 名探索者已就位，可以开始探索。`
        : '等待队友加入，或者直接开始探索。你的选择会同步给所有人。';
  } else {
    ui.lobbyStatus.textContent = '等待房主开始探索…';
  }
}

function setConnectBusy(kind) {
  state.connectBusy = true;
  ui.soloBtn.disabled = true;
  ui.createBtn.disabled = true;
  ui.joinBtn.disabled = true;
  ui.createBtn.innerHTML =
    kind === 'create'
      ? '<span class="btn-main" style="padding-top:8px">正在建立房间…</span>'
      : '<span class="btn-main" style="padding-top:8px">创建联机房间</span>';
  if (kind === 'join') ui.createBtn.innerHTML = '<span class="btn-main" style="padding-top:8px">创建联机房间</span>';
  ui.joinBtn.textContent = kind === 'join' ? '连接中…' : '加入房间';
}

function resetConnectButtons() {
  state.connectBusy = false;
  if (!ui.soloBtn) return;
  ui.soloBtn.disabled = false;
  ui.createBtn.disabled = false;
  ui.joinBtn.disabled = false;
  ui.createBtn.innerHTML =
    '<span class="btn-kicker">CO-OP</span><span class="btn-main">创建联机房间</span><span class="btn-arrow" aria-hidden="true">＋</span>';
  ui.joinBtn.textContent = '加入房间';
}

function clearPendingTimer() {
  if (state.pendingTimer) {
    window.clearTimeout(state.pendingTimer);
    state.pendingTimer = null;
  }
}

function cancelPendingConnection(message = null) {
  clearPendingTimer();
  const pending = state.pendingSession;
  state.pendingSession = null;
  state.pendingKind = null;
  if (pending) {
    try {
      pending.close();
    } catch {
      // ignore
    }
  }
  resetConnectButtons();
  if (message) showToast(message, 'danger');
}

// ---------------------------------------------------------------------------
// Session lifecycle
// ---------------------------------------------------------------------------

function sendToSession(message) {
  if (!state.session) return false;
  return state.session.send(message) !== false;
}

// ---------------------------------------------------------------------------
// Lightweight latency monitor (online rooms only)
// ---------------------------------------------------------------------------

function refreshNetBadge() {
  const online = state.runKind === 'online' && Boolean(state.session);
  const stale = state.pingMs != null && state.pingLastAt > 0 && performance.now() - state.pingLastAt > 6500;
  const delay = Math.round(game?.interpolationDelayMs ?? 90);
  const jitter = Math.max(0, Number(state.pingJitterMs) || 0);
  const stats = online ? state.session?.getStats?.() : null;
  const fps = Math.max(1, Math.round(1000 / Math.max(1, Number(state.frameMs) || 16.7)));
  if (ui.netBadge) {
    ui.netBadge.hidden = !online;
    if (online) {
      ui.netBadge.classList.remove('is-waiting', 'is-good', 'is-warn', 'is-bad');
      if (state.pingMs == null || stale) {
        ui.netBadge.classList.add(state.pingLastAt > 0 && stale ? 'is-bad' : 'is-waiting');
        ui.netBadgeText.textContent = state.pingLastAt > 0 && stale ? '网络 波动' : '联网 测速中';
      } else {
        const ms = Math.max(1, Math.round(state.pingMs));
        const quality = Math.max(ms, jitter * 2 + 20);
        ui.netBadge.classList.add(quality <= 90 ? 'is-good' : quality <= 180 ? 'is-warn' : 'is-bad');
        ui.netBadgeText.textContent = jitter >= 15 ? `联网 ${ms}ms · 抖${Math.round(jitter)}` : `联网 ${ms}ms`;
      }
      const snapRate = stats ? stats.snapshotsPerSec.toFixed(1) : '--';
      const kbps = stats ? Math.round(stats.bytesPerSec / 1024) : 0;
      const gap = stats ? Math.round(stats.maxGapMs) : 0;
      ui.netBadge.title =
        `服务器往返（2 秒采样）RTT ${state.pingMs == null ? '--' : Math.round(state.pingMs)}ms`
        + ` · 抖动 ${Math.round(jitter)}ms · 远端平滑缓冲 ${delay}ms · 本地 ${fps}FPS`
        + ` · 快照 ${snapRate}Hz · 最大快照间隔 ${gap}ms · 应用层下行 ${kbps}KB/s`;
    }
  }
  if (ui.netDetail) {
    ui.netDetail.hidden = !online;
    if (online) {
      const rtt =
        state.pingMs == null
          ? state.pingLastAt > 0
            ? '网络波动'
            : '测量中'
          : stale
            ? '网络波动'
            : `${Math.max(1, Math.round(state.pingMs))} ms`;
      const parts = [`RTT ${rtt}`, `抖动 ${Math.round(jitter)}ms`, `远端平滑 ${delay}ms`];
      if (stats) {
        parts.push(`快照 ${stats.snapshotsPerSec.toFixed(1)}Hz`);
        parts.push(`最大间隔 ${Math.round(stats.maxGapMs)}ms`);
        parts.push(`应用负载 ${Math.round(stats.bytesPerSec / 1024)}KB/s`);
      }
      parts.push(`本地 ${fps}FPS`);
      ui.netDetail.textContent = `网络：${parts.join(' · ')}`;
    }
  }
}

function startPingLoop() {
  if (state.pingTimer) window.clearInterval(state.pingTimer);
  state.pingMs = null;
  state.pingLastAt = 0;
  state.pingLastRttMs = null;
  state.pingJitterMs = 0;
  const sendPing = () => {
    if (state.runKind !== 'online' || !state.session) return;
    if (
      !state.reconnecting &&
      state.screen === 'playing' &&
      document.visibilityState === 'visible' &&
      state.pingLastAt &&
      performance.now() - state.pingLastAt > 12000
    ) {
      beginReconnect();
      return;
    }
    const sentAt = performance.now();
    state.pingPendingAt = sentAt;
    if (state.session.send({ t: 'ping', at: sentAt }) === false) {
      state.pingMs = null;
    }
    refreshNetBadge();
  };
  sendPing();
  state.pingTimer = window.setInterval(sendPing, 2000);
  refreshNetBadge();
}

function stopPingLoop() {
  if (state.pingTimer) {
    window.clearInterval(state.pingTimer);
    state.pingTimer = null;
  }
  state.pingPendingAt = 0;
  state.pingMs = null;
  state.pingLastAt = 0;
  state.pingLastRttMs = null;
  state.pingJitterMs = 0;
  game?.setInterpolationDelay(90);
  refreshNetBadge();
}

function handlePong(message) {
  if (state.runKind !== 'online' || !state.session) return;
  const sentAt = Number(message.at);
  if (!Number.isFinite(sentAt)) return;
  const rtt = Math.max(0, performance.now() - sentAt);
  if (rtt > 30000) return;
  if (state.pingLastRttMs != null) {
    const deviation = Math.abs(rtt - state.pingLastRttMs);
    state.pingJitterMs = state.pingJitterMs == null
      ? deviation
      : state.pingJitterMs * 0.75 + deviation * 0.25;
  } else {
    state.pingJitterMs = 0;
  }
  state.pingLastRttMs = rtt;
  state.pingMs = state.pingMs == null ? rtt : state.pingMs * 0.55 + rtt * 0.45;
  // Deeper interpolation buffer only for remote entities; local controls stay
  // untouched. Host on loopback stays near 90-100 ms; a guest on a 150 ms /
  // jittery link gets a larger buffer instead of stutter-and-snap playback.
  const targetDelay = recommendedInterpolationDelay(state.pingMs, state.pingJitterMs);
  game?.setInterpolationDelay(targetDelay);
  state.pingLastAt = performance.now();
  refreshNetBadge();
}

function disposeSession() {
  const current = state.session;
  state.session = null;
  stopPingLoop();
  if (current) {
    try {
      current.close();
    } catch {
      // ignore
    }
  }
  cancelPendingConnection(null);
}

function resetRunFlags() {
  state.runKind = null;
  state.room = null;
  state.hostId = null;
  state.phase = 'lobby';
  state.level = 0;
  state.teamSignature = '';
  state.lastHud = null;
  state.hudAccum = 0;
  hidePauseOverlay();
}

const DEV_STORAGE_KEY = 'backrooms-echo:dev-mode';
const DEV_COLLISION_KEY = 'backrooms-echo:dev-collision';

function setDevCollision(enabled, { persist = true, announce = true } = {}) {
  state.devCollision = Boolean(enabled);
  if (persist) {
    try {
      localStorage.setItem(DEV_COLLISION_KEY, state.devCollision ? '1' : '0');
    } catch {
      // Storage may be unavailable in private browsing.
    }
  }
  if (ui.devCollisionToggle) ui.devCollisionToggle.checked = state.devCollision;
  const effective = Boolean(state.devMode && state.devCollision);
  game?.setDevCollision?.(effective);
  if (announce) {
    showToast(
      effective
        ? '碰撞箱已开启：青色=墙体，黄色=隐藏接缝，绿色=玩家，红色=实体（B 键切换）'
        : '碰撞箱已关闭',
      effective ? 'good' : 'muted',
    );
  }
}

function setDevMode(enabled, { persist = true, announce = true } = {}) {
  state.devMode = Boolean(enabled);
  if (persist) {
    try {
      localStorage.setItem(DEV_STORAGE_KEY, state.devMode ? '1' : '0');
    } catch {
      // Private browsing may forbid storage; the toggle still works for this page.
    }
  }
  updateDevUI();
  if (announce) {
    showToast(
      state.devMode ? '开发者模式已开启：在档案页选择层级，然后直接开始单人探索' : '开发者模式已关闭',
      state.devMode ? 'good' : 'muted',
    );
  }
}

function updateDevUI() {
  if (!ui.devDock) return;
  const on = Boolean(state.devMode);
  ui.devDock.dataset.on = on ? 'true' : 'false';
  document.body.classList.toggle('dev-mode', on);
  if (ui.devModeToggle) ui.devModeToggle.checked = on;
  if (ui.devCollisionToggle) ui.devCollisionToggle.checked = Boolean(state.devCollision);
  game?.setDevCollision?.(Boolean(on && state.devCollision));
  if (ui.devModeHint) {
    ui.devModeHint.textContent = on
      ? '已开启：在档案页选中任意层级，然后直接开始单人探索；会跳过该层之前的全部进度。'
      : '开启后可以跳过解锁进度，直接从上方档案选中的层级开始单人探索。';
  }
  if (ui.devStartBtn) {
    ui.devStartBtn.hidden = !on;
    if (on) {
      const info = LEVELS[state.previewLevel] ?? LEVELS[0];
      ui.devStartBtn.innerHTML = `从 ${levelCode(info)} · ${info.name} 直接开始 <span aria-hidden="true">→</span>`;
    }
  }
  if (ui.pauseDevTools) {
    const canUse = on && state.runKind === 'solo' && state.screen === 'playing';
    ui.pauseDevTools.hidden = !canUse;
    if (canUse && ui.pauseDevLevel) {
      if (ui.pauseDevLevel.options.length !== LEVELS.length) {
        ui.pauseDevLevel.replaceChildren();
        for (const info of LEVELS) {
          const option = document.createElement('option');
          option.value = String(info.index);
          option.textContent = `${levelCode(info)}${info.special ? '（特殊）' : ''} · ${info.name}`;
          ui.pauseDevLevel.append(option);
        }
      }
      ui.pauseDevLevel.value = String(state.level ?? 0);
    }
  }
}

// ---------------------------------------------------------------------------
// v1.19: auto-save (online rooms live on the server; solo lives in localStorage)
// ---------------------------------------------------------------------------

function getLastOnlineRoom() {
  try {
    const code = (window.localStorage.getItem(LAST_ONLINE_ROOM_KEY) || '').trim().toUpperCase();
    return /^[A-Z0-9]{4}$/.test(code) ? code : '';
  } catch {
    return '';
  }
}

function rememberLastOnlineRoom(code) {
  if (!code) return;
  try {
    window.localStorage.setItem(LAST_ONLINE_ROOM_KEY, code);
  } catch {
    // ignore
  }
  updateContinueUi();
}

function forgetLastOnlineRoom(code = '') {
  try {
    const current = getLastOnlineRoom();
    if (!code || current === String(code).trim().toUpperCase()) {
      window.localStorage.removeItem(LAST_ONLINE_ROOM_KEY);
    }
  } catch {
    // ignore
  }
  updateContinueUi();
}

function updateContinueUi() {
  if (!ui.continueOnlineBtn || !ui.continueSoloBtn) return;
  const code = getLastOnlineRoom();
  ui.continueOnlineBtn.hidden = !code;
  if (ui.continueOnlineCode) ui.continueOnlineCode.textContent = code || '----';
  const meta = state.soloSaveMeta;
  ui.continueSoloBtn.hidden = !meta;
  if (meta && ui.continueSoloLevel) {
    const info = LEVELS[meta.level] ?? LEVELS[0];
    ui.continueSoloLevel.textContent = `L${meta.level} ${info.name}`;
  }
}

function readSoloSave() {
  try {
    const raw = window.localStorage.getItem(SOLO_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isRoomSave(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function refreshSoloSaveMeta() {
  const save = readSoloSave();
  state.soloSaveMeta = save
    ? { level: save.room.level ?? 0, savedAt: save.savedAt ?? 0, phase: save.room.phase }
    : null;
  updateContinueUi();
}

function clearSoloSave() {
  try {
    window.localStorage.removeItem(SOLO_SAVE_KEY);
  } catch {
    // ignore
  }
  state.soloSaveMeta = null;
  state.soloDirty = false;
  updateContinueUi();
}

function persistSoloSave(force = false) {
  if (state.runKind !== 'solo' || !state.session?.room) return false;
  const room = state.session.room;
  if (room.phase !== 'playing' && room.phase !== 'failed') return false;
  const now = performance.now();
  if (!force && now - state.soloSaveAt < 1000) return false;
  try {
    const record = serializeRoom(room, { reservedPlayers: [] });
    window.localStorage.setItem(SOLO_SAVE_KEY, JSON.stringify(record));
    state.soloSaveAt = now;
    state.soloDirty = false;
    state.soloSaveWarned = false;
    state.soloSaveMeta = { level: room.level, savedAt: record.savedAt, phase: room.phase };
    return true;
  } catch (error) {
    if (!state.soloSaveWarned) {
      state.soloSaveWarned = true;
      showToast('单人自动存档失败：浏览器存储空间不足或被禁用', 'warn', 5000);
      console.warn('[save] solo save failed', error);
    }
    return false;
  }
}

function continueSolo() {
  if (state.connectBusy || state.pendingKind) return;
  const save = readSoloSave();
  if (!save) {
    state.soloSaveMeta = null;
    updateContinueUi();
    showToast('没有可继续的单人存档', 'warn');
    return;
  }
  initAudio();
  audio.uiConfirm();
  closeHelp();
  disposeSession();
  resetRunFlags();
  resetResultButtons();
  resetFx();
  state.runKind = 'solo';
  state.selfId = 'solo';
  state.hostId = 'solo';
  state.level = save.room.level ?? 0;
  state.teamSignature = '';
  game.setSelfId('solo');
  game.prepareRun();
  try {
    const session = new LocalSession(currentName(), handleMessage, { savedRoom: save });
    state.session = session;
    session.flush();
  } catch (error) {
    console.error('[solo] failed to restore save', error);
    disposeSession();
    resetRunFlags();
    game.previewLevel(state.previewLevel);
    setScreen('landing');
    showToast('无法读取单人存档，已保留原存档', 'danger');
    return;
  }
  state.soloSaveAt = performance.now();
  state.soloDirty = false;
  if (!state.touch && state.screen === 'playing') game.requestPointerLock();
}

function continueOnline() {
  const code = getLastOnlineRoom();
  if (!code) {
    updateContinueUi();
    return;
  }
  joinRoom(code);
}

function formatSaveTime(value) {
  const ms = Number(value);
  if (!Number.isFinite(ms) || ms <= 0) return '未知时间';
  return new Date(ms).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function makeSaveRow({ kind, code, level, phase, savedAt, active, players }) {
  const item = document.createElement('div');
  item.className = `save-item${kind === 'solo' ? ' is-solo' : ''}`;
  const main = document.createElement('div');
  main.className = 'save-main';
  const badges = document.createElement('div');
  badges.className = 'save-badges';
  const badge = document.createElement('span');
  badge.className = `save-badge${kind === 'solo' ? ' is-solo' : ''}`;
  badge.textContent = kind === 'solo' ? '单人存档' : `联机 · 房间 ${code}`;
  badges.append(badge);
  if (phase === 'failed') {
    const failed = document.createElement('span');
    failed.className = 'save-badge is-failed';
    failed.textContent = '等待重试';
    badges.append(failed);
  }
  if (kind === 'online' && active) {
    const live = document.createElement('span');
    live.className = 'save-badge';
    live.textContent = '游玩中';
    badges.append(live);
  }
  const info = LEVELS[level] ?? LEVELS[0];
  const title = document.createElement('div');
  title.className = 'save-title';
  title.textContent = `${levelCode(info)} · ${info.name}`;
  const meta = document.createElement('div');
  meta.className = 'save-meta';
  meta.textContent = `自动保存于 ${formatSaveTime(savedAt)}${kind === 'online' && active ? ' · 房间仍在进行' : ''}`;
  const playerLine = document.createElement('div');
  playerLine.className = 'save-players';
  if (kind === 'solo') {
    playerLine.textContent = '单人探索（当前浏览器本地存档）';
  } else {
    playerLine.textContent = `${players?.length ?? 0} 名玩家：${(players ?? []).map((p) => `${p.name}${p.self ? '（你）' : ''}${p.alive ? '' : '（倒下）'}`).join('、')}`;
  }
  main.append(badges, title, meta, playerLine);

  const actions = document.createElement('div');
  actions.className = 'save-actions';
  const resume = document.createElement('button');
  resume.type = 'button';
  resume.className = 'btn btn-primary btn-compact';
  resume.textContent = '继续';
  resume.dataset.saveAction = kind === 'solo' ? 'resume-solo' : 'resume-online';
  if (kind === 'online') resume.dataset.code = code;
  actions.append(resume);
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'btn btn-ghost btn-compact';
  remove.textContent = '删除';
  remove.dataset.saveAction = kind === 'solo' ? 'delete-solo' : 'delete-online';
  if (kind === 'online') {
    remove.dataset.code = code;
    remove.disabled = Boolean(active);
    remove.title = active ? '房间正在游玩中，暂时不能删除' : '删除这个房间对所有人的存档';
  }
  actions.append(remove);
  item.append(main, actions);
  return item;
}

function renderSavesList() {
  if (!ui.savesList) return;
  ui.savesList.replaceChildren();
  const online = state.saves.online;
  const solo = state.soloSaveMeta;
  if (solo) {
    ui.savesList.append(makeSaveRow({
      kind: 'solo',
      level: solo.level,
      phase: solo.phase,
      savedAt: solo.savedAt,
      players: [],
    }));
  }
  for (const save of online) {
    ui.savesList.append(makeSaveRow({
      kind: 'online',
      code: save.code,
      level: save.level,
      phase: save.phase,
      savedAt: save.savedAt,
      active: Boolean(save.active),
      players: save.players ?? [],
    }));
  }
  if (!solo && !online.length) {
    const empty = document.createElement('p');
    empty.className = 'save-empty';
    empty.textContent = state.saves.loading ? '正在读取联机存档…' : '没有找到当前浏览器可恢复的存档。';
    ui.savesList.append(empty);
  }
  if (ui.savesStatus) {
    let text;
    if (state.saves.loading && !state.saves.loaded) text = '正在读取联机存档…';
    else if (state.saves.error) text = `联机存档不可用：${state.saves.error}`;
    else text = `联机存档 ${online.length} 个 · 单人存档 ${solo ? 1 : 0} 个`;
    ui.savesStatus.textContent = text;
    ui.savesStatus.classList.toggle('is-error', Boolean(state.saves.error));
  }
}

function closeSaveSession() {
  const session = state.saveSession;
  state.saveSession = null;
  if (session) {
    try {
      session.close();
    } catch {
      // ignore
    }
  }
}

function openSaveSession() {
  if (!ui.savesModal?.classList.contains('is-open')) return;
  closeSaveSession();
  const key = getOrCreatePlayerKey();
  state.saves.loading = true;
  state.saves.loaded = false;
  state.saves.error = null;
  renderSavesList();
  const remote = new RemoteSession({
    onMessage: (message) => {
      if (state.saveSession !== remote) return;
      if (message.t === 'saves') {
        state.saves.online = Array.isArray(message.saves) ? message.saves : [];
        if (message.deleted) forgetLastOnlineRoom(message.deleted);
        state.saves.loading = false;
        state.saves.loaded = true;
        state.saves.error = null;
        renderSavesList();
      } else if (message.t === 'error') {
        state.saves.loading = false;
        state.saves.loaded = true;
        state.saves.error = message.message || '读取存档失败';
        renderSavesList();
      }
    },
    onClose: () => {
      if (state.saveSession !== remote) return;
      state.saveSession = null;
      state.saves.loading = false;
      state.saves.loaded = true;
      if (!state.saves.error) state.saves.error = '联机服务器连接已断开';
      renderSavesList();
    },
  });
  state.saveSession = remote;
  const timer = window.setTimeout(() => {
    if (state.saveSession !== remote || state.saves.loaded) return;
    state.saveSession = null;
    state.saves.loading = false;
    state.saves.loaded = true;
    state.saves.error = '联机服务器没有响应';
    try {
      remote.close();
    } catch {
      // ignore
    }
    renderSavesList();
  }, 6500);
  remote.connect().then(() => {
    if (state.saveSession !== remote) return;
    remote.send({ t: 'listSaves', playerKey: key });
  }).catch((error) => {
    if (state.saveSession !== remote) return;
    state.saveSession = null;
    state.saves.loading = false;
    state.saves.loaded = true;
    state.saves.error = error?.message || '无法连接联机服务器';
    renderSavesList();
  });
  // `timer` is intentionally left running; it self-cancels by checking the
  // current session and loaded flag.
  void timer;
}

function closeSavesModal() {
  closeSaveSession();
  ui.savesModal?.classList.remove('is-open');
}

function openSavesModal() {
  if (!ui.savesModal) return;
  initAudio();
  audio.uiClick();
  refreshSoloSaveMeta();
  state.saves = { online: [], loaded: false, loading: true, error: null };
  ui.savesModal.classList.add('is-open');
  renderSavesList();
  openSaveSession();
}

function handleSaveListClick(event) {
  const button = event.target.closest('button[data-save-action]');
  if (!button || button.disabled) return;
  const action = button.dataset.saveAction;
  if (action === 'resume-online') {
    const code = button.dataset.code;
    closeSavesModal();
    joinRoom(code);
  } else if (action === 'resume-solo') {
    closeSavesModal();
    continueSolo();
  } else if (action === 'delete-online') {
    const code = button.dataset.code;
    if (!state.saveSession) {
      showToast('联机服务器未连接，无法删除存档', 'warn');
      return;
    }
    if (!window.confirm(`删除房间 ${code} 的自动存档？所有玩家都会失去这个房间的续玩进度。`)) return;
    button.disabled = true;
    state.saveSession.send({ t: 'deleteSave', code, playerKey: getOrCreatePlayerKey() });
  } else if (action === 'delete-solo') {
    if (!window.confirm('删除当前的单人存档？')) return;
    clearSoloSave();
    renderSavesList();
  }
}

function startSingle(startLevel = 0) {
  const chosenLevel = Number.isInteger(startLevel)
    ? Math.max(0, Math.min(LEVELS.length - 1, startLevel))
    : 0;
  if (state.connectBusy || state.pendingKind) return;
  initAudio();
  audio.uiConfirm();
  closeHelp();
  disposeSession();
  resetRunFlags();
  resetResultButtons();
  resetFx();
  state.runKind = 'solo';
  state.selfId = 'solo';
  state.hostId = 'solo';
  state.level = chosenLevel;
  state.teamSignature = '';
  game.setSelfId('solo');
  game.prepareRun();
  try {
    const session = new LocalSession(currentName(), handleMessage, { startLevel: chosenLevel });
    state.session = session;
    session.flush();
  } catch (error) {
    console.error('[solo] failed to start', error);
    disposeSession();
    resetRunFlags();
    game.previewLevel(state.previewLevel);
    setScreen('landing');
    showToast('无法启动单人探索，请刷新页面重试', 'danger');
    return;
  }
  state.soloSaveAt = 0;
  state.soloDirty = false;
  persistSoloSave(true);
  // Called synchronously inside the click gesture so pointer lock is allowed.
  if (!state.touch && state.screen === 'playing') game.requestPointerLock();
}

async function createRoom() {
  if (state.connectBusy || state.pendingKind) return;
  initAudio();
  audio.uiClick();
  saveName();
  const remote = new RemoteSession({ onMessage: handleMessage, onClose: handleRemoteClosed });
  state.pendingSession = remote;
  state.pendingKind = 'create';
  state.selfId = null;
  setConnectBusy('create');
  clearPendingTimer();
  state.pendingTimer = window.setTimeout(() => {
    if (state.pendingSession === remote) cancelPendingConnection('服务器没有响应，请稍后重试');
  }, 6500);
  try {
    await remote.connect();
    if (state.pendingSession !== remote) {
      remote.close();
      return;
    }
    const sent = remote.send({ t: 'create', name: currentName(), playerKey: getOrCreatePlayerKey() });
    if (!sent) throw new Error('无法向服务器发送创建请求');
  } catch (error) {
    if (state.pendingSession === remote) {
      cancelPendingConnection(error?.message || '无法连接联机服务器');
    }
  }
}

async function joinRoom(codeOverride = null) {
  if (state.connectBusy || state.pendingKind) return;
  initAudio();
  audio.uiClick();
  const code = (typeof codeOverride === 'string' ? codeOverride : ui.joinCode.value || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(code)) {
    showToast('请输入 4 位房间码，例如 ABCD', 'warn');
    ui.joinCode.focus();
    return;
  }
  saveName();
  const remote = new RemoteSession({ onMessage: handleMessage, onClose: handleRemoteClosed });
  state.pendingSession = remote;
  state.pendingKind = 'join';
  state.selfId = null;
  setConnectBusy('join');
  clearPendingTimer();
  state.pendingTimer = window.setTimeout(() => {
    if (state.pendingSession === remote) cancelPendingConnection('加入房间超时，请稍后重试');
  }, 6500);
  try {
    await remote.connect();
    if (state.pendingSession !== remote) {
      remote.close();
      return;
    }
    const sent = remote.send({ t: 'join', name: currentName(), code, playerKey: getOrCreatePlayerKey() });
    if (!sent) throw new Error('无法向服务器发送加入请求');
  } catch (error) {
    if (state.pendingSession === remote) {
      cancelPendingConnection(error?.message || '无法连接联机服务器');
    }
  }
}

function leaveRun() {
  initAudio();
  audio.uiClick();
  if (state.reconnecting) cleanupReconnect();
  else ui.reconnectOverlay?.classList.remove('is-open');
  if (state.runKind === 'solo') persistSoloSave(true);
  killCam?.stop();
  audio.stopLevelMusic?.();
  setScreen('landing');
  game.setControlActive(false);
  game.exitPointerLock();
  disposeSession();
  resetRunFlags();
  resetConnectButtons();
  resetResultButtons();
  clearPendingTimer();
  ui.lobbyStartBtn.disabled = false;
  if (ui.levelIntro) ui.levelIntro.classList.remove('is-visible');
  if (ui.toasts) ui.toasts.replaceChildren();
  resetFx();
  game.previewLevel(state.previewLevel);
  updateDossier(LEVELS[state.previewLevel], false);
  updateContinueUi();
}

function leaveFromLobbyOrRun() {
  leaveRun();
}

function startOnlineGame() {
  if (state.runKind !== 'online' || !state.session || state.hostId !== state.selfId) return;
  initAudio();
  audio.uiConfirm();
  game.prepareRun();
  if (!state.touch) game.requestPointerLock();
  const sent = state.session.send({ t: 'start' });
  if (!sent) {
    showToast('连接似乎断开了，请重新创建房间', 'danger');
    return;
  }
  ui.lobbyStartBtn.disabled = true;
  ui.lobbyStartBtn.innerHTML = '正在进入…';
}

function retryOrAgain() {
  if (!state.session) return;
  if (!isRunHost()) return;
  initAudio();
  audio.uiClick();
  if (!state.touch) game.requestPointerLock();
  const sent = state.session.send({ t: 'restart' });
  if (!sent) {
    showToast('连接已断开，无法重新开始', 'danger');
    return;
  }
  ui.retryBtn.disabled = true;
  ui.againBtn.disabled = true;
  window.setTimeout(() => {
    if (state.screen === 'failed') ui.retryBtn.disabled = false;
    if (state.screen === 'victory') ui.againBtn.disabled = false;
  }, 1600);
}

function resetResultButtons() {
  if (ui.retryBtn) ui.retryBtn.disabled = false;
  if (ui.againBtn) ui.againBtn.disabled = false;
}

function clearLockFallbackTimer() {
  if (state.lockFallbackTimer) {
    window.clearTimeout(state.lockFallbackTimer);
    state.lockFallbackTimer = null;
  }
}

function activateDragLookFallback() {
  state.lockFallbackTimer = null;
  if (state.screen !== 'playing' || state.touch || state.puzzleOpen) return;
  if (game.isPointerLocked()) return;
  hidePauseOverlay();
  state.paused = false;
  game.setDragLook(true);
  game.setControlActive(true);
  showToast(
    '浏览器没有锁定鼠标，已切换为拖拽视角：按住鼠标左键拖动观察四周（按 Esc 可暂停）',
    'warn',
    7000,
  );
}

function resumeFromPause() {
  initAudio();
  audio.uiClick();
  if (state.touch) {
    hidePauseOverlay();
    game.setControlActive(true);
    state.paused = false;
    return;
  }
  clearLockFallbackTimer();
  const token = ++state.lockAttemptToken;
  const fallback = () => {
    if (token !== state.lockAttemptToken) return;
    if (state.screen !== 'playing' || !state.paused || state.puzzleOpen) return;
    activateDragLookFallback();
  };
  // Some browsers never fire pointerlockerror nor settle the request.
  // Entering must not depend on the lock: fall back after a short grace
  // period, and switch back to real pointer lock if it arrives later.
  state.lockFallbackTimer = window.setTimeout(fallback, 550);
  try {
    const result = game.requestPointerLock();
    if (result && typeof result.then === 'function') {
      result.then(
        (ok) => {
          if (ok === false) fallback();
        },
        () => fallback(),
      );
    }
  } catch {
    fallback();
  }
}

// ---------------------------------------------------------------------------
// Network message handling
// ---------------------------------------------------------------------------

function cleanupReconnect({ keepOverlay = false } = {}) {
  state.reconnectRunId += 1;
  state.reconnecting = false;
  state.reconnectAttempt = 0;
  if (state.reconnectTimer) {
    window.clearTimeout(state.reconnectTimer);
    state.reconnectTimer = null;
  }
  if (state.reconnectResponseTimer) {
    window.clearTimeout(state.reconnectResponseTimer);
    state.reconnectResponseTimer = null;
  }
  const session = state.reconnectSession;
  state.reconnectSession = null;
  if (session) {
    try {
      session.close();
    } catch {
      // ignore
    }
  }
  if (!keepOverlay) ui.reconnectOverlay?.classList.remove('is-open');
}

function finishReconnectFailure(reason) {
  if (!state.reconnecting) return;
  const code = state.room?.code || getLastOnlineRoom();
  cleanupReconnect();
  showToast(
    `自动重连失败：${reason}。进度仍保存在服务器，刷新页面后可点击“继续联机”${code ? `（房间 ${code}）` : ''}重新进入。`,
    'danger',
    9500,
  );
  leaveRun();
}

function handleReconnectAttemptLost(remote) {
  if (!state.reconnecting || state.reconnectSession !== remote) return;
  state.reconnectSession = null;
  if (state.session === remote) state.session = null;
  if (state.reconnectResponseTimer) {
    window.clearTimeout(state.reconnectResponseTimer);
    state.reconnectResponseTimer = null;
  }
  if (state.reconnectAttempt >= RECONNECT_MAX_ATTEMPTS) {
    finishReconnectFailure('无法连接到服务器');
    return;
  }
  const delay = RECONNECT_DELAYS[Math.min(state.reconnectAttempt - 1, RECONNECT_DELAYS.length - 1)];
  if (ui.reconnectStatus) {
    ui.reconnectStatus.textContent = `连接中断。进度已自动保存，${(delay / 1000).toFixed(1)} 秒后重试（${state.reconnectAttempt + 1}/${RECONNECT_MAX_ATTEMPTS}）…`;
  }
  if (state.reconnectTimer) window.clearTimeout(state.reconnectTimer);
  state.reconnectTimer = window.setTimeout(() => {
    state.reconnectTimer = null;
    startReconnectAttempt();
  }, delay);
}

function completeReconnect(remote, runId) {
  if (!state.reconnecting || runId !== state.reconnectRunId || state.reconnectSession !== remote) return;
  state.reconnecting = false;
  state.reconnectAttempt = 0;
  state.reconnectRunId += 1;
  state.reconnectSession = null;
  if (state.reconnectTimer) {
    window.clearTimeout(state.reconnectTimer);
    state.reconnectTimer = null;
  }
  if (state.reconnectResponseTimer) {
    window.clearTimeout(state.reconnectResponseTimer);
    state.reconnectResponseTimer = null;
  }
  state.session = remote;
  state.pingLastAt = performance.now();
  state.pingMs = null;
  state.pingPendingAt = 0;
  ui.reconnectOverlay?.classList.remove('is-open');
  showToast('已重新连接，正在恢复房间进度', 'good', 3500);
  refreshNetBadge();
}

function startReconnectAttempt() {
  if (!state.reconnecting) return;
  const runId = state.reconnectRunId;
  const attempt = state.reconnectAttempt + 1;
  state.reconnectAttempt = attempt;
  const code = state.room?.code;
  if (!code) {
    finishReconnectFailure('缺少房间码');
    return;
  }
  if (ui.reconnectStatus) {
    ui.reconnectStatus.textContent = `进度已自动保存，正在尝试重新连接（第 ${attempt}/${RECONNECT_MAX_ATTEMPTS} 次）…`;
  }
  const remote = new RemoteSession({
    onMessage: (message) => {
      const currentAttempt = state.reconnecting && state.reconnectRunId === runId && state.reconnectSession === remote;
      const currentSession = state.session === remote;
      if (!currentAttempt && !currentSession) return;
      if (currentAttempt && message.t === 'error') {
        finishReconnectFailure(message.message || '服务器拒绝了恢复请求');
        return;
      }
      if (currentAttempt && message.t === 'level') {
        completeReconnect(remote, runId);
      }
      handleMessage(message);
    },
    onClose: () => {
      if (state.reconnecting && state.reconnectSession === remote && state.reconnectRunId === runId) {
        handleReconnectAttemptLost(remote);
      } else if (state.session === remote) {
        handleRemoteClosed(remote);
      }
    },
  });
  state.reconnectSession = remote;
  let connectTimer = null;
  const connectTimeout = new Promise((_, reject) => {
    connectTimer = window.setTimeout(() => reject(new Error('连接超时')), 5000);
  });
  Promise.race([remote.connect(), connectTimeout]).then(() => {
    if (connectTimer) window.clearTimeout(connectTimer);
    if (runId !== state.reconnectRunId || !state.reconnecting || state.reconnectSession !== remote) {
      try {
        remote.close();
      } catch {
        // ignore
      }
      return;
    }
    state.session = remote;
    remote.send({ t: 'join', name: currentName(), code, playerKey: getOrCreatePlayerKey() });
    state.reconnectResponseTimer = window.setTimeout(() => {
      if (runId !== state.reconnectRunId || !state.reconnecting || state.reconnectSession !== remote) return;
      try {
        remote.close();
      } catch {
        // ignore
      }
      handleReconnectAttemptLost(remote);
    }, 5000);
  }).catch(() => {
    if (connectTimer) window.clearTimeout(connectTimer);
    if (runId !== state.reconnectRunId || !state.reconnecting || state.reconnectSession !== remote) return;
    handleReconnectAttemptLost(remote);
  });
}

function beginReconnect() {
  if (state.reconnecting) return;
  if (state.runKind !== 'online' || state.screen !== 'playing' || !state.room?.code) {
    showToast('与服务器的连接已断开', 'danger');
    leaveRun();
    return;
  }
  state.reconnecting = true;
  state.reconnectAttempt = 0;
  state.reconnectRunId += 1;
  if (state.reconnectTimer) {
    window.clearTimeout(state.reconnectTimer);
    state.reconnectTimer = null;
  }
  if (state.reconnectResponseTimer) {
    window.clearTimeout(state.reconnectResponseTimer);
    state.reconnectResponseTimer = null;
  }
  const oldSession = state.session;
  state.session = null;
  state.reconnectSession = null;
  game?.setControlActive(false);
  killCam?.stop();
  if (state.puzzleOpen) puzzleUI?.close();
  if (document.pointerLockElement) game?.exitPointerLock?.();
  if (oldSession) {
    try {
      oldSession.close();
    } catch {
      // ignore
    }
  }
  if (ui.reconnectOverlay) {
    ui.reconnectOverlay.classList.add('is-open');
    if (ui.reconnectStatus) ui.reconnectStatus.textContent = '进度已自动保存，正在尝试重新连接服务器…';
  }
  startReconnectAttempt();
}

function cancelReconnect() {
  if (!state.reconnecting) return;
  cleanupReconnect();
  showToast('已取消自动重连，房间进度保存在服务器', 'info', 4500);
  leaveRun();
}

function handleRemoteClosed(remote) {
  if (state.pendingSession === remote) return; // connect() rejection handles pending attempts
  if (state.session !== remote) return;
  if (remote.suppressReconnect) return;
  if (state.runKind === 'online' && state.screen === 'playing' && state.room?.code) {
    beginReconnect();
    return;
  }
  showToast('与服务器的连接已断开', 'danger');
  leaveRun();
}

function handleServerError(message) {
  const text = message?.message || '服务器返回了错误';
  if (state.pendingSession) {
    cancelPendingConnection(text);
    return;
  }
  showToast(text, 'warn');
  if (state.screen === 'lobby') {
    ui.lobbyStartBtn.disabled = false;
    ui.lobbyStartBtn.innerHTML = '进入后室 <span aria-hidden="true">→</span>';
    if (game.isPointerLocked()) game.exitPointerLock();
  }
}

function handleMessage(message) {
  if (!message || typeof message !== 'object') return;
  switch (message.t) {
    case 'welcome':
      state.selfId = message.id;
      game.setSelfId(message.id);
      break;
    case 'room':
      onRoomMessage(message);
      break;
    case 'level':
      enterPlaying(message);
      break;
    case 'snap':
      game.applySnapshot(message);
      if (message.hostId) state.hostId = message.hostId;
      if (message.phase) state.phase = message.phase;
      if (state.screen === 'failed' || state.screen === 'victory') {
        const team = game.getHudState().team || [];
        if (state.screen === 'failed') renderResultTeam(ui.failedTeam, team);
        else {
          renderResultTeam(ui.victoryTeam, team);
          ui.victoryPartyCount.textContent = `${team.length || 1} 人`;
        }
      }
      break;
    case 'you':
      game.applyYou(message);
      break;
    case 'toast':
      showToast(message.text, message.tone || 'info');
      break;
    case 'event':
      handleEvent(message);
      break;
    case 'pong':
      handlePong(message);
      break;
    case 'error':
      handleServerError(message);
      break;
    case 'puzzleReject':
      if (state.puzzleOpen && state.puzzleTaskId === message.taskId) puzzleUI?.reject();
      break;
    case 'left':
      break;
    case 'sessionReplaced':
      if (state.session) state.session.suppressReconnect = true;
      showToast(message.message || '这个房间已在另一个页面继续；本页面已断开。', 'warn', 5000);
      leaveRun();
      break;
    default:
      break;
  }
  if (state.runKind === 'solo') {
    if (message.t === 'level') {
      state.soloDirty = true;
    } else if (message.t === 'event') {
      if (message.kind === 'won') clearSoloSave();
      else if (SOLO_SAVE_EVENTS.has(message.kind)) state.soloDirty = true;
    }
  }
}

function onRoomMessage(message) {
  const previousHost = state.hostId;
  state.room = message;
  state.hostId = message.hostId;
  state.phase = message.phase;
  if (message.code) rememberLastOnlineRoom(message.code);
  if (state.screen === 'landing' && state.pendingSession) {
    clearPendingTimer();
    state.session = state.pendingSession;
    state.pendingSession = null;
    state.pendingKind = null;
    state.runKind = 'online';
    resetConnectButtons();
    game.setSelfId(state.selfId);
    startPingLoop();
    renderLobby(message);
    setScreen('lobby');
    audio.uiConfirm();
    return;
  }
  if (state.screen === 'lobby') {
    renderLobby(message);
    return;
  }
  if (
    state.runKind === 'online' &&
    state.screen === 'playing' &&
    previousHost &&
    previousHost !== state.selfId &&
    state.hostId === state.selfId
  ) {
    showToast('原房主已离开，你现在是房主', 'info', 4000);
  }
  if (state.screen === 'playing' || state.screen === 'dead' || state.screen === 'failed' || state.screen === 'victory') {
    syncHostControls();
  }
}

function enterPlaying(message) {
  // v1.24: invisible seams and their destination layers are hot-swapped in
  // place. No title card, pause card, pointer-lock release or toast is allowed
  // to reveal that a layer boundary was crossed.
  if (state.screen === 'playing' && message.entry?.seamless) {
    enterSeamless(message);
    return;
  }
  clearPendingTimer();
  resetConnectButtons();
  resetLobbyStartButton();
  killCam?.stop();
  clearHallucinationVisuals();
  hideMegDocument();
  hidePauseOverlay();
  closeHelp();
  state.level = message.level;
  state.phase = 'playing';
  state.spectateId = null;
  state.cutInId = null;
  state.cutInUntil = 0;
  document.body.classList.remove('is-spectating');
  const spectatorBar = document.getElementById('spectator-bar');
  if (spectatorBar) spectatorBar.hidden = true;
  state.teamSignature = '';
  state.lastHud = null;
  state.teamSignature = '';
  setScreen('playing');
  resetResultButtons();
  if (ui.levelIntro) ui.levelIntro.classList.remove('is-visible');
  if (ui.toasts) ui.toasts.replaceChildren();
  game.loadLevel(message);
  audio.enterLevelMusic(message.level === 7 || message.info?.music === 'level-bang');
  updateHud(true);
  showLevelIntro(message);
  if (state.touch) {
    hidePauseOverlay();
    state.paused = false;
    game.setControlActive(true);
  } else if (game.isPointerLocked()) {
    hidePauseOverlay();
    state.paused = false;
    game.setControlActive(true);
  } else {
    showPauseOverlay('start');
  }
  if (state.runKind === 'online' && message.entry?.by && message.entry.by !== state.selfId) {
    state.cutInId = message.entry.by;
    state.cutInUntil = performance.now() + 1900;
    game.setControlActive(false);
    updateSpectatorState();
  }
}

function enterSeamless(message) {
  clearPendingTimer();
  resetConnectButtons();
  resetLobbyStartButton();
  killCam?.stop();
  clearHallucinationVisuals();
  hideMegDocument();
  closeHelp();
  if (state.puzzleOpen) puzzleUI?.close();
  state.level = message.level;
  state.phase = 'playing';
  state.spectateId = null;
  state.cutInId = null;
  state.cutInUntil = 0;
  if (state.levelIntroTimer) {
    window.clearTimeout(state.levelIntroTimer);
    state.levelIntroTimer = null;
  }
  if (ui.levelIntro) ui.levelIntro.classList.remove('is-visible');
  const spectatorBar = document.getElementById('spectator-bar');
  if (spectatorBar) spectatorBar.hidden = true;
  document.body.classList.remove('is-spectating');
  state.teamSignature = '';
  state.lastHud = null;
  game.loadLevel(message, { seamless: true, preserveHeading: Boolean(message.entry?.preserveHeading) });
  // HUD text/theme updates immediately. Do NOT call setScreen, showLevelIntro,
  // enterLevelMusic, showPauseOverlay or exitPointerLock here.
  updateHud(true);
}

function resetLobbyStartButton() {
  if (!ui.lobbyStartBtn) return;
  ui.lobbyStartBtn.disabled = false;
  ui.lobbyStartBtn.innerHTML = '进入后室 <span aria-hidden="true">→</span>';
}

function handleEvent(event) {
  switch (event.kind) {
    case 'pickup':
      game.hideItem(event.itemId);
      audio.pickup(event.itemType);
      game.spawnBurst?.(event.x, event.z, ITEM_INFO[event.itemType]?.color ?? '#ffe3a0', event.itemType === 'fuse' || event.itemType === 'keycard' ? 15 : 9);
      break;
    case 'megfile':
      if (event.playerId === state.selfId) {
        showMegDocument(event.title, event.body);
        audio.pickup('megfile');
      }
      break;
    case 'task': {
      const taskInfo = TASK_INFO[event.taskType] ?? {};
      game.spawnBurst?.(event.x, event.z, taskInfo.color ?? '#ffe3a0', 18);
      audio.pickup('fuse');
      if (state.puzzleOpen && state.puzzleTaskId === event.taskId) puzzleUI?.markSolved();
      break;
    }
    case 'use':
      if (event.playerId === state.selfId) {
        audio.use(event.itemType);
        if (event.itemType === 'energy') {
          game.local.stamina = 100;
          game.local.exhausted = false;
          game.local.regenDelay = 0;
          game.local.energyBoost = 7;
        }
      }
      break;
    case 'attack': {
      const proximity = game.distanceFactor(event.x, event.z, 22);
      if (event.targetId === state.selfId) {
        game.onLocalHurt();
        triggerDamageFlash();
        audio.hurt();
        audio.entityCue(event.monsterType ?? 'hound', 0.62);
      } else if (proximity > 0.05) {
        audio.entityCue(event.monsterType ?? 'hound', proximity * 0.55);
      }
      break;
    }
    case 'roar': {
      const proximity = game.distanceFactor(event.x, event.z, 26);
      audio.entityCue(event.monsterType ?? 'hound', 0.22 + proximity * 0.78);
      break;
    }
    case 'smilerWake': {
      const proximity = game.distanceFactor(event.x, event.z, 22);
      if (proximity > 0.04) audio.smilerWake(0.2 + proximity * 0.8);
      break;
    }
    case 'smilerStun': {
      const proximity = game.distanceFactor(event.x, event.z, 24);
      if (proximity > 0.04 || event.by === state.selfId) audio.smilerStun();
      game.spawnBurst?.(event.x, event.z, '#fff0a8', 16);
      break;
    }
    case 'doorOpen':
      audio.doorUnlock();
      game.spawnBurst?.(event.x, event.z, '#6dffa6', 22);
      break;
    case 'sideDoorOpened': {
      const door = game.sideDoors?.find((entry) => entry.id === event.doorId);
      if (door) {
        if (!door.opened) {
          door.opened = true;
          door.state = 'opening';
          door.progress = 0;
        }
      }
      if (game.map?.grid?.[event.cellZ]) game.map.grid[event.cellZ][event.cellX] = 0;
      if (game.voxel) game.voxel.levelKey = '';
      audio.doorUnlock?.();
      audio.enterLevel?.();
      game.spawnBurst?.(event.x ?? game.local.x, event.z ?? game.local.z, event.marked ? '#ff6b6b' : '#d9d2ad', event.marked ? 26 : 12);
      break;
    }
    case 'sideDoorClosed': {
      const door = game.sideDoors?.find((entry) => entry.id === event.doorId);
      if (door) {
        door.opened = false;
        door.state = 'closed';
        door.progress = 0;
      }
      if (game.map?.grid?.[event.cellZ]) game.map.grid[event.cellZ][event.cellX] = 1;
      if (game.voxel) game.voxel.levelKey = '';
      audio.doorUnlock?.();
      game.spawnBurst?.(event.x ?? game.local.x, event.z ?? game.local.z, '#b48a52', 10);
      break;
    }
    case 'containerOpen': {
      game.openContainer(event.itemId);
      const proximity = game.distanceFactor(event.x, event.z, 18);
      if (event.playerId === state.selfId || proximity > 0.04) {
        audio.containerOpen?.(event.container, event.playerId === state.selfId ? 1 : 0.3 + proximity * 0.7);
      }
      if (event.playerId === state.selfId) scheduleContainerPickup(event.itemId);
      break;
    }
    case 'hallucination':
      if (event.playerId === state.selfId && game.self.alive && !game.dead && state.screen === 'playing') {
        audio.hallucination?.();
        triggerHallucination(event.variant ?? 0);
      }
      break;
    case 'slide':
      if (event.outcome === 'death') audio.entityCue?.('clump', 0.5);
      break;
    case 'death':
      if (event.targetId === state.selfId) {
        const killType = event.cause === 'slide' ? 'clump' : event.cause === 'spider' ? 'scratcher' : (event.cause ?? 'hound');
        if (!event.resumed) {
          audio.death();
          audio.killScare(killType);
        }
        handleSelfDeath(event);
        if (!event.resumed) killCam?.play(killType);
      }
      break;
    case 'failed':
      showFailure();
      break;
    case 'won':
      if (state.runKind === 'online') forgetLastOnlineRoom();
      showVictory(event);
      break;
    default:
      break;
  }
}

function handleSelfDeath(event = null) {
  game.markSelfDead();
  game.setControlActive(false);
  clearHallucinationVisuals();
  const hud = game.getHudState();
  const teamAliveOthers = (hud.team || []).filter((member) => !member.isSelf && member.alive).length;
  // The server's death event is authoritative. The local roster can lag one
  // snapshot behind (especially for the host at a level change or reconnect),
  // and relying on it alone could hide the spectator camera exactly when a
  // living teammate is still carrying the run.
  const aliveOthers =
    event && typeof event.othersAlive === 'boolean' ? (event.othersAlive ? 1 : 0) : teamAliveOthers;
  if (state.runKind === 'online' && aliveOthers > 0) {
    // v1.13: instead of a dead-end overlay, stay in the run as a third-person
    // observer of a living teammate. Tab (or the on-screen button) cycles.
    state.spectateId = null;
    state.cutInUntil = 0;
    game.exitPointerLock();
    setScreen('playing');
    updateSpectatorState();
    return;
  }
  // Solo or last survivor: the server's 'failed' event follows. All-dead teams
  // automatically restart the SAME level after a short beat (Room.restartTimer).
  setScreen('dead');
}

function aliveTeammates() {
  const team = state.lastHud?.team || game?.getHudState?.().team || [];
  const fromTeam = team.filter((member) => member.alive && !member.isSelf);
  if (fromTeam.length) return fromTeam;
  // Fallback to the interpolated remote avatars when the HUD roster has not
  // arrived yet. This keeps the spectator camera available even in the small
  // window between a death event and the next snapshot.
  const remotes = game?.remoteMeshes ? [...game.remoteMeshes.entries()] : [];
  return remotes
    .filter(([, remote]) => remote?.target?.alive)
    .map(([id, remote]) => ({
      id,
      name: remote.target.name || '队友',
      color: remote.target.color || '#f2c14e',
      alive: true,
      isSelf: false,
    }));
}

function cycleSpectator() {
  if (!game || state.runKind !== 'online') return;
  const list = aliveTeammates();
  if (!list.length) return;
  const index = list.findIndex((member) => member.id === state.spectateId);
  state.spectateId = list[(index + 1) % list.length].id;
  state.lastHud = null;
  updateSpectatorState();
}

function updateSpectatorState() {
  if (!game) return;
  const selfDead = state.runKind === 'online' && !game.self.alive;
  if (selfDead) clearHallucinationVisuals();
  const cutIn = !selfDead && state.cutInUntil > performance.now() && state.cutInId;
  let targetId = null;
  if (selfDead) {
    const list = aliveTeammates();
    if (list.length) {
      if (!state.spectateId || !list.some((member) => member.id === state.spectateId)) state.spectateId = list[0].id;
      targetId = state.spectateId;
    } else {
      game.spectateTarget = null;
      return;
    }
  } else if (cutIn) {
    targetId = state.cutInId;
  } else if (state.cutInUntil && state.cutInUntil <= performance.now()) {
    state.cutInUntil = 0;
    state.cutInId = null;
    if (state.screen === 'playing' && !state.paused && (state.touch || game.isPointerLocked())) game.setControlActive(true);
  }
  if (!targetId) {
    game.spectateTarget = null;
    document.body.classList.remove('is-spectating');
    const bar = document.getElementById('spectator-bar');
    if (bar) bar.hidden = true;
    return;
  }
  const remote = game.remoteMeshes?.get(targetId)?.target;
  const member = [...(game.team || []), ...(state.lastHud?.team || [])].find((entry) => entry.id === targetId);
  if (remote) {
    game.spectateTarget = { x: remote.x, z: remote.z, yaw: remote.yaw ?? 0, pitch: remote.pitch ?? 0 };
  } else if (member) {
    game.spectateTarget = { x: member.x, z: member.z, yaw: member.yaw ?? 0, pitch: member.pitch ?? 0 };
  }
  const bar = document.getElementById('spectator-bar');
  const nameEl = document.getElementById('spectator-name');
  document.body.classList.toggle('is-spectating', selfDead);
  if (bar) bar.hidden = false;
  if (nameEl) nameEl.textContent = `${member?.name ?? remote?.name ?? '队友'}${cutIn ? ' · 切入点' : ''}`;
}

let hallucinationTimer = null;
function clearHallucinationVisuals() {
  if (hallucinationTimer) {
    window.clearTimeout(hallucinationTimer);
    hallucinationTimer = null;
  }
  document.body.classList.remove('is-hallucinating');
}

function triggerHallucination(variant = 0) {
  // Dead observers have no sanity meter and must never get hallucinations,
  // even if a stale event, timer, or low-sanity sound was already queued.
  if (!game || game.dead || !game.self.alive || state.screen !== 'playing') {
    clearHallucinationVisuals();
    return;
  }
  document.body.classList.remove('is-hallucinating');
  // Restart the CSS animation even when two hallucinations overlap.
  void document.body.offsetWidth;
  document.body.classList.add('is-hallucinating');
  const texts = ['你听见身后有人用你的名字呼吸……', '一阵虚假的脚步声绕着你打转。', '眼角的影子裂开嘴笑了起来——那里其实什么都没有。'];
  showToast(texts[variant % texts.length], 'warn');
  if (hallucinationTimer) window.clearTimeout(hallucinationTimer);
  hallucinationTimer = window.setTimeout(() => document.body.classList.remove('is-hallucinating'), 1400);
}

function scheduleContainerPickup(itemId) {
  // One press opens the drawer/cabinet and, after its short opening beat,
  // collects the item if the player is still next to it. The server remains
  // authoritative and re-checks distance/alive/taken state.
  const session = state.session;
  const map = game.map;
  window.setTimeout(() => {
    if (!game || state.session !== session || state.screen !== 'playing' || game.map !== map) return;
    if (game.dead || !game.self.alive) return;
    const item = game.items.find((entry) => entry.id === itemId);
    if (!item || item.taken) return;
    if (Math.hypot(item.x - game.local.x, item.z - game.local.z) > PLAYER.INTERACT_RANGE + 0.35) return;
    session?.send?.({ t: 'pickup', itemId });
  }, 360);
}

function showFailure() {
  if (state.screen === 'failed') return;
  setScreen('failed');
  game.setControlActive(false);
  game.exitPointerLock();
  hidePauseOverlay();
  const info = LEVELS[state.level] ?? LEVELS[0];
  ui.failedLevel.textContent = `倒在了 LEVEL ${info.index} · ${info.name}`;
  const team = game.getHudState().team || [];
  renderResultTeam(ui.failedTeam, team);
  syncHostControls();
  resetResultButtons();
}

function showVictory(event) {
  if (state.screen === 'victory') return;
  hidePauseOverlay();
  setScreen('victory');
  game.setControlActive(false);
  game.exitPointerLock();
  const hud = game.getHudState();
  ui.victoryTime.textContent = formatTime(event.elapsed ?? hud.elapsed);
  if (ui.victoryLevels) ui.victoryLevels.textContent = `${String(MAIN_LEVELS.length).padStart(2, '0')} / ${String(MAIN_LEVELS.length).padStart(2, '0')}`;
  renderResultTeam(ui.victoryTeam, hud.team || []);
  ui.victoryPartyCount.textContent = `${(hud.team || []).length || 1} 人`;
  syncHostControls();
  resetResultButtons();
  audio.win();
}

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------

function initCompass() {
  const labels = {
    0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW',
  };
  for (let angle = 0; angle < 360; angle += 15) {
    const tick = document.createElement('div');
    tick.className = `compass-tick${angle % 45 === 0 ? ' is-major' : ''}${angle % 90 === 0 ? ' is-cardinal' : ''}`;
    const label = document.createElement('span');
    label.textContent = labels[angle] ?? '·';
    const line = document.createElement('i');
    tick.append(label, line);
    tick.style.display = 'none';
    ui.compassStrip.append(tick);
    state.compassNodes.push({ angle, el: tick });
  }
}

function updateCompass(headingRadians) {
  if (!state.compassNodes.length) return;
  const heading = ((-(headingRadians || 0) * 180) / Math.PI % 360 + 360) % 360;
  const range = 82;
  for (const node of state.compassNodes) {
    let delta = node.angle - heading;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    if (Math.abs(delta) > range) {
      node.el.style.display = 'none';
      continue;
    }
    node.el.style.display = 'flex';
    const ratio = delta / range;
    node.el.style.left = `${50 + ratio * 47}%`;
    node.el.style.opacity = String(Math.max(0.18, Math.cos((ratio * Math.PI) / 2)));
  }
}

function updateTeamStrip(team) {
  const others = (team || []).filter((member) => !member.isSelf);
  const signature = others.map((member) => `${member.id}:${member.alive ? 1 : 0}:${member.name}`).join('|');
  if (signature === state.teamSignature) return;
  state.teamSignature = signature;
  ui.teamStrip.replaceChildren();
  for (const member of others) {
    const chip = document.createElement('span');
    chip.className = `team-chip${member.alive ? '' : ' is-dead'}`;
    const dot = document.createElement('i');
    dot.className = 'team-dot';
    dot.style.setProperty('--team-color', member.color);
    const name = document.createElement('span');
    name.className = 'team-name';
    name.textContent = member.name;
    chip.append(dot, name);
    ui.teamStrip.append(chip);
  }
}

function setBar(element, valueElement, value, suffix = '') {
  const clamped = clamp(value, 0, 100);
  element.style.width = `${clamped.toFixed(1)}%`;
  valueElement.textContent = `${Math.round(clamped)}${suffix}`;
}

function updateHud(force = false) {
  if (!game || game.mode !== 'playing') return;
  const hud = game.getHudState();
  state.lastHud = hud;
  const objectives = hud.objectives;
  const info = hud.info;
  ui.hudLevelNum.textContent = info.displayIndex ? (info.displayIndex === '!' ? 'L!' : info.displayIndex) : String(MAIN_LEVELS.findIndex((level) => level.index === info.index) + 1).padStart(2, '0');
  if (ui.hudLevelTotal) {
    ui.hudLevelTotal.textContent = info.special
      ? '/ SPECIAL'
      : info.index === FINAL_MAIN_INDEX
        ? '/ FINALE'
        : `/ ${String(MAIN_LEVELS.length).padStart(2, '0')}`;
  }
  ui.hudLevelName.textContent = info.name;

  const taskSummary = objectives.tasks ?? { total: 0, done: 0, byType: {} };
  if (info.safeRoom) {
    ui.objectiveMain.textContent = '安全屋 · 按 E 打开补给箱；桌上和柜里的 M.E.G. 文件可以读一份。房间四周的墙角接缝通向大厅四个角落。';
  } else if (info.portalComplex) {
    ui.objectiveMain.textContent = '阈限回廊 · 回环中段有回枢纽的墙角，镜像房会颠倒重力；走到不该存在的墙角就会无缝跨到另一段空间。';
  } else if (info.cheatRoom) {
    ui.objectiveMain.textContent = 'LEVEL 363 · 无限重复的白色空房间 · 没有谜题、没有物资、没有出口。';
  } else if (info.redTrap) {
    ui.objectiveMain.textContent = '红室 · 无路可逃 · 饥饿与衰竭正在持续扣生命和理智，死亡是唯一出口。';
  } else if (game.balanceActive) {
    const tilt = Math.round((game.balanceTilt ?? 0) * 100);
    ui.objectiveMain.textContent = `平衡梁 · 按住 Q 向左 / E 向右抵抗失稳 · 当前倾斜 ${tilt}%`;
  } else if (info.noEscape) {
    ui.objectiveMain.textContent = '无路可逃 · 死区 · 在红墙和霉斑之间等一次穿墙或地板裂开。';
  } else if (info.layout === 'levelfun') {
    ui.objectiveMain.textContent = '桌下躲藏 · 按住 C 蹲在蛋糕桌下避开派对客；找到彩色滑梯去 Poolrooms';
  } else if (info.wretchBlind) {
    ui.objectiveMain.textContent = '按 M 看 LiDAR 雷达（揭示更远）· 蹲下让盲眼 Wretch 失去目标 · 找到亮灯走廊';
      } else if (info.kingSurvival && objectives.kingStarted && !objectives.powered) {
        const left = Math.max(0, Math.ceil(objectives.kingRemaining ?? 0));
        ui.objectiveMain.textContent = `Animated King 苏醒 · 撑过剩余 ${left} 秒，城堡大门才会解锁`;
      } else if (info.endBlackout && objectives.endBlackoutStarted && !objectives.powered) {
        const left = Math.max(0, Math.ceil(objectives.endBlackoutRemaining ?? 0));
        ui.objectiveMain.textContent = `灯光熄灭 · 撑过剩余 ${left} 秒，图书馆正门才会解锁`;
      } else if (info.chaseRun) {
    ui.objectiveMain.textContent = '管道梦 · 沿笔直管道向东跑，出口在走廊东端 · 别停步，Smiler 在后面';
  } else if (objectives.powered) {
    ui.objectiveMain.textContent =
      hud.level === FINAL_MAIN_INDEX
        ? '撤离门已开启 · 推开那扇门，回到现实。'
        : '撤离门已开启 · 跟随绿色信号前往下一层的门 / 电梯。';
  } else {
    const parts = [];
    for (const [type, stat] of Object.entries(taskSummary.byType ?? {})) {
      if (stat.done < stat.need) parts.push(`${TASK_INFO[type]?.action ?? stat.action ?? '完成目标'} ×${stat.need - stat.done}`);
    }
    if (objectives.needFuses > objectives.fuses) parts.push(`保险丝 ×${objectives.needFuses - objectives.fuses}`);
    if ((objectives.needTvs ?? 0) > (objectives.tvs ?? 0)) parts.push(`搬运 CRT 电视机 ×${objectives.needTvs - objectives.tvs}`);
    if ((objectives.needLadderParts ?? 0) > (objectives.ladderParts ?? 0)) parts.push(`梯子零件 ×${objectives.needLadderParts - objectives.ladderParts}`);
    if ((objectives.needElevatorKeys ?? 0) > (objectives.elevatorKeys ?? 0)) parts.push(`电梯钥匙 ×${objectives.needElevatorKeys - objectives.elevatorKeys}`);
    if ((objectives.needMothJellies ?? 0) > (objectives.mothJellies ?? 0)) parts.push(`飞蛾果冻 ×${objectives.needMothJellies - objectives.mothJellies}`);
    if ((objectives.needVhsTapes ?? 0) > (objectives.vhsTapes ?? 0)) parts.push(`录像带 ×${objectives.needVhsTapes - objectives.vhsTapes}`);
    if (objectives.needKeycard && !objectives.hasKeycard) parts.push('门禁卡');
    ui.objectiveMain.textContent = parts.length ? `还需要：${parts.join('、')}` : '撤离门已开启 · 跟着箭头前往门 / 电梯。';
  }
  ui.objFuse.style.display = objectives.needFuses > 0 ? '' : 'none';
  ui.objFuse.classList.toggle('is-done', objectives.fuses >= objectives.needFuses);
  ui.objFuseText.textContent = `${objectives.fuses} / ${objectives.needFuses}`;
  ui.objKey.style.display = objectives.needKeycard ? '' : 'none';
  ui.objKey.classList.toggle('is-hidden', !objectives.needKeycard);
  ui.objKey.classList.toggle('is-done', Boolean(objectives.hasKeycard));
  ui.objKeyText.textContent = objectives.hasKeycard ? '已找到' : '未找到';
  if (ui.objTv) {
    ui.objTv.style.display = (objectives.needTvs ?? 0) > 0 ? '' : 'none';
    ui.objTv.classList.toggle('is-done', (objectives.tvs ?? 0) >= (objectives.needTvs ?? 0));
    if (ui.objTvText) ui.objTvText.textContent = `${objectives.tvs ?? 0} / ${objectives.needTvs ?? 0}`;
  }
  if (ui.objLadder) {
    ui.objLadder.style.display = (objectives.needLadderParts ?? 0) > 0 ? '' : 'none';
    ui.objLadder.classList.toggle('is-done', (objectives.ladderParts ?? 0) >= (objectives.needLadderParts ?? 0));
    if (ui.objLadderText) ui.objLadderText.textContent = `${objectives.ladderParts ?? 0} / ${objectives.needLadderParts ?? 0}`;
  }
  if (ui.objectiveTasks) {
    const taskTypes = Object.entries(taskSummary.byType ?? {});
    const signature = taskTypes.map(([type, stat]) => `${type}:${stat.done}/${stat.need}`).join('|');
    if (ui.objectiveTasks.dataset.signature !== signature) {
      ui.objectiveTasks.dataset.signature = signature;
      ui.objectiveTasks.replaceChildren();
      for (const [type, stat] of taskTypes) {
        const chip = document.createElement('span');
        chip.className = `obj-chip obj-task-chip${stat.done >= stat.need ? ' is-done' : ''}`;
        const dot = document.createElement('i');
        dot.style.background = TASK_INFO[type]?.color ?? stat.color ?? '#ffd166';
        const label = document.createElement('b');
        label.textContent = TASK_INFO[type]?.action ?? stat.action ?? stat.name ?? type;
        const progress = document.createElement('span');
        progress.textContent = `${stat.done} / ${stat.need}`;
        chip.append(dot, label, ' ', progress);
        ui.objectiveTasks.append(chip);
      }
    }
  }
  if (ui.targetHint) {
    const target = hud.target;
    if (target) {
      ui.targetHint.style.display = 'flex';
      ui.targetLabel.textContent = target.label ?? '目标';
      ui.targetDistance.textContent = `${Math.round(target.distance)} m`;
      ui.targetArrow.style.transform = `rotate(${(target.relativeAngle * 180) / Math.PI}deg)`;
      ui.targetArrow.style.color = target.color ?? '#ffe19a';
    } else {
      ui.targetHint.style.display = 'none';
    }
  }

  ui.exitChip.classList.toggle('is-open', Boolean(objectives.powered));
  ui.exitChip.style.display = info.noEscape ? 'none' : '';
  ui.exitDistance.textContent = `${Math.round(hud.distance)} m`;
  ui.exitArrow.style.transform = `rotate(${(hud.relativeAngle * 180) / Math.PI}deg)`;
  ui.hudTimer.textContent = formatTime(hud.elapsed);
  ui.hudRoom.textContent = state.runKind === 'solo' ? '单人探索' : `房间 ${state.room?.code || '----'}`;
  updateTeamStrip(hud.team);
  updateCompass(hud.heading);

  setBar(ui.hpFill, ui.hpValue, hud.hp);
  setBar(ui.sanityFill, ui.sanityValue, hud.sanity);
  const sanityStage = hud.sanity >= 50 ? '清醒' : hud.sanity >= 25 ? '动摇' : '崩溃';
  ui.sanityValue.textContent = `${Math.round(hud.sanity)} · ${sanityStage}`;
  ui.vitalsPanel.classList.toggle('is-sanity-shaken', hud.sanity < 50 && hud.sanity >= 25);
  ui.vitalsPanel.classList.toggle('is-sanity-collapse', hud.sanity < 25);
  setBar(ui.staminaFill, ui.staminaValue, hud.stamina);
  if (hud.staminaInfinite) ui.staminaValue.textContent = '∞';
  setBar(ui.batteryFill, ui.batteryValue, hud.battery, '%');
  ui.vitalsPanel.classList.toggle('is-hp-low', hud.hp < 35);
  ui.vitalsPanel.classList.toggle('is-battery-low', hud.battery < 18);
  ui.vitalsPanel.classList.toggle('is-chased', Boolean(hud.staminaInfinite));
  if (state.inventoryOpen) {
    renderInventory();
    updateInventorySanity(hud);
  }
  const hunted = state.screen === 'playing' && Boolean(hud.staminaInfinite) && !hud.spectating;
  document.body.classList.toggle('is-hunted', hunted);
  if (ui.huntBanner) {
    ui.huntBanner.hidden = !hunted;
    if (hunted && ui.huntBannerText) {
      ui.huntBannerText.textContent = hud.huntCount > 0
        ? `被追猎 · ${hud.huntCount} 个实体正在靠近`
        : '被追猎 · 快跑';
    }
  }
  if (hunted && !state.wasHunted) audio.chaseSting?.();
  state.wasHunted = hunted;
  // v1.22: low-sanity hallucination director and LEVEL 188 window timer.
  const glitch = state.screen === 'playing' && !hud.spectating ? Math.max(0, Math.min(1, Number(hud.glitchLevel) || 0)) : 0;
  document.body.classList.toggle('is-glitching', glitch > 0.04);
  document.body.classList.toggle('is-glitch-zero', glitch >= 0.98);
  document.documentElement.style.setProperty('--glitch', glitch.toFixed(2));
  const windowBack = Number(hud.windowBack) || 0;
  const windowWarning = state.screen === 'playing' && !hud.spectating && windowBack > 1.2;
  if (ui.windowWarning) {
    ui.windowWarning.hidden = !windowWarning;
    if (windowWarning && ui.windowWarningText) {
      ui.windowWarningText.textContent = `背后的百叶窗还在等 · 还剩 ${Math.max(0, 10 - windowBack).toFixed(1)} 秒`;
    }
  }
  const anomalyActive = state.screen === 'playing' && !hud.spectating;
  const redTrap = anomalyActive && Boolean(hud.redTrap);
  const gravityFlipped = anomalyActive && Boolean(hud.gravityFlipped) && !redTrap;
  document.body.classList.toggle('is-red-trap', redTrap);
  document.body.classList.toggle('is-gravity-flipped', gravityFlipped);
  if (ui.anomalyBanner) {
    ui.anomalyBanner.hidden = !(redTrap || gravityFlipped);
    if (ui.anomalyBannerText && (redTrap || gravityFlipped)) {
      ui.anomalyBannerText.textContent = redTrap
        ? '红室 · 生命与理智持续流失 · 死亡才能离开'
        : '重力翻转 · 上下颠倒 · 移动与视角方向也会反过来';
    }
  }
  ui.vitalsPanel.classList.toggle('is-stamina-empty', hud.exhausted);

  const almonds = hud.inv.almond ?? 0;
  const batteries = hud.inv.battery ?? 0;
  ui.invAlmondCount.textContent = String(almonds);
  ui.invBatteryCount.textContent = String(batteries);
  ui.invAlmond.classList.toggle('is-empty', almonds <= 0);
  ui.invBattery.classList.toggle('is-empty', batteries <= 0);
  for (const type of ['bandage', 'sedative', 'energy']) {
    const count = hud.inv[type] ?? 0;
    const key = type[0].toUpperCase() + type.slice(1);
    ui[`inv${key}Count`].textContent = String(count);
    ui[`inv${key}`].classList.toggle('is-empty', count <= 0);
  }
  ui.flashChip.classList.toggle('is-on', Boolean(hud.flash));
  ui.flashChipText.textContent = hud.flash ? '照明中' : hud.battery <= 0 ? '电量耗尽' : '关闭';

  if (hud.hint) {
    ui.interactPrompt.classList.add('is-visible');
    ui.interactPrompt.classList.toggle('is-locked', Boolean(hud.hint.locked));
    ui.interactKey.textContent = keyLabel(state.keybinds.interact);
    ui.interactVerb.textContent = hud.hint.verb;
    ui.interactName.textContent = hud.hint.name;
    ui.interactDetail.textContent = hud.hint.detail;
  } else {
    ui.interactPrompt.classList.remove('is-visible');
  }

  const alive = hud.alive;
  const fear = alive ? clamp((48 - hud.sanity) / 48, 0, 1) : 0;
  const pain = alive ? clamp((42 - hud.hp) / 42, 0, 1) : 0;
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--fear', fear.toFixed(2));
  rootStyle.setProperty('--pain', pain.toFixed(2));

  if (ui.signalState) {
    const critical = hud.sanity < 30 || hud.hp < 30;
    ui.signalState.textContent = critical ? 'CRITICAL' : 'STABLE';
    ui.signalState.style.color = critical ? '#ff927f' : '#b9f1c9';
  }
  // Touch HUD bars exist only inside the same vitals panel; force is available for resets.
  if (force) {
    // Placeholder for any effects that must refresh immediately on a new level.
  }
}

function showLevelIntro(message) {
  if (!message?.info) return;
  ui.levelIntroCode.textContent = message.info.subtitle;
  ui.levelIntroName.textContent = message.info.name;
  ui.levelIntroTag.textContent = message.info.tagline;
  ui.levelIntro.classList.add('is-visible');
  if (state.levelIntroTimer) window.clearTimeout(state.levelIntroTimer);
  state.levelIntroTimer = window.setTimeout(() => {
    ui.levelIntro.classList.remove('is-visible');
  }, 2700);
}

// ---------------------------------------------------------------------------
// Pointer lock
// ---------------------------------------------------------------------------

function onPointerLockChange() {
  const locked = game.isPointerLocked();
  document.body.classList.toggle('pointer-locked', locked);
  if (state.screen !== 'playing') return;
  if (state.reconnecting) {
    if (!locked) game.setControlActive(false);
    return;
  }
  if (state.touch) return;
  if (game.dragLook && !locked) return;
  if (!locked && (state.puzzleOpen || state.inventoryOpen)) return;
  if (locked) {
    clearLockFallbackTimer();
    state.lockAttemptToken += 1;
    game.setDragLook(false);
    hidePauseOverlay();
    state.paused = false;
    game.setControlActive(true);
    audio.resume();
  } else if (game.mode === 'playing' && game.self.alive && !game.dead) {
    showPauseOverlay('paused');
  } else {
    game.setControlActive(false);
  }
}

// ---------------------------------------------------------------------------
// Touch controls
// ---------------------------------------------------------------------------

function initTouchControls() {
  const joystick = ui.joystick;
  const knob = ui.joystickKnob;
  const lookPad = ui.lookPad;
  if (!joystick || !knob || !lookPad) return;
  let joyId = null;
  let joyCenter = { x: 0, y: 0 };
  const resetJoystick = () => {
    joyId = null;
    knob.style.transform = 'translate(0px, 0px)';
    game.setTouchMove(0, 0);
  };
  const updateJoystick = (event) => {
    const max = 42;
    let dx = event.clientX - joyCenter.x;
    let dy = event.clientY - joyCenter.y;
    const length = Math.hypot(dx, dy);
    if (length > max) {
      dx = (dx / length) * max;
      dy = (dy / length) * max;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    game.setTouchMove(-dy / max, dx / max);
  };
  joystick.addEventListener('pointerdown', (event) => {
    if (state.screen !== 'playing' || state.paused) return;
    event.preventDefault();
    joyId = event.pointerId;
    try {
      joystick.setPointerCapture(event.pointerId);
    } catch {
      // ignore
    }
    const rect = joystick.getBoundingClientRect();
    joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoystick(event);
  });
  joystick.addEventListener('pointermove', (event) => {
    if (event.pointerId !== joyId) return;
    event.preventDefault();
    updateJoystick(event);
  });
  joystick.addEventListener('pointerup', (event) => {
    if (event.pointerId === joyId) resetJoystick();
  });
  joystick.addEventListener('pointercancel', (event) => {
    if (event.pointerId === joyId) resetJoystick();
  });

  let lookId = null;
  let lastX = 0;
  let lastY = 0;
  lookPad.addEventListener('pointerdown', (event) => {
    if (state.screen !== 'playing' || state.paused) return;
    event.preventDefault();
    lookId = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    try {
      lookPad.setPointerCapture(event.pointerId);
    } catch {
      // ignore
    }
  });
  lookPad.addEventListener('pointermove', (event) => {
    if (event.pointerId !== lookId) return;
    event.preventDefault();
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    game.addTouchLook(dx, dy);
  });
  const endLook = (event) => {
    if (event.pointerId === lookId) lookId = null;
  };
  lookPad.addEventListener('pointerup', endLook);
  lookPad.addEventListener('pointercancel', endLook);

  ui.touchE.addEventListener('click', () => {
    if (state.screen === 'playing' && !state.paused) game.tryInteract();
  });
  ui.touchF.addEventListener('click', () => {
    if (state.screen === 'playing' && !state.paused) game.toggleFlash();
  });
  ui.touchQ.addEventListener('click', () => {
    if (state.screen === 'playing' && !state.paused) game.useItem('almond');
  });
  ui.touchR.addEventListener('click', () => {
    if (state.screen === 'playing' && !state.paused) game.useItem('battery');
  });
  ui.touchJump?.addEventListener('click', () => {
    if (state.screen === 'playing' && !state.paused) game.jump();
  });
  const bindHoldToggle = (element, name) => {
    element.addEventListener('click', () => {
      if (state.screen !== 'playing' || state.paused) return;
      const active = !element.classList.contains('is-active');
      element.classList.toggle('is-active', active);
      game.setTouchState(name, active);
    });
  };
  bindHoldToggle(ui.touchCrouch, 'crouch');
  bindHoldToggle(ui.touchSprint, 'sprint');
  ui.touchPause.addEventListener('click', () => {
    if (state.screen === 'playing') showPauseOverlay('paused');
  });
}

// ---------------------------------------------------------------------------
// Event bindings and main loop
// ---------------------------------------------------------------------------

const DEFAULT_KEYBINDS = {
  almond: 'Digit1',
  battery: 'Digit2',
  bandage: 'Digit3',
  sedative: 'Digit4',
  energy: 'Digit5',
  flash: 'KeyF',
  interact: 'KeyE',
  minimap: 'KeyM',
};
const KEYBIND_ROWS = [
  ['almond', '杏仁水'],
  ['battery', '电池'],
  ['bandage', '绷带'],
  ['sedative', '镇静剂'],
  ['energy', '能量饮料'],
  ['flash', '手电筒'],
  ['interact', '互动 / 开门'],
  ['minimap', '探索雷达'],
];
function keyLabel(code) {
  if (!code) return '—';
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Key')) return code.slice(3);
  return ({ Space: '空格', Tab: 'Tab', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }[code] ?? code.replace(/^Numpad/, '小键盘 '));
}
function saveKeybinds() {
  try {
    window.localStorage.setItem('backrooms.keybinds.v1', JSON.stringify(state.keybinds));
  } catch {
    // ignore unavailable storage
  }
}
function applyKeybindLabels() {
  if (!state.keybinds) return;
  const slots = ['almond', 'battery', 'bandage', 'sedative', 'energy'];
  for (const type of slots) {
    const kbd = document.querySelector(`#inv-${type} kbd`);
    if (kbd) kbd.textContent = keyLabel(state.keybinds[type]);
  }
  const flash = document.querySelector('#flash-chip kbd');
  if (flash) flash.textContent = keyLabel(state.keybinds.flash);
  const radar = document.querySelector('.minimap-caption kbd');
  if (radar) radar.textContent = keyLabel(state.keybinds.minimap);
  if (game?.keybinds) Object.assign(game.keybinds, state.keybinds);
  renderKeybindList();
}
function renderKeybindList() {
  const list = document.getElementById('keybind-list');
  if (!list) return;
  list.replaceChildren();
  for (const [action, label] of KEYBIND_ROWS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `keybind-row${state.capturingKeybind === action ? ' is-capturing' : ''}`;
    button.dataset.keybind = action;
    const name = document.createElement('span');
    name.textContent = label;
    const key = document.createElement('kbd');
    key.textContent = state.capturingKeybind === action ? '按新键…' : keyLabel(state.keybinds[action]);
    button.append(name, key);
    button.addEventListener('click', () => {
      state.capturingKeybind = action;
      renderKeybindList();
    });
    list.append(button);
  }
}
function setupV13Controls() {
  let stored = {};
  try {
    stored = JSON.parse(window.localStorage.getItem('backrooms.keybinds.v1') || '{}') ?? {};
  } catch {
    stored = {};
  }
  state.keybinds = { ...DEFAULT_KEYBINDS };
  for (const [action] of KEYBIND_ROWS) {
    if (typeof stored[action] === 'string' && stored[action]) state.keybinds[action] = stored[action];
  }
  if (game) game.keybinds = { ...state.keybinds };
  applyKeybindLabels();
  document.addEventListener(
    'keydown',
    (event) => {
      if (state.capturingKeybind) {
        event.preventDefault();
        event.stopPropagation();
        if (event.code === 'Escape') {
          state.capturingKeybind = null;
          renderKeybindList();
          return;
        }
        const action = state.capturingKeybind;
        const previous = state.keybinds[action];
        for (const [other] of KEYBIND_ROWS) {
          if (other !== action && state.keybinds[other] === event.code) state.keybinds[other] = previous;
        }
        state.keybinds[action] = event.code;
        state.capturingKeybind = null;
        saveKeybinds();
        applyKeybindLabels();
        return;
      }
      if (state.inventoryOpen && event.code === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeInventory();
        return;
      }
      if (
        event.code === 'KeyI' &&
        !event.repeat &&
        state.screen === 'playing' &&
        !state.capturingKeybind &&
        !state.puzzleOpen
      ) {
        event.preventDefault();
        event.stopPropagation();
        initAudio();
        audio.uiClick();
        toggleInventory();
        return;
      }
      if (
        event.code === 'Escape' &&
        state.screen === 'playing' &&
        !state.paused &&
        !state.puzzleOpen &&
        game?.dragLook
      ) {
        event.preventDefault();
        showPauseOverlay('paused');
        return;
      }
      if (
        event.code === 'Tab' &&
        state.screen === 'playing' &&
        state.runKind === 'online' &&
        state.phase === 'playing' &&
        (!game.self.alive || state.cutInUntil > performance.now())
      ) {
        event.preventDefault();
        cycleSpectator();
      }
    },
    true,
  );
  document.getElementById('keybind-btn')?.addEventListener('click', () => {
    const panel = document.getElementById('keybind-panel');
    if (!panel) return;
    panel.hidden = !panel.hidden;
    state.capturingKeybind = null;
    if (!panel.hidden) renderKeybindList();
  });
  document.getElementById('keybind-close')?.addEventListener('click', () => {
    state.capturingKeybind = null;
    const panel = document.getElementById('keybind-panel');
    if (panel) panel.hidden = true;
  });
  document.getElementById('keybind-reset')?.addEventListener('click', () => {
    state.keybinds = { ...DEFAULT_KEYBINDS };
    state.capturingKeybind = null;
    saveKeybinds();
    applyKeybindLabels();
    showToast('快捷键已恢复默认（杏仁水 1 / 电池 2 / 绷带 3 / 镇静剂 4 / 能量饮料 5）', 'good');
  });
  document.getElementById('spectator-switch')?.addEventListener('click', () => cycleSpectator());
}

function refreshServerStatus(message = '', tone = '') {
  const status = document.getElementById('server-status');
  const result = document.getElementById('server-test-result');
  const saved = getStoredServerUrl();
  if (status) {
    if (saved) status.textContent = `公网：${saved}`;
    else if (window.location.protocol === 'file:') status.textContent = '默认：本机 8787（仅本机可联）';
    else status.textContent = '默认：当前页面同源服务器';
  }
  if (result) {
    result.textContent = message;
    result.classList.toggle('is-ok', tone === 'ok');
    result.classList.toggle('is-error', tone === 'error');
  }
}

function setupPublicServerUI() {
  const input = document.getElementById('server-url');
  if (!input) return;
  try {
    const fromQuery = new URLSearchParams(window.location.search).get('server');
    if (fromQuery) saveServerUrl(fromQuery);
  } catch {
    // ignore malformed ?server=
  }
  input.value = getStoredServerUrl();
  refreshServerStatus();
  const save = async () => {
    let normalized;
    try {
      normalized = saveServerUrl(input.value);
    } catch (error) {
      refreshServerStatus(error.message || '服务器地址格式不正确', 'error');
      return;
    }
    input.value = normalized;
    refreshServerStatus('正在检测公网服务…');
    try {
      const response = await fetch(getHttpHealthUrl(), { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!data.ok) throw new Error('健康检查返回失败');
      refreshServerStatus(`已连接 · ${normalized} · 房间 ${data.rooms ?? 0} · 在线 ${data.players ?? 0} 人`, 'ok');
    } catch (error) {
      refreshServerStatus(`地址已保存，但健康检查失败：${error.message}。请确认公网服务在线且使用 wss://（HTTPS 页面不能连 ws://）。联机时仍会尝试连接。`, 'error');
    }
  };
  document.getElementById('server-save-btn')?.addEventListener('click', save);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      save();
    }
  });
  document.getElementById('server-clear-btn')?.addEventListener('click', () => {
    saveServerUrl('');
    input.value = '';
    refreshServerStatus('已恢复默认服务器地址');
  });
  const config = document.getElementById('server-config');
  if (config && getStoredServerUrl()) config.open = true;
}

function bindEvents() {
  ui.nameInput.value = loadSavedName();
  ui.nameInput.addEventListener('input', () => {
    if (ui.nameInput.value.length > 12) ui.nameInput.value = ui.nameInput.value.slice(0, 12);
  });
  ui.nameInput.addEventListener('change', saveName);
  ui.soloBtn.addEventListener('click', startSingle);
  ui.createBtn.addEventListener('click', createRoom);
  ui.joinForm.addEventListener('submit', (event) => {
    event.preventDefault();
    joinRoom();
  });
  ui.continueOnlineBtn?.addEventListener('click', continueOnline);
  ui.continueSoloBtn?.addEventListener('click', continueSolo);
  ui.savesBtn?.addEventListener('click', openSavesModal);
  ui.savesCloseBtn?.addEventListener('click', closeSavesModal);
  ui.savesRefreshBtn?.addEventListener('click', () => {
    initAudio();
    audio.uiClick();
    openSaveSession();
  });
  ui.savesList?.addEventListener('click', handleSaveListClick);
  ui.savesModal?.querySelector('.modal-backdrop')?.addEventListener('click', closeSavesModal);
  ui.reconnectLeaveBtn?.addEventListener('click', cancelReconnect);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      state.pingLastAt = performance.now();
      refreshNetBadge();
    }
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && ui.savesModal?.classList.contains('is-open')) {
      event.preventDefault();
      closeSavesModal();
    }
  });
  ui.joinCode.addEventListener('input', () => {
    const clean = ui.joinCode.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (ui.joinCode.value !== clean) ui.joinCode.value = clean;
  });
  ui.levelTabs.addEventListener('click', (event) => {
    const button = event.target.closest('.level-tab');
    if (!button) return;
    const index = Number(button.dataset.level);
    if (index !== state.previewLevel) selectPreview(index);
  });
  ui.devModeToggle?.addEventListener('change', () => {
    initAudio();
    audio.uiClick();
    setDevMode(ui.devModeToggle.checked);
  });
  ui.devCollisionToggle?.addEventListener('change', () => {
    initAudio();
    audio.uiClick();
    setDevCollision(ui.devCollisionToggle.checked);
  });
  ui.devStartBtn?.addEventListener('click', () => {
    if (!state.devMode) return;
    initAudio();
    audio.uiConfirm();
    startSingle(state.previewLevel);
  });
  ui.pauseDevJump?.addEventListener('click', () => {
    if (!state.devMode || state.runKind !== 'solo') return;
    const selected = Number(ui.pauseDevLevel?.value);
    const level = Number.isInteger(selected) ? Math.max(0, Math.min(LEVELS.length - 1, selected)) : 0;
    initAudio();
    audio.uiConfirm();
    startSingle(level);
  });
  ui.helpBtn.addEventListener('click', openHelp);
  ui.helpCloseBtn.addEventListener('click', closeHelp);
  ui.megCloseBtn?.addEventListener('click', hideMegDocument);
  ui.megModal?.addEventListener('click', (event) => {
    if (event.target === ui.megModal) hideMegDocument();
  });
  ui.helpModal.addEventListener('click', (event) => {
    if (event.target.closest('[data-close-help]')) closeHelp();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && ui.helpModal.classList.contains('is-open')) closeHelp();
    if (event.code === 'KeyB' && !event.repeat && state.devMode) {
      const tag = event.target?.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
        event.preventDefault();
        setDevCollision(!state.devCollision);
      }
    }
    if (event.code === 'KeyH' && !event.repeat && state.screen === 'playing') {
      const tag = event.target?.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA') toggleHudMode();
    }
  });
  // In the default clean HUD the radar is hidden. The first M press reveals
  // the full HUD (with radar) instead of appearing to do nothing.
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.code !== state.keybinds?.minimap || event.repeat || state.screen !== 'playing' || !state.hudMinimal) return;
      event.preventDefault();
      event.stopPropagation();
      state.hudMinimal = false;
      applyHudMode(false);
      if (game) {
        game.minimapVisible = true;
        document.getElementById('minimap-wrap')?.classList.remove('is-hidden');
        game._drawMinimap?.();
      }
      showToast('已展开完整界面与探索雷达（再按 M 开关雷达）', 'info', 2400);
    },
    true,
  );
  ui.globalAudioBtn.addEventListener('click', () => {
    initAudio();
    state.audioMuted = !state.audioMuted;
    audio.setMuted(state.audioMuted);
    ui.globalAudioBtn.classList.toggle('is-muted', state.audioMuted);
    ui.audioBtnLabel.textContent = state.audioMuted ? '声音 关' : '声音 开';
    if (!state.audioMuted) audio.uiClick();
  });
  window.addEventListener('pointerdown', initAudio, { once: true, capture: true });

  ui.lobbyStartBtn.addEventListener('click', startOnlineGame);
  ui.lobbyLeaveBtn.addEventListener('click', leaveFromLobbyOrRun);
  ui.copyCodeBtn.addEventListener('click', copyRoomCode);
  ui.copyInviteBtn?.addEventListener('click', copyInviteLink);
  ui.pauseLeaveBtn.addEventListener('click', leaveRun);
  document.getElementById('restart-level-btn')?.addEventListener('click', () => {
    if (!isRunHost() || !state.session) return;
    initAudio();
    audio.uiClick();
    const sent = state.session.send({ t: 'restartLevel' });
    if (!sent) {
      showToast('连接已断开，无法重启本层', 'danger');
      return;
    }
    hidePauseOverlay();
    showToast('已请求重启本层：全员复活，物资与实体刷新', 'good');
  });
  ui.resumeBtn.addEventListener('click', resumeFromPause);
  ui.deadLeaveBtn.addEventListener('click', leaveRun);
  ui.failedLeaveBtn.addEventListener('click', leaveRun);
  ui.victoryLeaveBtn.addEventListener('click', leaveRun);
  ui.retryBtn.addEventListener('click', retryOrAgain);
  ui.againBtn.addEventListener('click', retryOrAgain);
  ui.invAlmond.addEventListener('click', () => {
    if (state.screen === 'playing' && !state.paused) game.useItem('almond');
  });
  ui.invBattery.addEventListener('click', () => {
    if (state.screen === 'playing' && !state.paused) game.useItem('battery');
  });
  for (const type of ['bandage', 'sedative', 'energy']) {
    const key = type[0].toUpperCase() + type.slice(1);
    ui[`inv${key}`]?.addEventListener('click', () => {
      if (state.screen === 'playing' && !state.paused) game.useItem(type);
    });
  }
  ui.qualityBtn?.addEventListener('click', () => {
    initAudio();
    audio.uiClick();
    game.cycleQuality();
    refreshQualityLabel();
  });
  ui.hudModeBtn?.addEventListener('click', () => {
    initAudio();
    toggleHudMode();
  });

  document.addEventListener('pointerlockchange', onPointerLockChange);
  document.addEventListener('pointerlockerror', () => {
    if (state.screen !== 'playing') return;
    if (state.paused && !state.puzzleOpen && state.lockFallbackTimer) {
      clearLockFallbackTimer();
      activateDragLookFallback();
      return;
    }
    if (game?.dragLook) return;
    showToast('浏览器暂时拒绝锁定鼠标；如仍无法进入，会自动使用拖拽视角', 'warn');
  });
  window.addEventListener('beforeunload', () => {
    try {
      if (state.session && state.runKind === 'online') state.session.send({ t: 'leave' });
      if (state.session && state.runKind === 'solo') persistSoloSave(true);
    } catch {
      // ignore
    }
  });
  window.addEventListener('pagehide', () => {
    if (state.runKind === 'solo') persistSoloSave(true);
  });
  initTouchControls();
}

async function copyText(text) {
  let ok = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      ok = true;
    }
  } catch {
    ok = false;
  }
  if (!ok) {
    try {
      const field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.top = '-1000px';
      field.style.opacity = '0';
      document.body.append(field);
      field.select();
      ok = document.execCommand('copy');
      field.remove();
    } catch {
      ok = false;
    }
  }
  return ok;
}

function buildInviteLink() {
  const code = state.room?.code;
  if (!code) return '';
  let url;
  if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
    url = new URL(window.location.href);
  } else {
    const server = getStoredServerUrl();
    if (!server) return '';
    url = new URL(server);
    url.protocol = url.protocol === 'wss:' ? 'https:' : 'http:';
    url.pathname = url.pathname.replace(/\/ws\/?$/i, '/') || '/';
    url.search = '';
    url.hash = '';
  }
  url.searchParams.set('room', code);
  return url.toString();
}

async function copyRoomCode() {
  const code = state.room?.code;
  if (!code) return;
  initAudio();
  audio.uiClick();
  const ok = await copyText(code);
  showToast(ok ? `房间码 ${code} 已复制，发给朋友吧` : '复制失败，请手动记下房间码', ok ? 'good' : 'warn');
}

async function copyInviteLink() {
  initAudio();
  audio.uiClick();
  const link = buildInviteLink();
  if (!link) {
    showToast('当前离线单文件还没设置联机服务器地址，无法生成邀请链接', 'warn', 5000);
    return;
  }
  const ok = await copyText(link);
  showToast(ok ? '邀请链接已复制，发给朋友即可直接加入当前房间' : '复制失败，请手动复制地址栏里的页面地址', ok ? 'good' : 'warn', 4500);
}

function autoJoinInvite() {
  let invited = '';
  try {
    const url = new URL(window.location.href);
    invited = (url.searchParams.get('room') || '').trim().toUpperCase();
    if (/^[A-Z0-9]{4}$/.test(invited)) {
      url.searchParams.delete('room');
      window.history.replaceState(null, '', url.toString());
    }
  } catch {
    invited = '';
  }
  if (!/^[A-Z0-9]{4}$/.test(invited)) return;
  if (ui.joinCode) ui.joinCode.value = invited;
  showToast(`正在加入邀请房间 ${invited}…`, 'info', 3500);
  window.setTimeout(() => {
    if (state.screen === 'landing' && !state.connectBusy && !state.pendingKind) joinRoom(invited);
  }, 300);
}

function tick(dt, frameDt = dt) {
  if (!game) return;
  if (state.inventoryOpen && (state.screen !== 'playing' || !game.self?.alive || game.dead)) {
    closeInventory({ relock: false });
  }
  if (state.puzzleOpen) {
    const puzzleTask = game.tasks?.find((entry) => entry.id === state.puzzleTaskId);
    if (puzzleTask?.done) puzzleUI?.markSolved();
    if (state.screen !== 'playing' || !game.self.alive) puzzleUI?.close();
  }
  if (state.session && state.runKind === 'solo') {
    if ((state.screen === 'playing' || state.screen === 'failed') && !state.paused) state.session.pump(frameDt);
    else state.session.flush?.();
    if (state.screen === 'playing' || state.screen === 'dead' || state.screen === 'failed') {
      const due = state.soloDirty ? 650 : 3000;
      if (performance.now() - state.soloSaveAt >= due) persistSoloSave(true);
    }
  }
  updateSpectatorState();
  const alarmActive = state.screen === 'playing' && state.level === 7 && !state.paused && state.phase === 'playing';
  // The user's Level! track replaces the synthesized klaxon. Keep the klaxon
  // only as a fallback when the real track cannot be loaded/played.
  const musicPlaying = audio.setLevelMusicActive(alarmActive);
  audio.setAlarm?.(alarmActive && !musicPlaying);
  document.body.classList.toggle('is-alarm', alarmActive);
  game.frame(frameDt);
  const inRun = state.screen === 'playing' || state.screen === 'dead' || state.screen === 'failed' || state.screen === 'victory';
  if (inRun && game.mode === 'playing') {
    state.hudAccum += frameDt;
    if (state.hudAccum >= 0.075) {
      state.hudAccum = 0;
      updateHud();
    }
  }
}

function showRendererBootError(error) {
  console.error('[boot] Renderer initialisation failed:', error);
  ui.renderError.classList.add('is-open');
  const detail = document.getElementById('render-error-detail');
  if (detail) {
    detail.textContent =
      `无法创建可用的图形渲染环境（${error?.message || '未知错误'}）。` +
      '请使用最新版 Edge 或 Chrome，并确认浏览器没有禁用 WebGL 与 Canvas 2D。';
  }
}

function init() {
  cacheUi();
  refreshSoloSaveMeta();
  puzzleUI = new PuzzleUI(ui.puzzleModal);
  killCam = new KillCam(ui.killCam);
  applyHudMode();
  document.documentElement.style.setProperty('--noise', `url("${makeNoiseDataUrl()}")`);
  state.touch = window.matchMedia?.('(hover: none) and (pointer: coarse)')?.matches ?? false;
  const params = new URLSearchParams(window.location.search);
  try {
    state.devMode = params.get('dev') === '1' || (params.get('dev') !== '0' && window.localStorage.getItem(DEV_STORAGE_KEY) === '1');
    state.devCollision = params.get('collision') === '1'
      || (params.get('collision') !== '0' && window.localStorage.getItem(DEV_COLLISION_KEY) === '1');
  } catch {
    state.devMode = params.get('dev') === '1';
    state.devCollision = params.get('collision') === '1';
  }
  const requestedRenderer = params.get('renderer');
  const probe = document.createElement('canvas');
  let webglAvailable = false;
  try {
    webglAvailable = Boolean(window.WebGL2RenderingContext && probe.getContext('webgl2'));
  } catch {
    webglAvailable = false;
  }
  let rendererMode = requestedRenderer === 'canvas' || !webglAvailable ? 'canvas' : 'webgl';
  const makeGameCanvas = (mode) => {
    const current = $('game-canvas');
    const canvas = document.createElement('canvas');
    canvas.id = 'game-canvas';
    canvas.setAttribute('aria-label', '后室方块 3D 场景');
    canvas.className = mode === 'webgl' ? 'is-webgl' : '';
    current.replaceWith(canvas);
    ui.gameCanvas = canvas;
    document.body.classList.toggle('is-webgl', mode === 'webgl');
    return canvas;
  };
  const callbacks = {
    send: sendToSession,
    onToast: showToast,
    onQualityChanged: refreshQualityLabel,
    onPuzzle: openPuzzleOverlay,
  };
  try {
    game = new Game({ canvas: makeGameCanvas(rendererMode), audio, callbacks, renderer: rendererMode });
    if (rendererMode === 'webgl' && !game.voxel) throw new Error('WebGL 渲染器未能初始化');
  } catch (error) {
    if (rendererMode === 'webgl') {
      console.warn('[boot] WebGL 3D renderer unavailable, falling back to Canvas 2D:', error);
      rendererMode = 'canvas';
      try {
        game = new Game({ canvas: makeGameCanvas('canvas'), audio, callbacks, renderer: 'canvas' });
      } catch (fallbackError) {
        showRendererBootError(fallbackError);
        return;
      }
    } else {
      showRendererBootError(error);
      return;
    }
  }
  game.setTouchMode(state.touch);
  bindEvents();
  setupInventoryUi();
  setupV13Controls();
  setupPublicServerUI();
  initCompass();
  state.previewLevel = 0;
  state.selfId = 'local';
  game.previewLevel(0);
  fillDossier(LEVELS[0]);
  refreshQualityLabel();
  updateDevUI();
  // Keep the landing screen active as the initial state.
  setScreen('landing');
  resetConnectButtons();
  autoJoinInvite();

  window.__backrooms = {
    game,
    audio,
    state,
    killCam,
    actions: {
      startSingle,
      setDevMode,
      setDevCollision,
      get devMode() {
        return state.devMode;
      },
      createRoom,
      joinRoom,
      leaveRun,
      send: sendToSession,
      showToast,
      enterPlaying,
      previewKillCam: (type, duration) => killCam?.play(type, duration),
    },
  };

  let last = performance.now();
  function loop(now) {
    const rawDt = (now - last) / 1000;
    // Session/UI work keeps the conservative cap; gameplay receives the real
    // frame length (up to 250ms) and subdivides it internally.
    const dt = Math.min(rawDt, 0.08);
    const frameDt = Math.min(rawDt, 0.4);
    last = now;
    // Local frame pacing is part of the lag diagnosis: a guest can have low
    // RTT but stutter because its own renderer is slow, or vice versa.
    const frameMs = Math.min(120, Math.max(4, rawDt * 1000));
    state.frameMs = state.frameMs * 0.9 + frameMs * 0.1;
    if (state.runKind === 'online' && state.screen === 'playing' && now - state.lastNetRefreshAt >= 500) {
      state.lastNetRefreshAt = now;
      refreshNetBadge();
    }
    tick(dt, frameDt);
    window.requestAnimationFrame(loop);
  }
  window.requestAnimationFrame(loop);
}

init();
