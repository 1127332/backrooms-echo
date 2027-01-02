// Original, fully procedural first-person kill-cam drawings. The scenes are
// inspired by the silhouette and timing notes of the Backrooms entity
// compilation, but every shape, colour and sound here is generated in code.

const TAU = Math.PI * 2;

export const KILL_CAM_TYPES = [
  'hound',
  'smiler',
  'skinstealer',
  'partygoer',
  'faceling',
  'bacteria',
  'clump',
  'watcher',
  'scratcher',
  'deathmoth',
  'wretch',
];

const TYPE_ALIASES = {
  slide: 'clump',
  // v1.21 entities reuse the closest hand-drawn kill-cam until they get their
  // own dedicated scenes; the alias still plays their unique audio cue.
  bone_thief: 'scratcher',
  party_host: 'partygoer',
  killjoy: 'faceling',
  kitty: 'watcher',
  jester: 'partygoer',
  window: 'watcher',
};

const PALETTES = {
  hound: ['#24170e', '#0a0705'],
  smiler: ['#0a0a0d', '#000000'],
  skinstealer: ['#24211f', '#070606'],
  partygoer: ['#431128', '#0d0508'],
  faceling: ['#1e2225', '#050607'],
  bacteria: ['#172426', '#030606'],
  clump: ['#3a1418', '#080304'],
  watcher: ['#777b80', '#1b1e22'],
  scratcher: ['#2b2a1a', '#080806'],
  deathmoth: ['#3a2818', '#080504'],
  wretch: ['#171e22', '#020304'],
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const easeOut = (value) => 1 - (1 - clamp(value, 0, 1)) ** 3;
const smooth = (value) => {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
};

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function oval(ctx, x, y, rx, ry, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.001, Math.abs(rx)), Math.max(0.001, Math.abs(ry)), rotation, 0, TAU);
}

function paint(ctx, x, y, rx, ry, rotation, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  oval(ctx, x, y, rx, ry, rotation);
  ctx.fill();
  ctx.restore();
}

