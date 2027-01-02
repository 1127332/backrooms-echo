import { CELL, CONTAINER_INFO, FINAL_MAIN_INDEX, ITEM_INFO, LEVELS, PLAYER, TASK_INFO, WALL_HEIGHT } from '../shared/config.js';
import {
  cellToWorld,
  generateMap,
  hasLineOfSight,
  isWalkableWorld,
  mulberry32,
  worldToCell,
} from '../shared/mapgen.js';
import { portalCenter, portalContains } from '../shared/portal-geometry.js';
import { resolveSpectatorCamera } from '../shared/spectator.js';
import {
  THEME_LOOKS,
  buildShadeLut,
  getSpriteTexture,
  getSkyTexture,
  getThemeTextures,
  THEME_PROPS,
} from './textures.js';
import { VoxelDreamRenderer } from './voxel3d.js';
import { EntityMotion, INTERPOLATION_DELAY_MS } from './net-smoothing.js';

const TAU = Math.PI * 2;
// v1.17: maps are about twice as large in area. The Canvas 2D fallback is
// software-rasterised, so its internal pixel budgets were lowered to keep the
// low-spec frame floor even on a CPU-throttled / busy laptop. WebGL quality is
// unaffected (it uses the separate PROFILES in voxel3d.js).
const QUALITY_BUDGETS = { low: 28000, medium: 42000, high: 76000 };
const QUALITY_LABELS = { low: '低配', medium: '均衡', high: '清晰' };
const QUALITY_ORDER = ['low', 'medium', 'high'];
const MONSTER_SPRITE_SIZES = {
  hound: [1.55, 1],
  smiler: [1.55, 1.2],
  faceling: [2.05, 0.94],
  partygoer: [2.45, 0.86],
  skinstealer: [2.2, 0.9],
  bacteria: [2.4, 0.95],
  clump: [1.9, 1.65],
  watcher: [2.35, 0.95],
  scratcher: [1.55, 1.55],
  deathmoth: [1.9, 1.6],
  wretch: [2.2, 0.95],
  bone_thief: [2.05, 0.95],
  party_host: [3.0, 1.05],
  killjoy: [2.25, 0.95],
  kitty: [1.05, 0.65],
  jester: [2.4, 1.0],
  window: [2.9, 0.75],
  spider: [2.3, 1.6],
};
const HFOV = (80 * Math.PI) / 180;
const MAX_VERTICAL_TAN = Math.tan((84 * Math.PI) / 180 / 2);
// Canvas fallback sizes/heights for the searchable item containers.
const CONTAINER_VIEW = {
  // The pixel sprites keep transparent headroom, so worldH covers the full
  // 36 px texture while widthScale compensates for the resulting aspect ratio.
  drawer: { worldH: 1.97, widthScale: 0.76, yOffset: 0, itemFootY: 0.48, itemH: 0.36 },
  locker: { worldH: 2.1, widthScale: 0.58, yOffset: 0, itemFootY: 0.9, itemH: 0.4 },
  cabinet: { worldH: 2.05, widthScale: 0.81, yOffset: 0, itemFootY: 0.98, itemH: 0.38 },
  medcabinet: { worldH: 0.92, widthScale: 1.35, yOffset: 1.0, itemFootY: 1.26, itemH: 0.34 },
  crate: { worldH: 1.35, widthScale: 1.22, yOffset: 0, itemFootY: 0.4, itemH: 0.3 },
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const damp = (current, target, lambda, dt) => target + (current - target) * Math.exp(-lambda * dt);

function wrapAngle(angle) {
  let value = angle;
  while (value > Math.PI) value -= TAU;
  while (value < -Math.PI) value += TAU;
  return value;
}

function chooseQuality() {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('quality');
    if (fromUrl && QUALITY_BUDGETS[fromUrl]) return fromUrl;
    const saved = localStorage.getItem('backrooms-echo-quality');
    if (saved && QUALITY_BUDGETS[saved]) return saved;
  } catch {
    // URL/localStorage are optional.
  }
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  return cores <= 4 || memory <= 4 ? 'low' : 'medium';
}

/**
 * First-person voxel Backrooms engine rendered entirely by Canvas 2D.
 *
 * The world is ray-cast into a small Uint32Array framebuffer (~50k-130k
 * pixels depending on quality) with 16x16 pixel textures and billboard
 * sprites, then scaled up with nearest-neighbour filtering. It never creates
 * a WebGL context, so it still runs when GPU acceleration or WebGL is missing.
 */