function glow(ctx, x, y, radius, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function glowEye(ctx, x, y, rx, ry, rotation, color = '#fff4d8', halo = '#ffd27a') {
  glow(ctx, x, y, Math.max(rx, ry) * 3.4, halo, 0.3);
  paint(ctx, x, y, rx, ry, rotation, color);
  paint(ctx, x - rx * 0.1, y - ry * 0.15, rx * 0.42, ry * 0.45, rotation, 'rgba(255,255,255,.7)');
}

function teethRow(ctx, x0, x1, y, count, height, direction, color, curve = 0) {
  ctx.save();
  ctx.fillStyle = color;
  const span = x1 - x0;
  for (let i = 0; i < count; i += 1) {
    const t = count > 1 ? i / (count - 1) - 0.5 : 0;
    const x = x0 + (span * i) / Math.max(1, count - 1);
    const baseY = y + curve * t * t;
    const h = height * (0.72 + 0.3 * Math.abs(Math.sin(i * 1.93 + 0.4)));
    const half = (span / count) * 0.43;
    ctx.beginPath();
    ctx.moveTo(x - half, baseY);
    ctx.lineTo(x + half, baseY);
    ctx.lineTo(x + (i % 2 ? 0.012 : -0.012), baseY + direction * h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function strokePath(ctx, points, width, color, alpha = 1, closed = false) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  if (closed) ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function curvedStroke(ctx, from, control, to, width, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.quadraticCurveTo(control[0], control[1], to[0], to[1]);
  ctx.stroke();
  ctx.restore();
}

export class KillCam {
  constructor(canvas) {
    this.canvas = canvas ?? null;
    this.ctx = this.canvas?.getContext?.('2d', { alpha: false }) ?? null;
    this.active = false;
    this.raf = 0;
    this.type = 'hound';
    this.start = 0;
    this.duration = 1850;
    this.w = 1;
    this.h = 1;
    this.dpr = 1;
    this.splats = [];
    this.stars = [];
    this.reduced = false;
    this.boundFrame = this._frame.bind(this);
    try {
      this.reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    } catch {
      this.reduced = false;
    }
    this.onResize = () => {
      if (this.active) this.resize();
    };
    window.addEventListener('resize', this.onResize);
  }

  resize() {
    if (!this.canvas || !this.ctx) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    this.w = Math.max(1, window.innerWidth);
    this.h = Math.max(1, window.innerHeight);
    this.canvas.width = Math.max(1, Math.floor(this.w * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(this.h * this.dpr));
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  play(type = 'hound', duration = 1850) {
    if (!this.canvas || !this.ctx) return;
    this.stop();
    const raw = String(type || 'hound');
    const mapped = TYPE_ALIASES[raw] ?? raw;
    this.type = KILL_CAM_TYPES.includes(mapped) ? mapped : 'hound';
    this.duration = Math.max(700, Number(duration) || 1850);
    this.start = performance.now();
    const seed = [...this.type].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const rng = makeRng(seed);
    this.splats = Array.from({ length: 22 }, (_, index) => {
      const angle = rng() * TAU;
      const distance = 0.31 + rng() * 0.34;
      return {
        x: Math.cos(angle) * distance * 1.15,
        y: Math.sin(angle) * distance * 0.74,
        r: 0.012 + rng() * 0.055,
        stretch: 0.55 + rng() * 2.2,
        angle: angle + (rng() - 0.5) * 0.7,
        alpha: 0.42 + rng() * 0.45,
        delay: 0.42 + rng() * 0.22,
        index,
      };
    });
    this.stars = Array.from({ length: 72 }, () => ({
      x: rng(),
      y: rng(),
      s: 0.8 + rng() * 2.4,
      a: 0.25 + rng() * 0.75,
      phase: rng() * TAU,
    }));
    this.active = true;
    this.resize();
    this.canvas.classList.add('is-active');
    this.canvas.setAttribute('aria-hidden', 'false');
    this.raf = window.requestAnimationFrame(this.boundFrame);
  }

  stop() {
    if (this.raf) window.cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.active = false;
    this.canvas?.classList.remove('is-active');
    this.canvas?.setAttribute('aria-hidden', 'true');
    if (this.ctx && this.canvas) {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  _frame(now) {
    if (!this.active) return;
    const progress = clamp((now - this.start) / this.duration, 0, 1);
    this._draw(progress);
    if (progress >= 1) {
      this.stop();
      return;
    }
    this.raf = window.requestAnimationFrame(this.boundFrame);
  }

  _draw(p) {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const S = Math.min(w, h);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    this._backdrop(ctx, p);

    const grow = clamp((p - 0.04) / 0.62, 0, 1);
    const eased = smooth(grow);
    const radius = S * (0.33 + eased * 1.02 + Math.max(0, p - 0.72) * 0.35);
    const motion = this.reduced ? 0.22 : 1;
    const shake = S * 0.013 * motion * Math.min(1, p * 4) * (1 - Math.max(0, p - 0.72) * 1.8);
    const sx = Math.sin(p * 117) * shake;
    const sy = Math.cos(p * 83) * shake;
    ctx.save();
    ctx.translate(w / 2 + sx, h / 2 + sy);
    ctx.rotate(Math.sin(p * 5.3) * 0.022 * motion);
    ctx.scale(radius, radius);
    this._creature(ctx, p);
    ctx.restore();

    this._overlay(ctx, p);
  }

  _backdrop(ctx, p) {
    const { w, h, type } = this;
    const palette = PALETTES[type] ?? PALETTES.hound;
    if (type === 'watcher') {
      const wall = ctx.createLinearGradient(0, 0, 0, h);
      wall.addColorStop(0, '#747a80');
      wall.addColorStop(0.55, '#a3a7a9');
      wall.addColorStop(1, '#484d52');
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, w, h);
      const light = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.42, w * 0.62);
      light.addColorStop(0, 'rgba(255,248,232,.42)');
      light.addColorStop(1, 'rgba(20,24,30,0)');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, w, h);
      // Window and mullions framing the watcher.
      ctx.fillStyle = '#0a0c10';
      ctx.fillRect(w * 0.27, h * 0.12, w * 0.46, h * 0.64);
      ctx.strokeStyle = '#c9ccc9';
      ctx.lineWidth = Math.max(3, w * 0.007);
      ctx.strokeRect(w * 0.27, h * 0.12, w * 0.46, h * 0.64);
      ctx.fillStyle = '#c9ccc9';
      ctx.fillRect(w * 0.498, h * 0.12, w * 0.008, h * 0.64);
      ctx.fillRect(w * 0.27, h * 0.44, w * 0.46, h * 0.012);
      ctx.fillStyle = '#3a3d40';
      ctx.fillRect(w * 0.22, h * 0.76, w * 0.56, h * 0.035);
      return;
    }
    const base = ctx.createRadialGradient(w * 0.5, h * 0.47, 0, w * 0.5, h * 0.47, Math.max(w, h) * 0.72);
    base.addColorStop(0, palette[0]);
    base.addColorStop(0.58, palette[1]);
    base.addColorStop(1, '#000');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    if (type === 'wretch') {
      for (const star of this.stars) {
        const twinkle = 0.45 + 0.55 * Math.sin(p * 12 + star.phase);
        ctx.fillStyle = `rgba(94,225,214,${(star.a * twinkle * 0.85).toFixed(3)})`;
        ctx.fillRect(star.x * w, star.y * h, star.s, star.s);
      }
    } else if (type === 'smiler') {
      for (let line = 0; line < 8; line += 1) {
        const y = (Math.sin(line * 8.3 + p * 19) * 0.5 + 0.5) * h;
        ctx.fillStyle = `rgba(255,255,255,${0.015 + 0.035 * Math.abs(Math.sin(line * 2.1 + p * 27))})`;
        ctx.fillRect(0, y, w, 1 + (line % 2));
      }
    } else if (type === 'deathmoth') {
      const warm = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, w * 0.52);
      warm.addColorStop(0, 'rgba(255,196,112,.22)');
      warm.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = warm;
      ctx.fillRect(0, 0, w, h);
    }
  }

  _creature(ctx, p) {
    switch (this.type) {
      case 'smiler': this._smiler(ctx, p); break;
      case 'skinstealer': this._skinstealer(ctx, p); break;
      case 'partygoer': this._partygoer(ctx, p); break;
      case 'faceling': this._faceling(ctx, p); break;
      case 'bacteria': this._bacteria(ctx, p); break;
      case 'clump': this._clump(ctx, p); break;
      case 'watcher': this._watcher(ctx, p); break;
      case 'scratcher': this._scratcher(ctx, p); break;
      case 'deathmoth': this._deathmoth(ctx, p); break;
      case 'wretch': this._wretch(ctx, p); break;
      default: this._hound(ctx, p); break;
    }
  }

  _hound(ctx, p) {
    const open = 0.1 + easeOut(p / 0.55) * 0.4;
    paint(ctx, 0, 0.82, 0.82, 0.58, 0, '#0b0807');
    paint(ctx, 0, 0.4, 0.5, 0.4, 0, '#1b140f');
    // Shaggy fur silhouette.
    ctx.fillStyle = '#0b0806';
    for (let i = 0; i < 28; i += 1) {
      const a = (i / 28) * TAU;
      const r = 0.58 + 0.12 * Math.sin(i * 2.7);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.13) * 0.42, -0.08 + Math.sin(a - 0.13) * 0.47);
      ctx.lineTo(Math.cos(a) * (r * 1.05), -0.08 + Math.sin(a) * (r * 0.96));
      ctx.lineTo(Math.cos(a + 0.13) * 0.42, -0.08 + Math.sin(a + 0.13) * 0.47);
      ctx.closePath();
      ctx.fill();
    }
    // Ears.
    for (const sx of [-1, 1]) {
      ctx.fillStyle = '#1a120d';
      ctx.beginPath();
      ctx.moveTo(sx * 0.24, -0.38);
      ctx.lineTo(sx * 0.43, -0.92);
      ctx.lineTo(sx * 0.08, -0.55);
      ctx.closePath();
      ctx.fill();
      paint(ctx, sx * 0.24, -0.57, 0.09, 0.23, sx * 0.2, '#3a2419');
    }
    paint(ctx, 0, -0.1, 0.39, 0.43, 0, '#2a2018');
    paint(ctx, 0, 0.02, 0.31, 0.33, 0, '#140e0b');
    for (const sx of [-1, 1]) {
      glowEye(ctx, sx * 0.18, -0.16, 0.115, 0.045, sx * 0.23, '#f8ffe9', '#ffd17a');
      paint(ctx, sx * 0.18, -0.16, 0.022, 0.043, sx * 0.12, '#1d0a05');
    }
    paint(ctx, 0, -0.045, 0.095, 0.063, 0, '#050505');
    paint(ctx, 0, 0.15 + open * 0.08, 0.33, 0.15 + open * 0.12, 0, '#1d0608');
    teethRow(ctx, -0.25, 0.25, 0.055, 10, 0.13 + open * 0.11, 1, '#fff0d1');
    for (const sx of [-1, 1]) {
      ctx.fillStyle = '#fff0d1';
      ctx.beginPath();
      ctx.moveTo(sx * 0.26, 0.05);
      ctx.lineTo(sx * 0.3, 0.05);
      ctx.lineTo(sx * 0.265, 0.31 + open * 0.1);
      ctx.closePath();
      ctx.fill();
    }
    paint(ctx, 0, 0.34 + open, 0.29, 0.11 + open * 0.22, 0, '#211711');
    teethRow(ctx, -0.2, 0.2, 0.354 + open, 9, 0.1 + open * 0.2, -1, '#fff0d1');
    curvedStroke(ctx, [-0.23, 0.18], [-0.12, 0.3], [-0.2, 0.5 + open], 0.018, 'rgba(235,213,175,.5)');
    curvedStroke(ctx, [0.21, 0.19], [0.15, 0.31], [0.18, 0.52 + open], 0.013, 'rgba(235,213,175,.4)');
  }

  _smiler(ctx, p) {
    const grow = clamp(p / 0.58, 0, 1);
    glow(ctx, 0, -0.08, 0.9, 'rgba(255,246,219,.14)', 1);
    const eyeW = 0.12 + grow * 0.032;
    for (const sx of [-1, 1]) {
      glowEye(ctx, sx * 0.21, -0.2, eyeW, 0.043, sx * -0.25, '#fffbe8', '#fff1b0');
      paint(ctx, sx * 0.21, -0.2, 0.024, 0.03, 0, '#1a0a0b', 0.5);
    }
    // Seamlessly cut white grin, with a dark red gap that opens as it lunges.
    const half = 0.5;
    const top = [];
    const bottom = [];
    const open = 0.07 + easeOut(p) * 0.25;
    for (let i = 0; i <= 26; i += 1) {
      const t = i / 26;
      const x = -half + half * 2 * t;
      const u = (x / half) ** 2;
      const y = -0.02 + 0.24 * (1 - u);
      top.push([x, y]);
      bottom.push([x, y + 0.012 + open * (1 - u) ** 0.7]);
    }
    ctx.save();
    ctx.fillStyle = '#150406';
    ctx.beginPath();
    top.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    bottom.slice().reverse().forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 21; i += 1) {
      const t = i / 20;
      const x = -half + half * 2 * t;
      const u = (x / half) ** 2;
      const y = -0.02 + 0.24 * (1 - u);
      const h = (0.045 + ((i * 7) % 4) * 0.01 + (i === 2 || i === 18 ? 0.055 : 0));
      const w = 0.021;
      ctx.fillStyle = '#fffdf0';
      ctx.beginPath();
      ctx.moveTo(x - w, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
      const yb = y + 0.012 + open * (1 - u) ** 0.7;
      const hb = 0.035 + ((i * 5) % 3) * 0.012;
      ctx.beginPath();
      ctx.moveTo(x - w, yb);
      ctx.lineTo(x + w, yb);
      ctx.lineTo(x, yb - hb);
      ctx.closePath();
      ctx.fill();
    }
    // Hooked corner teeth.
    for (const sx of [-1, 1]) {
      ctx.fillStyle = '#fffdf0';
      ctx.beginPath();
      ctx.moveTo(sx * 0.49, -0.02);
      ctx.lineTo(sx * 0.45, -0.05);
      ctx.lineTo(sx * 0.455, 0.21);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    if (p > 0.58) {
      for (let i = 0; i < 4; i += 1) {
        ctx.fillStyle = i % 2 ? 'rgba(255,80,80,.16)' : 'rgba(120,220,255,.12)';
        ctx.fillRect(-0.8, -0.34 + i * 0.17 + Math.sin(p * 31 + i) * 0.02, 1.6, 0.013);
      }
    }
  }

  _skinstealer(ctx, p) {
    const gap = 0.025 + easeOut(p / 0.6) * 0.11;
    paint(ctx, 0, 0.68, 0.72, 0.5, 0, '#26272b');
    paint(ctx, 0, 0.48, 0.4, 0.56, 0, '#a79b90');
    paint(ctx, 0, -0.12, 0.35, 0.46, 0, '#b9ada1');
    paint(ctx, -0.09, -0.18, 0.2, 0.3, -0.2, 'rgba(255,255,255,.06)');
    for (const sx of [-1, 1]) {
      paint(ctx, sx * 0.17, -0.19, 0.055, 0.03, sx * 0.18, '#332924');
      paint(ctx, sx * 0.038, -0.045, 0.012, 0.02, 0, '#4a3c33');
      // Long skin flaps peeling either side of the split.
      ctx.fillStyle = '#c8bbae';
      ctx.beginPath();
      ctx.moveTo(sx * gap * 0.15, -0.57);
      ctx.quadraticCurveTo(sx * (gap + 0.12), -0.25, sx * (gap + 0.1), 0.05);
      ctx.quadraticCurveTo(sx * (gap + 0.08), 0.48, sx * gap * 0.3, 0.85);
      ctx.lineTo(sx * gap * 0.08, 0.82);
      ctx.quadraticCurveTo(sx * (gap * 0.3), 0.3, sx * gap * 0.1, -0.56);
      ctx.closePath();
      ctx.fill();
    }
    // The splitting vertical maw.
    ctx.fillStyle = '#23080b';
    ctx.beginPath();
    ctx.moveTo(0, -0.58);
    ctx.quadraticCurveTo(gap * 2.4, -0.25, gap * 1.9, 0.1);
    ctx.lineTo(gap * 1.2, 0.86);
    ctx.lineTo(-gap * 1.2, 0.86);
    ctx.lineTo(-gap * 1.9, 0.1);
    ctx.quadraticCurveTo(-gap * 2.4, -0.25, 0, -0.58);
    ctx.closePath();
    ctx.fill();
    paint(ctx, 0, 0.23, gap * 0.38, 0.48, 0, '#5b1a22');
    for (let i = 0; i < 18; i += 1) {
      const y = -0.48 + i * 0.075;
      const w = gap * (0.55 + 0.85 * Math.min(1, (y + 0.56) / 0.5));
      for (const sx of [-1, 1]) {
        ctx.fillStyle = '#fff2d7';
        ctx.beginPath();
        ctx.moveTo(sx * (w + 0.018), y - 0.022);
        ctx.lineTo(sx * (w + 0.018), y + 0.022);
        ctx.lineTo(sx * (w - 0.03), y + (sx > 0 ? -0.012 : 0.012));
        ctx.closePath();
        ctx.fill();
      }
    }
    // Grabbing hands, one at each lower corner.
    for (const sx of [-1, 1]) {
      curvedStroke(ctx, [sx * 0.9, 0.72], [sx * 0.66, 0.28], [sx * 0.37, 0.36], 0.1, '#a79b90');
      for (let i = 0; i < 4; i += 1) {
        curvedStroke(ctx, [sx * (0.42 - i * 0.015), 0.36 + i * 0.03], [sx * (0.28 - i * 0.036), 0.33], [sx * (0.17 - i * 0.04), 0.4 + i * 0.016], 0.03, '#c9bbac');
      }
    }
  }

  _partygoer(ctx, p) {
    const grow = clamp(p / 0.6, 0, 1);
    // Balloons.
    paint(ctx, -0.66, -0.25 + Math.sin(p * 6) * 0.03, 0.19, 0.25, -0.2, '#d93b72');
    paint(ctx, -0.71, -0.34, 0.055, 0.07, 0, 'rgba(255,255,255,.25)');
    paint(ctx, 0.68, -0.1 + Math.sin(p * 5.2 + 1) * 0.03, 0.18, 0.24, 0.22, '#39b9c9');
    curvedStroke(ctx, [-0.65, -0.05], [-0.72, 0.35], [-0.48, 0.7], 0.008, 'rgba(220,215,200,.6)');
    curvedStroke(ctx, [0.67, 0.12], [0.74, 0.4], [0.54, 0.72], 0.008, 'rgba(220,215,200,.55)');
    // Reaching shoulders and arms.
    paint(ctx, 0, 0.76, 0.58, 0.34, 0, '#a98e24');
    curvedStroke(ctx, [-0.55, 0.7], [-0.38, 0.25], [-0.26, 0.5], 0.13, '#ffd53f');
    curvedStroke(ctx, [0.55, 0.7], [0.4, 0.24], [0.27, 0.5], 0.13, '#ffd53f');
    // Yellow face.
    paint(ctx, 0, -0.06, 0.34, 0.42, 0, '#ffd540');
    paint(ctx, -0.1, -0.18, 0.19, 0.24, -0.2, 'rgba(255,246,190,.38)');
    // Eyes: small, still, delighted.
    for (const sx of [-1, 1]) {
      paint(ctx, sx * 0.13, -0.15, 0.042, 0.064, 0, '#160d0a');
      paint(ctx, sx * 0.13, -0.15, 0.017, 0.032, 0, '#ffe6a5');
      paint(ctx, sx * 0.115, -0.18, 0.009, 0.012, 0, '#fffdf0');
    }
    // Wide carved grin.
    const smileOpen = 0.07 + easeOut(p) * 0.07;
    ctx.fillStyle = '#1b0c0a';
    ctx.beginPath();
    ctx.moveTo(-0.29, 0.02);
    ctx.quadraticCurveTo(0, 0.2 + smileOpen, 0.29, 0.02);
    ctx.quadraticCurveTo(0, 0.28 + smileOpen * 2, -0.29, 0.02);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 8; i += 1) {
      const x = -0.2 + i * 0.057;
      const y = 0.07 + 0.11 * (1 - Math.abs(x / 0.26) ** 1.4);
      paint(ctx, x, y, 0.018, 0.032, 0, '#fff8de');
      paint(ctx, x, y + smileOpen * 1.1, 0.016, 0.028, 0, '#fff8de');
    }
    // Party hat.
    ctx.fillStyle = '#ff6fa8';
    ctx.beginPath();
    ctx.moveTo(-0.13, -0.44);
    ctx.lineTo(0.04, -0.83);
    ctx.lineTo(0.2, -0.43);
    ctx.closePath();
    ctx.fill();
    paint(ctx, -0.08, -0.53, 0.02, 0.1, -0.42, '#ffe9f4');
    paint(ctx, 0.08, -0.55, 0.02, 0.1, 0.36, '#7ce6e0');
    ctx.fillStyle = '#7ce6e0';
    ctx.fillRect(-0.14, -0.5, 0.34, 0.035);
    paint(ctx, 0.04, -0.87, 0.045, 0.045, 0, '#ffe36b');
    // Confetti.
    for (let i = 0; i < 20; i += 1) {
      const a = i * 2.17 + p * 1.3;
      const r = 0.48 + ((i * 7) % 5) * 0.07;
      const colors = ['#ff79b0', '#7ce6e0', '#ffe36b', '#c592ff', '#9df58a'];
      ctx.save();
      ctx.translate(Math.cos(a) * r, Math.sin(a) * r * 0.7 + 0.1);
      ctx.rotate(a * 2 + p * 4);
      ctx.fillStyle = colors[i % colors.length];
      ctx.globalAlpha = 0.45 + 0.35 * grow;
      ctx.fillRect(-0.02, -0.012, 0.04, 0.024);
      ctx.restore();
    }
  }

  _faceling(ctx, p) {
    paint(ctx, 0, 0.78, 0.76, 0.47, 0, '#252b31');
    paint(ctx, 0, 0.57, 0.3, 0.38, 0, '#d5d0c7');
    ctx.fillStyle = '#1b2127';
    ctx.beginPath();
    ctx.moveTo(-0.22, 0.38);
    ctx.lineTo(0, 0.7);
    ctx.lineTo(0.22, 0.38);
    ctx.lineTo(0.08, 0.38);
    ctx.lineTo(0, 0.56);
    ctx.lineTo(-0.08, 0.38);
    ctx.closePath();
    ctx.fill();
    // Smooth, featureless head.
    paint(ctx, 0, -0.13, 0.3, 0.4, 0, '#d9c9b7');
    paint(ctx, -0.07, -0.2, 0.18, 0.24, -0.15, 'rgba(255,255,255,.14)');
    paint(ctx, 0.11, 0.05, 0.12, 0.18, 0.2, 'rgba(0,0,0,.08)');
    const mouth = smooth((p - 0.5) / 0.28);
    if (mouth > 0) {
      paint(ctx, 0, 0.02, 0.014 + 0.085 * mouth, 0.01 + 0.15 * mouth, 0, '#0e0707', 0.92);
      paint(ctx, 0, 0.07, 0.008 + 0.055 * mouth, 0.006 + 0.09 * mouth, 0, '#3d0c10', 0.9);
    }
    // Pale fingers slowly rising from the bottom edge.
    const fingers = smooth((p - 0.56) / 0.25);
    if (fingers > 0) {
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 4; i += 1) {
          const x = sx * (0.52 + i * 0.035);
          curvedStroke(ctx, [x + sx * 0.2, 1.0], [x, 0.66 - fingers * 0.1], [x - sx * 0.05, 0.5 - fingers * 0.2 - i * 0.026], 0.035, '#d4c3b0', 0.82 * fingers);
        }
      }
    }
  }

  _bacteria(ctx, p) {
    const pulse = Math.sin(p * 15) * 0.5 + 0.5;
    // Wire tendrils sweeping out from both shoulders.
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 9; i += 1) {
        const phase = i * 1.37 + p * 8;
        const startX = sx * (0.2 + (i % 3) * 0.04);
        const startY = 0.32 + (i - 4) * 0.07;
        const endX = sx * (0.72 + 0.55 * Math.abs(Math.sin(phase))) + sx * (i % 3) * 0.09;
        const endY = -0.4 + i * 0.11 + Math.sin(phase * 0.7) * 0.25;
        curvedStroke(ctx, [startX, startY], [sx * 0.55, startY + Math.sin(phase) * 0.35], [endX, endY], 0.022, i % 2 ? '#708083' : '#334449', 0.92);
        paint(ctx, endX, endY, 0.032, 0.032, 0, '#8fa1a1');
        paint(ctx, endX, endY, 0.014, 0.014, 0, '#ff5e3f', 0.8);
      }
    }
    // Metal-grey body, seams and chest maw.
    paint(ctx, 0, 0.62, 0.52, 0.54, 0, '#3c4b4e');
    paint(ctx, 0, 0.45, 0.34, 0.46, 0, '#768588');
    paint(ctx, -0.07, 0.35, 0.17, 0.35, 0, 'rgba(255,255,255,.1)');
    paint(ctx, 0, -0.2, 0.27, 0.3, 0, '#889796');
    paint(ctx, 0, -0.12, 0.22, 0.22, 0, '#58696c');
    for (let i = 0; i < 4; i += 1) {
      curvedStroke(ctx, [-0.26, -0.34 + i * 0.1], [0, -0.43 + i * 0.1], [0.26, -0.34 + i * 0.1], 0.012, 'rgba(18,28,30,.6)');
    }
    // Two burning pinpoints for eyes.
    for (const sx of [-1, 1]) {
      glow(ctx, sx * 0.11, -0.18, 0.15, 'rgba(255,74,42,.65)', 0.8 + pulse * 0.2);
      paint(ctx, sx * 0.11, -0.18, 0.034, 0.038, 0, '#ff6a49');
      paint(ctx, sx * 0.11, -0.188, 0.014, 0.016, 0, '#fff0cf');
    }
    paint(ctx, 0, 0.24, 0.16, 0.28, 0, '#0d1416');
    teethRow(ctx, -0.12, 0.12, 0.03, 7, 0.11, 1, '#eaf3df');
    teethRow(ctx, -0.1, 0.1, 0.44, 7, 0.11, -1, '#eaf3df');
    paint(ctx, 0, 0.18, 0.02, 0.13, 0, 'rgba(255,86,61,.4)');
  }

  _clump(ctx, p) {
    const breath = Math.sin(p * 13) * 0.5 + 0.5;
    paint(ctx, 0, 0.16 + breath * 0.04, 0.76, 0.66 + breath * 0.04, 0, '#5d333a');
    paint(ctx, -0.42, 0.0, 0.36, 0.35, 0.2, '#7d4b50');
    paint(ctx, 0.43, 0.11, 0.38, 0.34, -0.3, '#704047');
    paint(ctx, 0.05, -0.35, 0.4, 0.3, 0, '#4b2830');
    paint(ctx, -0.2, 0.3, 0.3, 0.32, 0, '#8b565a');
    // Mismatched limbs clawing inward from the corners.
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1]]) {
      curvedStroke(ctx, [sx * 0.95, sy * 0.85], [sx * 0.55, sy * 0.2], [sx * 0.32 + Math.sin(p * 9 + sx) * 0.05, sy * 0.22], 0.085, '#5a3038');
      for (let i = 0; i < 4; i += 1) {
        curvedStroke(ctx, [sx * 0.33, sy * 0.22], [sx * 0.2, sy * 0.08], [sx * (0.16 - i * 0.035), sy * (0.05 + i * 0.04)], 0.026, '#c9b9a2');
      }
    }
    // Little skulls fused into the flesh.
    for (const [x, y, s] of [[-0.34, -0.3, 0.13], [0.34, -0.25, 0.11], [0.03, -0.5, 0.12]]) {
      paint(ctx, x, y, s, s * 1.08, 0, '#c5bca7');
      paint(ctx, x - s * 0.4, y - s * 0.05, s * 0.23, s * 0.27, 0, '#1a0f0e');
      paint(ctx, x + s * 0.4, y - s * 0.05, s * 0.23, s * 0.27, 0, '#1a0f0e');
      paint(ctx, x, y + s * 0.38, s * 0.14, s * 0.1, 0, '#1a0f0e');
    }
    // Main maw.
    paint(ctx, 0, 0.12, 0.38, 0.3 + breath * 0.03, 0, '#200709');
    paint(ctx, 0, 0.17, 0.3, 0.15, 0, '#5e1b24');
    teethRow(ctx, -0.33, 0.33, -0.11, 11, 0.17, 1, '#fff1d2');
    teethRow(ctx, -0.27, 0.27, 0.37, 10, 0.16, -1, '#fff1d2');
    // Many little eyes in the meat.
    for (const [x, y, r, col] of [[-0.45, 0.18, 0.055, '#ffe5a0'], [0.47, 0.1, 0.045, '#ffcf7a'], [-0.12, -0.28, 0.032, '#fff0c8'], [0.52, -0.28, 0.04, '#ffd68b']]) {
      glowEye(ctx, x, y, r, r * 0.7, 0, col, '#ff9d62');
      paint(ctx, x, y, r * 0.25, r * 0.5, 0, '#40140e');
    }
  }

  _watcher(ctx, p) {
    const lunge = easeOut(clamp(p / 0.7, 0, 1));
    glow(ctx, 0, -0.12, 0.65, 'rgba(255,38,24,.18)', 1);
    // Long black silhouette spilling out of the window.
    paint(ctx, 0, 0.78, 0.66 + lunge * 0.15, 0.6, 0, '#070a0f');
    paint(ctx, 0, 0.2, 0.4 + lunge * 0.08, 0.55, 0, '#04060a');
    ctx.fillStyle = '#080c12';
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i - 4.5) * 0.19;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.08) * 0.22, -0.2 + Math.sin(a - 0.08) * 0.22);
      ctx.lineTo(Math.cos(a) * (0.52 + (i % 3) * 0.08), -0.2 + Math.sin(a) * (0.62 + (i % 2) * 0.09));
      ctx.lineTo(Math.cos(a + 0.08) * 0.22, -0.2 + Math.sin(a + 0.08) * 0.22);
      ctx.closePath();
      ctx.fill();
    }
    // Head.
    paint(ctx, 0, -0.22, 0.22 + lunge * 0.04, 0.3, 0, '#05080c');
    paint(ctx, 0, -0.02, 0.16, 0.18, 0, '#0a1118');
    // Huge red eyes with hot cores.
    for (const sx of [-1, 1]) {
      glow(ctx, sx * 0.09, -0.2, 0.19, 'rgba(255,42,24,.7)', 0.9 + 0.1 * Math.sin(p * 27));
      paint(ctx, sx * 0.09, -0.2, 0.07, 0.085, sx * -0.08, '#ff3a24');
      paint(ctx, sx * 0.09, -0.2, 0.036, 0.05, 0, '#ffd0a8');
      paint(ctx, sx * 0.09, -0.2, 0.014, 0.036, 0, '#24100d');
    }
    // Slit jaw.
    const jaw = 0.02 + lunge * 0.07;
    paint(ctx, 0, -0.02, 0.07, jaw, 0, '#180609');
    for (let i = 0; i < 7; i += 1) {
      const y = -0.08 + i * 0.028;
      ctx.fillStyle = '#dfd2bc';
      ctx.beginPath();
      ctx.moveTo(-0.06, y);
      ctx.lineTo(-0.06, y + 0.018);
      ctx.lineTo(-0.018, y + 0.009);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0.06, y);
      ctx.lineTo(0.06, y + 0.018);
      ctx.lineTo(0.018, y + 0.009);
      ctx.closePath();
      ctx.fill();
    }
    // Pale hands gripping the window frame from below.
    for (const sx of [-1, 1]) {
      curvedStroke(ctx, [sx * 0.58, 0.75], [sx * 0.4, 0.5], [sx * 0.3, 0.4], 0.075, '#c7c3b8');
      for (let i = 0; i < 4; i += 1) {
        curvedStroke(ctx, [sx * 0.31, 0.4], [sx * 0.2, 0.32], [sx * (0.22 - i * 0.03), 0.22 + i * 0.015], 0.025, '#d5d0c4');
      }
    }
    // Glass cracks spreading from the window.
    if (p > 0.35) {
      const crack = smooth((p - 0.35) / 0.25);
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * TAU + 0.3;
        const inner = 0.18;
        const outer = 0.45 + crack * 0.55 + (i % 3) * 0.08;
        ctx.strokeStyle = `rgba(226,238,241,${0.22 + crack * 0.4})`;
        ctx.lineWidth = 0.007;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a + 0.04) * outer * 0.6, Math.sin(a + 0.04) * outer * 0.55);
        ctx.lineTo(Math.cos(a - 0.03) * outer, Math.sin(a - 0.03) * outer * 0.8);
        ctx.stroke();
      }
    }
  }

  _scratcher(ctx, p) {
    const step = p * 36;
    ctx.save();
    // Eight long jointed legs, twitching as they close in.
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i += 1) {
        const spread = 0.42 + i * 0.19;
        const hipY = -0.06 + i * 0.11;
        const kneeX = sx * (0.4 + i * 0.17);
        const kneeY = -0.35 + i * 0.23;
        const footX = sx * (0.95 + i * 0.16 + 0.05 * Math.sin(step + i));
        const footY = -0.62 + i * 0.34 + 0.05 * Math.cos(step * 0.8 + i);
        strokePath(ctx, [[sx * 0.16, hipY], [kneeX, kneeY], [footX, footY]], 0.048, '#1b1410');
        paint(ctx, kneeX, kneeY, 0.07, 0.065, 0, '#3b2c21');
        paint(ctx, footX, footY, 0.03, 0.06, sx * 0.4, '#b8a783');
        paint(ctx, sx * 0.16, hipY, 0.07, spread * 0.25, 0, '#45372c');
      }
    }
    // Raised forelimbs.
    for (const sx of [-1, 1]) {
      curvedStroke(ctx, [sx * 0.2, 0.1], [sx * 0.7, -0.25], [sx * 0.55, -0.68 + 0.03 * Math.sin(step)], 0.05, '#1b1410');
      curvedStroke(ctx, [sx * 0.55, -0.68 + 0.03 * Math.sin(step)], [sx * 0.42, -0.8], [sx * 0.35, -0.92], 0.025, '#c8b58f');
      for (let i = 0; i < 3; i += 1) {
        curvedStroke(ctx, [sx * 0.36, -0.86], [sx * 0.32, -0.95], [sx * (0.3 - i * 0.03), -1.04 - i * 0.015], 0.02, '#e1d0aa');
      }
    }
    // Low armoured body and face.
    paint(ctx, 0, 0.15, 0.34, 0.36, 0, '#2a211b');
    paint(ctx, -0.05, 0.1, 0.23, 0.26, -0.1, '#45372c');
    paint(ctx, 0, -0.1, 0.27, 0.23, 0, '#2a211b');
    paint(ctx, 0, -0.12, 0.19, 0.15, 0, '#4b3b2d');
    for (const sx of [-1, 1]) {
      glow(ctx, sx * 0.11, -0.2, 0.15, 'rgba(255,94,58,.65)', 0.9);
      paint(ctx, sx * 0.11, -0.2, 0.05, 0.055, 0, '#ff6a44');
      paint(ctx, sx * 0.11, -0.2, 0.02, 0.03, 0, '#ffd4ad');
      paint(ctx, sx * 0.19, -0.11, 0.024, 0.026, 0, '#ff6a44');
    }
    paint(ctx, 0, 0.0, 0.17, 0.12, 0, '#1a090a');
    for (let i = 0; i < 7; i += 1) {
      ctx.fillStyle = '#fff1d4';
      ctx.beginPath();
      ctx.moveTo(-0.12 + i * 0.04, 0.02);
      ctx.lineTo(-0.098 + i * 0.04, 0.02);
      ctx.lineTo(-0.108 + i * 0.04, 0.12);
      ctx.closePath();
      ctx.fill();
    }
    for (const sx of [-1, 1]) {
      curvedStroke(ctx, [sx * 0.16, 0.03], [sx * 0.26, 0.02], [sx * 0.32, -0.08], 0.03, '#b8a783');
    }
    // Three slashes across the screen at the peak.
    const slash = smooth((p - 0.42) / 0.2) * (1 - smooth((p - 0.88) / 0.12));
    if (slash > 0.01) {
      for (let i = 0; i < 3; i += 1) {
        ctx.save();
        ctx.globalAlpha = slash * (0.55 + i * 0.1);
        ctx.strokeStyle = i === 1 ? '#fff0d2' : '#ff5e48';
        ctx.lineWidth = 0.035 - i * 0.007;
        ctx.beginPath();
        ctx.moveTo(-0.95, -0.6 + i * 0.28);
        ctx.quadraticCurveTo(-0.1, -0.25 + i * 0.28, 0.95, -0.82 + i * 0.32);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  _deathmoth(ctx, p) {
    const flap = Math.abs(Math.cos(p * 21)) * 0.5 + 0.5;
    // Big dusty wings with eye-spots.
    for (const sx of [-1, 1]) {
      ctx.save();
      ctx.translate(sx * 0.06, -0.05);
      const wingW = 0.5 + flap * 0.55;
      ctx.scale(wingW, 1);
      ctx.fillStyle = '#c9b18a';
      ctx.beginPath();
      ctx.moveTo(0, -0.18);
      ctx.bezierCurveTo(sx * 0.55, -0.72, sx * 1.17, -0.56, sx * 1.18, -0.02);
      ctx.bezierCurveTo(sx * 1.12, 0.43, sx * 0.43, 0.42, 0, 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6f593d';
      ctx.lineWidth = 0.02;
      ctx.stroke();
      // Lower wing.
      ctx.fillStyle = '#9e805b';
      ctx.beginPath();
      ctx.moveTo(0, 0.15);
      ctx.bezierCurveTo(sx * 0.52, 0.22, sx * 0.94, 0.49, sx * 0.8, 0.83);
      ctx.bezierCurveTo(sx * 0.56, 0.95, sx * 0.21, 0.55, 0, 0.3);
      ctx.closePath();
      ctx.fill();
      // Wing veins and eye-spots.
      for (let i = 0; i < 4; i += 1) {
        curvedStroke(ctx, [0, 0.02], [sx * (0.35 + i * 0.12), -0.28 + i * 0.13], [sx * (0.9 + i * 0.04), -0.32 + i * 0.19], 0.012, 'rgba(79,59,39,.55)');
      }
      paint(ctx, sx * 0.64, -0.15, 0.19, 0.17, 0, '#4a3525');
      paint(ctx, sx * 0.64, -0.15, 0.13, 0.115, 0, '#d7c49f');
      paint(ctx, sx * 0.64, -0.15, 0.065, 0.055, 0, '#2a1a12');
      paint(ctx, sx * 0.58, 0.46, 0.11, 0.08, 0, '#4a3525');
      paint(ctx, sx * 0.58, 0.46, 0.06, 0.04, 0, '#c7ae86');
      ctx.restore();
      // Dust motes rising from the wings.
      for (let i = 0; i < 8; i += 1) {
        const a = p * 7 + i * 0.8;
        ctx.fillStyle = `rgba(227,207,166,${0.2 + 0.25 * Math.abs(Math.sin(a))})`;
        ctx.beginPath();
        ctx.arc(sx * (0.45 + i * 0.07) + Math.sin(a) * 0.07, 0.3 + Math.cos(a) * 0.3, 0.012 + (i % 3) * 0.004, 0, TAU);
        ctx.fill();
      }
    }
    // Fuzzy thorax and abdomen.
    paint(ctx, 0, 0.18, 0.16, 0.4, 0, '#8f7658');
    paint(ctx, 0, 0.5, 0.12, 0.3, 0, '#6d5841');
    paint(ctx, -0.06, 0.1, 0.1, 0.2, 0, 'rgba(243,226,196,.25)');
    for (let i = 0; i < 12; i += 1) {
      const a = i * 2.4;
      paint(ctx, Math.cos(a) * 0.1, 0.07 + Math.sin(i * 1.3) * 0.24, 0.04, 0.06, 0, i % 2 ? '#cbb58e' : '#5e4a36');
    }
    // Head and huge pale compound eyes.
    paint(ctx, 0, -0.22, 0.2, 0.19, 0, '#bfa67f');
    for (const sx of [-1, 1]) {
      glow(ctx, sx * 0.1, -0.26, 0.18, 'rgba(255,237,180,.55)', 0.9);
      paint(ctx, sx * 0.1, -0.26, 0.065, 0.08, 0, '#fff0b8');
      paint(ctx, sx * 0.1, -0.26, 0.024, 0.04, 0, '#29160e');
      paint(ctx, sx * 0.088, -0.285, 0.012, 0.015, 0, '#fff9e5');
      // Feathery antennae.
      const sway = Math.sin(p * 13 + sx) * 0.04;
      curvedStroke(ctx, [sx * 0.07, -0.35], [sx * 0.22, -0.58 + sway], [sx * 0.43, -0.62 + sway * 0.5], 0.018, '#6a543c');
      for (let i = 0; i < 6; i += 1) {
        const t = 0.2 + i * 0.13;
        const bx = sx * (0.07 + t * 0.38);
        const by = -0.35 - t * 0.29 + sway * t;
        curvedStroke(ctx, [bx, by], [bx + sx * 0.055, by - 0.04], [bx + sx * 0.1, by - 0.015], 0.012, '#6a543c', 0.85);
      }
    }
  }

  _wretch(ctx, p) {
    const open = 0.12 + easeOut(p / 0.6) * 0.28;
    // Hunched shoulders and raw red torso.
    paint(ctx, 0, 0.72, 0.76, 0.5, 0, '#67201f');
    paint(ctx, -0.07, 0.55, 0.6, 0.36, 0, '#8f2d2a');
    paint(ctx, 0, 0.18, 0.42, 0.45, 0, '#7a2422');
    for (const sx of [-1, 1]) {
      curvedStroke(ctx, [sx * 0.49, 0.6], [sx * 0.75, 0.38], [sx * 0.64, 0.02], 0.15, '#a33b34');
      curvedStroke(ctx, [sx * 0.64, 0.02], [sx * 0.55, -0.14], [sx * 0.46, -0.22], 0.13, '#b54a40');
      for (let i = 0; i < 4; i += 1) {
        curvedStroke(ctx, [sx * (0.46 - i * 0.01), -0.22], [sx * (0.4 - i * 0.038), -0.35], [sx * (0.38 - i * 0.04), -0.44 - (i % 2) * 0.04], 0.036, '#e5d1bc');
      }
    }
    // Swollen, lopsided head.
    paint(ctx, 0.03, -0.27, 0.34, 0.37, 0.06, '#a43832');
    paint(ctx, 0.12, -0.43, 0.22, 0.2, 0.2, '#c35b4f');
    paint(ctx, -0.11, -0.15, 0.17, 0.17, -0.2, '#7a2422');
    paint(ctx, 0.0, -0.25, 0.27, 0.25, 0, '#bb473d');
    // Small pale eyes, one lower than the other.
    for (const [sx, ey] of [[-1, -0.32], [1, -0.27]]) {
      glow(ctx, sx * 0.12, ey, 0.12, 'rgba(255,236,215,.28)', 0.8);
      paint(ctx, sx * 0.12, ey, 0.047, 0.036, sx * 0.12, '#f7efdc');
      paint(ctx, sx * 0.12, ey, 0.017, 0.024, 0, '#1e0a0a');
    }
    // Gaping dark mouth with broken teeth.
    paint(ctx, 0, 0.0, 0.24, 0.12 + open * 0.2, 0, '#1d0608');
    teethRow(ctx, -0.21, 0.21, -0.06, 9, 0.07 + open * 0.08, 1, '#fff0de');
    teethRow(ctx, -0.17, 0.17, 0.11 + open * 0.24, 9, 0.065 + open * 0.08, -1, '#fff0de');
    // Wet highlights and red cracks in the flesh.
    for (let i = 0; i < 6; i += 1) {
      curvedStroke(ctx, [-0.38 + i * 0.14, 0.34 + (i % 2) * 0.09], [-0.34 + i * 0.14, 0.45], [-0.3 + i * 0.13, 0.7], 0.012, 'rgba(255,143,125,.38)');
    }
  }

  _overlay(ctx, p) {
    const { w, h, type } = this;
    const S = Math.min(w, h);
    const peak = Math.max(0, 1 - Math.abs(p - 0.62) / 0.13);
    // Heavy red vignette closing in.
    const vignette = ctx.createRadialGradient(w / 2, h / 2, S * 0.2, w / 2, h / 2, S * 0.72);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(0.72, `rgba(28,0,0,${0.25 + peak * 0.25})`);
    vignette.addColorStop(1, `rgba(0,0,0,${0.55 + peak * 0.3})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
    // Blood spatter on the lens.
    for (const splat of this.splats) {
      const alpha = clamp((p - splat.delay) / 0.12, 0, 1) * splat.alpha;
      if (alpha <= 0) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = splat.index % 4 === 0 ? '#9f1f1c' : '#6d0d12';
      ctx.beginPath();
      ctx.ellipse(
        w / 2 + splat.x * S * 1.25,
        h / 2 + splat.y * S * 0.8,
        splat.r * S,
        splat.r * S * 0.42,
        splat.angle,
        0,
        TAU,
      );
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(
        w / 2 + splat.x * S * 1.25,
        h / 2 + splat.y * S * 0.8 + splat.r * S * splat.stretch,
        splat.r * S * 0.2,
        splat.r * S * splat.stretch,
        splat.angle,
        0,
        TAU,
      );
      ctx.fill();
      ctx.restore();
    }
    // A quick white-red flash at the lunge peak.
    const flash = clamp(peak * 1.25, 0, 1) * (this.reduced ? 0.5 : 1);
    if (flash > 0.01) {
      ctx.save();
      ctx.globalAlpha = flash * 0.35;
      ctx.fillStyle = type === 'wretch' || type === 'clump' ? '#ffcab5' : '#fff3dc';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    if (type === 'smiler' || type === 'bacteria' || type === 'watcher' || type === 'scratcher') {
      ctx.save();
      ctx.globalAlpha = 0.18 + peak * 0.2;
      ctx.fillStyle = '#000';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
      ctx.restore();
    }
    // Fade to black at the end so the normal death screen takes over cleanly.
    if (p > 0.86) {
      ctx.fillStyle = `rgba(0,0,0,${clamp((p - 0.86) / 0.14, 0, 1)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