export class Game {
  constructor({ canvas, audio, callbacks = {}, renderer = 'canvas' }) {
    this.canvas = canvas;
    this.audio = audio;
    this.callbacks = callbacks;
    this.rendererMode = renderer === 'webgl' ? 'webgl' : 'canvas';
    this.quality = chooseQuality();
    this.ctx = null;
    this.voxel = null;
    if (this.rendererMode === 'webgl') {
      this.voxel = new VoxelDreamRenderer(canvas);
      this.voxel.setQuality(this.quality);
    }
    if (!this.voxel) {
      this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
      if (!this.ctx) throw new Error('当前浏览器无法创建 Canvas 2D 绘图环境');
    }

    this.fbCanvas = document.createElement('canvas');
    this.fbCtx = this.voxel ? null : this.fbCanvas.getContext('2d', { alpha: false });
    this.W = 0;
    this.H = 0;
    this.pixels = null;
    this.frameImage = null;
    this.zBuffer = new Float32Array(1);
    this.rayDirX = new Float32Array(1);
    this.rayDirZ = new Float32Array(1);
    this.camX = new Float32Array(1);
    this.spotX = new Float32Array(1);
    this.focal = 200;
    this.planeLen = 0.84;
    this.horizon = 0;
    this.SPRITE_SCRATCH = [];

    this.nameplateLayer = document.getElementById('nameplates');
    this.minimap = document.getElementById('minimap');
    this.minimapCtx = this.minimap?.getContext('2d') ?? null;
    if (this.minimap) {
      this.minimap.width = 384;
      this.minimap.height = 384;
    }
    this.minimapVisible = true;

    this.mode = 'boot';
    this.selfId = 'local';
    this.level = 0;
    this.levelInfo = LEVELS[0];
    this.attractLevel = 0;
    this.attractTime = 0;
    this.time = 0;
    this.map = null;
    this.objectives = { fuses: 0, needFuses: 2, hasKeycard: true, needKeycard: false, powered: false };
    this.elapsed = 0;
    this.items = [];
    this.tasks = [];
    this.team = [];
    this.hostId = null;
    this.serverPhase = 'lobby';
    this.door = null;
    this.itemMeshes = new Map();
    this.monsterMeshes = new Map();
    this.huntLevel = 0;
    this.huntCount = 0;
    this.glitchLevel = 0;
    this.phantoms = new Map();
    this.phantomSerial = 0;
    this.phantomSpawnTimer = 0;
    this.prefetchedMaps = new Map();
    this._prefetchSeed = null;
    this._prefetchQueue = [];
    this._prefetchTimer = 0;
    this.devCollision = false;
    this.remoteMeshes = new Map();
    this.explored = new Uint8Array(0);
    this.minimapTimer = 0;
    this.minimapCell = '';
    this.decor = [];
    this.particles = [];
    this.lightSources = [];
    this.lampFrame = new Float32Array(1);

    this.textures = null;
    this.look = null;
    this.shadeLut = null;
    this.spriteShadeCache = new WeakMap();
    this.theme = null;
    this.view = null;
    this.attractView = { x: 0, z: 0, yaw: 0, pitch: 0, eye: 1.6 };

    this.local = {
      x: 0,
      z: 0,
      yaw: 0,
      pitch: 0,
      eye: PLAYER.EYE_HEIGHT,
      crouch: 0,
      bobPhase: 0,
      stepDist: 0,
      y: 0,
      vy: 0,
      grounded: true,
      chased: false,
      energyBoost: 0,
      stamina: 100,
      exhausted: false,
      regenDelay: 0,
      shake: 0,
      moving: false,
      sprinting: false,
      sprintingVisual: false,
      crouching: false,
      moveBlend: 0,
      swing: 0,
      portalPredictUntil: 0,
    };
    this.lastPortalPrediction = null;
    this.self = {
      hp: 100,
      sanity: 100,
      battery: 100,
      alive: true,
      flash: false,
      wantFlash: false,
      hasFlashlight: true,
      inv: { almond: 0, battery: 0 },
      windowBack: 0,
      gravityFlipped: false,
      redTrap: false,
      ropeCanLower: false,
      ropeCanClimb: false,
      ropeLowered: false,
    };
    this.dead = false;
    this.controlActive = false;
    this.keys = new Set();
    this.balanceHeld = new Set();
    // Pointer Lock is not available in every browser/webview. In that case
    // the player still enters the level and looks around by dragging with the
    // left mouse button held down (see setDragLook below).
    this.dragLook = false;
    this.draggingLook = false;
    this._dragLastX = 0;
    this._dragLastY = 0;
    this.interpolationDelayMs = INTERPOLATION_DELAY_MS;
    // Quick-item shortcuts default to 1–5 (v1.13) and can be rebound in the
    // pause menu; key codes are KeyboardEvent.code values.
    this.keybinds = {
      almond: 'Digit1',
      battery: 'Digit2',
      bandage: 'Digit3',
      sedative: 'Digit4',
      energy: 'Digit5',
      flash: 'KeyF',
      interact: 'KeyE',
      minimap: 'KeyM',
    };
    this.touchMove = { forward: 0, strafe: 0 };
    this.touchState = { crouch: false, sprint: false };
    this.isTouch = window.matchMedia?.('(hover: none) and (pointer: coarse)')?.matches ?? false;
    this.stateTimer = 0;
    this.sensitivity = 0.00225;
    this._hudHint = null;
    this._oldX = 0;
    this._oldZ = 0;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onMouseUp = this._onMouseUp.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onBlur = this._onBlur.bind(this);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    document.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  // ---------------------------------------------------------------------------
  // Framebuffer, quality & capabilities
  // ---------------------------------------------------------------------------

  resize() {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    if (this.voxel) {
      this.voxel.resize(width, height);
      this.W = this.voxel.pixelWidth;
      this.H = this.voxel.pixelHeight;
      return;
    }
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx.imageSmoothingEnabled = false;
    const aspect = width / height;
    const budget = QUALITY_BUDGETS[this.quality] ?? QUALITY_BUDGETS.medium;
    let W = Math.max(180, Math.round(Math.sqrt(budget * aspect)));
    let H = Math.max(120, Math.round(W / aspect));
    if (W * H > budget * 1.35) {
      const scale = Math.sqrt((budget * 1.35) / (W * H));
      W = Math.max(180, Math.round(W * scale));
      H = Math.max(120, Math.round(H * scale));
    }
    this.W = W;
    this.H = H;
    this.fbCanvas.width = W;
    this.fbCanvas.height = H;
    this.frameImage = this.fbCtx.createImageData(W, H);
    this.pixels = new Uint32Array(this.frameImage.data.buffer);
    this.zBuffer = new Float32Array(W);
    this.rayDirX = new Float32Array(W);
    this.rayDirZ = new Float32Array(W);
    this.camX = new Float32Array(W);
    this.spotX = new Float32Array(W);
    let focal = (W / 2) / Math.tan(HFOV / 2);
    if (H / 2 / focal > MAX_VERTICAL_TAN) focal = (H / 2) / MAX_VERTICAL_TAN;
    this.focal = focal;
    this.planeLen = (W / 2) / focal;
    for (let x = 0; x < W; x += 1) {
      const cameraX = (2 * (x + 0.5)) / W - 1;
      this.camX[x] = cameraX;
      const abs = Math.abs(cameraX);
      this.spotX[x] = abs >= 0.46 ? 0 : Math.pow(1 - abs / 0.46, 1.12);
    }
  }

  setQuality(quality) {
    if (!QUALITY_BUDGETS[quality] || quality === this.quality) return;
    this.quality = quality;
    try {
      localStorage.setItem('backrooms-echo-quality', quality);
    } catch {
      // ignore
    }
    if (this.voxel) this.voxel.setQuality(quality);
    this.resize();
  }

  cycleQuality() {
    const next = QUALITY_ORDER[(QUALITY_ORDER.indexOf(this.quality) + 1) % QUALITY_ORDER.length];
    this.setQuality(next);
    const detail = this.voxel ? 'WebGL 3D 方块渲染' : `内部分辨率 ${this.W}×${this.H}（软件光栅）`;
    this.callbacks.onToast?.(`画质：${QUALITY_LABELS[next]} · ${detail}`, 'info');
    this.callbacks.onQualityChanged?.(next);
  }

  getQuality() {
    return this.quality;
  }

  setSelfId(id) {
    this.selfId = id || 'local';
  }

  setTouchMode(enabled) {
    this.isTouch = Boolean(enabled);
  }

  setCallbacks(callbacks) {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  isPointerLocked() {
    return document.pointerLockElement === this.canvas;
  }

  setDragLook(enabled) {
    this.dragLook = Boolean(enabled);
    document.body.classList.toggle('look-fallback', this.dragLook);
    if (!this.dragLook) this._endDragLook();
  }

  _endDragLook() {
    this.draggingLook = false;
    document.body.classList.remove('is-dragging-look');
  }

  requestPointerLock() {
    if (this.isTouch || this.isPointerLocked()) return Promise.resolve(this.isPointerLocked());
    try {
      const result = this.canvas.requestPointerLock();
      if (result && typeof result.then === 'function') {
        // Newer Chromium returns a Promise. Callers that do not need the
        // result (start buttons) can ignore it; the pause-card entry uses it
        // to fall back to drag-look when the request is refused or hangs.
        return result.then(
          () => true,
          () => false,
        );
      }
      return null;
    } catch {
      // Pointer lock requires a user gesture; the pause card lets the player retry.
      return Promise.resolve(false);
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement === this.canvas) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
  }

  setControlActive(active) {
    this.controlActive = Boolean(active);
    if (!this.controlActive) {
      this._releaseBalanceHeld();
      this.keys.clear();
      this.touchMove.forward = 0;
      this.touchMove.strafe = 0;
      this.touchState.crouch = false;
      this.touchState.sprint = false;
      this._endDragLook();
    }
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  _onBlur() {
    this._releaseBalanceHeld();
    this.keys.clear();
    this._endDragLook();
  }

  _releaseBalanceHeld() {
    if (!this.balanceHeld?.size) return;
    const held = [...this.balanceHeld];
    this.balanceHeld.clear();
    for (const code of held) {
      this.callbacks.send?.({ t: 'balance', key: code === 'KeyQ' ? 'Q' : 'E', down: false });
    }
  }

  _onMouseDown(event) {
    if (event.button !== 0) return;
    if (!this.dragLook || this.isTouch || this.mode !== 'playing') return;
    if (!this.controlActive || !this.self.alive || this.dead) return;
    this.draggingLook = true;
    this._dragLastX = event.clientX;
    this._dragLastY = event.clientY;
    document.body.classList.add('is-dragging-look');
    event.preventDefault();
  }

  _onMouseUp() {
    if (this.draggingLook) this._endDragLook();
  }

  _onKeyDown(event) {
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (this.mode !== 'playing') return;
    const movementCodes = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
    if (this.controlActive && movementCodes.includes(event.code)) event.preventDefault();
    if (event.code === 'KeyV' && !event.repeat) {
      event.preventDefault();
      this.cycleQuality();
      return;
    }
    if (!this.controlActive || this.isTouch) return;
    this.keys.add(event.code);
    if (event.repeat) return;
    if (event.code === 'Space') {
      event.preventDefault();
      this.jump();
    } else if (this.balanceActive && (event.code === 'KeyQ' || event.code === 'KeyE')) {
      event.preventDefault();
      if (!this.balanceHeld.has(event.code)) {
        this.balanceHeld.add(event.code);
        this.callbacks.send?.({ t: 'balance', key: event.code === 'KeyQ' ? 'Q' : 'E', down: true });
      }
    } else if (event.code === this.keybinds.flash) {
      event.preventDefault();
      this.toggleFlash();
    } else if (event.code === this.keybinds.interact) {
      event.preventDefault();
      this.tryInteract();
    } else if (event.code === this.keybinds.almond) {
      event.preventDefault();
      this.useItem('almond');
    } else if (event.code === this.keybinds.battery) {
      event.preventDefault();
      this.useItem('battery');
    } else if (event.code === this.keybinds.bandage) {
      event.preventDefault();
      this.useItem('bandage');
    } else if (event.code === this.keybinds.sedative) {
      event.preventDefault();
      this.useItem('sedative');
    } else if (event.code === this.keybinds.energy) {
      event.preventDefault();
      this.useItem('energy');
    } else if (event.code === this.keybinds.minimap) {
      event.preventDefault();
      this.toggleMinimap();
    }
  }

  _onKeyUp(event) {
    if (this.balanceHeld?.has(event.code)) {
      this.balanceHeld.delete(event.code);
      this.callbacks.send?.({ t: 'balance', key: event.code === 'KeyQ' ? 'Q' : 'E', down: false });
    }
    this.keys.delete(event.code);
  }

  _onMouseMove(event) {
    if (!this.controlActive || this.isTouch || this.mode !== 'playing') return;
    if (!this.self.alive || this.dead) return;
    if (this.isPointerLocked()) {
      const gravitySign = this.self.gravityFlipped ? -1 : 1;
      this.local.yaw -= event.movementX * this.sensitivity * gravitySign;
      this.local.pitch = clamp(this.local.pitch - event.movementY * this.sensitivity * gravitySign, -1.22, 1.22);
      return;
    }
    if (this.dragLook && this.draggingLook && event.clientX !== undefined) {
      const dx = event.clientX - this._dragLastX;
      const dy = event.clientY - this._dragLastY;
      this._dragLastX = event.clientX;
      this._dragLastY = event.clientY;
      if (dx === 0 && dy === 0) return;
      // Drag-look uses a slightly higher sensitivity because the cursor can
      // only travel across the window before the player has to lift it.
      const dragSensitivity = this.sensitivity * 1.35;
      const gravitySign = this.self.gravityFlipped ? -1 : 1;
      this.local.yaw -= dx * dragSensitivity * gravitySign;
      this.local.pitch = clamp(this.local.pitch - dy * dragSensitivity * gravitySign, -1.15, 1.15);
    }
  }

  addTouchLook(dx, dy) {
    if (this.mode !== 'playing' || !this.controlActive || !this.self.alive || this.dead) return;
    const gravitySign = this.self.gravityFlipped ? -1 : 1;
    this.local.yaw -= dx * 0.0042 * gravitySign;
    this.local.pitch = clamp(this.local.pitch - dy * 0.0035 * gravitySign, -1.15, 1.15);
  }

  setTouchMove(forward, strafe) {
    this.touchMove.forward = clamp(forward, -1, 1);
    this.touchMove.strafe = clamp(strafe, -1, 1);
  }

  setTouchState(name, value) {
    if (name === 'crouch') this.touchState.crouch = Boolean(value);
    if (name === 'sprint') this.touchState.sprint = Boolean(value);
  }

  _applyGravityView() {
    const flipped = Boolean(this.self.gravityFlipped)
      && this.mode === 'playing'
      && !this.dead
      && this.self.alive
      && !this.spectateTarget;
    document.body.classList.toggle('is-gravity-flipped', flipped);
  }

  // v1.25: remote players/monsters are still interpolated in the past, but a
  // guest on a high-latency/jittery link needs a deeper buffer than a host on
  // loopback. main.js raises this from ping RTT + jitter; the local player's
  // own controls are never delayed.
  setInterpolationDelay(ms) {
    const next = Math.round(clamp(Number(ms) || 90, 70, 280));
    if (next === this.interpolationDelayMs) return;
    this.interpolationDelayMs = next;
    for (const remote of this.remoteMeshes?.values?.() ?? []) {
      if (remote.motion) remote.motion.delayMs = next;
    }
    for (const monster of this.monsterMeshes?.values?.() ?? []) {
      if (monster.motion) monster.motion.delayMs = next;
    }
  }

  setDevCollision(enabled) {
    this.devCollision = Boolean(enabled);
    document.body.classList.toggle('debug-collisions', this.devCollision);
    if (this.voxel) this.voxel.setDebugCollisions(this.devCollision);
    if (this.devCollision) this._drawMinimap?.();
  }

  toggleMinimap() {
    this.minimapVisible = !this.minimapVisible;
    document.getElementById('minimap-wrap')?.classList.toggle('is-hidden', !this.minimapVisible);
    if (this.minimapVisible) this._drawMinimap();
  }

  // ---------------------------------------------------------------------------
  // Level lifecycle & attract mode
  // ---------------------------------------------------------------------------

  _applyTheme(theme) {
    this.theme = theme;
    this.textures = getThemeTextures(theme);
    this.look = THEME_LOOKS[theme] ?? THEME_LOOKS.lobby;
    this.shadeLut = buildShadeLut(this.textures.palette, this.look.fog);
    this.spriteShadeCache = new WeakMap();
    this.audio.setTheme(theme);
  }

  _createDoorState(exit, powered) {
    return {
      x: exit.x + exit.doorWallX * (CELL / 2 - 0.2),
      z: exit.z + exit.doorWallZ * (CELL / 2 - 0.2),
      wallX: exit.doorWallX,
      wallZ: exit.doorWallZ,
      open: Boolean(powered),
      kind: this.levelInfo?.exitKind ?? 'door',
    };
  }

  _prepareWorldExtras() {
    const map = this.map;
    if (!map) return;
    const size = map.size;
    const seed = map.seed >>> 0;
    const grid = map.grid;
    const mod = this.look?.ceilingMod ?? 5;
    // Warm lamp sources drive both the baked "lit ceiling" tile and a real
    // per-cell light map sampled by the ray-caster.
    this.lightSources = [];
    if (!this.look?.openSky) {
      for (let cz = 1; cz < size - 1; cz += 1) {
        for (let cx = 1; cx < size - 1; cx += 1) {
          if (grid[cz][cx] !== 0) continue;
          if ((cx === 1 && cz === 1) || (cx * 3 + cz * 5 + seed) % mod === 0) {
            const flickers = !(cx === 1 && cz === 1) && (cx * 11 + cz * 7 + seed) % 8 === 0;
            this.lightSources.push({
              x: cx,
              z: cz,
              power: 1,
              phase: flickers ? (cx * 1.7 + cz * 2.9) % TAU : null,
            });
          }
        }
      }
    }
    this.lampFrame = new Float32Array(size * size);
    this._updateLampFrame();

    // Decorative pixel props tucked into corners / dead ends. They are purely
    // visual (the server's collision grid stays simple) and avoid every item,
    // monster spawn, the start cell and the exit cell.
    this.particles = [];
    this.decor = [];
    for (const prop of map.specialProps ?? []) {
      this.decor.push({
        x: prop.x,
        z: prop.z,
        type: prop.type,
        texture: getSpriteTexture(`prop:${prop.type}`),
        worldH: prop.worldH,
        widthScale: prop.widthScale ?? 1,
        phase: prop.yaw ?? 0,
      });
    }
    const propList = this.levelInfo?.noThemeProps ? [] : (THEME_PROPS[this.theme] ?? []);
    if (!propList.length) return;
    const reserved = new Set(['1,1', `${map.exit.cellX},${map.exit.cellZ}`]);
    const reserveWorld = (x, z) => {
      const cell = worldToCell(x, z, size);
      reserved.add(`${cell.x},${cell.z}`);
    };
    for (const item of this.items) reserveWorld(item.x, item.z);
    for (const task of this.tasks ?? []) reserveWorld(task.x, task.z);
    for (const spawn of map.monsters) reserveWorld(spawn.x, spawn.z);

    const rand = mulberry32((seed ^ 0xdec0de) >>> 0);
    const floorCells = [];
    for (let cz = 1; cz < size - 1; cz += 1) {
      for (let cx = 1; cx < size - 1; cx += 1) {
        if (grid[cz][cx] !== 0 || reserved.has(`${cx},${cz}`)) continue;
        // Keep the opening view quiet.
        if (Math.abs(cx - 1) <= 2 && Math.abs(cz - 1) <= 2) continue;
        // The WebGL courtyard puts its dreamcore pool and columns here.
        if ((this.theme === 'courtyard' || this.theme === 'greenhouse') && cx >= 4 && cx <= 6 && cz >= 1 && cz <= 3) continue;
        const walls = [];
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if ((grid[cz + dz]?.[cx + dx] ?? 1) !== 0) walls.push([dx, dz]);
        }
        if (walls.length) floorCells.push({ x: cx, z: cz, walls });
      }
    }
    for (let i = floorCells.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      [floorCells[i], floorCells[j]] = [floorCells[j], floorCells[i]];
    }
    // The Red Room's whole character is damp corners: put its mushroom
    // clusters, mould colonies and darkroom lamps in dead ends first.
    if (this.theme === 'redroom') floorCells.sort((a, b) => b.walls.length - a.walls.length);
    const decorCounts = {
      redroom: 18,
      lobby: 5,
      warehouse: 5,
      pool: 4,
      courtyard: 7,
      cathedral: 10,
      ossuary: 9,
      partyhall: 7,
      toyroom: 9,
      circus: 7,
      blinds: 7,
      hotel188: 9,
      cheat363: 0,
    };
    const count = Math.min(floorCells.length, decorCounts[this.theme] ?? 5);
    const used = new Set();
    for (let i = 0; i < floorCells.length && this.decor.length < count; i += 1) {
      const cell = floorCells[i];
      const key = `${cell.x},${cell.z}`;
      if (used.has(key)) continue;
      // Avoid placing a prop right next to another so corridors don't look
      // cluttered and the player never faces a solid wall of decoration.
      let tooClose = false;
      for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (used.has(`${cell.x + dir[0]},${cell.z + dir[1]}`)) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;
      const def = this.theme === 'redroom' ? propList[i % propList.length] : propList[(i + Math.floor(rand() * propList.length)) % propList.length];
      const wall = cell.walls[Math.floor(rand() * cell.walls.length)];
      const center = cellToWorld(cell.x, cell.z, size);
      const along = wall[0] !== 0 ? [0, 1] : [1, 0];
      const jitter = (rand() - 0.5) * 0.5;
      const px = center.x + wall[0] * 1.28 + along[0] * jitter;
      const pz = center.z + wall[1] * 1.28 + along[1] * jitter;
      this.decor.push({
        x: px,
        z: pz,
        type: def.type,
        texture: getSpriteTexture(`prop:${def.type}`),
        worldH: def.height,
        widthScale: def.width,
        phase: rand() * TAU,
      });
      used.add(key);
    }
  }

  _updateLampFrame() {
    if (!this.map || !this.lampFrame) return;
    const frame = this.lampFrame;
    frame.fill(0);
    const size = this.map.size;
    const grid = this.map.grid;
    const t = this.time;
    for (const source of this.lightSources) {
      let power = source.power;
      if (source.phase !== null) {
        power *= 0.76 + 0.24 * Math.sin(t * 11 + source.phase);
        if (Math.sin(t * 2.3 + source.phase * 0.6) > 0.88) power *= 0.35;
      }
      for (let dz = -3; dz <= 3; dz += 1) {
        const nz = source.z + dz;
        if (nz < 0 || nz >= size) continue;
        for (let dx = -3; dx <= 3; dx += 1) {
          const nx = source.x + dx;
          if (nx < 0 || nx >= size || grid[nz][nx] !== 0) continue;
          const distance = Math.sqrt(dx * dx + dz * dz);
          if (distance > 3.3) continue;
          const falloff = 1 - distance / 3.5;
          frame[nz * size + nx] += power * falloff * falloff;
        }
      }
    }
  }

  spawnBurst(x, z, color = '#ffe3a0', count = 12) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * TAU;
      const speed = 0.55 + Math.random() * 1.7;
      const life = 0.55 + Math.random() * 0.5;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 0.35,
        z: z + (Math.random() - 0.5) * 0.35,
        y: 0.45 + Math.random() * 0.6,
        vx: Math.sin(angle) * speed,
        vz: Math.cos(angle) * speed,
        vy: 0.9 + Math.random() * 1.9,
        life,
        maxLife: life,
        size: 0.18 + Math.random() * 0.22,
        color,
      });
    }
    if (this.particles.length > 110) this.particles.splice(0, this.particles.length - 110);
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const particle = this.particles[i];
      particle.life -= dt;
      if (particle.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      particle.x += particle.vx * dt;
      particle.z += particle.vz * dt;
      particle.vy -= 3.4 * dt;
      particle.y += particle.vy * dt;
      if (particle.y < 0.08) {
        particle.y = 0.08;
        particle.vy *= -0.25;
        particle.vx *= 0.7;
        particle.vz *= 0.7;
      }
    }
  }

  clearLevel() {
    this.itemMeshes.clear();
    this.monsterMeshes.clear();
    this.remoteMeshes.clear();
    this.phantoms.clear();
    this.glitchLevel = 0;
    this.phantomSpawnTimer = 0;
    document.body.classList.remove('is-gravity-flipped');
    this.decor = [];
    this.particles = [];
    this.lightSources = [];
    this.lampFrame = new Float32Array(1);
    if (this.nameplateLayer) this.nameplateLayer.replaceChildren();
    this.door = null;
    // The voxel renderer used to keep its world when the same level/map seed
    // was loaded again (restart, replay or re-entry after opening a door).
    // The stale world still had the opened door cell baked in and skipped the
    // door model. Invalidate it here so every fresh level rebuilds the
    // geometry, side doors and container groups from scratch.
    if (this.voxel) this.voxel.levelKey = '';
  }

  previewLevel(levelIndex = 0) {
    this.mode = 'attract';
    this.self.gravityFlipped = false;
    this.self.redTrap = false;
    this.attractLevel = levelIndex;
    this.attractTime = 0;
    this.controlActive = false;
    this.keys.clear();
    this.selfId = 'local';
    this.dead = false;
    const base = (0x51a7e + levelIndex * 7919) >>> 0;
    const map = generateMap(base, levelIndex);
    const info = LEVELS[levelIndex] ?? LEVELS[0];
    this.map = map;
    this.level = levelIndex;
    this.levelInfo = info;
    this.objectives = {
      fuses: 0,
      needFuses: info.fuses,
      hasKeycard: !info.keycard,
      needKeycard: Boolean(info.keycard),
      powered: false,
    };
    this.elapsed = 0;
    this.team = [];
    this.serverPhase = 'lobby';
    this.clearLevel();
    this.items = map.items.map((item) => ({ ...item, taken: false }));
    this.tasks = [];
    this.items.forEach((item, index) => this._createItemMesh(item, index));
    this.door = this._createDoorState(map.exit, false);
    this._applyTheme(info.theme);
    this._prepareWorldExtras();
    this.local.x = map.start.x;
    this.local.z = map.start.z;
    this.local.yaw = map.start.yaw;
    this.local.pitch = 0;
    this.local.eye = 1.6;
    this.local.moveBlend = 0;
    this.local.swing = 0;
    this.local.portalPredictUntil = 0;
    this.lastPortalPrediction = null;
    this.local.shake = 0;
    this.self.alive = true;
    this.dead = false;
    this._updateAttractCamera(0.016, true);
    if (this.voxel && this.devCollision) this.voxel.setDebugCollisions(true);
    this.callbacks.onPreview?.(info);
  }

  prepareRun() {
    this.mode = 'loading';
    this.controlActive = false;
    this.keys.clear();
    this.dead = false;
    this.attractTime = 0;
  }

  loadLevel(message, options = {}) {
    const seamless = Boolean(options.seamless);
    // Seam transitions must not drop held keys, refill stamina or flash full
    // HP before the authoritative `you` packet arrives. Remember the tiny
    // amount of player state that must survive the world swap.
    const heldKeys = seamless ? new Set(this.keys) : null;
    const heldTouch = seamless ? { ...this.touchMove } : null;
    const heldControl = this.controlActive;
    const heldVitals = seamless
      ? {
          hp: this.self.hp,
          sanity: this.self.sanity,
          battery: this.self.battery,
          flash: this.self.flash,
          wantFlash: this.self.wantFlash,
          inv: { ...this.self.inv },
          stamina: this.local.stamina,
          exhausted: this.local.exhausted,
          energyBoost: this.local.energyBoost,
          crouch: this.local.crouch,
          yaw: this.local.yaw,
          pitch: this.local.pitch,
          y: this.local.y,
          vy: this.local.vy,
          grounded: this.local.grounded,
        }
      : null;
    const map = message.map;
    const info = message.info ?? LEVELS[message.level] ?? LEVELS[0];
    this.map = map;
    this.level = message.level;
    this.levelInfo = info;
    this.attractLevel = message.level;
    this.objectives = { ...message.objectives };
    this.elapsed = message.elapsed ?? 0;
    this.serverPhase = 'playing';
    this.team = [];
    this.hostId = null;
    const incomingItems = message.items ?? [];
    this.items = incomingItems
      .filter((item) => !item.taken)
      .map((item) => ({ ...item, container: item.container ? { ...item.container } : null }));
    this.tasks = (message.tasks ?? []).map((task) => ({ ...task, done: Boolean(task.done) }));
    this.slides = (message.slides ?? []).map((slide) => ({ ...slide }));
    this.slideVotes = { ...(message.slideVotes ?? {}) };
    this.sideDoors = (message.map?.sideDoors ?? []).map((door) => ({
      ...door,
      opened: Boolean(door.opened),
      state: door.state ?? (door.opened ? 'open' : 'closed'),
      progress: door.progress ?? (door.opened ? 1 : 0),
    }));
    this.escapeObstacles = (message.map?.escapeObstacles ?? []).map((obstacle) => ({ ...obstacle }));
    this.entryMarker = message.entry ?? null;
    this.spectateTarget = null;
    const spawns = message.spawns ?? {};
    const spawn = spawns[this.selfId] ?? map.start;
    this.self.gravityFlipped = Boolean(spawn.gravityFlipped);
    this.self.redTrap = Boolean(info.redTrap);
    this.clearLevel();
    this.explored = new Uint8Array(map.size * map.size);
    this.minimapCell = '';
    this._applyTheme(info.theme);
    // Containers remain in the world after their item is taken (open and
    // empty), so late joiners need a mesh for already-looted containers too.
    incomingItems.forEach((item, index) => {
      if (!item.taken || item.container) this._createItemMesh(item, index);
    });
    this.door = this._createDoorState(map.exit, Boolean(this.objectives.powered));
    this._prepareWorldExtras();
    if (Array.isArray(message.monsters)) this.syncMonsters(message.monsters);
    this._revealAround(spawn.x, spawn.z);
    this.local.x = spawn.x;
    this.local.z = spawn.z;
    this.local.yaw = spawn.yaw ?? map.start.yaw;
    this.local.pitch = spawn.pitch ?? 0;
    this.local.eye = PLAYER.EYE_HEIGHT;
    this.local.crouch = 0;
    this.local.bobPhase = 0;
    this.local.stepDist = 0;
    this.local.y = 0;
    this.local.vy = 0;
    this.local.grounded = true;
    this.local.chased = false;
    this.local.energyBoost = 0;
    this.local.stamina = 100;
    this.local.exhausted = false;
    this.local.regenDelay = 0;
    this.local.shake = 0;
    this.local.moving = false;
    this.local.sprinting = false;
    this.local.sprintingVisual = false;
    this.local.crouching = false;
    this.local.moveBlend = 0;
    this.local.swing = 0;
    this.self.hp = 100;
    this.self.sanity = 100;
    this.self.battery = 100;
    this.self.alive = true;
    this.self.flash = false;
    this.self.wantFlash = false;
    this.dead = false;
    this.controlActive = false;
    this.keys.clear();
    this.touchMove.forward = 0;
    this.touchMove.strafe = 0;
    this.stateTimer = 0;
    this.mode = 'playing';
    this._applyGravityView();
    if (seamless) {
      this.controlActive = heldControl;
      this.keys.clear();
      for (const key of heldKeys ?? []) this.keys.add(key);
      this.touchMove.forward = heldTouch?.forward ?? 0;
      this.touchMove.strafe = heldTouch?.strafe ?? 0;
      this.self.hp = heldVitals.hp;
      this.self.sanity = heldVitals.sanity;
      this.self.battery = heldVitals.battery;
      this.self.flash = heldVitals.flash;
      this.self.wantFlash = heldVitals.wantFlash;
      this.self.inv = heldVitals.inv;
      this.local.stamina = heldVitals.stamina;
      this.local.exhausted = heldVitals.exhausted;
      this.local.energyBoost = heldVitals.energyBoost;
      this.local.crouch = heldVitals.crouch;
      this.local.y = heldVitals.y;
      this.local.vy = heldVitals.vy;
      this.local.grounded = heldVitals.grounded;
      if (options.preserveHeading) {
        this.local.yaw = heldVitals.yaw;
        this.local.pitch = heldVitals.pitch;
      }
    } else if (message.level > 0) {
      this.audio.levelDown();
    }
    this._updateCamera(0.016);
    this._updateMinimap(1);
    this._hudHint = null;
    this._scheduleSeamPrefetch(message.worldSeed);
    this.forceState();
    if (this.voxel && this.devCollision) this.voxel.setDebugCollisions(true);
  }

  // v1.24: prepare hidden-seam destinations (and always the red room) while
  // the player is safely walking around the current level. One small map per
  // idle slice; this removes map generation / texture decoding from the
  // crossing frame. The WebGL world object itself is swapped synchronously in
  // loadLevel() without a title card, pause menu or pointer-lock release.
  _scheduleSeamPrefetch(worldSeed) {
    if (!Number.isInteger(worldSeed)) return;
    if (this._prefetchSeed !== worldSeed) {
      this._prefetchSeed = worldSeed;
      this.prefetchedMaps.clear();
      this._prefetchQueue = [];
      if (this._prefetchTimer) window.clearTimeout(this._prefetchTimer);
      this._prefetchTimer = 0;
    }
    const wanted = new Set([14, 21, 22]);
    for (const portal of this.map?.portals ?? []) {
      if (Number.isInteger(portal.targetLevel)) wanted.add(portal.targetLevel);
    }
    for (const levelIndex of wanted) {
      if (levelIndex === this.level) continue;
      if (this.prefetchedMaps.has(levelIndex) || this._prefetchQueue.includes(levelIndex)) continue;
      this._prefetchQueue.push(levelIndex);
    }
    if (!this._prefetchTimer && this._prefetchQueue.length) {
      this._prefetchTimer = window.setTimeout(() => this._runSeamPrefetch(), 100);
    }
  }

  _runSeamPrefetch() {
    this._prefetchTimer = 0;
    if (!this._prefetchSeed || !this._prefetchQueue?.length) return;
    const levelIndex = this._prefetchQueue.find((index) => !this.prefetchedMaps.has(index));
    if (levelIndex === undefined) return;
    try {
      const info = LEVELS[levelIndex];
      if (info) {
        // Warm the theme texture cache (especially redroom) before rendering.
        getThemeTextures(info.theme);
        this.prefetchedMaps.set(levelIndex, generateMap(this._prefetchSeed, levelIndex));
      }
    } catch {
      // Prefetch is an optimisation only; entry still works if it fails.
    }
    if (this._prefetchQueue.some((index) => !this.prefetchedMaps.has(index))) {
      this._prefetchTimer = window.setTimeout(() => this._runSeamPrefetch(), 120);
    }
  }

  // ---------------------------------------------------------------------------
  // Sprites, items, monsters, remote players
  // ---------------------------------------------------------------------------

  _createItemMesh(item, index = 0) {
    this.itemMeshes.set(item.id, {
      id: item.id,
      type: item.type,
      x: item.x,
      z: item.z,
      phase: (index * 1.73 + (item.x + item.z) * 0.11) % TAU,
      container: item.container ? { ...item.container, opened: Boolean(item.container.opened) } : null,
      opened: Boolean(item.container?.opened),
      taken: Boolean(item.taken),
    });
  }

  hideItem(itemId) {
    const mesh = this.itemMeshes.get(itemId);
    if (mesh?.container) {
      // Keep the opened furniture visible after its contents are taken.
      mesh.taken = true;
      mesh.opened = true;
      mesh.container = { ...mesh.container, opened: true };
    } else {
      this.itemMeshes.delete(itemId);
    }
    this.items = this.items.filter((item) => item.id !== itemId);
  }

  openContainer(itemId) {
    const item = this.items.find((entry) => entry.id === itemId);
    if (item?.container) item.container = { ...item.container, opened: true };
    const mesh = this.itemMeshes.get(itemId);
    if (mesh?.container) {
      mesh.opened = true;
      mesh.container = { ...mesh.container, opened: true };
    }
    this._hudHint = null;
  }

  _setDoorPowered(powered) {
    if (!this.door) return;
    this.door.open = Boolean(powered);
  }

  syncMonsters(monsters, now = performance.now()) {
    const seen = new Set();
    for (const monster of monsters) {
      seen.add(monster.id);
      let entry = this.monsterMeshes.get(monster.id);
      if (!entry) {
        entry = {
          id: monster.id,
          type: monster.type,
          target: { x: monster.x, z: monster.z, yaw: monster.yaw ?? 0 },
          motion: new EntityMotion({ delayMs: this.interpolationDelayMs }),
          mode: monster.mode,
          lit: false,
          stunned: false,
          hidden: false,
          horde: false,
          runChaser: false,
          phase: (this.monsterMeshes.size * 1.9 + 0.6) % TAU,
        };
        this.monsterMeshes.set(monster.id, entry);
      }
      // Position is sampled from the motion buffer in _updateNetworkMotion;
      // flags below apply immediately so attacks/flash still react on time.
      entry.motion.push(now, monster);
      entry.mode = monster.mode ?? entry.mode;
      entry.lit = Boolean(monster.lit);
      entry.stunned = Boolean(monster.stunned);
      entry.hidden = Boolean(monster.hidden);
      entry.horde = Boolean(monster.horde);
      entry.runChaser = Boolean(monster.runChaser);
    }
    for (const id of [...this.monsterMeshes.keys()]) {
      if (!seen.has(id)) this.monsterMeshes.delete(id);
    }
  }

  _syncRemotes(players, now = performance.now()) {
    const seen = new Set();
    for (const player of players) {
      if (player.id === this.selfId) continue;
      seen.add(player.id);
      let remote = this.remoteMeshes.get(player.id);
      if (!remote) {
        let label = null;
        if (this.nameplateLayer) {
          label = document.createElement('div');
          label.className = 'nameplate';
          const dot = document.createElement('span');
          dot.className = 'nameplate-dot';
          dot.style.background = player.color;
          const name = document.createElement('span');
          name.className = 'nameplate-name';
          name.textContent = player.name;
          const dist = document.createElement('span');
          dist.className = 'nameplate-dist';
          label.append(dot, name, dist);
          this.nameplateLayer.append(label);
        }
        remote = {
          label,
          nameEl: label?.querySelector('.nameplate-name'),
          distEl: label?.querySelector('.nameplate-dist'),
          motion: new EntityMotion({ delayMs: this.interpolationDelayMs }),
          target: { x: player.x, z: player.z, y: player.y ?? 0, yaw: player.yaw ?? 0, alive: false, flash: false, moving: false, sprinting: false, name: '', color: '#fff' },
        };
        this.remoteMeshes.set(player.id, remote);
      }
      remote.motion.push(now, player);
      remote.target.alive = Boolean(player.alive);
      remote.target.flash = Boolean(player.flash);
      remote.target.moving = Boolean(player.moving);
      remote.target.sprinting = Boolean(player.sprinting);
      remote.target.name = player.name;
      remote.target.color = player.color;
      if (remote.label) {
        remote.label.style.display = player.alive ? 'flex' : 'none';
        if (remote.nameEl) remote.nameEl.textContent = player.name;
      }
    }
    for (const [id, remote] of this.remoteMeshes) {
      if (seen.has(id)) continue;
      remote.label?.remove();
      this.remoteMeshes.delete(id);
    }
    this.team = players.map((player) => ({
      id: player.id,
      name: player.name,
      color: player.color,
      alive: player.alive,
      isSelf: player.id === this.selfId,
    }));
  }

  _updateNetworkMotion(now = performance.now()) {
    for (const remote of this.remoteMeshes.values()) {
      const sample = remote.motion?.sample(now);
      if (!sample) continue;
      remote.target.x = sample.x;
      remote.target.y = sample.y;
      remote.target.z = sample.z;
      remote.target.yaw = sample.yaw;
    }
    for (const monster of this.monsterMeshes.values()) {
      const sample = monster.motion?.sample(now);
      if (!sample) continue;
      monster.target.x = sample.x;
      monster.target.z = sample.z;
      monster.target.yaw = sample.yaw;
    }
  }

  applySnapshot(message) {
    if (this.mode !== 'playing' || !this.map) return;
    if (message.level !== undefined && message.level !== this.level) return;
    this.objectives = { ...message.objectives };
    this.elapsed = message.elapsed ?? this.elapsed;
    this.serverPhase = message.phase ?? this.serverPhase;
    this.hostId = message.hostId ?? this.hostId;
    this._setDoorPowered(Boolean(this.objectives.powered));
    if (Array.isArray(message.tasks)) this.tasks = message.tasks.map((task) => ({ ...task }));
    if (Array.isArray(message.slides)) this.slides = message.slides.map((slide) => ({ ...slide }));
    if (message.slideVotes) this.slideVotes = { ...message.slideVotes };
    if (Array.isArray(message.sideDoors)) {
      let changed = false;
      for (const incoming of message.sideDoors) {
        const door = this.sideDoors?.find((entry) => entry.id === incoming.id);
        if (!door) continue;
        const wasOpened = Boolean(door.opened);
        const nextOpened = Boolean(incoming.opened);
        const nextState = incoming.state ?? (nextOpened ? 'open' : 'closed');
        const nextProgress = incoming.progress ?? (nextOpened ? 1 : 0);
        // Server progress is the authoritative anchor. Re-sync on state changes
        // or large drift, but let the local leaf animation run smoothly between
        // the 20 Hz snapshots.
        if (door.state !== nextState || Math.abs((door.progress ?? 0) - nextProgress) > 0.25) {
          door.progress = nextProgress;
        }
        door.state = nextState;
        if ('locked' in incoming) door.locked = Boolean(incoming.locked);
        if (nextOpened !== wasOpened) {
          door.opened = nextOpened;
          if (this.map?.grid?.[door.cellZ]) {
            this.map.grid[door.cellZ][door.cellX] = nextOpened ? 0 : 1;
          }
          changed = true;
        } else {
          door.opened = nextOpened;
        }
      }
      if (changed && this.voxel) this.voxel.levelKey = '';
    }
    if (Array.isArray(message.items)) {
      const liveIds = new Set();
      for (const incoming of message.items) {
        if (incoming.taken) {
          this.hideItem(incoming.id);
          continue;
        }
        liveIds.add(incoming.id);
        let local = this.items.find((entry) => entry.id === incoming.id);
        if (!local) {
          local = { ...incoming, container: incoming.container ? { ...incoming.container } : null };
          this.items.push(local);
        } else if (incoming.container) {
          local.container = { ...incoming.container };
        }
        const mesh = this.itemMeshes.get(incoming.id);
        if (mesh && incoming.container) {
          mesh.container = { ...incoming.container };
          mesh.opened = Boolean(incoming.container.opened);
        }
      }
      this.items = this.items.filter((item) => liveIds.has(item.id));
    }
    const me = message.players?.find((player) => player.id === this.selfId);
    if (me) this.self.alive = me.alive && !this.dead;
    const now = performance.now();
    if (Array.isArray(message.monsters)) this.syncMonsters(message.monsters, now);
    if (Array.isArray(message.players)) this._syncRemotes(message.players, now);
    this._hudHint = null;
  }

  applyYou(message) {
    if (message.level !== undefined && message.level !== this.level) return;
    this.self.hp = message.hp;
    this.self.sanity = message.sanity;
    this.self.battery = message.battery;
    this.self.inv = { ...message.inv };
    this.self.windowBack = Number(message.windowBack) || 0;
    if (message.gravityFlipped !== undefined) this.self.gravityFlipped = Boolean(message.gravityFlipped);
    if (message.redTrap !== undefined) this.self.redTrap = Boolean(message.redTrap);
    if (message.hasFlashlight !== undefined) this.self.hasFlashlight = Boolean(message.hasFlashlight);
    if (message.ropeCanLower !== undefined) this.self.ropeCanLower = Boolean(message.ropeCanLower);
    if (message.ropeCanClimb !== undefined) this.self.ropeCanClimb = Boolean(message.ropeCanClimb);
    if (message.ropeLowered !== undefined) this.self.ropeLowered = Boolean(message.ropeLowered);
    if (!this.self.hasFlashlight) {
      this.self.wantFlash = false;
      this.self.flash = false;
    }
    const wasBalanceActive = this.balanceActive;
    this.balanceActive = Boolean(message.balanceActive);
    this.balanceTilt = Number.isFinite(Number(message.balanceTilt)) ? Number(message.balanceTilt) : 0;
    if (this.balanceActive && !wasBalanceActive) {
      // If Q/E was already held before the beam became active, sync that hold
      // once so the authoritative sway physics sees the corrective input.
      for (const code of ['KeyQ', 'KeyE']) {
        if (this.keys.has(code) && !this.balanceHeld.has(code)) {
          this.balanceHeld.add(code);
          this.callbacks.send?.({ t: 'balance', key: code === 'KeyQ' ? 'Q' : 'E', down: true });
        }
      }
    } else if (!this.balanceActive && this.balanceHeld.size) {
      this._releaseBalanceHeld();
    }
    // Same-level portals are server-authoritative jumps of several metres.
    // Snap the local camera when the correction is larger than any normal
    // movement frame; sub-metre network corrections keep interpolating.
    if (Number.isFinite(message.x) && Number.isFinite(message.z)) {
      const jump = Math.hypot(message.x - this.local.x, message.z - this.local.z);
      if (jump > 2.5) {
        this.local.x = message.x;
        this.local.z = message.z;
        this._oldX = message.x;
        this._oldZ = message.z;
        if (Number.isFinite(message.yaw)) this.local.yaw = message.yaw;
        if (Number.isFinite(message.pitch)) this.local.pitch = clamp(message.pitch, -1.22, 1.22);
        this._revealAround(this.local.x, this.local.z);
      }
    }
    const alive = message.alive && !this.dead;
    this.self.alive = alive;
    this.self.flash = Boolean(message.flash);
    if (!alive) this.self.wantFlash = false;
    if (this.self.battery <= 0) {
      this.self.wantFlash = false;
      this.self.flash = false;
    }
    if (this.self.wantFlash && this.self.battery > 0) this.self.flash = true;
    this._applyGravityView();
    this._hudHint = null;
  }

  markSelfDead() {
    this.dead = true;
    this.self.alive = false;
    this.self.wantFlash = false;
    this.self.flash = false;
    this._applyGravityView();
    this.phantoms.clear();
    this.glitchLevel = 0;
    this.keys.clear();
    this.touchMove.forward = 0;
    this.touchMove.strafe = 0;
    this._hudHint = null;
  }

  onLocalHurt() {
    this.local.shake = Math.min(1, this.local.shake + 0.85);
    this.local.swing = Math.min(1, this.local.swing + 0.45);
  }

  distanceFactor(x, z, maxDistance = 20) {
    if (!this.map) return 0;
    const distance = Math.hypot(x - this.local.x, z - this.local.z);
    return clamp(1 - distance / maxDistance, 0, 1);
  }

  // ---------------------------------------------------------------------------
  // Player actions
  // ---------------------------------------------------------------------------

  toggleFlash() {
    if (this.mode !== 'playing' || this.dead || !this.self.alive) return;
    if (this.self.hasFlashlight === false) {
      this.callbacks.onToast?.('还没找到手电筒 · 先在 Level 0 的房间里找一找', 'warn');
      return;
    }
    if (this.self.battery <= 0) {
      this.callbacks.onToast?.('手电筒电量耗尽，按 R 更换电池', 'warn');
      return;
    }
    this.self.wantFlash = !this.self.wantFlash;
    this.self.flash = this.self.wantFlash;
    this.audio.flashClick(this.self.wantFlash);
    this.forceState();
  }

  jump() {
    if (this.mode !== 'playing' || this.dead || !this.self.alive || !this.controlActive) return;
    if (!this.local.grounded || this.local.y > 0.015) return;
    this.local.vy = 4.85;
    this.local.grounded = false;
    this.local.eye = Math.min(this.local.eye, PLAYER.EYE_HEIGHT);
    this.callbacks.onJump?.();
  }

  submitPuzzle(taskId, answer) {
    if (this.mode !== 'playing' || this.dead || !this.self.alive) return;
    this.callbacks.send?.({ t: 'solvePuzzle', taskId, answer });
  }

  useItem(itemType) {
    if (this.mode !== 'playing' || this.dead || !this.self.alive) return;
    this.local.swing = 0.34;
    this.callbacks.send?.({ t: 'use', item: itemType });
  }

  _nearbyItem() {
    if (!this.map) return null;
    let closest = null;
    let best = PLAYER.INTERACT_RANGE;
    for (const item of this.items) {
      const distance = Math.hypot(item.x - this.local.x, item.z - this.local.z);
      if (distance <= best) {
        best = distance;
        closest = item;
      }
    }
    return closest;
  }

  _nearbyTask() {
    if (!this.map || !Array.isArray(this.tasks)) return null;
    let closest = null;
    let best = PLAYER.INTERACT_RANGE;
    for (const task of this.tasks) {
      if (task.done) continue;
      const distance = Math.hypot(task.x - this.local.x, task.z - this.local.z);
      if (distance <= best) {
        best = distance;
        closest = task;
      }
    }
    return closest;
  }

  _nearbySlide() {
    if (!Array.isArray(this.slides) || !this.slides.length) return null;
    let closest = null;
    let best = PLAYER.INTERACT_RANGE + 1.0;
    for (const slide of this.slides) {
      const distance = Math.hypot(slide.x - this.local.x, slide.z - this.local.z);
      if (distance <= best) {
        best = distance;
        closest = slide;
      }
    }
    return closest;
  }

  _walkableAt(x, z, radius = PLAYER.RADIUS) {
    if (!this.map || !isWalkableWorld(this.map.grid, x, z, radius)) return false;
    for (const obstacle of this.escapeObstacles ?? []) {
      if (Math.abs(x - obstacle.x) < obstacle.w / 2 + radius * 0.7 && Math.abs(z - obstacle.z) < obstacle.d / 2 + radius * 0.7) return false;
    }
    return true;
  }

  _nearbySideDoor() {
    let closest = null;
    let bestScore = -Infinity;
    const forwardX = Math.sin(this.local.yaw ?? 0);
    const forwardZ = Math.cos(this.local.yaw ?? 0);
    for (const door of this.sideDoors ?? []) {
      if (door.state === 'opening' || door.state === 'closing') continue;
      const panelX = Number.isFinite(door.panelX)
        ? door.panelX
        : door.x - (door.wallX || 0) * 1.992;
      const panelZ = Number.isFinite(door.panelZ)
        ? door.panelZ
        : door.z - (door.wallZ || 0) * 1.992;
      const dx = panelX - this.local.x;
      const dz = panelZ - this.local.z;
      const distance = Math.hypot(dx, dz);
      if (distance > PLAYER.INTERACT_RANGE + 0.6) continue;
      // Opposite doors face each other across the one-cell hotel corridor.
      // Nearest-panel-only would offer the door behind the player; require the
      // panel to be ahead and prefer the one the crosshair is pointing at.
      const facing = distance > 0.001 ? (dx * forwardX + dz * forwardZ) / distance : 1;
      if (facing < 0.15) continue;
      const score = facing * 1.8 - distance * 0.25;
      if (score > bestScore) {
        bestScore = score;
        closest = door;
      }
    }
    return closest;
  }

  _nearExit() {
    if (!this.map) return false;
    return Math.hypot(this.map.exit.x - this.local.x, this.map.exit.z - this.local.z) <= PLAYER.INTERACT_RANGE + 0.35;
  }

  tryInteract() {
    if (this.mode !== 'playing' || this.dead || !this.self.alive) return;
    this.local.swing = 0.32;
    if (this.self.ropeCanClimb || this.self.ropeCanLower) {
      this.callbacks.send?.({ t: 'interact', rope: true });
      return;
    }
    const task = this._nearbyTask();
    if (task) {
      if (task.locked) {
        this.callbacks.onToast?.(task.lockReason ?? '还缺少条件', 'warn');
        return;
      }
      if (task.puzzle) {
        this.callbacks.onPuzzle?.(task);
        return;
      }
      this.callbacks.send?.({ t: 'interact', taskId: task.id });
      return;
    }
    const item = this._nearbyItem();
    if (item) {
      if (item.container && !item.container.opened) {
        this.callbacks.send?.({ t: 'openContainer', itemId: item.id });
      } else {
        this.callbacks.send?.({ t: 'pickup', itemId: item.id });
      }
      return;
    }
    const slide = this._nearbySlide();
    if (slide) {
      this.callbacks.send?.({ t: 'slide', slideId: slide.id });
      return;
    }
    if (this.sideDoors?.length) {
      const sideDoor = this._nearbySideDoor();
      if (sideDoor) {
        // Send the aimed door id; the server verifies reach. This prevents two
        // opposite room doors from opening the wrong room in a narrow hall.
        this.callbacks.send?.({ t: 'interact', doorId: sideDoor.id });
        return;
      }
    }
    if (this.levelInfo?.noEscape) {
      if (this._nearExit()) {
        return {
          key: 'E',
          verb: '检查四周',
          name: '无路可逃',
          detail: '红室没有出口 · 也许墙或地板会带你离开',
          locked: true,
        };
      }
      return null;
    }
    if (this._nearExit()) {
      this.callbacks.send?.({ t: 'interact' });
      return;
    }
    this.callbacks.onToast?.('附近没有可以交互的东西', 'muted');
  }

  _computeHint() {
    if (this.mode !== 'playing' || this.dead || !this.self.alive || !this.map) return null;
    if (this.self.ropeCanClimb) {
      return {
        key: 'E',
        verb: '抓住绳子',
        name: '绳子',
        detail: '上面的队友已经把绳子放下来 · 按 E 爬回通风管一侧',
        locked: false,
      };
    }
    if (this.self.ropeCanLower) {
      return {
        key: 'E',
        verb: this.self.ropeLowered ? '收回绳子' : '放下绳子',
        name: '绳子',
        detail: this.self.ropeLowered
          ? '掉下去的队友可以顺着绳子爬上来 · 再按 E 可收回'
          : '把绳子放到下层，让掉下去的队友能按 E 爬回来',
        locked: false,
      };
    }
    const task = this._nearbyTask();
    if (task) {
      const info = TASK_INFO[task.type] ?? {};
      return {
        key: 'E',
        verb: info.verb ?? '互动',
        name: info.name ?? '目标装置',
        detail: task.locked ? (task.lockReason ?? info.detail ?? '还缺少条件') : (info.detail ?? '团队目标'),
        locked: Boolean(task.locked),
      };
    }
    const item = this._nearbyItem();
    if (item) {
      const info = ITEM_INFO[item.type];
      if (item.container && !item.container.opened) {
        const container = CONTAINER_INFO[item.container.style] ?? CONTAINER_INFO.cabinet;
        return {
          key: 'E',
          verb: container.verb,
          name: container.name,
          detail: container.detail,
          locked: false,
        };
      }
      return {
        key: 'E',
        verb: '拾取',
        name: info?.name ?? '物品',
        detail: info?.objective ? '任务物品' : `持有 ${this.self.inv[item.type] ?? 0}/3`,
        locked: false,
      };
    }
    const slide = this._nearbySlide();
    if (slide) {
      const index = this.slides.findIndex((entry) => entry.id === slide.id) + 1;
      return {
        key: 'E',
        verb: '选择滑梯',
        name: `${index} 号滑梯`,
        detail: '全队必须选择同一个 · 只有一次机会',
        locked: false,
      };
    }
    const sideDoor = this._nearbySideDoor();
    if (sideDoor) {
      if (sideDoor.locked) {
        return {
          key: 'E',
          verb: '被挂锁锁住',
          name: sideDoor.label ?? '房门',
          detail: sideDoor.lockMessage ?? '先抽完大堂 6 个邮箱拼出 LOOK UP，再到门边输入天花板给出的门码',
          locked: true,
        };
      }
      const labeled = Boolean(sideDoor.label);
      return {
        key: 'E',
        verb: sideDoor.opened
          ? '关上门'
          : (sideDoor.marked ? '推开画叉的门' : (labeled ? '推开房门' : '打开侧门')),
        name: sideDoor.marked ? '红叉门 · 里面有东西在笑' : (sideDoor.label ?? '走廊侧门'),
        detail: sideDoor.opened
          ? '门已打开 · 再按 E 可关上，挡住实体视线与追击'
          : (sideDoor.marked
            ? '门后全是笑魇——现在后悔还来得及'
            : (sideDoor.hint ?? '一间空的储物室，或者别的什么')),
        locked: false,
      };
    }
    if (this._nearExit()) {
      const exitKind = this.levelInfo?.exitKind ?? 'door';
      const exitVerb = exitKind === 'elevator'
        ? '进入撤离电梯'
        : exitKind === 'pipe'
          ? '钻入排水管道'
          : exitKind === 'slide'
            ? '滑入彩色滑梯'
            : '推开撤离门';
      const exitNoun = exitKind === 'elevator' ? '电梯' : exitKind === 'pipe' ? '排水管道' : exitKind === 'slide' ? '滑梯' : '撤离门';
      const exitNext = exitKind === 'elevator'
        ? '下一层 · 楼层指示灯已亮'
        : exitKind === 'pipe'
          ? '下一层 · 管道里传来水声'
          : exitKind === 'slide'
            ? '下一层 · 滑梯尽头是 Poolrooms 的水声'
            : '下一层 · 门后是楼梯间';
      if (this.objectives.powered) {
        return {
          key: 'E',
          verb: this.level === FINAL_MAIN_INDEX ? '推开现实之门' : exitVerb,
          name: this.level === FINAL_MAIN_INDEX ? '现实出口' : (this.levelInfo.exitName ?? `${exitNoun} · ${this.levelInfo.name} 撤离点`),
          detail: this.level === FINAL_MAIN_INDEX ? '这是最后一道门' : exitNext,
          locked: false,
        };
      }
      const missing = [];
      for (const [type, stat] of Object.entries(this.objectives.tasks?.byType ?? {})) {
        const left = stat.need - stat.done;
        if (left > 0) missing.push(`${TASK_INFO[type]?.action ?? stat.action} ×${left}`);
      }
      if (this.objectives.fuses < this.objectives.needFuses) {
        missing.push(`保险丝 ×${this.objectives.needFuses - this.objectives.fuses}`);
      }
      if (this.objectives.needKeycard && !this.objectives.hasKeycard) missing.push('门禁卡');
        return {
          key: 'E',
          verb: `检查${exitNoun}`,
          name: `${exitNoun}已锁定`,
        detail: `还需要 ${missing.join('、')}`,
        locked: true,
      };
    }
    return null;
  }

  _nextObjective() {
    if (!this.map || !this.objectives) return null;
    if (this.levelInfo?.noEscape) return null;
    const candidates = [];
    if (this.objectives.powered) {
      candidates.push({ x: this.map.exit.x, z: this.map.exit.z, label: '撤离点', color: '#7dffb0', kind: 'exit' });
    } else {
      for (const task of this.tasks ?? []) {
        if (task.done) continue;
        if (task.locked) continue;
        const info = TASK_INFO[task.type] ?? {};
        candidates.push({
          x: task.x,
          z: task.z,
          label: info.name ?? '目标装置',
          color: info.color ?? '#ffd166',
          kind: 'task',
        });
      }
      for (const item of this.items ?? []) {
        if (item.type === 'fuse' && this.objectives.fuses < this.objectives.needFuses) {
          candidates.push({ x: item.x, z: item.z, label: '保险丝', color: ITEM_INFO.fuse.color, kind: 'item' });
        }
        if (item.type === 'keycard' && this.objectives.needKeycard && !this.objectives.hasKeycard) {
          candidates.push({ x: item.x, z: item.z, label: '门禁卡', color: ITEM_INFO.keycard.color, kind: 'item' });
        }
        if (item.type === 'crt' && (this.objectives.tvs ?? 0) < (this.objectives.needTvs ?? 0)) {
          candidates.push({ x: item.x, z: item.z, label: 'CRT 电视机', color: ITEM_INFO.crt.color, kind: 'item' });
        }
        if (item.type === 'ladder_part' && (this.objectives.ladderParts ?? 0) < (this.objectives.needLadderParts ?? 0)) {
          candidates.push({ x: item.x, z: item.z, label: '梯子零件', color: ITEM_INFO.ladder_part.color, kind: 'item' });
        }
        if (item.type === 'elevator_key' && (this.objectives.elevatorKeys ?? 0) < (this.objectives.needElevatorKeys ?? 0)) {
          candidates.push({ x: item.x, z: item.z, label: '电梯钥匙', color: ITEM_INFO.elevator_key.color, kind: 'item' });
        }
        if (item.type === 'moth_jelly' && (this.objectives.mothJellies ?? 0) < (this.objectives.needMothJellies ?? 0)) {
          candidates.push({ x: item.x, z: item.z, label: '飞蛾果冻', color: ITEM_INFO.moth_jelly.color, kind: 'item' });
        }
        if (item.type === 'vhs' && (this.objectives.vhsTapes ?? 0) < (this.objectives.needVhsTapes ?? 0)) {
          candidates.push({ x: item.x, z: item.z, label: '录像带', color: ITEM_INFO.vhs.color, kind: 'item' });
        }
      }
      if (!candidates.length) {
        candidates.push({ x: this.map.exit.x, z: this.map.exit.z, label: '检查出口', color: '#ff9a7a', kind: 'exit' });
      }
    }
    let nearest = null;
    let best = Infinity;
    for (const candidate of candidates) {
      const distance = Math.hypot(candidate.x - this.local.x, candidate.z - this.local.z);
      if (distance < best) {
        best = distance;
        nearest = candidate;
      }
    }
    if (!nearest) return null;
    const dx = nearest.x - this.local.x;
    const dz = nearest.z - this.local.z;
    return {
      ...nearest,
      distance: best,
      relativeAngle: wrapAngle(Math.atan2(-dx, dz) + this.local.yaw),
    };
  }

  getHudState() {
    const flashOn = this.self.alive && this.self.battery > 0 && this.self.wantFlash;
    const exit = this.map?.exit;
    let distance = 0;
    let relativeAngle = 0;
    if (exit) {
      const dx = exit.x - this.local.x;
      const dz = exit.z - this.local.z;
      distance = Math.hypot(dx, dz);
      const worldHeading = Math.atan2(-dx, dz);
      relativeAngle = wrapAngle(worldHeading + this.local.yaw);
    }
    return {
      mode: this.mode,
      level: this.level,
      info: this.levelInfo,
      hp: this.self.hp,
      sanity: this.self.sanity,
      battery: this.self.battery,
      stamina: this.local.stamina,
      staminaInfinite: Boolean(this.local.chased),
      height: this.local.y || 0,
      grounded: Boolean(this.local.grounded),
      alive: this.self.alive && !this.dead,
      inv: this.self.inv,
      flash: flashOn,
      objectives: this.objectives,
      elapsed: this.elapsed,
      hint: this._computeHint(),
      target: this._nextObjective(),
      distance,
      relativeAngle,
      team: this.team,
      hostId: this.hostId,
      huntLevel: this.huntLevel,
      huntCount: this.huntCount,
      glitchLevel: this.glitchLevel,
      phantomCount: this.phantoms?.size ?? 0,
      windowBack: this.self.windowBack ?? 0,
      gravityFlipped: Boolean(this.self.gravityFlipped),
      redTrap: Boolean(this.self.redTrap),
      exhausted: this.local.exhausted,
      spectating: Boolean(this.spectateTarget) && (!this.self.alive || this.dead),
      sanityLow: !this.spectateTarget && this.self.sanity < 35,
      heading: -this.local.yaw,
      quality: this.quality,
    };
  }

  forceState() {
    if (this.mode !== 'playing' || !this.map) return;
    this.callbacks.send?.({
      t: 'state',
      level: this.level,
      x: this.local.x,
      z: this.local.z,
      y: this.local.y || 0,
      yaw: this.local.yaw,
      pitch: this.local.pitch,
      lookX: Math.sin(this.local.yaw),
      lookZ: Math.cos(this.local.yaw),
      moving: this.local.moving,
      sprinting: this.local.sprinting,
      crouching: this.local.crouching,
      flash: this.self.wantFlash && this.self.battery > 0,
    });
    this.stateTimer = 0;
  }

  // ---------------------------------------------------------------------------
  // Frame simulation (identical gameplay logic to the previous 3D build)
  // ---------------------------------------------------------------------------

  frame(dt) {
    const elapsed = clamp(dt, 0, 0.4);
    if (this.mode === 'boot' || !this.map || !this.textures || !this.view) {
      this.time += elapsed;
      return;
    }
    if (this.mode === 'playing') {
      // v1.27: a zero-sanity glitch or a slow GPU can drop render cadence below
      // 16 fps. The old 60ms frame clamp made game time run slower than wall
      // time, so a held sprint looked like a walk. Consume the real frame in
      // short simulation steps, then render once. Input, camera and network
      // interpolation still run at real time.
      let remaining = elapsed;
      let steps = 0;
      while (remaining > 0.00001 && steps < 8) {
        const step = Math.min(remaining, 0.06);
        this.time += step;
        this.attractTime += step;
        this.updateLocal(step);
        this._updateParticles(step);
        this._updateThreat(step);
        this._updatePhantoms(step);
        remaining -= step;
        steps += 1;
      }
      this._updateLampFrame();
      this._updateNetworkMotion(performance.now());
      this._updateCamera(elapsed);
      this._updateMinimap(elapsed);
    } else if (this.mode === 'attract' || this.mode === 'loading') {
      this.time += elapsed;
      this.attractTime += elapsed;
      this._updateLampFrame();
      this._updateAttractCamera(elapsed);
      this.audio.update(elapsed, { threat: 0, sanity: 100 });
    } else {
      this.time += elapsed;
      this._updateLampFrame();
    }
    this._renderScene(elapsed);
  }

  _isBeingChased() {
    if (!this.monsterMeshes) return false;
    for (const monster of this.monsterMeshes.values()) {
      if (monster.hidden || monster.mode !== 'chase') continue;
      // Level ! is one continuous flight from the horde, even when the pack
      // temporarily falls farther behind than the 28 m hunting radius. Keeping
      // the adrenaline state on for the whole run removes the stop-start
      // stamina rubber band and keeps the level duration close to the 3:20
      // track (and matches the dossier's "体力在追击中无限").
      if (this.levelInfo?.escapeRun) return true;
      const distance = Math.hypot(monster.target.x - this.local.x, monster.target.z - this.local.z);
      if (distance < 28) return true;
    }
    return false;
  }

  updateLocal(dt) {
    const local = this.local;
    local.swing = Math.max(0, local.swing - dt * 2.6);
    local.energyBoost = Math.max(0, local.energyBoost - dt);
    const alive = this.self.alive && !this.dead;
    let forward = 0;
    let strafe = 0;
    if (alive && this.controlActive) {
      if (this.isTouch) {
        forward += this.touchMove.forward;
        strafe += this.touchMove.strafe;
      } else {
        if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
        if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
      }
    }
    const inputLength = Math.hypot(forward, strafe);
    if (inputLength > 1) {
      forward /= inputLength;
      strafe /= inputLength;
    }
    // The canvas is rotated 180° in the mirror room, so the controls are
    // rotated with it; otherwise W would walk toward the bottom of the screen.
    if (this.self.gravityFlipped) {
      forward = -forward;
      strafe = -strafe;
    }
    const movingInput = Math.abs(forward) + Math.abs(strafe) > 0.05;
    const wantsCrouch = alive && this.controlActive && (this.isTouch ? this.touchState.crouch : this.keys.has('KeyC'));
    local.crouch = damp(local.crouch, wantsCrouch ? 1 : 0, 12, dt);

    const chased = alive && this._isBeingChased();
    local.chased = chased;
    if (local.exhausted && (local.stamina >= 20 || chased)) local.exhausted = false;
    const wantsSprint =
      alive &&
      movingInput &&
      !wantsCrouch &&
      (this.isTouch ? this.touchState.sprint : this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    let sprinting = wantsSprint && (chased || (!local.exhausted && local.stamina > 0.5));
    if (sprinting) {
      if (chased) {
        // Adrenaline: while an entity is actively hunting you, stamina never
        // blocks a sprint and rapidly refills even if you were exhausted.
        local.stamina = Math.min(100, local.stamina + 48 * dt);
        local.regenDelay = 0;
        local.exhausted = false;
      } else {
        local.stamina = Math.max(0, local.stamina - 16.5 * dt);
        local.regenDelay = 0.85;
        if (local.stamina <= 0) {
          local.exhausted = true;
          sprinting = false;
        }
      }
    } else {
      local.regenDelay = Math.max(0, local.regenDelay - dt);
      if (local.regenDelay <= 0) local.stamina = Math.min(100, local.stamina + 13 * dt);
    }

    const speed =
      (sprinting ? PLAYER.SPRINT_SPEED : wantsCrouch ? PLAYER.CROUCH_SPEED : PLAYER.WALK_SPEED) *
      (sprinting && local.energyBoost > 0 && !chased ? 1.18 : 1);
    const forwardX = Math.sin(local.yaw);
    const forwardZ = Math.cos(local.yaw);
    const rightX = -Math.cos(local.yaw);
    const rightZ = Math.sin(local.yaw);
    let moveX = forwardX * forward + rightX * strafe;
    let moveZ = forwardZ * forward + rightZ * strafe;
    const moveLength = Math.hypot(moveX, moveZ);
    if (moveLength > 0.0001) {
      moveX /= moveLength;
      moveZ /= moveLength;
    }

    this._oldX = local.x;
    this._oldZ = local.z;
    if (alive && movingInput && this.controlActive && this.map) {
      const stepX = moveX * speed * dt;
      const stepZ = moveZ * speed * dt;
      const radius = PLAYER.RADIUS;
      const grid = this.map.grid;
      let blockedByWall = false;
      if (this._walkableAt(local.x + stepX, local.z, radius)) local.x += stepX;
      else if (Math.abs(stepX) > 0.0001) blockedByWall = true;
      if (this._walkableAt(local.x, local.z + stepZ, radius)) local.z += stepZ;
      else if (Math.abs(stepZ) > 0.0001) blockedByWall = true;
      if (blockedByWall) {
        local.wallPush = (local.wallPush ?? 0) + dt;
        if (local.wallPush >= 0.9) {
          local.wallPush = 0;
          this.callbacks.send?.({ t: 'phase' });
        }
      } else {
        local.wallPush = 0;
      }
    }
    const moved = Math.hypot(local.x - this._oldX, local.z - this._oldZ);
    local.moving = moved > 0.001;
    local.sprinting = Boolean(sprinting && moved > 0.001);
    local.sprintingVisual = damp(local.sprintingVisual ? 1 : 0, local.sprinting ? 1 : 0, 8, dt);
    local.moveBlend = damp(local.moveBlend, local.moving ? (sprinting ? 1 : wantsCrouch ? 0.35 : 0.65) : 0, 9, dt);
    local.crouching = wantsCrouch;
    local.eye = damp(local.eye, wantsCrouch ? PLAYER.CROUCH_EYE : PLAYER.EYE_HEIGHT, 11, dt);
    local.shake = Math.max(0, local.shake - dt * 2.4);

    // Jump physics: a short, weighty hop that keeps horizontal movement and
    // returns to the floor under gravity. The camera rises with local.y.
    if (!local.grounded || local.y > 0) {
      local.vy -= 15.5 * dt;
      local.y += local.vy * dt;
      if (local.y >= 0.95) {
        local.y = 0.95;
        local.vy = Math.min(0, local.vy);
      }
      if (local.y <= 0) {
        const landed = local.vy < -1.2;
        local.y = 0;
        local.vy = 0;
        local.grounded = true;
        if (landed) {
          const surface = (THEME_LOOKS[this.levelInfo?.theme] ?? THEME_LOOKS.lobby).surface;
          this.audio.footstep(surface, 0.26);
        }
      }
    } else {
      local.y = 0;
      local.vy = 0;
    }

    if (moved > 0.0001) {
      const rate = sprinting ? 12.6 : wantsCrouch ? 6.4 : 9.3;
      local.bobPhase += dt * rate;
      local.stepDist += moved;
      const stride = sprinting ? 2.3 : wantsCrouch ? 1.25 : 1.75;
      if (local.stepDist >= stride) {
        local.stepDist -= stride;
        const volume = sprinting ? 0.95 : wantsCrouch ? 0.3 : 0.64;
        this.audio.footstep((THEME_LOOKS[this.levelInfo.theme] ?? THEME_LOOKS.lobby).surface, volume);
      }
    }

    // A generated infinite-corridor pair is a pure translation. Move locally
    // the instant the body enters its floor-filling trigger, then let the
    // server validate the same departure. Waiting for the server's next tick
    // plus RTT made an online crossing look like a network hitch.
    if (alive && this.controlActive) this._predictLocalLoopPortal();

    // v1.13.2: walking on a normal floor carries a small chance to drop the
    // WHOLE party into a dangerous special layer (Level ! or Red Room). The
    // server rate-limits and picks the destination; the client only reports
    // that the player is actually moving.
    if (alive && moved > 0.001 && !this.levelInfo?.special) {
      local.fallTimer = (local.fallTimer ?? 0) + dt;
      if (local.fallTimer >= 0.45) {
        local.fallTimer = 0;
        this.callbacks.send?.({ t: 'fall' });
      }
    } else {
      local.fallTimer = 0;
    }

    if (alive || local.moving) {
      this.stateTimer += dt;
      if (this.stateTimer >= 0.05) this.forceState();
    }
    if (this.map) {
      const cell = worldToCell(local.x, local.z, this.map.size);
      const key = `${cell.x},${cell.z}`;
      if (key !== this.minimapCell) {
        this.minimapCell = key;
        this._revealAround(local.x, local.z);
      }
    }
  }

  _predictLocalLoopPortal() {
    const now = performance.now();
    if (!this.map || now < (this.local.portalPredictUntil ?? 0)) return false;
    if (this.dead || !this.self.alive || this.spectateTarget) return false;
    const locales = this.map.portals ?? [];
    const portal = locales.find((entry) =>
      entry.kind === 'loop'
      && entry.targetPortal
      && !Number.isInteger(entry.targetLevel)
      && !entry.gravity
      && portalContains(entry, this.local.x, this.local.z));
    if (!portal) return false;
    const target = locales.find((entry) => entry.id === portal.targetPortal);
    if (!target) return false;
    this.local.x = target.arriveX;
    this.local.z = target.arriveZ;
    if (!portal.preserveHeading) {
      this.local.yaw = target.arriveYaw ?? ((target.yaw + Math.PI) % TAU);
    }
    const t = performance.now();
    this.local.portalPredictUntil = t + 420;
    this.lastPortalPrediction = { portalId: portal.id, targetPortalId: target.id, at: t };
    this.callbacks.send?.({ t: 'portal', level: this.level, portalId: portal.id });
    // portal must reach the server before this post-departure state packet.
    this.forceState();
    this._hudHint = null;
    return true;
  }

  _updateCamera(dt) {
    // Third-person observer camera: used when the local player is dead (Tab
    // cycles living teammates) and for the brief arrival cut-in after a wall
    // phase / exit transition.
    if (this.spectateTarget) {
      const target = this.spectateTarget;
      const yaw = target.yaw ?? 0;
      // Wall-safe third-person camera. Falls back to the teammate's own
      // position so the observer can never be left inside/outside a wall.
      const camera = resolveSpectatorCamera(this.map, target);
      const camX = camera.x;
      const camZ = camera.z;
      this.view = {
        x: camX,
        z: camZ,
        yaw,
        pitch: clamp((target.pitch ?? 0) * 0.35 - 0.14, -1.1, 1.1),
        eye: Math.min(2.55, Math.max(2.1, PLAYER.EYE_HEIGHT + 0.9)),
        shake: 0,
        fear: 0,
        flash: false,
        lowBattery: false,
      };
      return;
    }
    const local = this.local;
    const movingAmount = local.moveBlend;
    const bob = Math.sin(local.bobPhase) * 0.032 * movingAmount;
    const flashOn = this.self.alive && !this.dead && this.self.battery > 0 && this.self.wantFlash;
    const fear = this.self.alive && !this.dead ? clamp((38 - this.self.sanity) / 38, 0, 1) : 0;
    const deadDrop = this.dead ? 0.42 : 0;
    this.view = {
      x: local.x,
      z: local.z,
      yaw: local.yaw,
      pitch: local.pitch,
      eye: clamp(local.eye + bob + (local.y || 0) - deadDrop, 0.28, WALL_HEIGHT - 0.16),
      shake: local.shake,
      fear,
      flash: flashOn,
      lowBattery: this.self.battery < 16,
    };
    if (deadDrop > 0) this.view.eye = Math.max(0.32, local.eye - deadDrop);
  }

  _updateAttractCamera(dt, snap = false) {
    if (!this.map) return;
    const start = this.map.start;
    const t = this.attractTime;
    const openX = Math.sin(start.yaw);
    const openZ = Math.cos(start.yaw);
    const rightX = -Math.cos(start.yaw);
    const rightZ = Math.sin(start.yaw);
    const lateral = 0.22 + Math.sin(t * 0.16) * 0.5;
    const depth = -0.1 + Math.cos(t * 0.125) * 0.42;
    this.view = {
      x: start.x + rightX * lateral + openX * depth,
      z: start.z + rightZ * lateral + openZ * depth,
      yaw: start.yaw + Math.sin(t * 0.17) * 0.34,
      pitch: Math.sin(t * 0.23) * 0.04,
      eye: 1.62 + Math.sin(t * 0.45) * 0.025,
      shake: 0,
      fear: 0,
      flash: false,
      lowBattery: false,
    };
    void dt;
    void snap;
  }

  _updateThreat(dt) {
    let threat = 0;
    let huntLevel = 0;
    let huntCount = 0;
    for (const monster of this.monsterMeshes.values()) {
      if (monster.hidden) continue;
      const distance = Math.hypot(monster.target.x - this.local.x, monster.target.z - this.local.z);
      if (monster.mode === 'chase') {
        threat = Math.max(threat, clamp(1 - distance / 22, 0, 1) * 0.92);
        huntCount += 1;
        huntLevel = Math.max(huntLevel, clamp(1 - distance / 30, 0.12, 1));
      }
      else if (distance < 10) threat = Math.max(threat, clamp(1 - distance / 14, 0, 1) * 0.28);
    }
    const healthFear = clamp(1 - (this.self.hp + this.self.sanity * 0.4) / 100, 0, 1) * 0.5;
    threat = Math.max(threat, healthFear);
    const observing = Boolean(this.spectateTarget) || this.dead || !this.self.alive;
    this.huntLevel = observing ? 0 : huntLevel;
    this.huntCount = observing ? 0 : huntCount;
    this.audio.update(dt, {
      threat: !observing ? threat : 0,
      // Never pass a dead observer's 0 sanity into the fear/heartbeat mix: it
      // would make the spectator hear low-sanity whispers and pulses forever.
      sanity: !observing ? this.self.sanity : 100,
    });
  }

  // v1.22: strange monsters that exist only for this client. They are a
  // perceptual effect of low sanity, never part of the room simulation, so
  // other players and the save file are unaffected.
  _spawnPhantom(sanity = 100) {
    if (!this.map) return;
    const size = this.map.size;
    const grid = this.map.grid;
    const zero = sanity <= 0.01;
    const pool = zero
      ? ['window', 'watcher', 'hound', 'smiler', 'faceling', 'skinstealer', 'partygoer', 'bacteria', 'scratcher', 'deathmoth', 'wretch', 'clump']
      : ['window', 'watcher', 'hound', 'smiler', 'faceling', 'skinstealer', 'partygoer', 'bacteria', 'scratcher', 'deathmoth', 'wretch'];
    const type = pool[Math.floor(Math.random() * pool.length)];
    const baseYaw = this.local.yaw;
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const spread = zero ? (attempt === 0 ? 0.25 : Math.PI) : attempt < 3 ? 0.55 : 1.05;
      const angle = baseYaw + (attempt === 0 && zero ? 0 : (Math.random() * 2 - 1) * spread);
      const distance = 4.2 + Math.random() * 5.8;
      const x = this.local.x + Math.sin(angle) * distance;
      const z = this.local.z + Math.cos(angle) * distance;
      const cell = worldToCell(x, z, size);
      if (grid[cell.z]?.[cell.x] !== 0) continue;
      if (!hasLineOfSight(grid, this.local.x, this.local.z, x, z)) continue;
      const id = `phantom-${this.phantomSerial += 1}`;
      const life = zero ? 0.8 + Math.random() * 0.8 : 0.8 + Math.random() * 1.1;
      this.phantoms.set(id, {
        id,
        type,
        x,
        z,
        yaw: angle + Math.PI,
        life,
        maxLife: life,
        phase: Math.random() * TAU,
        mode: 'chase',
        phantom: true,
      });
      return;
    }
  }

  _updatePhantoms(dt) {
    const observing = this.mode !== 'playing' || this.dead || !this.self.alive || Boolean(this.spectateTarget);
    const sanity = Math.max(0, Math.min(100, Number(this.self.sanity) || 0));
    if (observing || sanity >= 50) {
      if (this.phantoms.size) this.phantoms.clear();
      this.phantomSpawnTimer = 0;
      this.glitchLevel = 0;
      return;
    }
    const zero = sanity <= 0.01;
    // Below 50 the screen starts to tear; at zero the distortion is constant.
    this.glitchLevel = zero ? 1 : 0.16 + ((50 - sanity) / 50) * 0.74;
    for (const [id, phantom] of this.phantoms) {
      phantom.life -= dt;
      if (phantom.life <= 0) this.phantoms.delete(id);
    }
    const maxPhantoms = zero ? 3 : 1;
    this.phantomSpawnTimer -= dt;
    const interval = zero ? 0.2 : 1.7 + (sanity / 50) * 2.2;
    if (this.phantomSpawnTimer <= 0 && this.phantoms.size < maxPhantoms) {
      this._spawnPhantom(sanity);
      this.phantomSpawnTimer = interval * (0.75 + Math.random() * 0.5);
    }
    if (zero && this.phantoms.size === 0) {
      this._spawnPhantom(0);
      this.phantomSpawnTimer = 0.18;
    }
  }

  // ---------------------------------------------------------------------------
  // Software ray-casting renderer
  // ---------------------------------------------------------------------------

  _spriteShade(texture) {
    let lut = this.spriteShadeCache.get(texture);
    if (!lut) {
      lut = buildShadeLut(texture.palette, this.look.fog);
      this.spriteShadeCache.set(texture, lut);
    }
    return lut;
  }

  _isLitCell(cellX, cellZ) {
    if (cellX === 1 && cellZ === 1) return true;
    const seed = this.map.seed & 0xffff;
    return (cellX * 3 + cellZ * 5 + seed) % this.look.ceilingMod === 0;
  }

  _renderNameplates(posX, posZ, fwX, fwZ, rtX, rtZ, focal, horizon, eye) {
    const W = this.W;
    const H = this.H;
    const displayW = this.canvas.width;
    const displayH = this.canvas.height;
    for (const remote of this.remoteMeshes.values()) {
      const label = remote.label;
      if (!label) continue;
      const target = remote.target;
      if (!target.alive) {
        label.style.display = 'none';
        continue;
      }
      const dx = target.x - posX;
      const dz = target.z - posZ;
      const depth = dx * fwX + dz * fwZ;
      if (depth < 0.35 || depth > 34) {
        label.style.display = 'none';
        continue;
      }
      const lateral = dx * rtX + dz * rtZ;
      const sx = W / 2 + (lateral / depth) * focal;
      const sy = horizon + (focal * (eye - 2.18)) / depth;
      const nx = sx / W;
      const ny = sy / H;
      const visible =
        nx > 0.015 &&
        nx < 0.985 &&
        ny > 0.01 &&
        ny < 0.99 &&
        hasLineOfSight(this.map.grid, posX, posZ, target.x, target.z);
      if (!visible) {
        label.style.display = 'none';
        continue;
      }
      label.style.display = 'flex';
      const px = nx * displayW;
      const py = ny * displayH;
      label.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -100%)`;
      if (remote.distEl) remote.distEl.textContent = `${Math.max(0, Math.round(Math.hypot(dx, dz)))}m`;
    }
  }

  _renderSceneGL() {
    if (!this.voxel || !this.map || !this.view) return;
    this.voxel.render(this);
    this._renderNameplatesGL();
  }

  _renderNameplatesGL() {
    if (!this.voxel || !this.view) return;
    const posX = this.view.x;
    const posZ = this.view.z;
    const fwX = Math.sin(this.view.yaw);
    const fwZ = Math.cos(this.view.yaw);
    for (const remote of this.remoteMeshes.values()) {
      const label = remote.label;
      if (!label) continue;
      const target = remote.target;
      if (!target.alive) {
        label.style.display = 'none';
        continue;
      }
      const dx = target.x - posX;
      const dz = target.z - posZ;
      const depth = dx * fwX + dz * fwZ;
      if (depth < 0.35 || depth > 34 || !hasLineOfSight(this.map.grid, posX, posZ, target.x, target.z)) {
        label.style.display = 'none';
        continue;
      }
      const point = this.voxel.project(target.x, 2.18, target.z);
      if (!point.front || point.x < 12 || point.x > this.voxel.width - 12 || point.y < 8 || point.y > this.voxel.height - 8) {
        label.style.display = 'none';
        continue;
      }
      label.style.display = 'flex';
      label.style.transform = `translate(${point.x.toFixed(1)}px, ${point.y.toFixed(1)}px) translate(-50%, -100%)`;
      if (remote.distEl) remote.distEl.textContent = `${Math.max(0, Math.round(Math.hypot(dx, dz)))}m`;
    }
  }

  _renderScene() {
    if (this.voxel) {
      this._renderSceneGL();
      return;
    }
    const W = this.W;
    const H = this.H;
    const pixels = this.pixels;
    const look = this.look;
    const tex = this.textures;
    const lut = this.shadeLut;
    const paletteSize = tex.palette.length;
    const view = this.view;
    const posX = view.x;
    const posZ = view.z;
    const eye = view.eye;
    const yaw = view.yaw;
    const fwX = Math.sin(yaw);
    const fwZ = Math.cos(yaw);
    const rtX = -Math.cos(yaw);
    const rtZ = Math.sin(yaw);
    const focal = this.focal;
    const planeLen = this.planeLen;
    const time = this.time;
    const fear = view.fear;
    const shake = view.shake;
    const flashOn = view.flash;
    const lowBatteryFlicker = view.lowBattery ? 0.68 + 0.32 * Math.sin(time * 31) : 1;
    const flashBoost = look.flashBoost * lowBatteryFlicker;
    const horizon =
      H / 2 +
      focal * Math.tan(view.pitch) +
      Math.sin(time * 61) * focal * 0.015 * shake +
      Math.sin(time * 1.9) * focal * 0.022 * fear;
    this.horizon = horizon;

    const camX = this.camX;
    const spotX = this.spotX;
    const rayDirX = this.rayDirX;
    const rayDirZ = this.rayDirZ;
    for (let x = 0; x < W; x += 1) {
      const cam = planeLen * camX[x];
      rayDirX[x] = fwX + rtX * cam;
      rayDirZ[x] = fwZ + rtZ * cam;
    }

    // Dark preview themes on the menu need extra fill so their corridors
    // remain visible underneath the UI gradient.
    let ambient = look.ambient;
    if (this.mode !== 'playing') {
      if (this.theme === 'warehouse') ambient *= 2.8;
      else if (this.theme === 'power') ambient *= 2.25;
    }
    const fogK = look.fogK;
    const fillBoost = look.fillBoost;
    const fillK = look.fillK;
    const floorLum = look.floorLum;
    const ceilLum = look.ceilLum;
    const litBoost = look.litBoost;
    const fogPixel = lut[1];
    const theme = this.theme;
    const grid = this.map.grid;
    const size = this.map.size;
    const seed = this.map.seed & 0xffff;
    const ceilingMod = look.ceilingMod;
    const lampFrame = this.lampFrame;
    const lampBoost = look.lampBoost ?? 0;
    const lampWallBoost = look.lampWallBoost ?? 0;
    const floorTex = tex.floor.data;
    const floorAltTex = tex.floorAlt?.data ?? floorTex;
    const ceilTex = tex.ceiling.data;
    const ceilLitTex = tex.ceilingLit.data;
    const ceilAltTex = tex.ceilingAlt?.data ?? ceilTex;
    const skyData = look.openSky ? getSkyTexture().data : null;
    const skyW = 256;
    const skyH = 96;
    const wallTextures = tex.walls.map((surface) => surface.data);
    const wallThresholds = tex.wallThresholds;
    const wallWeightTotal = tex.wallWeightTotal;
    const worldOrigin = (this.map.size * CELL) / 2;
    const gridPosX = (posX + worldOrigin) / CELL;
    const gridPosZ = (posZ + worldOrigin) / CELL;

    // Floor and ceiling casting.
    for (let y = 0; y < H; y += 1) {
      const row = y * W;
      if (y > horizon) {
        const denom = y - horizon;
        if (denom < 1.25) {
          for (let x = 0; x < W; x += 1) pixels[row + x] = fogPixel;
          continue;
        }
        const rowDist = (focal * eye) / denom;
        const depthFade = 1 / (1 + rowDist * rowDist * fogK);
        const fill = fillBoost / (1 + rowDist * rowDist * fillK);
        const vertical = 1 - clamp(denom / (H * 0.74), 0, 1) * 0.72;
        const base = ambient * floorLum * depthFade + fill;
        const flashRow = flashOn ? flashBoost * vertical : 0;
        for (let x = 0; x < W; x += 1) {
          const wx = posX + rayDirX[x] * rowDist;
          const wz = posZ + rayDirZ[x] * rowDist;
          const fx = Math.floor((wx + worldOrigin) * 4);
          const fz = Math.floor((wz + worldOrigin) * 4);
          const tx = fx & 15;
          const ty = fz & 15;
          const cx = fx >> 4;
          const cz = fz >> 4;
          const alt = (cx * 5 + cz * 7 + seed) % 61 === 0;
          const floorData = alt ? floorAltTex : floorTex;
          let lum = base + flashRow * spotX[x] + (lampFrame[cz * size + cx] || 0) * lampBoost;
          if (theme === 'pool') {
            const ripple = Math.sin(wx * 1.4 + wz * 1.8 + time * 2.3);
            if (ripple > 0.42) lum += 0.05;
            else if (ripple < -0.86) lum -= 0.025;
          }
          if (lum > 1) lum = 1;
          else if (lum < 0) lum = 0;
          const level = (lum * 63 + 0.5) | 0;
          pixels[row + x] = lut[level * paletteSize + floorData[(ty << 4) | tx]];
        }
      } else {
        if (skyData) {
          // Open sky: banded gradient, square sun and flat block clouds. Walls
          // are ray-cast afterwards over this background.
          const skyV = clamp(Math.round(((horizon - y) / (H * 0.62)) * (skyH - 1)), 0, skyH - 1);
          const skyRow = skyV * skyW;
          const uOffset = Math.floor(yaw * 48 + time * 2.2);
          for (let x = 0; x < W; x += 1) pixels[row + x] = skyData[skyRow + ((x + uOffset) & (skyW - 1))];
          continue;
        }
        const denom = horizon - y;
        if (denom < 1.25) {
          for (let x = 0; x < W; x += 1) pixels[row + x] = fogPixel;
          continue;
        }
        const rowDist = (focal * (WALL_HEIGHT - eye)) / denom;
        const depthFade = 1 / (1 + rowDist * rowDist * fogK);
        const fill = fillBoost / (1 + rowDist * rowDist * fillK);
        const vertical = 1 - clamp(denom / (H * 0.74), 0, 1) * 0.52;
        const base = ambient * ceilLum * depthFade + fill * 0.7;
        const flashRow = flashOn ? flashBoost * vertical : 0;
        for (let x = 0; x < W; x += 1) {
          const wx = posX + rayDirX[x] * rowDist;
          const wz = posZ + rayDirZ[x] * rowDist;
          const fx = Math.floor((wx + worldOrigin) * 4);
          const fz = Math.floor((wz + worldOrigin) * 4);
          const tx = fx & 15;
          const ty = fz & 15;
          const cx = fx >> 4;
          const cz = fz >> 4;
          const lit = (cx === 1 && cz === 1) || ((cx * 3 + cz * 5 + seed) % ceilingMod === 0);
          const alt = !lit && (cx * 7 + cz * 3 + seed) % 47 === 0;
          const ceilingData = lit ? ceilLitTex : alt ? ceilAltTex : ceilTex;
          let lum =
            base +
            flashRow * spotX[x] +
            (lampFrame[cz * size + cx] || 0) * lampBoost +
            (lit ? litBoost * depthFade : 0);
          if (lum > 1) lum = 1;
          else if (lum < 0) lum = 0;
          const level = (lum * 63 + 0.5) | 0;
          const index = (ty << 4) | tx;
          pixels[row + x] = lut[level * paletteSize + ceilingData[index]];
        }
      }
    }

    // Walls (DDA) and per-column z-buffer.
    const zBuffer = this.zBuffer;
    for (let x = 0; x < W; x += 1) {
      const rayX = rayDirX[x];
      const rayZ = rayDirZ[x];
      // DDA runs in grid-cell coordinates; distances are converted back to metres.
      const gridRayX = rayX / CELL;
      const gridRayZ = rayZ / CELL;
      let mapX = Math.floor(gridPosX);
      let mapZ = Math.floor(gridPosZ);
      const deltaX = gridRayX === 0 ? 1e30 : Math.abs(1 / gridRayX);
      const deltaZ = gridRayZ === 0 ? 1e30 : Math.abs(1 / gridRayZ);
      let stepX;
      let stepZ;
      let sideDistX;
      let sideDistZ;
      if (gridRayX < 0) {
        stepX = -1;
        sideDistX = (gridPosX - mapX) * deltaX;
      } else {
        stepX = 1;
        sideDistX = (mapX + 1 - gridPosX) * deltaX;
      }
      if (gridRayZ < 0) {
        stepZ = -1;
        sideDistZ = (gridPosZ - mapZ) * deltaZ;
      } else {
        stepZ = 1;
        sideDistZ = (mapZ + 1 - gridPosZ) * deltaZ;
      }
      let side = 0;
      let hit = false;
      for (let guard = 0; guard < 128; guard += 1) {
        if (sideDistX < sideDistZ) {
          sideDistX += deltaX;
          mapX += stepX;
          side = 0;
        } else {
          sideDistZ += deltaZ;
          mapZ += stepZ;
          side = 1;
        }
        const cell = grid[mapZ]?.[mapX] ?? 1;
        if (cell !== 0) {
          hit = true;
          break;
        }
      }
      if (!hit) {
        zBuffer[x] = 1e9;
        continue;
      }
      const perpGrid = side === 0 ? sideDistX - deltaX : sideDistZ - deltaZ;
      let perp = perpGrid * CELL;
      if (perp < 0.05) perp = 0.05;
      zBuffer[x] = perp;
      const wallTop = horizon - (focal * (WALL_HEIGHT - eye)) / perp;
      const wallBottom = horizon + (focal * eye) / perp;
      const yStart = Math.max(0, Math.floor(wallTop));
      const yEnd = Math.min(H - 1, Math.ceil(wallBottom));
      if (yEnd < yStart) continue;
      let wallX = side === 0 ? gridPosZ + perpGrid * gridRayZ : gridPosX + perpGrid * gridRayX;
      wallX -= Math.floor(wallX);
      let texX = Math.floor(wallX * 16);
      if (texX < 0) texX = 0;
      else if (texX > 15) texX = 15;
      if (side === 0 && rayX > 0) texX = 15 - texX;
      if (side === 1 && rayZ < 0) texX = 15 - texX;
      const roll =
        ((Math.imul(mapX, 73856093) ^ Math.imul(mapZ, 19348863) ^ Math.imul(side + 1, 83492791) ^ seed) >>> 0) %
        wallWeightTotal;
      let variant = 0;
      while (variant < wallThresholds.length - 1 && roll >= wallThresholds[variant]) variant += 1;
      const wallTex = wallTextures[variant];
      const frontX = mapX - stepX;
      const frontZ = mapZ - stepZ;
      const lamp =
        frontX >= 0 && frontZ >= 0 && frontX < size && frontZ < size ? lampFrame[frontZ * size + frontX] : 0;
      const depthFade = 1 / (1 + perp * perp * fogK);
      const baseLum =
        ambient * depthFade * (side === 1 ? 0.84 : 0.98) +
        fillBoost / (1 + perp * perp * fillK) +
        lamp * lampWallBoost * (side === 1 ? 0.85 : 1) * (0.55 + 0.45 * depthFade);
      const spot = flashOn ? flashBoost * spotX[x] * Math.max(0, 1 - perp / 27) : 0;
      for (let y = yStart; y <= yEnd; y += 1) {
        const wallY = ((y + 0.5 - horizon) * perp) / focal + eye;
        let ty = Math.floor((1 - wallY / WALL_HEIGHT) * 16);
        if (ty < 0) ty = 0;
        else if (ty > 15) ty = 15;
        const vertical = 1 - clamp(Math.abs(y - horizon) / (H * 0.95), 0, 1) * 0.48;
        let lum = baseLum + spot * vertical;
        if (lum > 1) lum = 1;
        else if (lum < 0) lum = 0;
        const level = (lum * 63 + 0.5) | 0;
        pixels[y * W + x] = lut[level * paletteSize + wallTex[(ty << 4) | texX]];
      }
    }

    // Collect billboards.
    const sprites = this.SPRITE_SCRATCH;
    sprites.length = 0;
    const addSprite = (x, z, texture, worldH, widthScale = 1, yOffset = 0, extra = null) => {
      const dx = x - posX;
      const dz = z - posZ;
      const depth = dx * fwX + dz * fwZ;
      if (depth <= 0.16) return;
      const sprite = extra || {};
      sprite.x = x;
      sprite.z = z;
      sprite.texture = texture;
      sprite.worldH = worldH;
      sprite.widthScale = widthScale;
      sprite.yOffset = yOffset;
      sprite.depth = depth;
      sprites.push(sprite);
    };
    if (this.door) {
      const door = this.door;
      const glow = getSpriteTexture('glow', { color: door.open ? '#5dff9e' : '#ff5d49' });
      addSprite(door.x, door.z, glow, 2.5, 1.0, 0.45, { bias: 0.08, kind: 'glow' });
      addSprite(door.x, door.z, getSpriteTexture('exit', { theme, open: door.open }), 3.08, 1, 0, { bias: 0, kind: 'door' });
    }
    for (const item of this.itemMeshes.values()) {
      const info = ITEM_INFO[item.type] ?? ITEM_INFO.almond;
      if (item.container) {
        const view = CONTAINER_VIEW[item.container.style] ?? CONTAINER_VIEW.drawer;
        addSprite(
          item.container.x,
          item.container.z,
          getSpriteTexture(`container:${item.container.style}`, { open: Boolean(item.opened) }),
          view.worldH,
          view.widthScale,
          view.yOffset,
          { bias: -0.02, kind: 'container' },
        );
        if (item.opened && !item.taken) {
          addSprite(item.x, item.z, getSpriteTexture('glow', { color: info.color }), view.itemH * 1.7, 1, view.itemFootY - 0.06, {
            bias: 0.02,
            kind: 'glow',
          });
          addSprite(item.x, item.z, getSpriteTexture(`item:${item.type}`), view.itemH, 1, view.itemFootY, {
            bias: 0.03,
            kind: 'item',
          });
        }
        continue;
      }
      const bob = Math.sin(time * 1.8 + item.phase) * 0.075;
      const baseY = 0.48 + bob;
      addSprite(item.x, item.z, getSpriteTexture('glow', { color: info.color }), 0.95, 1, baseY - 0.475, { bias: 0.04, kind: 'glow' });
      addSprite(item.x, item.z, getSpriteTexture(`item:${item.type}`), 0.6, 1, baseY, { bias: 0, kind: 'item' });
    }
    for (const task of this.tasks ?? []) {
      if (task.done) continue;
      const info = TASK_INFO[task.type] ?? {};
      const wallMounted = info.mount === 'wall';
      addSprite(task.x, task.z, getSpriteTexture('glow', { color: info.color ?? '#ffd166' }), 1.25, 1, 0.25, {
        bias: 0.04,
        kind: 'glow',
      });
      addSprite(task.x, task.z, getSpriteTexture(`task:${task.type}`), 0.95, 1, wallMounted ? 0.78 : 0.05, {
        bias: 0,
        kind: 'task',
      });
    }
    let hordeCount = 0;
    let hordeX = 0;
    let hordeZ = 0;
    let hordeChasing = false;
    for (const monster of this.monsterMeshes.values()) {
      if (monster.hidden) continue;
      if (monster.horde) {
        // Level !: the whole pack is represented by one picture (see the
        // WebGL renderer for the same one-billboard treatment).
        hordeCount += 1;
        hordeX += monster.target.x;
        hordeZ += monster.target.z;
        if (monster.mode === 'chase') hordeChasing = true;
        continue;
      }
      const target = monster.target;
      if (monster.type === 'hound') {
        addSprite(target.x, target.z, getSpriteTexture('hound'), 1.55, 1, 0, {
          bias: 0,
          kind: 'hound',
          chasing: monster.mode === 'chase',
          phase: monster.phase,
        });
      } else if (monster.type === 'smiler') {
        addSprite(target.x, target.z, getSpriteTexture('glow', { color: '#a9b88b' }), 2.4, 1, 0.95, { bias: 0.07, kind: 'glow' });
        addSprite(target.x, target.z, getSpriteTexture('smiler'), 1.55, 1.2, 0.85, {
          bias: 0,
          kind: 'smiler',
          lit: monster.lit || monster.stunned,
          chasing: monster.mode === 'chase',
          phase: monster.phase,
        });
      } else {
        const [height, width] = MONSTER_SPRITE_SIZES[monster.type] ?? [2.0, 0.95];
        addSprite(target.x, target.z, getSpriteTexture(monster.type), height, width, 0, {
          bias: 0,
          kind: monster.type,
          chasing: monster.mode === 'chase',
          phase: monster.phase,
        });
      }
    }
    if (hordeCount > 0) {
      addSprite(hordeX / hordeCount, hordeZ / hordeCount, getSpriteTexture('horde'), 2.5, 1, 0, {
        bias: 0,
        kind: 'horde',
        chasing: hordeChasing,
        phase: 0.7,
      });
    }
    // v1.22: low-sanity phantoms drawn only on this client. They are added
    // after the real monsters so they inherit the same occlusion and lighting
    // and cannot be distinguished by depth sorting alone.
    for (const phantom of this.phantoms.values()) {
      const [height, width] = MONSTER_SPRITE_SIZES[phantom.type] ?? [2.0, 0.95];
      addSprite(phantom.x, phantom.z, getSpriteTexture(phantom.type), height, width, 0, {
        bias: 0,
        kind: phantom.type,
        chasing: true,
        phase: phantom.phase,
        phantom: true,
      });
    }
    for (const remote of this.remoteMeshes.values()) {
      const target = remote.target;
      if (!target.alive) continue;
      addSprite(target.x, target.z, getSpriteTexture('player', { color: target.color }), 2.02, 0.94, (target.y ?? 0) * 0.55, {
        bias: 0,
        kind: 'player',
        moving: target.moving,
        sprinting: target.sprinting,
      });
      if (target.flash) {
        const gx = target.x + Math.sin(target.yaw) * 0.62;
        const gz = target.z + Math.cos(target.yaw) * 0.62;
        addSprite(gx, gz, getSpriteTexture('glow', { color: '#ffedb0' }), 1.25, 1, 0.08, { bias: 0.03, kind: 'glow' });
      }
    }
    for (const prop of this.decor) {
      addSprite(prop.x, prop.z, prop.texture, prop.worldH, prop.widthScale, 0, { bias: 0, kind: 'prop', phase: prop.phase });
    }
    for (const particle of this.particles) {
      const lifeRatio = clamp(particle.life / particle.maxLife, 0, 1);
      const size = particle.size * (0.55 + lifeRatio * 0.45);
      addSprite(particle.x, particle.z, getSpriteTexture('glow', { color: particle.color }), size, 1, particle.y - size * 0.5, {
        bias: 0.01,
        kind: 'glow',
      });
    }
    sprites.sort((a, b) => b.depth + (b.bias || 0) - (a.depth + (a.bias || 0)));

    // Draw billboards with per-column occlusion against the wall z-buffer.
    for (const sprite of sprites) {
      const texture = sprite.texture;
      const tw = texture.w;
      const th = texture.h;
      const depth = sprite.depth;
      const dx = sprite.x - posX;
      const dz = sprite.z - posZ;
      const lateral = dx * rtX + dz * rtZ;
      let screenX = W / 2 + (lateral / depth) * focal;
      let bobWorld = 0;
      if (sprite.kind === 'item') {
        bobWorld = 0;
      } else if (sprite.kind === 'hound') {
        if (sprite.chasing) {
          screenX += Math.sin(time * 46 + sprite.phase) * focal * 0.0028;
          bobWorld = Math.abs(Math.sin(time * 10 + sprite.phase)) * 0.055;
        } else {
          bobWorld = Math.sin(time * 2.2 + sprite.phase) * 0.012;
        }
      } else if (sprite.kind === 'smiler') {
        bobWorld = Math.sin(time * 1.4 + sprite.phase) * 0.075;
        if (sprite.lit) screenX += Math.sin(time * 58 + sprite.phase) * focal * 0.003;
        if (sprite.chasing) bobWorld += 0.08;
      } else if (sprite.kind === 'player') {
        const speed = sprite.sprinting ? 10.5 : 7.2;
        bobWorld = sprite.moving ? Math.abs(Math.sin(time * speed)) * 0.045 : 0;
      } else if (sprite.kind === 'glow') {
        bobWorld = Math.sin(time * 2.3 + sprite.x * 0.4) * 0.04;
      } else if (sprite.kind === 'horde') {
        bobWorld = Math.abs(Math.sin(time * 11 + sprite.phase)) * 0.045;
        screenX += Math.sin(time * 29 + sprite.phase) * focal * 0.0016;
      }
      if (sprite.phantom) {
        screenX += Math.sin(time * 31 + sprite.phase) * focal * 0.0026;
        bobWorld += Math.sin(time * 9 + sprite.phase) * 0.04;
      }
      const heightPx = (focal * sprite.worldH) / depth;
      const widthPx = heightPx * (tw / th) * sprite.widthScale;
      if (widthPx < 0.5 || heightPx < 0.5) continue;
      const footY = horizon + (focal * (eye - (sprite.yOffset + bobWorld))) / depth;
      const top = footY - heightPx;
      const bottom = footY;
      const left = screenX - widthPx / 2;
      const x0 = Math.max(0, Math.floor(left));
      const x1 = Math.min(W - 1, Math.ceil(left + widthPx) - 1);
      const y0 = Math.max(0, Math.floor(top));
      const y1 = Math.min(H - 1, Math.ceil(bottom) - 1);
      if (x1 < x0 || y1 < y0) continue;
      const depthFade = 1 / (1 + depth * depth * fogK);
      const planeCoord = lateral / depth / planeLen;
      const absCam = Math.abs(planeCoord);
      const spotC = flashOn && absCam < 0.46 ? Math.pow(1 - absCam / 0.46, 1.12) : 0;
      let lum =
        ambient * depthFade * 0.98 +
        fillBoost / (1 + depth * depth * fillK) +
        (flashOn ? flashBoost * spotC * Math.max(0, 1 - depth / 27) * 0.9 : 0) +
        (sprite.kind === 'item' ? 0.13 : sprite.kind === 'glow' ? 0.12 : 0);
      if (sprite.lit) lum += 0.08;
      if (lum > 1) lum = 1;
      else if (lum < 0) lum = 0;
      const level = (lum * 63 + 0.5) | 0;
      const shade = this._spriteShade(texture);
      const shadeOffset = level * texture.palette.length;
      const data = texture.data;
      for (let x = x0; x <= x1; x += 1) {
        if (depth > zBuffer[x] + 0.05) continue;
        let tx = Math.floor(((x + 0.5 - left) / widthPx) * tw);
        if (tx < 0) tx = 0;
        else if (tx >= tw) tx = tw - 1;
        for (let y = y0; y <= y1; y += 1) {
          if (sprite.phantom && (y + Math.floor(time * 24 + sprite.phase)) % 5 === 0) continue;
          let ty = Math.floor(((y + 0.5 - top) / heightPx) * th);
          if (ty < 0) ty = 0;
          else if (ty >= th) ty = th - 1;
          const index = data[ty * tw + tx];
          if (!index) continue;
          const color = shade[shadeOffset + index];
          const alpha = color >>> 24;
          if (!alpha) continue;
          const destIndex = y * W + x;
          if (alpha === 255) {
            pixels[destIndex] = color;
          } else {
            const inv = 255 - alpha;
            const dst = pixels[destIndex];
            const r = (((color & 255) * alpha + (dst & 255) * inv) / 255) | 0;
            const g = ((((color >>> 8) & 255) * alpha + ((dst >>> 8) & 255) * inv) / 255) | 0;
            const b = ((((color >>> 16) & 255) * alpha + ((dst >>> 16) & 255) * inv) / 255) | 0;
            pixels[destIndex] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
          }
        }
      }
    }

    this._drawFirstPersonHand(flashOn);
    this._renderNameplates(posX, posZ, fwX, fwZ, rtX, rtZ, focal, horizon, eye);
    this.fbCtx.putImageData(this.frameImage, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(this.fbCanvas, 0, 0, this.canvas.width, this.canvas.height);
  }

  _drawFirstPersonHand(flashOn) {
    if (this.mode !== 'playing' || this.dead || !this.self.alive) return;
    const local = this.local;
    const W = this.W;
    const H = this.H;
    const pixels = this.pixels;
    // Always hold the chunky torch in first person: it reads as a clear
    // Minecraft-like held tool even when the light is currently switched off.
    const tex = getSpriteTexture('hand', { torch: true });
    const tw = tex.w;
    const th = tex.h;
    const height = Math.round(Math.min(H * 0.3, W * 0.36 * (th / tw)));
    const width = Math.round(height * (tw / th));
    const bob = local.moveBlend;
    const swing = clamp(local.swing, 0, 1);
    const bobX = Math.sin(local.bobPhase) * width * 0.06 * bob;
    const bobY = Math.abs(Math.cos(local.bobPhase)) * height * 0.04 * bob;
    const left = Math.round(W - width - W * 0.018 + bobX - swing * width * 0.08);
    const top = Math.round(H - height + bobY + swing * height * 0.42);
    let lum = (flashOn ? 0.96 : 0.72) + Math.sin(this.time * 2.1) * 0.035;
    // A dim, low-sanity room makes the arm feel heavier and darker.
    lum -= (this.view?.fear ?? 0) * 0.08;
    lum = clamp(lum, 0, 1);
    const level = (lum * 63 + 0.5) | 0;
    const shade = this._spriteShade(tex);
    const shadeOffset = level * tex.palette.length;
    const data = tex.data;
    const x0 = Math.max(0, left);
    const x1 = Math.min(W - 1, left + width - 1);
    const y0 = Math.max(0, top);
    const y1 = Math.min(H - 1, top + height - 1);
    for (let y = y0; y <= y1; y += 1) {
      const ty = Math.min(th - 1, Math.floor(((y - top) * th) / height));
      const row = y * W;
      for (let x = x0; x <= x1; x += 1) {
        const tx = Math.min(tw - 1, Math.floor(((x - left) * tw) / width));
        const index = data[ty * tw + tx];
        if (!index) continue;
        pixels[row + x] = shade[shadeOffset + index];
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Minimap radar (Canvas 2D, same design as before)
  // ---------------------------------------------------------------------------

  _revealAround(x, z) {
    if (!this.map) return;
    const size = this.map.size;
    const cell = worldToCell(x, z, size);
    const radius = this.levelInfo?.lidarReveal ?? 3;
    for (let dz = -radius; dz <= radius; dz += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (dx * dx + dz * dz > radius * radius + 1) continue;
        const cx = cell.x + dx;
        const cz = cell.z + dz;
        if (cx < 0 || cz < 0 || cx >= size || cz >= size) continue;
        this.explored[cz * size + cx] = 1;
      }
    }
  }

  _updateMinimap(dt) {
    this.minimapTimer -= dt;
    if (this.minimapTimer > 0) return;
    this.minimapTimer = 0.09;
    this._drawMinimap();
  }

  _drawMinimap() {
    if (!this.minimapVisible || !this.minimap || !this.minimapCtx || !this.map) return;
    const ctx = this.minimapCtx;
    const size = 192;
    const center = size / 2;
    const radius = 91;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, TAU);
    ctx.clip();
    ctx.fillStyle = 'rgba(9, 12, 10, 0.94)';
    ctx.fillRect(0, 0, size, size);

    const range = 8.7 * CELL;
    const ppm = radius / range;
    const map = this.map;
    const player = this.local;
    ctx.save();
    ctx.translate(center, center);
    ctx.rotate(Math.PI - player.yaw);
    ctx.scale(ppm, ppm);
    ctx.translate(-player.x, -player.z);
    const playerCell = worldToCell(player.x, player.z, map.size);
    const revealRange = 11;
    const theme = this.levelInfo?.theme;
    const floorColor =
      theme === 'pool' ? 'rgba(112, 208, 218, 0.34)' : theme === 'warehouse' ? 'rgba(154, 177, 170, 0.3)' : 'rgba(232, 201, 100, 0.34)';
    const wallColor = theme === 'pool' ? 'rgba(38, 76, 81, 0.85)' : 'rgba(17, 22, 20, 0.9)';
    for (let cz = Math.max(0, playerCell.z - revealRange); cz <= Math.min(map.size - 1, playerCell.z + revealRange); cz += 1) {
      for (let cx = Math.max(0, playerCell.x - revealRange); cx <= Math.min(map.size - 1, playerCell.x + revealRange); cx += 1) {
        if (!this.explored[cz * map.size + cx]) continue;
        if (map.grid[cz][cx] === 1) continue;
        const wx = (cx + 0.5 - map.size / 2) * CELL;
        const wz = (cz + 0.5 - map.size / 2) * CELL;
        ctx.fillStyle = floorColor;
        ctx.fillRect(wx - CELL / 2 + 0.18, wz - CELL / 2 + 0.18, CELL - 0.36, CELL - 0.36);
        ctx.strokeStyle = wallColor;
        ctx.lineWidth = 0.42;
        const leftWall = map.grid[cz][cx - 1] !== 0;
        const rightWall = map.grid[cz][cx + 1] !== 0;
        const topWall = map.grid[cz - 1]?.[cx] !== 0;
        const bottomWall = map.grid[cz + 1]?.[cx] !== 0;
        ctx.beginPath();
        if (leftWall) {
          ctx.moveTo(wx - CELL / 2 + 0.2, wz - CELL / 2 + 0.2);
          ctx.lineTo(wx - CELL / 2 + 0.2, wz + CELL / 2 - 0.2);
        }
        if (rightWall) {
          ctx.moveTo(wx + CELL / 2 - 0.2, wz - CELL / 2 + 0.2);
          ctx.lineTo(wx + CELL / 2 - 0.2, wz + CELL / 2 - 0.2);
        }
        if (topWall) {
          ctx.moveTo(wx - CELL / 2 + 0.2, wz - CELL / 2 + 0.2);
          ctx.lineTo(wx + CELL / 2 - 0.2, wz - CELL / 2 + 0.2);
        }
        if (bottomWall) {
          ctx.moveTo(wx - CELL / 2 + 0.2, wz + CELL / 2 - 0.2);
          ctx.lineTo(wx + CELL / 2 - 0.2, wz + CELL / 2 - 0.2);
        }
        ctx.stroke();
      }
    }
    ctx.restore();

    const toScreen = (worldX, worldZ) => {
      const dx = worldX - player.x;
      const dz = worldZ - player.z;
      const cos = Math.cos(player.yaw);
      const sin = Math.sin(player.yaw);
      return {
        x: center + (-dx * cos + dz * sin) * ppm,
        y: center - (dx * sin + dz * cos) * ppm,
      };
    };
    const clampToRadar = (point, margin = 4) => {
      const dx = point.x - center;
      const dy = point.y - center;
      const d = Math.hypot(dx, dy);
      const max = radius - margin;
      if (d <= max) return { ...point, clamped: false };
      return { x: center + (dx / d) * max, y: center + (dy / d) * max, clamped: true };
    };

    // One-shot slides (L1 / pool) and the arrival cut-in point from the latest
    // transition (wall phase, exit door or a slide) are drawn on the radar.
    for (const [index, slide] of (this.slides ?? []).entries()) {
      const p = clampToRadar(toScreen(slide.x, slide.z), 9);
      ctx.fillStyle = slide.color || '#ffd23f';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#16100d';
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(index + 1), p.x, p.y + 0.3);
    }
    if (this.entryMarker) {
      const p = clampToRadar(toScreen(this.entryMarker.x, this.entryMarker.z), 12);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = '#ffd86b';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-4.5, -4.5, 9, 9);
      ctx.restore();
      ctx.fillStyle = '#ffe7a3';
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('切入点', p.x, p.y - 8);
    }
    if (map.exit) {
      const p = clampToRadar(toScreen(map.exit.x, map.exit.z), 9);
      const open = Boolean(this.objectives.powered);
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 4.2);
      ctx.strokeStyle = open ? `rgba(112, 255, 168, ${0.45 + pulse * 0.45})` : 'rgba(255, 112, 90, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6 + pulse * 3.5, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = open ? '#79ffad' : '#ff806a';
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
      ctx.restore();
    }

    for (const task of this.tasks ?? []) {
      if (task.done) continue;
      const info = TASK_INFO[task.type] ?? {};
      const p = clampToRadar(toScreen(task.x, task.z), 11);
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 5.1 + task.x);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = info.color ?? '#ffd166';
      ctx.fillRect(-3.6, -3.6, 7.2, 7.2);
      ctx.strokeStyle = `rgba(255,255,255,${0.35 + pulse * 0.45})`;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-5.5 - pulse * 2, -5.5 - pulse * 2, 11 + pulse * 4, 11 + pulse * 4);
      ctx.restore();
    }
    for (const item of this.items ?? []) {
      const needed =
        (item.type === 'fuse' && this.objectives.fuses < this.objectives.needFuses) ||
        (item.type === 'keycard' && this.objectives.needKeycard && !this.objectives.hasKeycard);
      if (!needed) continue;
      const p = clampToRadar(toScreen(item.x, item.z), 10);
      ctx.fillStyle = ITEM_INFO[item.type]?.color ?? '#ffd166';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.3, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(8, 10, 8, 0.75)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    for (const remote of this.remoteMeshes.values()) {
      if (!remote.target.alive) continue;
      const p = clampToRadar(toScreen(remote.target.x, remote.target.z), 8);
      ctx.fillStyle = remote.target.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    for (const monster of this.monsterMeshes.values()) {
      if (monster.hidden) continue;
      const d = Math.hypot(monster.target.x - player.x, monster.target.z - player.z);
      if (monster.mode !== 'chase' && d > 8.5) continue;
      const p = toScreen(monster.target.x, monster.target.z);
      if (Math.hypot(p.x - center, p.y - center) > radius - 5) continue;
      ctx.fillStyle = monster.mode === 'chase' ? '#ff5a43' : 'rgba(255, 100, 80, 0.62)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, monster.mode === 'chase' ? 4.2 : 3, 0, TAU);
      ctx.fill();
    }

    if (this.devCollision) {
      // Canvas fallback: the in-world collision boxes are WebGL-only, so the
      // radar carries the same developer information for portals/entities.
      for (const portal of map.portals ?? []) {
        ctx.strokeStyle = '#ffd24a';
        ctx.fillStyle = 'rgba(255, 210, 74, 0.2)';
        ctx.lineWidth = 1.3;
        if (portal.trigger) {
          const corners = [
            [portal.trigger.x0, portal.trigger.z0],
            [portal.trigger.x1, portal.trigger.z0],
            [portal.trigger.x1, portal.trigger.z1],
            [portal.trigger.x0, portal.trigger.z1],
          ];
          ctx.beginPath();
          corners.forEach(([x, z], index) => {
            const p = toScreen(x, z);
            if (index === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          const center = portalCenter(portal);
          const p = clampToRadar(toScreen(center.x, center.z), 7);
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(2.6, portal.radius * ppm), 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
      }
      for (const remote of this.remoteMeshes.values()) {
        if (!remote.target.alive) continue;
        const p = clampToRadar(toScreen(remote.target.x, remote.target.z), 7);
        ctx.strokeStyle = '#b4ff7e';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2.8, PLAYER.RADIUS * ppm), 0, TAU);
        ctx.stroke();
      }
      for (const monster of this.monsterMeshes.values()) {
        if (monster.hidden) continue;
        const p = clampToRadar(toScreen(monster.target.x, monster.target.z), 7);
        ctx.strokeStyle = '#ff6957';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, TAU);
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.translate(center, center);
    ctx.fillStyle = '#f8e7ad';
    ctx.strokeStyle = 'rgba(10, 12, 10, 0.9)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.4, 7);
    ctx.lineTo(0, 3.6);
    ctx.lineTo(-6.4, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    ctx.strokeStyle = 'rgba(233, 219, 166, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(center, center, radius + 0.5, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(233, 219, 166, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(center, center, radius - 6, 0, TAU);
    ctx.stroke();
  }
}
