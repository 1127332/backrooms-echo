// Pure Canvas 2D / typed-array pixel art. No WebGL, no external images.
// Surfaces are 16x16 pixel textures; billboards (items, entities, players,
// doors) are small hand-built pixel sprites shaded by the software renderer.

export const THEME_LOOKS = {
  lobby: {
    fog: [128, 118, 74],
    ambient: 0.98,
    fogK: 0.0078,
    floorLum: 0.92,
    ceilLum: 0.9,
    flashBoost: 0.55,
    fillBoost: 0.25,
    fillK: 0.1,
    surface: 'carpet',
    ceilingMod: 5,
    litBoost: 0.26,
    lampBoost: 0.2,
    lampWallBoost: 0.13,
    lampColor: '#ffe39a',
    accent: '#f0cf62',
  },
  warehouse: {
    fog: [62, 76, 78],
    ambient: 1.02,
    fogK: 0.0072,
    floorLum: 0.98,
    ceilLum: 0.96,
    flashBoost: 0.5,
    fillBoost: 0.18,
    fillK: 0.075,
    surface: 'concrete',
    ceilingMod: 5,
    litBoost: 0.22,
    lampBoost: 0.3,
    lampWallBoost: 0.18,
    lampColor: '#ffc177',
    accent: '#a9c9c3',
  },
  redroom: {
    fog: [58, 18, 16],
    ambient: 0.76,
    fogK: 0.0095,
    floorLum: 0.82,
    ceilLum: 0.74,
    flashBoost: 0.62,
    fillBoost: 0.15,
    fillK: 0.066,
    surface: 'concrete',
    ceilingMod: 4,
    litBoost: 0.12,
    lampBoost: 0.25,
    lampWallBoost: 0.2,
    lampColor: '#ff3326',
    accent: '#c33a31',
  },
  pool: {
    fog: [130, 186, 190],
    ambient: 1.0,
    fogK: 0.006,
    floorLum: 0.98,
    ceilLum: 1.0,
    flashBoost: 0.42,
    fillBoost: 0.18,
    fillK: 0.1,
    surface: 'water',
    ceilingMod: 6,
    litBoost: 0.3,
    lampBoost: 0.16,
    lampWallBoost: 0.09,
    lampColor: '#d7fbff',
    accent: '#7ee2e8',
  },
  power: {
    fog: [37, 23, 18],
    ambient: 0.76,
    fogK: 0.017,
    floorLum: 0.86,
    ceilLum: 0.76,
    flashBoost: 0.72,
    fillBoost: 0.22,
    fillK: 0.085,
    surface: 'concrete',
    ceilingMod: 5,
    litBoost: 0.4,
    lampBoost: 0.62,
    lampWallBoost: 0.42,
    lampColor: '#ff9d62',
    accent: '#ff9a62',
  },
  lightsout: {
    fog: [4, 5, 6],
    ambient: 0.22,
    fogK: 0.04,
    floorLum: 0.28,
    ceilLum: 0.16,
    flashBoost: 0.4,
    fillBoost: 0.04,
    fillK: 0.035,
    surface: 'concrete',
    ceilingMod: 2,
    litBoost: 0.08,
    lampBoost: 0.06,
    lampWallBoost: 0.03,
    lampColor: '#88939b',
    accent: '#aab4bd',
  },
  carnival: {
    fog: [170, 133, 158],
    ambient: 0.96,
    fogK: 0.0035,
    floorLum: 0.96,
    ceilLum: 0.9,
    flashBoost: 0.25,
    fillBoost: 0.14,
    fillK: 0.06,
    surface: 'carpet',
    ceilingMod: 1,
    litBoost: 0,
    lampBoost: 0,
    lampWallBoost: 0,
    accent: '#ffab80',
    openSky: true,
  },
  mall: {
    fog: [59, 48, 82],
    ambient: 0.9,
    fogK: 0.012,
    floorLum: 0.92,
    ceilLum: 0.88,
    flashBoost: 0.62,
    fillBoost: 0.2,
    fillK: 0.085,
    surface: 'carpet',
    ceilingMod: 4,
    litBoost: 0.3,
    lampBoost: 0.28,
    lampWallBoost: 0.16,
    accent: '#ff8fc7',
  },
  fun: {
    fog: [137, 86, 130],
    ambient: 0.97,
    fogK: 0.01,
    floorLum: 0.97,
    ceilLum: 0.94,
    flashBoost: 0.35,
    fillBoost: 0.25,
    fillK: 0.075,
    surface: 'carpet',
    ceilingMod: 3,
    litBoost: 0.35,
    lampBoost: 0.3,
    lampWallBoost: 0.15,
    accent: '#ff9ed1',
  },
  office: {
    fog: [43, 56, 68],
    ambient: 0.94,
    fogK: 0.013,
    floorLum: 0.94,
    ceilLum: 0.9,
    flashBoost: 0.55,
    fillBoost: 0.25,
    fillK: 0.08,
    surface: 'carpet',
    ceilingMod: 3,
    litBoost: 0.3,
    lampBoost: 0.25,
    lampWallBoost: 0.15,
    accent: '#9ccfff',
  },
  run: {
    fog: [74, 12, 14],
    ambient: 0.84,
    fogK: 0.022,
    floorLum: 0.8,
    ceilLum: 0.75,
    flashBoost: 0.7,
    fillBoost: 0.25,
    fillK: 0.09,
    surface: 'carpet',
    ceilingMod: 2,
    litBoost: 0.2,
    lampBoost: 0.32,
    lampWallBoost: 0.2,
    accent: '#ff6657',
  },
  parking: {
    fog: [73, 62, 51],
    ambient: 0.88,
    fogK: 0.017,
    floorLum: 0.86,
    ceilLum: 0.8,
    flashBoost: 0.55,
    fillBoost: 0.2,
    fillK: 0.075,
    surface: 'carpet',
    ceilingMod: 4,
    litBoost: 0.25,
    lampBoost: 0.3,
    lampWallBoost: 0.18,
    accent: '#ffb36b',
  },
  greenhouse: {
    fog: [171, 204, 174],
    ambient: 1.02,
    fogK: 0.004,
    floorLum: 0.98,
    ceilLum: 0.95,
    flashBoost: 0.3,
    fillBoost: 0.18,
    fillK: 0.06,
    surface: 'carpet',
    ceilingMod: 1,
    litBoost: 0,
    lampBoost: 0,
    lampWallBoost: 0,
    accent: '#b8f2b0',
    openSky: true,
  },
  airport: {
    fog: [71, 86, 102],
    ambient: 0.95,
    fogK: 0.012,
    floorLum: 0.93,
    ceilLum: 0.9,
    flashBoost: 0.45,
    fillBoost: 0.23,
    fillK: 0.075,
    surface: 'carpet',
    ceilingMod: 3,
    litBoost: 0.32,
    lampBoost: 0.25,
    lampWallBoost: 0.15,
    accent: '#9fd5ff',
  },
  cinema: {
    fog: [68, 22, 24],
    ambient: 0.86,
    fogK: 0.019,
    floorLum: 0.83,
    ceilLum: 0.78,
    flashBoost: 0.52,
    fillBoost: 0.2,
    fillK: 0.08,
    surface: 'carpet',
    ceilingMod: 3,
    litBoost: 0.28,
    lampBoost: 0.32,
    lampWallBoost: 0.19,
    accent: '#ffb57a',
  },
  ward: {
    fog: [86, 114, 107],
    ambient: 0.97,
    fogK: 0.012,
    floorLum: 0.95,
    ceilLum: 0.93,
    flashBoost: 0.4,
    fillBoost: 0.25,
    fillK: 0.075,
    surface: 'carpet',
    ceilingMod: 3,
    litBoost: 0.36,
    lampBoost: 0.28,
    lampWallBoost: 0.17,
    accent: '#c5f3ea',
  },
  courtyard: {
    fog: [182, 214, 240],
    ambient: 1.04,
    fogK: 0.0015,
    floorLum: 1.0,
    ceilLum: 1.0,
    flashBoost: 0.2,
    fillBoost: 0.08,
    fillK: 0.05,
    surface: 'carpet',
    ceilingMod: 1,
    litBoost: 0,
    lampBoost: 0,
    lampWallBoost: 0,
    accent: '#bfe7ff',
    openSky: true,
  },
  blinds: {
    fog: [118, 104, 79],
    ambient: 0.86,
    fogK: 0.013,
    floorLum: 0.9,
    ceilLum: 0.86,
    flashBoost: 0.55,
    fillBoost: 0.22,
    fillK: 0.085,
    surface: 'carpet',
    ceilingMod: 4,
    litBoost: 0.25,
    lampBoost: 0.3,
    lampWallBoost: 0.2,
    lampColor: '#ffe2b0',
    accent: '#d9b46a',
  },
  cathedral: {
    fog: [48, 30, 88],
    ambient: 0.92,
    fogK: 0.011,
    floorLum: 0.92,
    ceilLum: 0.86,
    flashBoost: 0.55,
    fillBoost: 0.24,
    fillK: 0.11,
    surface: 'carpet',
    ceilingMod: 3,
    litBoost: 0.34,
    lampBoost: 0.42,
    lampWallBoost: 0.3,
    lampColor: '#cbb8ff',
    accent: '#b49cff',
  },
  ossuary: {
    fog: [44, 38, 30],
    ambient: 0.8,
    fogK: 0.015,
    floorLum: 0.84,
    ceilLum: 0.76,
    flashBoost: 0.6,
    fillBoost: 0.18,
    fillK: 0.07,
    surface: 'concrete',
    ceilingMod: 4,
    litBoost: 0.24,
    lampBoost: 0.38,
    lampWallBoost: 0.24,
    lampColor: '#ffcf8f',
    accent: '#d8c9a8',
  },
  partyhall: {
    fog: [64, 30, 72],
    ambient: 0.94,
    fogK: 0.011,
    floorLum: 0.96,
    ceilLum: 0.9,
    flashBoost: 0.42,
    fillBoost: 0.24,
    fillK: 0.09,
    surface: 'carpet',
    ceilingMod: 3,
    litBoost: 0.36,
    lampBoost: 0.32,
    lampWallBoost: 0.18,
    lampColor: '#ff9be2',
    accent: '#ff8fc7',
  },
  toyroom: {
    fog: [126, 112, 148],
    ambient: 1.02,
    fogK: 0.007,
    floorLum: 1.0,
    ceilLum: 0.97,
    flashBoost: 0.3,
    fillBoost: 0.22,
    fillK: 0.07,
    surface: 'carpet',
    ceilingMod: 4,
    litBoost: 0.3,
    lampBoost: 0.24,
    lampWallBoost: 0.15,
    lampColor: '#ffe6a8',
    accent: '#ffc2dd',
  },
  circus: {
    fog: [58, 32, 26],
    ambient: 0.86,
    fogK: 0.014,
    floorLum: 0.88,
    ceilLum: 0.8,
    flashBoost: 0.55,
    fillBoost: 0.2,
    fillK: 0.08,
    surface: 'carpet',
    ceilingMod: 4,
    litBoost: 0.28,
    lampBoost: 0.34,
    lampWallBoost: 0.2,
    lampColor: '#ffb26b',
    accent: '#ffb26b',
  },
  manila: {
    fog: [112, 88, 48],
    ambient: 1.0,
    fogK: 0.0065,
    floorLum: 0.94,
    ceilLum: 0.9,
    flashBoost: 0.48,
    fillBoost: 0.28,
    fillK: 0.1,
    surface: 'carpet',
    ceilingMod: 4,
    litBoost: 0.3,
    lampBoost: 0.26,
    lampWallBoost: 0.16,
    lampColor: '#ffd78e',
    accent: '#ffd690',
  },
  portal: {
    fog: [40, 34, 68],
    ambient: 0.88,
    fogK: 0.0086,
    floorLum: 0.9,
    ceilLum: 0.84,
    flashBoost: 0.54,
    fillBoost: 0.22,
    fillK: 0.08,
    surface: 'concrete',
    ceilingMod: 4,
    litBoost: 0.24,
    lampBoost: 0.3,
    lampWallBoost: 0.2,
    lampColor: '#bfa8ff',
    accent: '#b9a6ff',
  },
  hotel188: {
    fog: [118, 101, 74],
    ambient: 1.04,
    fogK: 0.0052,
    floorLum: 0.98,
    ceilLum: 0.96,
    flashBoost: 0.32,
    fillBoost: 0.32,
    fillK: 0.1,
    surface: 'carpet',
    ceilingMod: 3,
    litBoost: 0.32,
    lampBoost: 0.34,
    lampWallBoost: 0.22,
    lampColor: '#ffe0a1',
    accent: '#e3c384',
  },
  cheat363: {
    fog: [214, 211, 202],
    ambient: 1.08,
    fogK: 0.006,
    floorLum: 1.02,
    ceilLum: 1.02,
    flashBoost: 0.16,
    fillBoost: 0.32,
    fillK: 0.12,
    surface: 'carpet',
    ceilingMod: 3,
    litBoost: 0.2,
    lampBoost: 0.24,
    lampWallBoost: 0.16,
    lampColor: '#fff8e8',
    accent: '#f2f0e7',
  },
};

const clampByte = (value) => Math.max(0, Math.min(255, Math.round(value)));
const quant = (value) => Math.max(0, Math.min(252, Math.round(value / 4) * 4));

function hashNoise(x, y, seed = 1) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noiseStep(x, y, seed, steps = 3) {
  return Math.floor(hashNoise(x, y, seed) * steps);
}

export function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const value = parseInt(clean.slice(0, 6), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function rgbToHex(r, g, b) {
  return `#${[r, g, b].map((v) => clampByte(v).toString(16).padStart(2, '0')).join('')}`;
}

export function hexToAbgr(hex) {
  const clean = hex.replace('#', '');
  const value = parseInt(clean.slice(0, 6), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  const a = clean.length >= 8 ? parseInt(clean.slice(6, 8), 16) : 255;
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

function abgrFromRgb(r, g, b, a = 255) {
  return (((a & 255) << 24) | ((clampByte(b) & 255) << 16) | ((clampByte(g) & 255) << 8) | (clampByte(r) & 255)) >>> 0;
}

function paintBlob(r, g, b, x, y, cx, cy, radius, darken) {
  const dx = x - cx;
  const dy = y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 > radius * radius) return [r, g, b];
  const falloff = 1 - Math.sqrt(d2) / (radius + 0.35);
  const factor = 1 - darken * (0.45 + falloff * 0.55);
  return [r * factor, g * factor, b * factor * 0.94];
}

// ---------------------------------------------------------------------------
// 16x16 surface pixel textures
// ---------------------------------------------------------------------------

function lobbyWall(x, y) {
  // v1.28: uniform 1 m wallpaper blocks, matching the Minecraft-style
  // reference rather than mould blobs, posters and heavy wooden bands.
  const n = (hashNoise(x, y, 13) - 0.5) * 8;
  let r = 203 + n;
  let g = 175 + n;
  let b = 68 + n * 0.6;
  const lane = x % 4;
  if (lane === 0) { r -= 11; g -= 10; b -= 4; }
  else if (lane === 2) { r += 6; g += 5; b += 2; }
  // Fine damask-like diamonds within every 1 m block.
  const dx = x % 4;
  const dy = y % 4;
  if (dx === 2 && (dy === 1 || dy === 2)) { r += 9; g += 8; b += 3; }
  if (dx === 1 && dy === 2) { r -= 6; g -= 5; b -= 2; }
  // Subtle block seams (one metre square).
  if (x % 4 === 0) { r -= 12; g -= 11; b -= 5; }
  if (y % 4 === 0) { r -= 10; g -= 9; b -= 4; }
  // Grey skirting board along the bottom of every wall block.
  if (y === 13) { r = 172; g = 167; b = 147; }
  else if (y === 14) { r = 156; g = 153; b = 137; }
  else if (y === 15) { r = 115; g = 114; b = 105; }
  return [quant(r), quant(g), quant(b)];
}

function lobbyFloor(x, y) {
  const n = (noiseStep(x, y, 23, 4) - 1.5) * 5;
  let r = 165 + n;
  let g = 137 + n;
  let b = 69 + n * 0.7;
  const checker = ((Math.floor(x / 4) + Math.floor(y / 4)) % 2) === 0;
  if (checker) { r += 9; g += 8; b += 4; }
  if (x % 8 === 0 || y % 8 === 0) { r -= 18; g -= 15; b -= 8; }
  const motif = (x % 8 === 3 || x % 8 === 4) && (y % 8 === 3 || y % 8 === 4);
  if (motif) { r += 18; g += 14; b += 6; }
  return [quant(r), quant(g), quant(b)];
}

function lobbyCeiling(x, y) {
  const n = (noiseStep(x, y, 33) - 1) * 2;
  let r = 214 + n;
  let g = 204 + n;
  let b = 154 + n * 0.8;
  if (x % 4 === 0 || y % 4 === 0) { r -= 26; g -= 25; b -= 20; }
  return [quant(r), quant(g), quant(b)];
}

function lobbyCeilingLit(x, y) {
  if (x >= 4 && x <= 11 && y >= 5 && y <= 10) {
    if (x === 4 || x === 11 || y === 5 || y === 10) return [116, 111, 88];
    if (x === 5 || x === 10 || y === 6 || y === 9) return [248, 241, 202];
    return [255, 250, 221];
  }
  return lobbyCeiling(x, y);
}

function warehouseWall(x, y) {
  // Clean light-concrete panels with broad seams instead of noisy brickwork.
  const panel = hashNoise(x >> 3, y >> 3, 51) * 12;
  let r = 146 + panel;
  let g = 152 + panel;
  let b = 147 + panel;
  if (x === 0 || y === 0) {
    r = 92;
    g = 99;
    b = 98;
  } else if (x === 1 || y === 1) {
    r += 20;
    g += 20;
    b += 17;
  } else if (x === 8 || y === 8) {
    r -= 22;
    g -= 22;
    b -= 21;
  }
  if (y >= 14) {
    r = y === 14 ? 112 : 88;
    g = y === 14 ? 118 : 95;
    b = y === 14 ? 114 : 94;
  }
  return [quant(r), quant(g), quant(b)];
}

function warehouseFloor(x, y) {
  // Large, calm floor plates — only seams and subtle tile-to-tile variation.
  const tile = hashNoise(x >> 3, y >> 3, 53) * 10;
  let r = 118 + tile;
  let g = 124 + tile;
  let b = 119 + tile;
  if (x === 0 || y === 0) {
    r = 82;
    g = 89;
    b = 88;
  } else if (x === 1 || y === 1) {
    r += 16;
    g += 16;
    b += 14;
  } else if (x === 8 || y === 8) {
    r -= 13;
    g -= 13;
    b -= 12;
  }
  return [quant(r), quant(g), quant(b)];
}

function warehouseCeiling(x, y) {
  const panel = hashNoise(x >> 3, y >> 3, 57) * 7;
  let r = 110 + panel;
  let g = 121 + panel;
  let b = 124 + panel;
  if (x === 0 || y === 0) {
    r = 68;
    g = 79;
    b = 83;
  } else if (x === 1 || y === 1) {
    r += 16;
    g += 16;
    b += 14;
  } else if (x === 8 || y === 8) {
    r -= 18;
    g -= 18;
    b -= 16;
  }
  return [quant(r), quant(g), quant(b)];
}

function warehouseCeilingLit(x, y) {
  if (x >= 4 && x <= 11 && y >= 4 && y <= 11) {
    if (x === 4 || x === 11 || y === 4 || y === 11) return [72, 86, 92];
    if (x >= 5 && x <= 10 && y >= 5 && y <= 10) {
      if (x === 5 || x === 10 || y === 5 || y === 10) return [255, 249, 221];
      return [255, 255, 244];
    }
    return [211, 226, 227];
  }
  return warehouseCeiling(x, y);
}

function poolWall(x, y) {
  if (x % 4 === 0 || y % 4 === 0) {
    const n = (noiseStep(x, y, 61) - 1) * 4;
    return [quant(52 + n), quant(90 + n), quant(96 + n)];
  }
  const tx = Math.floor(x / 4);
  const ty = Math.floor(y / 4);
  const tv = (hashNoise(tx, ty, 67) - 0.5) * 16;
  let r = 185 + tv;
  let g = 219 + tv;
  let b = 217 + tv * 0.8;
  if (tx === 1 && ty === 2) {
    r = 92;
    g = 136;
    b = 140;
  } else if (tx === 3 && ty === 0) {
    r = 220;
    g = 236;
    b = 226;
  }
  if ((x % 4 === 1 || y % 4 === 1) && !(tx === 1 && ty === 2)) {
    r += 10;
    g += 9;
    b += 8;
  }
  if (y === 15) {
    r -= 24;
    g -= 10;
    b -= 10;
  }
  if (y === 14 && x % 3 !== 0) {
    r -= 12;
    g -= 5;
  }
  return [quant(r), quant(g), quant(b)];
}

function poolFloor(x, y) {
  if (x % 4 === 0 || y % 4 === 0) {
    const n = (noiseStep(x, y, 71) - 1) * 4;
    return [quant(46 + n), quant(89 + n), quant(96 + n)];
  }
  const tx = Math.floor(x / 4);
  const ty = Math.floor(y / 4);
  const tv = (hashNoise(tx, ty, 73) - 0.5) * 16;
  let r = 107 + tv;
  let g = 166 + tv;
  let b = 168 + tv;
  if ((tx === 2 && ty === 1) || (tx === 0 && ty === 3)) {
    r -= 14;
    g -= 12;
    b -= 12;
  }
  if ((x + y * 2) % 7 === 0) {
    r += 22;
    g += 24;
    b += 20;
  }
  return [quant(r), quant(g), quant(b)];
}

function poolCeiling(x, y) {
  const n = (noiseStep(x, y, 79, 3) - 1) * 4;
  let r = 177 + n;
  let g = 208 + n;
  let b = 205 + n * 0.9;
  if (x === 0 || y === 0 || x === 8 || y === 8) {
    r = 94;
    g = 132;
    b = 134;
  } else if (x === 1 || y === 1 || x === 9 || y === 9) {
    r += 12;
    g += 12;
    b += 11;
  }
  return [quant(r), quant(g), quant(b)];
}

function poolCeilingLit(x, y) {
  if (x >= 2 && x <= 13 && y >= 2 && y <= 13) {
    if (x === 2 || x === 13 || y === 2 || y === 13) return [56, 99, 103];
    if (x === 7 || x === 8 || y === 7 || y === 8) return [157, 213, 211];
    if (x >= 4 && x <= 11 && y >= 4 && y <= 11) {
      return hashNoise(x, y, 83) > 0.72 ? [255, 255, 244] : [226, 251, 245];
    }
    return [193, 231, 227];
  }
  return poolCeiling(x, y);
}

// ---------------------------------------------------------------------------
// Wall, floor and ceiling variations — landmarks instead of repeating tiles
// ---------------------------------------------------------------------------

function lobbyWallPoster(x, y) {
  if (x >= 2 && x <= 13 && y >= 2 && y <= 12) {
    const n = (noiseStep(x, y, 91) - 1) * 4;
    if (x === 2 || x === 13 || y === 2 || y === 12) return [56, 45, 24];
    if (y === 3 || y === 4) return [58 + n, 50 + n, 31 + n];
    if (y === 11) return [180 + n, 170 + n, 132 + n];
    if (x >= 4 && x <= 11 && y >= 5 && y <= 10) {
      if (x === 4 || x === 11 || y === 5 || y === 10) return [206, 166, 62];
      if ((x === 7 || x === 8) && y >= 6 && y <= 8) return [48, 40, 24];
      if ((x === 7 || x === 8) && y === 9) return [48, 40, 24];
      return [226, 180, 66];
    }
    return [quant(216 + n), quant(202 + n), quant(160 + n)];
  }
  return lobbyWall(x, y);
}

function lobbyWallVent(x, y) {
  let [r, g, b] = lobbyWall(x, y);
  if (x >= 4 && x <= 11 && y >= 3 && y <= 8) {
    if (x === 4 || x === 11 || y === 3 || y === 8) return [42, 42, 35];
    if (y === 4 || y === 6) return [110, 108, 92];
    return [54, 56, 49];
  }
  if (x >= 5 && x <= 10 && y >= 9 && y <= 12) {
    r *= 0.8;
    g *= 0.8;
    b *= 0.77;
  }
  return [r, g, b];
}

function lobbyWallDamp(x, y) {
  let [r, g, b] = lobbyWall(x, y);
  if (y >= 7 && y <= 12) {
    const f = ((y - 6) / 7) * (0.3 + hashNoise(x, y, 93) * 0.14);
    r *= 1 - f;
    g *= 1 - f * 0.86;
    b *= 1 - f * 0.92;
    if (y === 10) return [72, 61, 34];
    if (y === 11) return [104, 90, 48];
  }
  return [r, g, b];
}

function lobbyFloorAlt(x, y) {
  let [r, g, b] = lobbyFloor(x, y);
  const blob = Math.hypot(x - 7.5, y - 7.5);
  const f = blob < 6 ? 0.58 + (blob / 6) * 0.2 : 0.76;
  r = r * f + 8;
  g = g * f + 6;
  b = b * f + 4;
  if ((x + y * 2) % 7 === 0) {
    r += 12;
    g += 10;
    b += 4;
  }
  return [r, g, b];
}

function lobbyCeilingAlt(x, y) {
  if (x >= 3 && x <= 12 && y >= 4 && y <= 11) {
    if (x === 3 || x === 12 || y === 4 || y === 11) return [58, 55, 45];
    if (y % 2 === 0) return [96, 92, 76];
    return [52, 52, 45];
  }
  return lobbyCeiling(x, y);
}

function warehouseWallShutter(x, y) {
  if (x >= 3 && x <= 12 && y >= 2 && y <= 14) {
    if (x === 3 || x === 12 || y === 2 || y === 14) return [22, 26, 26];
    if (y === 13) return (x + y) % 2 === 0 ? [194, 152, 58] : [32, 33, 29];
    if (y % 2 === 0) return [92, 98, 93];
    return [63, 69, 67];
  }
  return warehouseWall(x, y);
}

function warehouseWallHazard(x, y) {
  let [r, g, b] = warehouseWall(x, y);
  if (y >= 5 && y <= 10) {
    if (y === 5 || y === 10) return [28, 32, 30];
    if ((x + y) % 6 < 3) {
      const wear = hashNoise(x, y, 95) > 0.8 ? 0.75 : 1;
      return [202 * wear, 157 * wear, 58 * wear];
    }
    return [33, 34, 29];
  }
  return [r, g, b];
}

function warehouseWallCable(x, y) {
  let [r, g, b] = warehouseWall(x, y);
  if ((x === 2 || x === 3 || x === 7 || x === 8) && y >= 1) {
    if (x === 2 || x === 7) return [84, 98, 94];
    return [39, 47, 45];
  }
  if ((y === 3 || y === 10) && ((x >= 1 && x <= 4) || (x >= 6 && x <= 9))) return [116, 124, 116];
  if (x >= 10 && x <= 13 && y >= 4 && y <= 8) {
    if (x === 10 || x === 13 || y === 4 || y === 8) return [20, 24, 24];
    if (x === 12 && y === 5) return [255, 177, 72];
    if (x === 12 && y === 7) return [86, 180, 102];
    return [44, 52, 50];
  }
  return [r, g, b];
}

function warehouseFloorAlt(x, y) {
  if (x === 0 || x === 15 || y === 0 || y === 15) return [24, 28, 28];
  if (x % 3 === 0 || y % 3 === 0) return [62, 69, 67];
  return [25, 29, 29];
}

function warehouseCeilingAlt(x, y) {
  let [r, g, b] = warehouseCeiling(x, y);
  if (y >= 5 && y <= 10) {
    if (y === 5 || y === 10) return [19, 24, 25];
    const rib = x % 4 === 0 ? 70 : x % 4 === 1 ? 45 : 56;
    return [rib, rib + 4, rib + 4];
  }
  return [r, g, b];
}

function poolWallMosaic(x, y) {
  if (y >= 6 && y <= 9) {
    if (y === 6 || y === 9) return [34, 86, 98];
    if (x % 2 === 0) return [40, 92, 103];
    const m = (Math.floor(x / 2) + y) % 4;
    if (m === 0) return [225, 245, 239];
    if (m === 1) return [54, 144, 160];
    if (m === 2) return [32, 100, 122];
    return [118, 196, 202];
  }
  return poolWall(x, y);
}

function poolWallDamaged(x, y) {
  if (x >= 4 && x <= 11 && y >= 5 && y <= 11) {
    if (x >= 5 && x <= 10 && y === 8) return [158, 109, 59];
    if (x >= 5 && x <= 10 && (y === 7 || y === 9)) return [47, 65, 68];
    const edge = x === 4 || x === 11 || y === 5 || y === 11;
    if (edge && (x * 3 + y * 5) % 4 !== 0) return poolWall(x, y);
    const n = (noiseStep(x, y, 97) - 1) * 6;
    return [quant(78 + n), quant(99 + n), quant(99 + n)];
  }
  return poolWall(x, y);
}

function poolWallDepth(x, y) {
  if (x >= 5 && x <= 10 && y >= 4 && y <= 11) {
    if (x === 5 || x === 10 || y === 4 || y === 11) return [32, 80, 92];
    const arrow = ((x === 7 || x === 8) && y >= 5 && y <= 8) || (y === 9 && x >= 6 && x <= 9) || (y === 10 && x >= 7 && x <= 8);
    return arrow ? [32, 86, 100] : [220, 239, 231];
  }
  return poolWall(x, y);
}

function poolFloorAlt(x, y) {
  if (x >= 4 && x <= 11 && y >= 4 && y <= 11) {
    if (x === 4 || x === 11 || y === 4 || y === 11) return [34, 58, 65];
    if (x % 2 === 0) return [24, 40, 46];
    return [126, 164, 164];
  }
  return poolFloor(x, y);
}

function poolCeilingAlt(x, y) {
  if (x >= 3 && x <= 12 && y >= 3 && y <= 12) {
    if (x === 3 || x === 12 || y === 3 || y === 12) return [48, 82, 86];
    if (x === 4 || x === 11 || y === 4 || y === 11) return [212, 235, 228];
    if ((x === 5 || x === 10) && (y === 5 || y === 10)) return [94, 138, 141];
    return [166, 198, 197];
  }
  return poolCeiling(x, y);
}

// ------------------------------- power station -----------------------------

function powerWall(x, y) {
  const n = (noiseStep(x, y, 111, 4) - 1.5) * 6;
  let r = 73 + n;
  let g = 74 + n;
  let b = 68 + n * 0.9;
  if (x % 4 === 0) {
    r -= 24;
    g -= 24;
    b -= 22;
  } else if (x % 4 === 1) {
    r += 12;
    g += 12;
    b += 10;
  } else if (x % 4 === 3) {
    r -= 8;
    g -= 8;
    b -= 8;
  }
  if (y === 0 || y === 8) {
    r -= 22;
    g -= 22;
    b -= 20;
  }
  for (const blob of [[5, 5, 3.6, 0.3], [12, 11, 4.2, 0.36], [3, 12, 2.8, 0.28]]) {
    [r, g, b] = paintBlob(r, g, b, x, y, ...blob);
  }
  if (y >= 14) {
    r = y === 14 ? 54 : 34;
    g = y === 14 ? 50 : 31;
    b = y === 14 ? 44 : 28;
  }
  return [quant(r), quant(g), quant(b)];
}

function powerWallHazard(x, y) {
  if (y >= 4 && y <= 10) {
    if (y === 4 || y === 10) return [24, 24, 22];
    const wear = hashNoise(x, y, 113) > 0.78 ? 0.72 : 1;
    if ((x + y) % 6 < 3) return [quant(214 * wear), quant(148 * wear), quant(48 * wear)];
    return [34, 32, 28];
  }
  return powerWall(x, y);
}

function powerWallControl(x, y) {
  if (x >= 2 && x <= 13 && y >= 2 && y <= 13) {
    if (x === 2 || x === 13 || y === 2 || y === 13) return [22, 25, 24];
    if (x === 3 || x === 12 || y === 3 || y === 12) return [58, 64, 60];
    if (x >= 4 && x <= 11 && y >= 4 && y <= 11) {
      if (y === 4) {
        if (x === 4 || x === 5) return [255, 86, 62];
        if (x === 7 || x === 8) return [255, 190, 74];
        if (x === 10 || x === 11) return [104, 216, 132];
        return [42, 46, 44];
      }
      if (y === 6 || y === 9) return [24, 28, 27];
      if (y === 7 || y === 10) {
        if (x % 2 === 0) return [124, 132, 122];
        return [56, 62, 58];
      }
      return [48, 53, 50];
    }
    return [44, 48, 46];
  }
  return powerWall(x, y);
}

function powerWallCable(x, y) {
  let [r, g, b] = powerWall(x, y);
  if ((x === 2 || x === 3) && y >= 1) return x === 2 ? [92, 108, 101] : [36, 44, 42];
  if ((x === 6 || x === 7) && y >= 3) return x === 6 ? [168, 104, 60] : [86, 52, 34];
  if (y === 4 && x >= 1 && x <= 8) return [120, 126, 114];
  if (x >= 10 && x <= 13 && y >= 6 && y <= 9) {
    if (x === 10 || x === 13 || y === 6 || y === 9) return [22, 24, 22];
    return (x + y) % 2 === 0 ? [208, 148, 48] : [38, 34, 27];
  }
  return [r, g, b];
}

function powerFloor(x, y) {
  const n = (noiseStep(x, y, 121, 4) - 1.5) * 4;
  let r = 61 + n;
  let g = 57 + n;
  let b = 52 + n * 0.9;
  if (x === 0 || y === 0) {
    r *= 0.58;
    g *= 0.58;
    b *= 0.58;
  } else if ((x + y) % 4 === 0 && x % 2 === 0) {
    r += 20;
    g += 19;
    b += 16;
  } else if ((x + y) % 4 === 2 && x % 2 === 1) {
    r -= 10;
    g -= 10;
    b -= 9;
  }
  for (const blob of [[4, 5, 3.3, 0.34], [11, 11, 4.2, 0.38]]) {
    [r, g, b] = paintBlob(r, g, b, x, y, ...blob);
  }
  return [quant(r), quant(g), quant(b)];
}

function powerFloorAlt(x, y) {
  if (x === 0 || x === 15 || y === 0 || y === 15) return [196, 136, 46];
  if (x === 1 || x === 14 || y === 1 || y === 14) return [24, 25, 24];
  return (x + y) % 4 < 2 ? [20, 22, 21] : [55, 59, 55];
}

function powerCeiling(x, y) {
  const n = (noiseStep(x, y, 127, 3) - 1) * 4;
  let r = 37 + n;
  let g = 35 + n;
  let b = 33 + n;
  if (x === 3 || x === 4 || x === 11 || x === 12) {
    r = x === 3 || x === 11 ? 55 : 23;
    g = x === 3 || x === 11 ? 52 : 22;
    b = x === 3 || x === 11 ? 46 : 21;
  }
  if ((x === 6 || x === 9) && (y === 2 || y === 13)) {
    r = 82;
    g = 78;
    b = 68;
  }
  return [quant(r), quant(g), quant(b)];
}

function powerCeilingLit(x, y) {
  if (x >= 4 && x <= 11 && y >= 4 && y <= 11) {
    if (x === 4 || x === 11 || y === 4 || y === 11) return [24, 25, 23];
    const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
    if (d <= 1) return [255, 239, 192];
    if (d <= 2) return [255, 160, 88];
    return [200, 70, 44];
  }
  return powerCeiling(x, y);
}

function powerCeilingAlt(x, y) {
  if (x >= 1 && x <= 14 && y >= 5 && y <= 10) {
    if (y === 5 || y === 10) return [20, 22, 21];
    if (y === 6 || y === 9) return [90, 92, 82];
    return x % 4 === 0 ? [26, 28, 27] : [62, 64, 57];
  }
  return powerCeiling(x, y);
}

// ----------------------------- sunlit courtyard -----------------------------

function courtyardWall(x, y) {
  if (y >= 14) {
    // Clean stone footing.
    if (y === 14 && (x === 0 || x % 4 !== 0)) return [184, 178, 160];
    return x % 4 === 0 ? [112, 113, 107] : [140, 140, 130];
  }
  if (x === 0 || x === 15) return x === 1 ? [148, 112, 68] : [102, 75, 44];
  if (y <= 1) return y === 0 ? [128, 96, 58] : [99, 73, 42];
  const panel = hashNoise(x >> 2, y >> 2, 331) * 9;
  let r = 234 + panel;
  let g = 226 + panel;
  let b = 207 + panel;
  if (y === 2) {
    r += 8;
    g += 8;
    b += 6;
  }
  return [quant(r), quant(g), quant(b)];
}

function courtyardWallWindow(x, y) {
  if (x >= 3 && x <= 12 && y >= 2 && y <= 10) {
    if (x === 3 || x === 12 || y === 2 || y === 10 || x === 7 || x === 8 || y === 5 || y === 6) {
      return y === 3 && (x === 4 || x === 5) ? [150, 114, 68] : [92, 67, 39];
    }
    if (y === 3) return [222, 242, 252];
    if (y >= 9) return [144, 193, 224];
    if ((x + y) % 5 === 0) return [225, 244, 253];
    return [173, 215, 238];
  }
  return courtyardWall(x, y);
}

function courtyardWallBrick(x, y) {
  const row = y >> 2;
  const offset = row % 2 === 0 ? 0 : 2;
  if (y % 4 === 0 || (x + offset) % 8 === 0) return [118, 118, 108];
  const tint = hashNoise((x + offset) >> 3, row, 341) * 16;
  let r = 176 + tint;
  let g = 170 + tint;
  let b = 153 + tint;
  if (y % 4 === 1) {
    r += 12;
    g += 12;
    b += 9;
  }
  return [quant(r), quant(g), quant(b)];
}

function courtyardFloor(x, y) {
  // Bright, calm grass with broad pixel patches and a few darker tufts.
  const patch = hashNoise(x >> 2, y >> 2, 351);
  let r = 94 + patch * 22;
  let g = 160 + patch * 30;
  let b = 70 + patch * 20;
  if (hashNoise(x >> 1, y >> 1, 353) > 0.82) {
    g += 13;
    r += 6;
  }
  return [quant(r), quant(g), quant(b)];
}

function courtyardFloorAlt(x, y) {
  const patch = hashNoise(x >> 2, y >> 2, 355);
  let r = 150 + patch * 18;
  let g = 122 + patch * 16;
  let b = 86 + patch * 14;
  if ((x + y * 3) % 13 === 0) {
    r -= 24;
    g -= 24;
    b -= 22;
  }
  return [quant(r), quant(g), quant(b)];
}

function courtyardCeiling(x, y) {
  const band = (y >> 2) % 3;
  return band === 0 ? [156, 198, 235] : band === 1 ? [166, 206, 240] : [174, 212, 243];
}

// Level Fun: pastel candy stripes, confetti walls, a plum-and-cream checker
// floor and warm tiled ceilings. All generated in code like the other themes.
function funWall(x, y) {
  const n = (noiseStep(x, y, 61) - 1) * 8;
  const mint = x % 8 < 4;
  let r = (mint ? 190 : 247) + n;
  let g = (mint ? 231 : 196) + n;
  let b = (mint ? 219 : 226) + n;
  if (x === 0) { r *= 0.82; g *= 0.82; b *= 0.82; }
  if (y === 0) { r *= 0.8; g *= 0.8; b *= 0.8; }
  if (y === 15) { r *= 0.64; g *= 0.64; b *= 0.66; }
  if (x % 8 === 3) { r += 14; g += 14; b += 14; }
  return [r, g, b];
}

function funWallConfetti(x, y) {
  const n = (noiseStep(x, y, 67) - 1) * 7;
  let r = 253 + n;
  let g = 233 + n;
  let b = 204 + n;
  const confetti = {
    '2,3': [255, 126, 176], '5,3': [118, 205, 208], '11,4': [255, 206, 106], '13,10': [255, 126, 176],
    '3,10': [169, 146, 255], '7,8': [118, 205, 208], '9,12': [255, 206, 106], '1,13': [255, 126, 176],
    '6,5': [255, 255, 255], '14,2': [118, 205, 208], '4,14': [255, 206, 106], '12,7': [169, 146, 255],
  };
  const dot = confetti[`${x},${y}`];
  if (dot) [r, g, b] = dot;
  if (y === 15) { r *= 0.7; g *= 0.7; b *= 0.72; }
  return [r, g, b];
}

function funWallFace(x, y) {
  let [r, g, b] = funWall(x, y);
  // A pixel smiley banner painted near the centre of some wall tiles.
  if (x >= 4 && x <= 11 && y >= 4 && y <= 11) {
    const dx = x - 7.5;
    const dy = y - 7.5;
    const d = Math.hypot(dx, dy);
    if (d <= 4.3 && d > 3.2) [r, g, b] = [255, 246, 210];
    if ((y === 6 && (x === 5 || x === 6 || x === 9 || x === 10)) || (y === 9 && x >= 6 && x <= 9) || (y === 10 && (x === 6 || x === 9))) [r, g, b] = [74, 36, 71];
  }
  return [r, g, b];
}

function funFloor(x, y) {
  const n = (noiseStep(x, y, 73) - 1) * 5;
  const tile = ((x >> 2) + (y >> 2)) & 1;
  let r = (tile ? 245 : 63) + n;
  let g = (tile ? 227 : 43) + n;
  let b = (tile ? 222 : 67) + n;
  if (x % 4 === 0 || y % 4 === 0) { r *= 0.8; g *= 0.8; b *= 0.82; }
  if ((x + y) % 11 === 0) { r += 7; g += 5; b += 5; }
  return [r, g, b];
}

function funCeiling(x, y) {
  const n = (noiseStep(x, y, 79) - 1) * 5;
  let r = 154 + n;
  let g = 124 + n;
  let b = 146 + n;
  if (x % 8 === 0 || y % 8 === 0) { r *= 0.74; g *= 0.74; b *= 0.78; }
  return [r, g, b];
}

function funCeilingLit(x, y) {
  let [r, g, b] = funCeiling(x, y);
  return [Math.min(255, r * 1.65 + 22), Math.min(255, g * 1.6 + 18), Math.min(255, b * 1.65 + 20)];
}

// ---------------------------------------------------------------- parking ---
// v1.12 late-wing surfaces: each of the five new themes gets its own material
// set instead of borrowing the warehouse / courtyard / pool / lobby palette.
function parkingWall(x, y) {
  const n = (hashNoise(x >> 2, y >> 3, 401) - 0.5) * 18;
  let v = 112 + n;
  if (y === 0 || y === 8) v -= 24;
  if (y === 1 || y === 9) v += 8;
  if (x === 0) v -= 26;
  if (hashNoise(x >> 1, 2, 403) > 0.76 && y > 8) v -= 16;
  if (y % 5 === 4 && x % 7 === 3) v -= 20;
  return [quant(v + 5), quant(v + 3), quant(v - 2)];
}

const PARKING_SIGN_P = ['11110', '10001', '10001', '11110', '10000', '10000', '10000', '10000'];
const PARKING_SIGN_ARROW = ['000010000', '000001000', '111111100', '111111110', '111111100', '000001000', '000010000'];

function parkingWallBay(x, y) {
  let [r, g, b] = parkingWall(x, y);
  if (x >= 3 && x <= 12 && y >= 2 && y <= 13) {
    [r, g, b] = [22, 52, 92];
    if (x === 3 || x === 12 || y === 2 || y === 13) [r, g, b] = [216, 226, 221];
    const col = x - 5;
    const row = y - 4;
    if (col >= 0 && col < 5 && row >= 0 && row < 8 && PARKING_SIGN_P[row][col] === '1') [r, g, b] = [244, 247, 235];
  }
  return [r, g, b];
}

function parkingWallStripe(x, y) {
  let [r, g, b] = parkingWall(x, y);
  if (y >= 5 && y <= 10) {
    const stripe = ((x + y * 2) % 9) < 4;
    if (y === 5 || y === 10) [r, g, b] = [34, 32, 26];
    else if (stripe) [r, g, b] = [230, 186, 50];
    else [r, g, b] = [40, 38, 30];
  }
  return [r, g, b];
}

function parkingWallArrow(x, y) {
  let [r, g, b] = parkingWall(x, y);
  if (x >= 3 && x <= 13 && y >= 3 && y <= 11) {
    [r, g, b] = [29, 69, 108];
    if (x === 3 || x === 13 || y === 3 || y === 11) [r, g, b] = [225, 232, 222];
    const col = x - 4;
    const row = y - 4;
    if (col >= 0 && col < 9 && row >= 0 && row < 7 && PARKING_SIGN_ARROW[row][col] === '1') [r, g, b] = [244, 238, 203];
  }
  return [r, g, b];
}

function parkingFloor(x, y) {
  const n = (hashNoise(x >> 1, y >> 1, 411) - 0.5) * 15;
  let v = 47 + n;
  if (y === 7 && x % 6 < 3) return [205, 161, 57];
  if (x === 0 || x === 1) return [188, 146, 50];
  if (hashNoise(x >> 2, y >> 2, 413) > 0.78) v -= 14;
  if ((x + y * 3) % 23 === 0) v += 20;
  return [quant(v + 3), quant(v + 2), quant(v - 1)];
}

function parkingFloorAlt(x, y) {
  const n = (noiseStep(x, y, 421) - 1) * 6;
  let v = 76 + n;
  if (x % 8 === 0 || y % 8 === 0) v -= 24;
  if (x === 2 || x === 3) return [194, 193, 180];
  return [quant(v + 4), quant(v + 2), quant(v - 2)];
}

function parkingCeiling(x, y) {
  let [r, g, b] = parkingWall(x, y);
  r *= 0.63; g *= 0.63; b *= 0.66;
  if (y >= 3 && y <= 4) [r, g, b] = [79, 111, 111];
  if (y === 5) [r, g, b] = [32, 38, 35];
  if (y >= 10 && y <= 11) [r, g, b] = [121, 76, 52];
  if (y === 12) [r, g, b] = [40, 34, 29];
  return [r, g, b];
}

function parkingCeilingLit(x, y) {
  let [r, g, b] = parkingCeiling(x, y);
  if (x >= 5 && x <= 10 && y >= 6 && y <= 9) [r, g, b] = [255, 209, 125];
  if (x >= 4 && x <= 11 && y === 5) [r, g, b] = [99, 77, 47];
  return [r, g, b];
}

// -------------------------------------------------------------- greenhouse ---
function greenhouseGlass(x, y) {
  if (x === 0 || x === 15 || y === 0 || y === 15 || x === 8 || y === 8) return [45, 79, 65];
  const n = (hashNoise(x >> 2, y >> 2, 431) - 0.5) * 18;
  let r = 137 + n;
  let g = 194 + n;
  let b = 165 + n;
  if ((x + y * 2) % 13 < 2 || (x === 4 && y < 6)) { r += 48; g += 37; b += 38; }
  return [quant(r), quant(g), quant(b)];
}

function greenhouseWallVine(x, y) {
  let [r, g, b] = greenhouseGlass(x, y);
  const stemX = 2 + Math.round(4.2 + Math.sin(y * 0.67) * 3.1);
  if ((x === stemX || x === stemX + 1) && y > 1) [r, g, b] = [52, 106, 59];
  if ((y === 4 || y === 8 || y === 12) && Math.abs(x - stemX) <= 3) [r, g, b] = (x + y) % 3 === 0 ? [127, 181, 88] : [71, 137, 70];
  if ((y === 3 && x === stemX + 2) || (y === 10 && x === stemX - 2)) [r, g, b] = [255, 201, 220];
  if (y === 6 && x === stemX - 1) [r, g, b] = [255, 221, 118];
  return [r, g, b];
}

function greenhouseWallBed(x, y) {
  if (y >= 10) {
    let [r, g, b] = greenhouseGlass(x, y);
    if (y === 10 || y === 15 || x === 0 || x === 15) [r, g, b] = [82, 56, 43];
    else if (y === 11) [r, g, b] = [94, 64, 46];
    else [r, g, b] = x % 4 < 2 ? [139, 83, 59] : [117, 68, 49];
    return [r, g, b];
  }
  if (y === 9) return [72, 52, 38];
  let [r, g, b] = greenhouseGlass(x, y);
  for (const px of [3, 8, 13]) {
    if (x === px && y >= 3 && y <= 9) [r, g, b] = [45, 102, 63];
    if (y >= 4 && y <= 6 && Math.abs(x - px) <= 1 && (x + y) % 2 === 0) [r, g, b] = [88, 156, 82];
    if (y === 2 && Math.abs(x - px) <= 1) [r, g, b] = px === 8 ? [255, 224, 118] : px === 3 ? [255, 158, 184] : [190, 173, 255];
  }
  return [r, g, b];
}

function greenhouseWallLeaf(x, y) {
  let [r, g, b] = greenhouseGlass(x, y);
  const dx = (x - 8) / 5.4;
  const dy = (y - 8) / 6.2;
  if (dx * dx + dy * dy <= 1) {
    const vein = Math.abs(x - 8) <= 0 || (dy > -0.75 && Math.abs(dx) < 0.22);
    [r, g, b] = vein ? [185, 217, 143] : dy < 0 ? [76, 137, 71] : [94, 153, 81];
  }
  return [r, g, b];
}

function greenhouseSoil(x, y) {
  const n = (noiseStep(x, y, 433) - 1) * 8;
  let r = 76 + n;
  let g = 61 + n;
  let b = 43 + n;
  if (hashNoise(x >> 2, y >> 2, 435) > 0.58) { r += 18; g += 21; b += 10; }
  if ((x * 5 + y * 3) % 29 === 0) [r, g, b] = [146, 183, 101];
  if ((x * 7 + y) % 37 === 0) [r, g, b] = [225, 173, 96];
  return [quant(r), quant(g), quant(b)];
}

function greenhousePath(x, y) {
  const n = (hashNoise(x >> 2, y >> 2, 437) - 0.5) * 16;
  const tile = ((x >> 2) + (y >> 2)) & 1;
  let v = (tile ? 170 : 152) + n;
  if (x % 4 === 0 || y % 4 === 0) v -= 37;
  if (hashNoise(x >> 2, y >> 2, 439) > 0.84) v += 4;
  if (x % 4 === 1 && y % 4 === 1 && hashNoise(x, y, 441) > 0.55) return [104, 138, 88];
  return [quant(v - 8), quant(v + 4), quant(v - 16)];
}

function greenhouseCeiling(x, y) {
  if (x === 0 || x === 15 || y === 0 || y === 15 || x === 8 || y === 8) return [54, 85, 69];
  return y < 8 ? [170, 211, 218] : [196, 226, 208];
}

function greenhouseCeilingLit(x, y) {
  let [r, g, b] = greenhouseCeiling(x, y);
  return [Math.min(255, r + 24), Math.min(255, g + 20), Math.min(255, b - 4)];
}

// ----------------------------------------------------------------- airport ---
function airportWallPanel(x, y) {
  const n = (noiseStep(x, y, 451) - 1) * 4;
  let r = 173 + n;
  let g = 194 + n;
  let b = 207 + n;
  if (x === 0 || x === 8 || y === 0 || y === 8) { r -= 42; g -= 40; b -= 36; }
  if (y === 1 || (y === 9 && x < 8)) { r += 13; g += 12; b += 10; }
  if ((x === 3 || x === 11) && (y === 3 || y === 11)) { r -= 33; g -= 30; b -= 29; }
  return [quant(r), quant(g), quant(b)];
}

function airportWallWindow(x, y) {
  if (x >= 2 && x <= 13 && y >= 2 && y <= 12) {
    if (x === 2 || x === 13 || y === 2 || y === 12 || x === 7) return [37, 53, 68];
    if (y === 3) return [184, 219, 233];
    const cloud = (y === 6 && (x === 5 || x === 6 || x === 10 || x === 11)) || (y === 7 && (x === 4 || x === 7 || x === 9 || x === 12));
    if (cloud) return [231, 241, 237];
    if (y >= 10) return [70, 118, 143];
    if ((x + y) % 7 === 0) return [175, 217, 234];
    return [104 + (y - 4) * 5, 157 + (y - 4) * 3, 188 + (y - 4) * 2];
  }
  return airportWallPanel(x, y);
}

function airportWallBoard(x, y) {
  if (x >= 1 && x <= 14 && y >= 2 && y <= 13) {
    if (x === 1 || x === 14 || y === 2 || y === 13) return [37, 49, 58];
    if (y === 3) return [225, 173, 72];
    if (y === 12) return [29, 76, 101];
    let [r, g, b] = [12, 23, 35];
    const row = Math.floor((y - 5) / 2);
    if (y >= 5 && y <= 10 && y % 2 === 1) {
      if (x >= 3 && x <= 7) [r, g, b] = (x + row * 3) % 3 === 0 ? [255, 218, 128] : [112, 204, 230];
      if (x >= 9 && x <= 12 && (x + row) % 2 === 0) [r, g, b] = [235, 241, 229];
    }
    return [r, g, b];
  }
  return airportWallPanel(x, y);
}

function airportWallGate(x, y) {
  let [r, g, b] = airportWallPanel(x, y);
  if (x >= 3 && x <= 13 && y >= 3 && y <= 12) {
    if (x === 3 || x === 13 || y === 3 || y === 12) [r, g, b] = [236, 243, 239];
    else [r, g, b] = [21, 76, 113];
  }
  if (y >= 5 && y <= 9 && x >= 4 && x <= 11) {
    const col = x - 4;
    const row = y - 5;
    if (col < 8) {
      const arrow = ['00001000', '00000100', '11111110', '11111111', '11111110', '00000100', '00001000'];
      if (arrow[row][col] === '1') [r, g, b] = [248, 235, 190];
    }
  }
  if (x >= 4 && x <= 6 && y >= 10 && y <= 11) [r, g, b] = [242, 190, 76];
  return [r, g, b];
}

function airportFloor(x, y) {
  const n = (hashNoise(x >> 1, y >> 1, 461) - 0.5) * 13;
  let r = 173 + n;
  let g = 187 + n;
  let b = 192 + n;
  if (y <= 1 || y >= 14) [r, g, b] = [47, 91, 117];
  if (y === 2 || y === 13) [r, g, b] = [221, 190, 112];
  if (x === 7 || x === 15) [r, g, b] = [122, 144, 151];
  if (hashNoise(x >> 2, y >> 2, 463) > 0.81) [r, g, b] = [213, 219, 215];
  return [quant(r), quant(g), quant(b)];
}

function airportCarpet(x, y) {
  const n = (noiseStep(x, y, 465) - 1) * 3;
  let [r, g, b] = [39 + n, 65 + n, 88 + n];
  if (x % 8 === 3 && y % 8 === 4) [r, g, b] = [196, 166, 103];
  if (x % 8 === 4 && y % 8 === 3) [r, g, b] = [109, 155, 177];
  if (y % 8 === 7) [r, g, b] = [28, 47, 68];
  return [r, g, b];
}

function airportCeiling(x, y) {
  const n = (noiseStep(x, y, 467) - 1) * 3;
  let r = 186 + n;
  let g = 200 + n;
  let b = 208 + n;
  if (x % 8 === 0 || y % 8 === 0) { r -= 37; g -= 35; b -= 31; }
  if (x >= 4 && x <= 11 && y >= 6 && y <= 9) {
    if (x === 4 || x === 11 || y === 6 || y === 9) [r, g, b] = [119, 138, 146];
    else [r, g, b] = [230, 248, 250];
  }
  return [quant(r), quant(g), quant(b)];
}

function airportCeilingLit(x, y) {
  let [r, g, b] = airportCeiling(x, y);
  if (x >= 5 && x <= 10 && y >= 7 && y <= 8) [r, g, b] = [249, 255, 255];
  return [Math.min(255, r + 10), Math.min(255, g + 9), Math.min(255, b + 8)];
}

// ------------------------------------------------------------------ cinema ---
function cinemaWall(x, y) {
  const pleat = x % 4 === 0 ? -18 : x % 4 === 2 ? 14 : 0;
  let r = 84 + pleat;
  let g = 23 + Math.round(pleat * 0.35);
  let b = 31 + Math.round(pleat * 0.45);
  if (y === 0 || y === 1) [r, g, b] = y === 0 ? [186, 146, 78] : [122, 86, 46];
  if (y === 15) [r, g, b] = [39, 25, 24];
  if (y === 2) [r, g, b] = [144, 103, 56];
  return [quant(r), quant(g), quant(b)];
}

function cinemaWallPoster(x, y) {
  let [r, g, b] = cinemaWall(x, y);
  if (x >= 2 && x <= 13 && y >= 2 && y <= 13) {
    if (x === 2 || x === 13 || y === 2 || y === 13) [r, g, b] = [201, 161, 88];
    else {
      const dy = y - 3;
      [r, g, b] = [41 + dy * 4, 28 + dy * 2, 76 + dy * 5];
      const dx = x - 7.5;
      const star = Math.abs(dx) + Math.abs(y - 7) * 0.8;
      if (star < 2.2) [r, g, b] = [250, 218, 131];
      if (star >= 2.2 && star < 2.9) [r, g, b] = [121, 190, 218];
      if (y >= 11 && (x === 4 || x === 5 || x === 6 || x === 8 || x === 9 || x === 11)) [r, g, b] = [233, 221, 193];
    }
  }
  return [r, g, b];
}

function cinemaWallSconce(x, y) {
  let [r, g, b] = cinemaWall(x, y);
  if (x >= 5 && x <= 10 && y >= 4 && y <= 10) {
    if (x === 7 || x === 8) [r, g, b] = y >= 5 && y <= 9 ? [255, 227, 149] : [195, 152, 77];
    if (y === 5 || y === 9) {
      if (x >= 6 && x <= 9) [r, g, b] = [255, 184, 94];
    }
  }
  if (y === 4 && x >= 4 && x <= 11) [r, g, b] = [142, 102, 54];
  if (y === 11 && x >= 5 && x <= 10) [r, g, b] = [60, 34, 28];
  return [r, g, b];
}

function cinemaCarpet(x, y) {
  const n = (noiseStep(x, y, 471) - 1) * 4;
  let [r, g, b] = [72 + n, 19 + n, 29 + n];
  const dx = Math.abs((x % 8) - 3.5);
  const dy = Math.abs((y % 8) - 3.5);
  if (dx + dy < 2.4) [r, g, b] = [139, 95, 50];
  if (dx + dy < 1.0) [r, g, b] = [224, 177, 88];
  if (y === 0 || x === 0) [r, g, b] = [48, 14, 21];
  return [r, g, b];
}

function cinemaFloorAlt(x, y) {
  const tile = ((x >> 3) + (y >> 3)) & 1;
  let [r, g, b] = tile ? [50, 28, 30] : [38, 22, 26];
  if (x % 8 === 0 || y % 8 === 0) [r, g, b] = [115, 82, 49];
  if ((x + y) % 9 === 0) [r, g, b] = [71, 40, 38];
  return [r, g, b];
}

function cinemaCeiling(x, y) {
  let v = 29 + (noiseStep(x, y, 473) - 1) * 3;
  let [r, g, b] = [v + 3, v, v + 2];
  if (x % 8 === 0 || y % 8 === 0) [r, g, b] = [68, 45, 37];
  if (((x % 8) === 3 || (x % 8) === 4) && ((y % 8) === 3 || (y % 8) === 4)) [r, g, b] = [220, 168, 91];
  return [r, g, b];
}

function cinemaCeilingLit(x, y) {
  let [r, g, b] = cinemaCeiling(x, y);
  return [Math.min(255, r + 22), Math.min(255, g + 16), Math.min(255, b + 10)];
}

// -------------------------------------------------------------------- ward ---
function wardTile(x, y) {
  const n = (hashNoise(x >> 2, y >> 2, 481) - 0.5) * 9;
  let r = 194 + n;
  let g = 221 + n;
  let b = 208 + n;
  if (x % 4 === 0 || y % 4 === 0) [r, g, b] = [129, 161, 151];
  if (y % 4 === 1 && x % 4 === 1) { r += 12; g += 10; b += 9; }
  return [quant(r), quant(g), quant(b)];
}

function wardWallDoor(x, y) {
  let [r, g, b] = wardTile(x, y);
  if (x >= 4 && x <= 11 && y >= 1 && y <= 15) {
    if (x === 4 || x === 11 || y === 1) [r, g, b] = [239, 245, 235];
    else if (x >= 8 && y >= 1 && y <= 8) [r, g, b] = y <= 3 ? [113, 183, 191] : [70, 126, 135];
    else if (y === 7 || y === 15) [r, g, b] = [55, 106, 108];
    else [r, g, b] = x % 3 === 0 ? [80, 135, 131] : [64, 116, 119];
    if (x === 10 && y === 9) [r, g, b] = [231, 231, 212];
  }
  if (x >= 5 && x <= 7 && y === 2) [r, g, b] = [193, 227, 216];
  return [r, g, b];
}

function wardWallCross(x, y) {
  let [r, g, b] = wardTile(x, y);
  if (x >= 3 && x <= 12 && y >= 2 && y <= 12) {
    if (x === 3 || x === 12 || y === 2 || y === 12) [r, g, b] = [84, 143, 131];
    else [r, g, b] = [224, 240, 226];
    const crossV = x >= 7 && x <= 8 && y >= 4 && y <= 10;
    const crossH = y >= 6 && y <= 7 && x >= 5 && x <= 10;
    if (crossV || crossH) [r, g, b] = [64, 152, 119];
  }
  return [r, g, b];
}

function wardWallCurtain(x, y) {
  let [r, g, b] = wardTile(x, y);
  if (y <= 10) {
    if (y === 0) [r, g, b] = [181, 198, 190];
    else if (y === 1) [r, g, b] = [91, 122, 118];
    else {
      const fold = x % 3 === 0 ? -19 : x % 3 === 1 ? 10 : 0;
      [r, g, b] = [143 + fold, 197 + fold, 189 + fold];
    }
    if (x === 7 && y > 2) [r, g, b] = [84, 132, 131];
  }
  return [r, g, b];
}

function wardFloor(x, y) {
  const tile = ((x >> 2) + (y >> 2)) & 1;
  const n = (noiseStep(x, y, 483) - 1) * 4;
  let [r, g, b] = tile ? [171 + n, 205 + n, 191 + n] : [184 + n, 216 + n, 204 + n];
  if (x % 4 === 0 || y % 4 === 0) [r, g, b] = [129, 166, 153];
  if (y === 7 && x % 8 < 4) [r, g, b] = [78, 143, 131];
  return [r, g, b];
}

function wardFloorAlt(x, y) {
  const n = (hashNoise(x >> 1, y >> 1, 485) - 0.5) * 10;
  let [r, g, b] = [161 + n, 185 + n, 173 + n];
  if (x % 8 === 0 || y % 8 === 0) [r, g, b] = [112, 136, 127];
  if ((x + y) % 17 === 0) [r, g, b] = [87, 134, 125];
  return [quant(r), quant(g), quant(b)];
}

function wardCeiling(x, y) {
  let v = 205 + (noiseStep(x, y, 487) - 1) * 3;
  let [r, g, b] = [v - 5, v + 3, v];
  if (x % 8 === 0 || y % 8 === 0) [r, g, b] = [125, 151, 143];
  if (x >= 4 && x <= 10 && y >= 6 && y <= 9) {
    if (x === 4 || x === 10 || y === 6 || y === 9) [r, g, b] = [122, 152, 144];
    else [r, g, b] = [229, 246, 240];
  }
  return [r, g, b];
}

function wardCeilingLit(x, y) {
  let [r, g, b] = wardCeiling(x, y);
  if (x >= 5 && x <= 9 && y >= 7 && y <= 8) [r, g, b] = [242, 255, 250];
  return [Math.min(255, r + 11), Math.min(255, g + 10), Math.min(255, b + 9)];
}

// ---------------------------------------------------------- v1.21 themes ---
// 紫晶圣堂: violet ashlar with pale ribbing, gold tracery and scattered stars.
function cathedralWall(x, y) {
  const n = hashNoise(x, y, 421);
  const rib = x % 6 < 2;
  const star = hashNoise(x >> 1, y >> 1, 919) > 0.94;
  let r = 35 + n * 12;
  let g = 26 + n * 9;
  let b = 76 + n * 22;
  if (rib) {
    r += 20;
    g += 15;
    b += 34;
  }
  if ((x === 3 || x === 11) && y % 4 !== 0) {
    r = 104;
    g = 78;
    b = 162;
  }
  if (star) {
    r = 186;
    g = 170;
    b = 255;
  }
  if (y === 0) {
    r += 22;
    g += 16;
    b += 30;
  }
  return [r, g, b];
}

function cathedralWindow(x, y) {
  const gx = x % 8 - 3.5;
  const gy = y % 8 - 3.5;
  const distance = Math.hypot(gx, gy);
  if (x % 8 === 0 || y % 8 === 0) return [22, 16, 38];
  if (distance < 1.4) return [214, 194, 255];
  if (distance < 2.5) return [156, 126, 246];
  if (distance < 3.6) return [92, 66, 180];
  return [44, 34 + ((x + y) % 4) * 5, 92];
}

function cathedralWallGlass(x, y) {
  const bay = Math.floor(x / 8);
  const lancet = x % 8;
  if (bay % 2 === 1 && y > 1 && y < 15) {
    const taper = y < 4 ? 4 - y : 0;
    if (lancet >= 2 + taper && lancet <= 5 - taper) return cathedralWindow(x, y);
  }
  return cathedralWall(x, y);
}

function cathedralFloor(x, y) {
  const tile = (Math.floor(x / 8) + Math.floor(y / 8)) % 2;
  const n = hashNoise(x, y, 733) * 12;
  let [r, g, b] = tile ? [38 + n, 28 + n, 74 + n] : [24 + n, 19 + n, 48 + n];
  if ((x % 8 === 4) !== (y % 8 === 4) && x % 8 > 0 && y % 8 > 0 && x % 8 < 7 && y % 8 < 7) {
    r += 20;
    g += 14;
    b += 40;
  }
  if ((x % 8 === 4) && (y % 8 === 4)) {
    r = 202;
    g = 186;
    b = 255;
  }
  return [r, g, b];
}

function cathedralFloorAlt(x, y) {
  const n = hashNoise(x, y, 811) * 10;
  const [r, g, b] = cathedralFloor(x, y);
  const diamond = Math.abs(x % 16 - 8) + Math.abs(y % 16 - 8);
  if (diamond === 8 || diamond === 7) return [112 + n, 86 + n, 176 + n];
  return [r + 10, g + 6, b + 16];
}

function cathedralCeiling(x, y) {
  const n = hashNoise(x, y, 211) * 10;
  const star = hashNoise(x, y, 331) > 0.86;
  let r = 16 + n;
  let g = 12 + n;
  let b = 38 + n * 1.4;
  if (star) {
    r = 170 + n * 4;
    g = 150 + n * 4;
    b = 242;
  }
  if ((x % 16 === 8 || y % 16 === 8) && !star) {
    r += 26;
    g += 18;
    b += 56;
  }
  return [r, g, b];
}

function cathedralCeilingLit(x, y) {
  const [r, g, b] = cathedralCeiling(x, y);
  const dx = x - 8;
  const dy = y - 8;
  const d = Math.hypot(dx, dy);
  if (d < 5.5) {
    const k = 1 - d / 5.5;
    return [Math.min(255, r + 120 * k), Math.min(255, g + 110 * k), Math.min(255, b + 145 * k)];
  }
  return [r, g, b];
}

// 藏骨堂: dark stone wall niches packed with bone and skull shapes.
function ossuaryWall(x, y) {
  const grain = hashNoise(x, y, 551) * 18;
  let r = 39 + grain;
  let g = 35 + grain * 0.9;
  let b = 29 + grain * 0.8;
  const gx = x % 8;
  const gy = y % 8;
  if (gx >= 2 && gx <= 5 && gy >= 1 && gy <= 6 && hashNoise(x >> 3, y >> 3, 811) > 0.32) {
    r = 146 + hashNoise(x, y, 3) * 40;
    g = 132 + hashNoise(x, y, 4) * 32;
    b = 106 + hashNoise(x, y, 5) * 24;
    if (gy === 3 && (gx === 3 || gx === 4)) {
      r = 42;
      g = 36;
      b = 28;
    }
    if (gy === 6 && (gx === 3 || gx === 5)) {
      r = 48;
      g = 42;
      b = 33;
    }
  }
  if (x % 8 === 0) {
    r = 24 + grain * 0.4;
    g = 22 + grain * 0.35;
    b = 19 + grain * 0.3;
  }
  return [r, g, b];
}

function ossuaryWallNiche(x, y) {
  const grain = hashNoise(x, y, 613) * 16;
  const arch = Math.hypot((x % 16) - 7.5, y - 5) < 6.5;
  if (arch && y > 1) {
    const bone = hashNoise(x, y, 223);
    return [42 + bone * 30, 34 + bone * 24, 28 + bone * 18];
  }
  return [62 + grain, 56 + grain, 45 + grain];
}

function ossuaryFloor(x, y) {
  const tile = (Math.floor(x / 8) + Math.floor(y / 8)) % 2;
  const n = hashNoise(x, y, 861) * 20;
  const dust = hashNoise(x >> 2, y >> 2, 401) > 0.82 ? 22 : 0;
  return [tile ? 40 + n + dust : 32 + n + dust, tile ? 36 + n + dust * 0.8 : 29 + n + dust * 0.8, tile ? 30 + n + dust * 0.6 : 25 + n + dust * 0.6];
}

function ossuaryFloorAlt(x, y) {
  const n = hashNoise(x, y, 921) * 14;
  return [58 + n, 51 + n, 40 + n];
}

function ossuaryCeiling(x, y) {
  const n = hashNoise(x, y, 311) * 12;
  return [22 + n, 19 + n, 16 + n];
}

// 凯蒂的玩具屋: pastel blue walls with pink polka dots and little stars.
function toyWall(x, y) {
  const gx = x % 8;
  const gy = y % 8;
  const dot = Math.hypot(gx - 3.5, gy - 3.5) < 2.2;
  if (dot) return [246, 178, 208];
  const band = x % 16 < 8;
  let [r, g, b] = band ? [132, 190, 226] : [118, 170, 214];
  if (hashNoise(x, y, 447) > 0.93) [r, g, b] = [255, 232, 158];
  return [r, g, b];
}

function toyWallStar(x, y) {
  const [r, g, b] = toyWall(x, y);
  const sx = (x % 8) - 3.5;
  const sy = (y % 8) - 3.5;
  if (Math.abs(sx) + Math.abs(sy) < 1.7) return [255, 236, 158];
  return [r, g, b];
}

function toyFloor(x, y) {
  const tile = (Math.floor(x / 8) + Math.floor(y / 8)) % 2;
  const n = hashNoise(x, y, 551) * 8;
  return tile ? [234 + n, 210 + n, 223 + n] : [174 + n, 208 + n, 236 + n];
}

function toyFloorAlt(x, y) {
  const cellX = Math.floor(x / 8);
  const cellY = Math.floor(y / 8);
  const n = hashNoise(x, y, 655) * 8;
  if ((cellX + cellY) % 2 === 0) return [250 + n, 214 + n, 152 + n];
  return toyFloor(x, y);
}

function toyCeiling(x, y) {
  const n = hashNoise(x, y, 751) * 8;
  const cloud = hashNoise(x >> 1, y >> 1, 852) > 0.86;
  return cloud ? [255, 250, 238] : [218 + n, 232 + n, 244 + n];
}

function toyCeilingLit(x, y) {
  const [r, g, b] = toyCeiling(x, y);
  if (Math.hypot(x - 8, y - 8) < 4.8) return [252, 246, 225];
  return [r, g, b];
}

// 镜中马戏团: red / cream canvas stripes, worn sawdust floor.
function circusWall(x, y) {
  const stripe = ((x + Math.floor(y / 6)) % 8) < 4;
  const n = hashNoise(x, y, 733) * 16;
  if (stripe) return [128 + n, 36 + n * 0.4, 40 + n * 0.4];
  return [214 + n * 0.5, 188 + n * 0.5, 142 + n * 0.5];
}

function circusWallMirror(x, y) {
  const gx = x % 8 - 3.5;
  const gy = y % 8 - 3.5;
  if (Math.abs(gx) < 3 && Math.abs(gy) < 3.2) {
    const shine = (x + y) % 7;
    const base = 90 + shine * 10;
    return [base * 0.82, base * 0.94, base + 34];
  }
  return circusWall(x, y);
}

function circusFloor(x, y) {
  const n = hashNoise(x, y, 861) * 24;
  const fleck = hashNoise(x >> 1, y >> 1, 222) > 0.8 ? 18 : 0;
  return [94 + n + fleck, 74 + n * 0.9 + fleck, 48 + n * 0.7 + fleck * 0.6];
}

function circusFloorAlt(x, y) {
  const ring = Math.abs(Math.hypot((x % 16) - 8, (y % 16) - 8) - 6.2) < 1.1;
  if (ring) return [236, 222, 176];
  return [70 + hashNoise(x, y, 337) * 18, 34 + hashNoise(x, y, 338) * 12, 38 + hashNoise(x, y, 339) * 12];
}

function circusCeiling(x, y) {
  const stripe = ((x + Math.floor(y / 6)) % 10) < 5;
  if (stripe) return [52, 28, 30];
  return [92, 66, 44];
}

function circusCeilingLit(x, y) {
  const [r, g, b] = circusCeiling(x, y);
  if (Math.hypot(x - 8, y - 8) < 4.2) return [255, 218, 150];
  return [r, g, b];
}

// 藏骨堂 wall wash for the warehouse structure.
const boneWash = (fn) => (x, y) => {
  const [r, g, b] = fn(x, y);
  const lum = r * 0.3 + g * 0.59 + b * 0.11;
  const grain = hashNoise(x, y, 913) * 14;
  return [36 + lum * 0.28 + grain, 31 + lum * 0.25 + grain * 0.9, 25 + lum * 0.2 + grain * 0.8];
};

// ------------------------------------------------------- v1.22 Level 188 ---
// 百叶窗: yellowed wallpaper crossed by blurred bands of window light.
function blindsWall(x, y) {
  const n = hashNoise(x, y, 613) * 12;
  const seam = x % 8 === 0 || y % 8 === 0;
  const band = y % 6 === 0;
  let r = 142 + n;
  let g = 123 + n;
  let b = 94 + n;
  if (band) {
    r -= 18;
    g -= 16;
    b -= 12;
  }
  if (seam) {
    r -= 22;
    g -= 19;
    b -= 15;
  }
  return [r, g, b];
}

function blindsWindow(x, y) {
  const n = hashNoise(x, y, 811) * 10;
  if (x < 2 || x > 13 || y < 1 || y > 14) return [62 + n, 46 + n, 32 + n];
  const s = y % 4;
  if (s === 0) return [182 + n, 160 + n, 118 + n];
  if (s === 1) return [150 + n, 132 + n, 94 + n];
  if (s === 2) return [26 + n, 22 + n, 18 + n];
  return [214 + n, 190 + n, 140 + n];
}

function blindsWallWindow(x, y) {
  if (x >= 3 && x <= 12 && y >= 2 && y <= 13) return blindsWindow(x, y);
  return blindsWall(x, y);
}

function blindsFloor(x, y) {
  const n = hashNoise(x, y, 701) * 18;
  const weave = (x + y) % 3 === 0 ? 9 : 0;
  return [96 + n + weave, 82 + n + weave * 0.9, 61 + n + weave * 0.7];
}

function blindsFloorAlt(x, y) {
  const n = hashNoise(x, y, 733) * 14;
  const plank = x % 8 === 0;
  return [75 + n + (plank ? -16 : 0), 58 + n + (plank ? -12 : 0), 38 + n + (plank ? -9 : 0)];
}

function blindsCeiling(x, y) {
  const n = hashNoise(x, y, 751) * 10;
  const stain = hashNoise(x >> 1, y >> 1, 822) > 0.86 ? 16 : 0;
  return [168 + n - stain, 154 + n - stain, 126 + n - stain * 0.8];
}

function blindsCeilingLit(x, y) {
  const [r, g, b] = blindsCeiling(x, y);
  if (x >= 5 && x <= 10 && y >= 6 && y <= 9) return [248, 226, 176];
  return [Math.min(255, r + 14), Math.min(255, g + 12), Math.min(255, b + 10)];
}

// v1.13.2 Red Room: warehouse architecture, drowned in dried blood-red paint
// with damp/mould patches creeping in from the lower corners.
const redRoomSurface = (fn, mould = 0.22) => (x, y) => {
  const [r, g, b] = fn(x, y);
  const lum = r * 0.3 + g * 0.55 + b * 0.15;
  const mouldRoll = hashNoise(x >> 1, (y + 3) >> 1, 913 + (x > 8 ? 17 : 0));
  if (y > 5 && mouldRoll < mould + (y > 11 ? 0.12 : 0)) {
    const fleck = hashNoise(x, y, 271) * 16;
    return [22 + fleck * 0.5, 34 + fleck, 24 + fleck * 0.55];
  }
  return [Math.min(255, 38 + lum * 0.82), Math.min(255, 6 + lum * 0.24), Math.min(255, 8 + lum * 0.22)];
};

// ------------------------------------------------------- v1.26 hotel / cheat ---
// LEVEL 188 from the reference easter-egg tutorial: warm cream hotel walls,
// dark patterned carpet, framed landscape paintings, wooden doors and a brass
// "188" plaque. Not the old dark blinds-office look.
function hotel188Wall(x, y) {
  const n = hashNoise(x, y, 1201) * 9;
  let r = 205 + n;
  let g = 194 + n;
  let b = 170 + n;
  if (y === 7 || y === 8) {
    r -= 22; g -= 20; b -= 17;
  } else if (y >= 12) {
    const panel = x % 5;
    r = 123 + n + (panel === 0 ? 18 : 0);
    g = 93 + n + (panel === 1 ? 10 : 0);
    b = 64 + n + (panel === 2 ? 8 : 0);
    if (panel === 0) { r -= 32; g -= 25; b -= 18; }
  }
  if (y === 15) { r -= 28; g -= 24; b -= 20; }
  return [r, g, b];
}

function hotel188WallPainting(x, y) {
  if (x >= 3 && x <= 12 && y >= 2 && y <= 10) {
    if (x <= 4 || x >= 11 || y <= 3 || y >= 9) return [103, 74, 34];
    if (y === 8) return [68, 96, 58];
    const mountain = y > 5 && y < 8 && Math.abs(x - 7) < 3;
    if (mountain) return [74, 78, 59];
    return [146 + (x % 2) * 7, 175 + (y % 2) * 6, 200 + (x % 3) * 5];
  }
  return hotel188Wall(x, y);
}

function hotel188WallDoor(x, y) {
  if (x >= 4 && x <= 11 && y >= 2) {
    if (x === 4 || x === 11 || y === 2 || x === 7) {
      return [54 + hashNoise(x, y, 1221) * 8, 36, 22];
    }
    const plank = (x === 5 || x === 9) ? 14 : 0;
    const grain = hashNoise(x, y, 1223) * 12;
    if (y >= 10 && y <= 12 && x >= 9) return [214, 174, 76];
    return [118 + plank + grain, 74 + grain * 0.7, 39 + grain * 0.5];
  }
  return hotel188Wall(x, y);
}

function hotel188WallNumber(x, y) {
  if (x >= 3 && x <= 12 && y >= 3 && y <= 9) {
    if (x <= 4 || x >= 11 || y <= 4 || y >= 8) return [109, 82, 35];
    const digit = x <= 6 ? 1 : x <= 9 ? 8 : 8;
    const localX = (x - 5) % 4;
    const inOne = digit === 1 && localX === 1 && y >= 5 && y <= 7;
    const inEight = digit === 8 && y >= 5 && y <= 7 && (localX === 1 || localX === 2) && y !== 6;
    if (inOne || inEight) return [231, 197, 108];
    return [43, 35, 28];
  }
  return hotel188Wall(x, y);
}

function hotel188WallGlass(x, y) {
  if (x >= 2 && x <= 13 && y >= 2 && y <= 14) {
    if (x === 7 || y === 8 || x === 2 || x === 13) return [66, 62, 56];
    const sheen = (x + y) % 9 === 0 ? 20 : 0;
    return [86 + sheen, 107 + sheen, 111 + sheen];
  }
  return hotel188Wall(x, y);
}

function hotel188Carpet(x, y) {
  const n = hashNoise(x, y, 1231) * 13;
  const diamond = Math.abs((x % 8) - 4) + Math.abs((y % 8) - 4);
  if (diamond === 4) return [120 + n, 47 + n * 0.5, 42 + n * 0.5];
  if (diamond === 0) return [158 + n, 126 + n * 0.6, 60 + n * 0.5];
  return [67 + n, 44 + n * 0.7, 39 + n * 0.6];
}

function hotel188Tile(x, y) {
  const n = hashNoise(x, y, 1241) * 10;
  const grout = x % 8 === 0 || y % 8 === 0;
  if (grout) return [128 + n, 114 + n, 93 + n];
  return [184 + n, 170 + n, 143 + n];
}

function hotel188Ceiling(x, y) {
  const n = hashNoise(x, y, 1251) * 8;
  const seam = x % 8 === 0 || y % 8 === 0;
  return seam ? [150 + n, 138 + n, 117 + n] : [205 + n, 194 + n, 174 + n];
}

function hotel188CeilingLit(x, y) {
  if (Math.hypot(x - 8, y - 8) < 4.4) return [255, 238, 194];
  return hotel188Ceiling(x, y);
}

function cheat363Wall(x, y) {
  const n = hashNoise(x, y, 1301) * 7;
  const seam = x === 0 || y === 0;
  return seam ? [188 + n, 186 + n, 180 + n] : [232 + n, 230 + n, 224 + n];
}

function cheat363WallDoor(x, y) {
  if (x >= 4 && x <= 11 && y >= 2) {
    if (x === 4 || x === 11 || y === 2) return [61, 44, 29];
    return [112 + hashNoise(x, y, 1311) * 8, 78, 46];
  }
  return cheat363Wall(x, y);
}

function cheat363Floor(x, y) {
  const n = hashNoise(x, y, 1321) * 8;
  return [211 + n, 207 + n, 199 + n];
}

function cheat363FloorAlt(x, y) {
  const n = hashNoise(x, y, 1331) * 7;
  return (x + y) % 12 < 3 ? [190 + n, 186 + n, 180 + n] : [218 + n, 214 + n, 206 + n];
}

function cheat363Ceiling(x, y) {
  const n = hashNoise(x, y, 1341) * 6;
  return x % 8 === 0 || y % 8 === 0 ? [198 + n, 195 + n, 188 + n] : [232 + n, 229 + n, 222 + n];
}

function cheat363CeilingLit(x, y) {
  if (Math.hypot(x - 8, y - 8) < 5) return [255, 252, 238];
  return cheat363Ceiling(x, y);
}

const surfaceBuilders = {
  redroom: {
    walls: [
      { fn: redRoomSurface(warehouseWall, 0.2), weight: 56 },
      { fn: redRoomSurface(warehouseWallShutter, 0.32), weight: 12 },
      { fn: redRoomSurface(warehouseWallHazard, 0.26), weight: 12 },
      { fn: redRoomSurface(warehouseWallCable, 0.4), weight: 20 },
    ],
    floor: redRoomSurface(warehouseFloor, 0.16),
    floorAlt: redRoomSurface(warehouseFloorAlt, 0.24),
    ceiling: redRoomSurface(warehouseCeiling, 0.3),
    ceilingAlt: redRoomSurface(warehouseCeilingAlt, 0.34),
    ceilingLit: (x, y) => {
      const [r, g, b] = warehouseCeilingLit(x, y);
      return [Math.min(255, 90 + r * 0.6), 22 + g * 0.16, 17 + b * 0.14];
    },
  },
  lobby: {
    walls: [{ fn: lobbyWall, weight: 100 }],
    floor: lobbyFloor,
    floorAlt: lobbyFloorAlt,
    ceiling: lobbyCeiling,
    ceilingAlt: lobbyCeilingAlt,
    ceilingLit: lobbyCeilingLit,
  },
  warehouse: {
    walls: [{ fn: warehouseWall, weight: 80 }, { fn: warehouseWallShutter, weight: 7 }, { fn: warehouseWallHazard, weight: 7 }, { fn: warehouseWallCable, weight: 6 }],
    floor: warehouseFloor,
    floorAlt: warehouseFloorAlt,
    ceiling: warehouseCeiling,
    ceilingAlt: warehouseCeilingAlt,
    ceilingLit: warehouseCeilingLit,
  },
  pool: {
    walls: [{ fn: poolWall, weight: 78 }, { fn: poolWallMosaic, weight: 8 }, { fn: poolWallDamaged, weight: 6 }, { fn: poolWallDepth, weight: 8 }],
    floor: poolFloor,
    floorAlt: poolFloorAlt,
    ceiling: poolCeiling,
    ceilingAlt: poolCeilingAlt,
    ceilingLit: poolCeilingLit,
  },
  power: {
    walls: [{ fn: powerWall, weight: 80 }, { fn: powerWallHazard, weight: 8 }, { fn: powerWallControl, weight: 6 }, { fn: powerWallCable, weight: 6 }],
    floor: powerFloor,
    floorAlt: powerFloorAlt,
    ceiling: powerCeiling,
    ceilingAlt: powerCeilingAlt,
    ceilingLit: powerCeilingLit,
  },
  courtyard: {
    walls: [{ fn: courtyardWall, weight: 54 }, { fn: courtyardWallWindow, weight: 26 }, { fn: courtyardWallBrick, weight: 20 }],
    floor: courtyardFloor,
    floorAlt: courtyardFloorAlt,
    ceiling: courtyardCeiling,
    ceilingAlt: courtyardCeiling,
    ceilingLit: courtyardCeiling,
  },
  fun: {
    walls: [{ fn: funWall, weight: 60 }, { fn: funWallConfetti, weight: 25 }, { fn: funWallFace, weight: 15 }],
    floor: funFloor,
    floorAlt: funFloor,
    ceiling: funCeiling,
    ceilingAlt: funCeiling,
    ceilingLit: funCeilingLit,
  },
  parking: {
    walls: [{ fn: parkingWall, weight: 46 }, { fn: parkingWallBay, weight: 18 }, { fn: parkingWallStripe, weight: 20 }, { fn: parkingWallArrow, weight: 16 }],
    floor: parkingFloor,
    floorAlt: parkingFloorAlt,
    ceiling: parkingCeiling,
    ceilingAlt: parkingCeiling,
    ceilingLit: parkingCeilingLit,
  },
  greenhouse: {
    walls: [{ fn: greenhouseGlass, weight: 38 }, { fn: greenhouseWallVine, weight: 24 }, { fn: greenhouseWallBed, weight: 20 }, { fn: greenhouseWallLeaf, weight: 18 }],
    floor: greenhouseSoil,
    floorAlt: greenhousePath,
    ceiling: greenhouseCeiling,
    ceilingAlt: greenhouseCeiling,
    ceilingLit: greenhouseCeilingLit,
  },
  airport: {
    walls: [{ fn: airportWallPanel, weight: 38 }, { fn: airportWallWindow, weight: 24 }, { fn: airportWallBoard, weight: 22 }, { fn: airportWallGate, weight: 16 }],
    floor: airportFloor,
    floorAlt: airportCarpet,
    ceiling: airportCeiling,
    ceilingAlt: airportCeiling,
    ceilingLit: airportCeilingLit,
  },
  cinema: {
    walls: [{ fn: cinemaWall, weight: 46 }, { fn: cinemaWallPoster, weight: 22 }, { fn: cinemaWallSconce, weight: 20 }, { fn: cinemaWall, weight: 12 }],
    floor: cinemaCarpet,
    floorAlt: cinemaFloorAlt,
    ceiling: cinemaCeiling,
    ceilingAlt: cinemaCeiling,
    ceilingLit: cinemaCeilingLit,
  },
  ward: {
    walls: [{ fn: wardTile, weight: 40 }, { fn: wardWallDoor, weight: 22 }, { fn: wardWallCross, weight: 18 }, { fn: wardWallCurtain, weight: 20 }],
    floor: wardFloor,
    floorAlt: wardFloorAlt,
    ceiling: wardCeiling,
    ceilingAlt: wardCeiling,
    ceilingLit: wardCeilingLit,
  },
  blinds: {
    walls: [
      { fn: blindsWall, weight: 58 },
      { fn: blindsWallWindow, weight: 26 },
      { fn: blindsWindow, weight: 16 },
    ],
    floor: blindsFloor,
    floorAlt: blindsFloorAlt,
    ceiling: blindsCeiling,
    ceilingAlt: blindsCeiling,
    ceilingLit: blindsCeilingLit,
  },
  cathedral: {
    walls: [
      { fn: cathedralWall, weight: 54 },
      { fn: cathedralWallGlass, weight: 24 },
      { fn: cathedralWindow, weight: 14 },
      { fn: cathedralWall, weight: 8 },
    ],
    floor: cathedralFloor,
    floorAlt: cathedralFloorAlt,
    ceiling: cathedralCeiling,
    ceilingAlt: cathedralCeiling,
    ceilingLit: cathedralCeilingLit,
  },
  ossuary: {
    walls: [
      { fn: ossuaryWall, weight: 62 },
      { fn: ossuaryWallNiche, weight: 18 },
      { fn: boneWash(warehouseWallShutter), weight: 12 },
      { fn: ossuaryWall, weight: 8 },
    ],
    floor: ossuaryFloor,
    floorAlt: ossuaryFloorAlt,
    ceiling: ossuaryCeiling,
    ceilingAlt: ossuaryCeiling,
    ceilingLit: (x, y) => [Math.min(255, 42 + hashNoise(x, y, 7) * 14), 34, 26],
  },
  toyroom: {
    walls: [
      { fn: toyWall, weight: 70 },
      { fn: toyWallStar, weight: 30 },
    ],
    floor: toyFloor,
    floorAlt: toyFloorAlt,
    ceiling: toyCeiling,
    ceilingAlt: toyCeiling,
    ceilingLit: toyCeilingLit,
  },
  circus: {
    walls: [
      { fn: circusWall, weight: 60 },
      { fn: circusWallMirror, weight: 20 },
      { fn: circusWall, weight: 20 },
    ],
    floor: circusFloor,
    floorAlt: circusFloorAlt,
    ceiling: circusCeiling,
    ceilingAlt: circusCeiling,
    ceilingLit: circusCeilingLit,
  },
};

// The dusk carnival reuses the sunny courtyard's block materials under a
// completely different sunset look; the endless mall reuses the lobby walls
// under pink/cyan neon lighting.
surfaceBuilders.carnival = surfaceBuilders.courtyard;
surfaceBuilders.mall = surfaceBuilders.pool;
  surfaceBuilders.office = surfaceBuilders.warehouse;
  surfaceBuilders.lightsout = surfaceBuilders.office;
surfaceBuilders.run = surfaceBuilders.lobby;
surfaceBuilders.partyhall = surfaceBuilders.fun;
surfaceBuilders.manila = surfaceBuilders.lobby;
surfaceBuilders.portal = surfaceBuilders.office;
surfaceBuilders.hotel188 = {
  walls: [
    // v1.46 — no random painted doors or number plaques. Every enterable hotel
    // room now has a real side-door panel; fake wall-texture doors made the
    // corridor look full of rooms that did not exist.
    { fn: hotel188Wall, weight: 62 },
    { fn: hotel188WallPainting, weight: 18 },
    { fn: hotel188WallGlass, weight: 20 },
  ],
  floor: hotel188Carpet,
  floorAlt: hotel188Tile,
  ceiling: hotel188Ceiling,
  ceilingAlt: hotel188Ceiling,
  ceilingLit: hotel188CeilingLit,
};
surfaceBuilders.cheat363 = {
  walls: [
    { fn: cheat363Wall, weight: 78 },
    { fn: cheat363WallDoor, weight: 22 },
  ],
  floor: cheat363Floor,
  floorAlt: cheat363FloorAlt,
  ceiling: cheat363Ceiling,
  ceilingAlt: cheat363Ceiling,
  ceilingLit: cheat363CeilingLit,
};

const surfaceCache = new Map();

function buildThemeTextures(theme) {
  const builders = surfaceBuilders[theme];
  const colorMap = new Map();
  const palette = [0];
  const indexFor = (r, g, b) => {
    const key = (r << 16) | (g << 8) | b;
    if (colorMap.has(key)) return colorMap.get(key);
    const index = palette.length;
    colorMap.set(key, index);
    palette.push(abgrFromRgb(r, g, b));
    return index;
  };
  const makeSurface = (fn) => {
    const data = new Uint8Array(256);
    for (let y = 0; y < 16; y += 1) {
      for (let x = 0; x < 16; x += 1) {
        const [r, g, b] = fn(x, y);
        data[y * 16 + x] = indexFor(clampByte(r), clampByte(g), clampByte(b));
      }
    }
    return { w: 16, h: 16, data };
  };
  const walls = builders.walls.map((entry) => makeSurface(entry.fn));
  const wallWeights = builders.walls.map((entry) => entry.weight);
  const wallThresholds = [];
  let totalWeight = 0;
  for (const weight of wallWeights) {
    totalWeight += weight;
    wallThresholds.push(totalWeight);
  }
  return {
    theme,
    walls,
    wallWeights,
    wallThresholds,
    wallWeightTotal: totalWeight,
    floor: makeSurface(builders.floor),
    floorAlt: makeSurface(builders.floorAlt),
    ceiling: makeSurface(builders.ceiling),
    ceilingAlt: makeSurface(builders.ceilingAlt),
    ceilingLit: makeSurface(builders.ceilingLit),
    palette: Uint32Array.from(palette),
  };
}

export function getThemeTextures(theme) {
  if (!surfaceCache.has(theme)) surfaceCache.set(theme, buildThemeTextures(theme));
  return surfaceCache.get(theme);
}

/**
 * Builds a 32-level (quantized brightness/fog) lookup table for a palette.
 * Level 0 becomes fog colour, level 31 becomes the original palette colour.
 */
export function buildShadeLut(palette, fogRgb) {
  const levels = 64;
  const size = palette.length;
  const lut = new Uint32Array(levels * size);
  const fogR = fogRgb[0];
  const fogG = fogRgb[1];
  const fogB = fogRgb[2];
  for (let level = 0; level < levels; level += 1) {
    const t = level / (levels - 1);
    const base = level * size;
    for (let index = 1; index < size; index += 1) {
      const color = palette[index];
      const a = (color >>> 24) & 255;
      if (!a) continue;
      const r = color & 255;
      const g = (color >>> 8) & 255;
      const b = (color >>> 16) & 255;
      const rr = Math.round(fogR + (r - fogR) * t);
      const gg = Math.round(fogG + (g - fogG) * t);
      const bb = Math.round(fogB + (b - fogB) * t);
      lut[base + index] = ((a << 24) | (bb << 16) | (gg << 8) | rr) >>> 0;
    }
  }
  return lut;
}

let skyTextureCache = null;

/**
 * A clear, chunky Minecraft-like sky: a clean banded blue gradient. 256x96
 * texels, sampled directly while the raycaster paints the upper half of an
 * open-sky level. Keeping it free of clutter matches the bright yard mood.
 */
export function getSkyTexture() {
  if (skyTextureCache) return skyTextureCache;
  const w = 256;
  const h = 96;
  const data = new Uint32Array(w * h);
  const zenith = [82, 150, 228];
  const mid = [137, 193, 239];
  const horizon = [211, 233, 249];
  for (let y = 0; y < h; y += 1) {
    const raw = y / (h - 1);
    const t = Math.round(raw * 18) / 18;
    let color;
    if (t < 0.55) {
      const k = t / 0.55;
      color = zenith.map((v, i) => Math.round(v + (mid[i] - v) * k));
    } else {
      const k = (t - 0.55) / 0.45;
      color = mid.map((v, i) => Math.round(v + (horizon[i] - v) * k));
    }
    const pixel = abgrFromRgb(color[0], color[1], color[2]);
    data.fill(pixel, y * w, (y + 1) * w);
  }
  // Deliberately cloudless: the reference mood is a clean open blue sky.
  const cloudClusters = [];
  for (const [cx, cy, cw, ch] of cloudClusters) {
    for (let j = 0; j < ch; j += 1) {
      const inset = j === 0 ? 1 : 0;
      const start = Math.max(0, cw - inset * 2);
      const color =
        j === ch - 1 ? [201, 224, 244] : j === 0 ? [255, 255, 255] : [244, 249, 255];
      const pixel = abgrFromRgb(color[0], color[1], color[2]);
      for (let i = inset; i < start; i += 1) {
        const x0 = (cx + i) * 8;
        const y0 = (cy + j) * 8;
        if (x0 < 0 || x0 + 8 > w || y0 < 0 || y0 + 8 > h) continue;
        for (let y = y0; y < y0 + 8; y += 1) data.fill(pixel, y * w + x0, y * w + x0 + 8);
      }
    }
  }
  skyTextureCache = { w, h, data };
  return skyTextureCache;
}

// ---------------------------------------------------------------------------
// Pixel sprite builder
// ---------------------------------------------------------------------------

class Pix {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.grid = new Uint8Array(w * h);
    this.chars = new Map();
    this.palette = [0];
  }

  define(ch, hex) {
    if (!this.chars.has(ch)) {
      this.chars.set(ch, this.palette.length);
      this.palette.push(hexToAbgr(hex));
    }
    return this;
  }

  px(x, y, ch) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    const index = this.chars.get(ch);
    if (index !== undefined) this.grid[y * this.w + x] = index;
    return this;
  }

  clear(x, y) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.grid[y * this.w + x] = 0;
    return this;
  }

  rect(x, y, w, h, ch) {
    const index = this.chars.get(ch);
    if (index === undefined) return this;
    for (let yy = Math.max(0, y); yy < Math.min(this.h, y + h); yy += 1) {
      for (let xx = Math.max(0, x); xx < Math.min(this.w, x + w); xx += 1) {
        this.grid[yy * this.w + xx] = index;
      }
    }
    return this;
  }

  mirror(x, y, w, h, ch) {
    this.rect(x, y, w, h, ch);
    this.rect(this.w - x - w, y, w, h, ch);
    return this;
  }

  mirrorPx(x, y, ch) {
    this.px(x, y, ch);
    this.px(this.w - 1 - x, y, ch);
    return this;
  }

  finish() {
    return { w: this.w, h: this.h, data: this.grid, palette: Uint32Array.from(this.palette) };
  }
}

const FONT3 = {
  E: ['111', '100', '110', '100', '111'],
  X: ['101', '101', '010', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  T: ['111', '010', '010', '010', '010'],
};

function drawText(pix, text, x, y, ch, scale = 1) {
  let cursor = x;
  for (const letter of text) {
    const glyph = FONT3[letter];
    if (glyph) {
      for (let row = 0; row < 5; row += 1) {
        for (let col = 0; col < 3; col += 1) {
          if (glyph[row][col] === '1') {
            pix.rect(cursor + col * scale, y + row * scale, scale, scale, ch);
          }
        }
      }
    }
    cursor += 4 * scale;
  }
}

// ---------------------------------------------------------------------------
// Item sprites (16x16)
// ---------------------------------------------------------------------------

function buildFuse() {
  const p = new Pix(16, 16);
  p.define('k', '#3b2a14').define('c', '#b97b31').define('C', '#e1aa58').define('y', '#ebe0c4').define('Y', '#fff5da').define('o', '#d88924').define('a', '#ffb23d').define('A', '#ffd36e');
  p.rect(6, 1, 4, 3, 'k').rect(7, 1, 2, 3, 'c').px(7, 1, 'C');
  p.rect(5, 4, 6, 3, 'k').rect(6, 4, 4, 3, 'y').px(6, 4, 'Y').px(6, 5, 'Y');
  p.rect(4, 7, 8, 4, 'k').rect(5, 8, 6, 2, 'a').rect(5, 9, 2, 1, 'A').px(9, 8, 'o').px(10, 9, 'o');
  p.rect(5, 11, 6, 3, 'k').rect(6, 11, 4, 3, 'y').px(6, 11, 'Y').px(6, 12, 'Y');
  p.rect(6, 14, 4, 1, 'c').px(7, 14, 'C');
  p.px(5, 1, 'k').px(10, 1, 'k');
  return p.finish();
}

function buildKeycard() {
  const p = new Pix(16, 16);
  p.define('k', '#0c2230').define('b', '#45a9ce').define('B', '#86d7ef').define('d', '#287a9b').define('w', '#e8f9ff').define('g', '#e3b950').define('G', '#fff0aa');
  p.rect(2, 5, 12, 8, 'k');
  p.clear(2, 5).clear(13, 5).clear(2, 12).clear(13, 12);
  p.rect(3, 6, 10, 6, 'b').rect(3, 6, 10, 1, 'B').rect(3, 11, 10, 1, 'd');
  p.rect(3, 8, 6, 1, 'd').rect(3, 9, 6, 1, 'B');
  p.rect(10, 7, 2, 2, 'g').px(10, 7, 'G');
  p.px(4, 7, 'w').px(11, 10, 'w');
  return p.finish();
}

function buildAlmond() {
  const p = new Pix(16, 16);
  p.define('k', '#3a3224').define('l', '#eee3cc').define('L', '#fff8e6').define('s', '#cbbb9f').define('b', '#5f9cba').define('B', '#8ec9e2').define('w', '#f4fbff').define('y', '#d8a649');
  p.rect(5, 1, 6, 2, 'k').rect(6, 1, 4, 1, 'y').px(6, 1, 'w');
  p.rect(4, 3, 8, 12, 'k').rect(5, 4, 6, 10, 'l').rect(5, 4, 1, 10, 'L').rect(10, 4, 1, 10, 's');
  p.rect(5, 6, 6, 4, 'b').rect(5, 6, 6, 1, 'B');
  p.px(7, 8, 'w').px(8, 8, 'w').px(8, 7, 'w').px(8, 9, 'w');
  p.rect(5, 12, 6, 1, 's');
  return p.finish();
}

function buildBattery() {
  const p = new Pix(16, 16);
  p.define('k', '#132b21').define('n', '#c9c6b7').define('g', '#69c979').define('G', '#b1f0a2').define('d', '#3a8a53').define('y', '#ffe272').define('Y', '#fff7bf');
  p.rect(6, 1, 4, 2, 'k').rect(7, 1, 2, 2, 'n');
  p.rect(5, 3, 6, 12, 'k').rect(6, 4, 4, 10, 'g').rect(6, 4, 1, 10, 'G').rect(9, 4, 1, 10, 'd');
  p.px(8, 5, 'y').px(8, 6, 'y').px(8, 7, 'y').px(7, 7, 'y').px(7, 8, 'y').px(8, 8, 'Y').px(8, 9, 'y').px(8, 10, 'y').px(8, 11, 'y');
  p.rect(6, 13, 4, 1, 'd');
  return p.finish();
}

function buildFlashlight() {
  const p = new Pix(16, 16);
  p.define('k', '#15191a').define('d', '#303638').define('g', '#51595b').define('y', '#e2c15b').define('Y', '#fff2a6');
  p.rect(6, 2, 4, 11, 'k').rect(7, 3, 2, 9, 'd').rect(7, 3, 1, 9, 'g');
  p.rect(4, 1, 8, 4, 'k').rect(5, 2, 6, 2, 'd');
  p.rect(5, 1, 6, 1, 'Y');
  p.rect(6, 12, 4, 2, 'y');
  return p.finish();
}

function buildBandage() {
  const p = new Pix(16, 16);
  p.define('k', '#4c392e').define('w', '#f4e9d8').define('W', '#fffaf0').define('s', '#d5c3ab').define('r', '#dd6c70').define('R', '#ff9b9e');
  p.rect(4, 3, 8, 11, 'k').rect(5, 4, 6, 9, 'w').rect(5, 4, 1, 9, 'W').rect(10, 4, 1, 9, 's');
  p.rect(7, 5, 2, 7, 'r').rect(5, 7, 6, 2, 'r').px(7, 7, 'R').px(8, 8, 'W');
  p.rect(3, 5, 1, 7, 's');
  return p.finish();
}

function buildSedative() {
  const p = new Pix(16, 16);
  p.define('k', '#1c2f45').define('b', '#8fc4ee').define('B', '#d8f0ff').define('w', '#f7fbff').define('d', '#4d7ca4');
  p.rect(5, 1, 6, 2, 'k').rect(6, 1, 4, 1, 'w');
  p.rect(4, 3, 8, 12, 'k').rect(5, 4, 6, 10, 'b').rect(5, 4, 1, 10, 'B').rect(10, 4, 1, 10, 'd');
  p.rect(5, 7, 6, 4, 'w'); p.rect(7, 8, 2, 2, 'd');
  return p.finish();
}

function buildEnergy() {
  const p = new Pix(16, 16);
  p.define('k', '#2e1e18').define('y', '#f2c852').define('Y', '#fff0a8').define('r', '#e3554e').define('R', '#ff8b72').define('w', '#fffbe8');
  p.rect(5, 1, 6, 2, 'k').rect(6, 1, 4, 1, 'Y');
  p.rect(4, 3, 8, 12, 'k').rect(5, 4, 6, 10, 'y').rect(5, 4, 1, 10, 'Y').rect(10, 4, 1, 10, 'r');
  p.rect(5, 7, 6, 4, 'r'); p.rect(5, 7, 6, 1, 'R');
  p.rect(7, 5, 2, 3, 'w').rect(8, 7, 2, 3, 'w').rect(7, 8, 2, 2, 'w'); p.px(7, 10, 'w');
  return p.finish();
}

// v1.23: immediate-use pantry items and M.E.G. documents. They are never
// carried in the five-slot inventory, so each one needs its own readable
// silhouette when a supply box opens.
function buildPantrySprite(type) {
  const p = new Pix(16, 16);
  if (type === 'crt') {
    p.define('k', '#1a1a18').define('g', '#8fa6a4').define('G', '#cde0da').define('d', '#3f565b').define('r', '#ff5a43').define('y', '#e4c36d');
    p.rect(2, 3, 12, 10, 'k').rect(3, 4, 10, 8, 'g').rect(4, 5, 8, 5, 'G');
    p.rect(4, 5, 8, 1, 'd'); p.rect(11, 9, 2, 2, 'y'); p.px(12, 10, 'r'); p.px(13, 10, 'r');
    p.rect(5, 13, 6, 2, 'k'); p.rect(11, 12, 2, 1, 'd');
    return p.finish();
  }
  if (type === 'megfile') {
    p.define('k', '#3b3024').define('w', '#f0dfae').define('W', '#fff7dc').define('d', '#b9a374').define('r', '#d65b47');
    p.rect(3, 2, 10, 13, 'k').rect(4, 3, 8, 11, 'w').rect(4, 3, 8, 2, 'W');
    p.rect(6, 6, 4, 1, 'r'); p.rect(5, 8, 6, 1, 'd'); p.rect(5, 10, 5, 1, 'd'); p.rect(5, 12, 3, 1, 'd');
    p.rect(10, 2, 3, 3, 'r'); p.rect(11, 3, 1, 1, 'W');
    return p.finish();
  }
  if (type === 'ration') {
    p.define('k', '#3b2a1c').define('b', '#b68b55').define('B', '#e0bd83').define('d', '#75532f').define('l', '#f4dfb4');
    p.rect(2, 4, 12, 10, 'k').rect(3, 5, 10, 8, 'b').rect(3, 5, 10, 2, 'B');
    p.rect(3, 9, 10, 2, 'd'); p.rect(6, 5, 4, 8, 'd'); p.rect(7, 6, 2, 6, 'l');
    return p.finish();
  }
  if (type === 'bread') {
    p.define('k', '#4b3420').define('b', '#c9975e').define('B', '#e5bb7c').define('d', '#875c34');
    p.rect(1, 5, 14, 9, 'k'); p.rect(2, 4, 12, 9, 'k').rect(3, 5, 10, 7, 'b').rect(3, 5, 10, 2, 'B');
    p.rect(4, 8, 2, 1, 'd'); p.rect(8, 7, 2, 1, 'd'); p.rect(6, 10, 3, 1, 'd');
    return p.finish();
  }
  if (type === 'cookie') {
    p.define('k', '#4a3020').define('b', '#c7894c').define('B', '#e4af6d').define('d', '#5d3720');
    p.rect(3, 3, 10, 2, 'k'); p.rect(2, 5, 12, 7, 'k'); p.rect(3, 12, 10, 2, 'k'); p.rect(3, 4, 10, 8, 'b');
    p.rect(4, 4, 8, 2, 'B'); p.px(5, 7, 'd'); p.px(9, 6, 'd'); p.px(7, 10, 'd'); p.px(11, 9, 'd'); p.px(6, 11, 'd');
    return p.finish();
  }
  const cans = {
    canned_meat: ['#d8c7ba', '#b98574', '#a34f45', '#f2e3d3'],
    canned_fish: ['#c6d6da', '#7ea9bb', '#3e6c89', '#eef8f8'],
    canned_veg: ['#d0d7b4', '#92b676', '#4e7846', '#f1f5d8'],
  };
  const [tin, label, labelDark, highlight] = cans[type] ?? cans.canned_meat;
  p.define('k', '#26302e').define('t', tin).define('T', highlight).define('l', label).define('L', labelDark);
  p.rect(4, 2, 8, 13, 'k'); p.rect(5, 2, 6, 2, 't'); p.rect(5, 12, 6, 2, 't');
  p.rect(5, 4, 6, 8, 't'); p.rect(5, 5, 6, 6, 'l'); p.rect(5, 5, 6, 1, 'T');
  p.rect(6, 7, 4, 1, 'L'); p.rect(6, 9, 3, 1, 'L'); p.px(8, 11, 'T');
  return p.finish();
}

function buildPortalSprite(kind) {
  const palettes = {
    manila: ['#1b120d', '#46301e', '#7b5731', '#ffbf63', '#fff0b5', '#9b5a22'],
    return: ['#101b1b', '#35514f', '#63807a', '#8ef0d8', '#e6fff8', '#3a8f86'],
    red: ['#160707', '#421512', '#6f221b', '#ff493d', '#ffc0aa', '#a21f1c'],
    loop: ['#0e0c18', '#30284f', '#55428a', '#c19cff', '#8ef5ff', '#6c3dd0'],
    mirror: ['#0b1320', '#31445c', '#5d7892', '#bfe5ff', '#ffffff', '#3f82c0'],
  };
  const [edge, frame, frameHi, inner, innerHi, accent] = palettes[kind] ?? palettes.loop;
  const p = new Pix(24, 40);
  p.define('k', edge).define('f', frame).define('F', frameHi).define('g', inner).define('G', innerHi).define('a', accent);
  // Free-standing frame: two posts, top lintel, raised threshold.
  p.rect(1, 2, 22, 37, 'k'); p.rect(2, 3, 20, 35, 'f');
  p.rect(2, 3, 2, 35, 'F'); p.rect(20, 3, 2, 35, 'f'); p.rect(2, 3, 20, 2, 'F');
  p.rect(5, 6, 14, 29, 'k'); p.rect(6, 7, 12, 27, 'g'); p.rect(7, 8, 10, 25, 'G');
  p.rect(8, 10, 8, 21, 'g'); p.rect(9, 12, 6, 17, 'G');
  if (kind === 'loop') {
    // Offset scanlines make the "two ends of the same corridor" read at once.
    for (let y = 8; y < 35; y += 5) {
      p.rect(6, y, 12, 1, 'f'); p.rect(7, y + 1, 6, 1, 'a');
      p.rect(11, y + 2, 6, 1, 'f');
    }
    p.rect(9, 9, 2, 24, 'a'); p.rect(14, 10, 1, 22, 'a');
  } else if (kind === 'mirror') {
    // A fractured vertical reflection down the centre.
    p.rect(11, 7, 2, 27, 'a'); p.rect(7, 13, 3, 1, 'f'); p.rect(15, 20, 3, 1, 'f');
    p.rect(8, 27, 8, 1, 'f'); p.rect(10, 31, 4, 2, 'k');
  } else {
    // Warm/red door seam and a pair of handles.
    p.rect(10, 8, 4, 29, 'f'); p.rect(11, 9, 2, 27, 'a');
    p.rect(7, 7, 1, 31, 'a'); p.rect(16, 7, 1, 31, 'a');
    p.rect(8, 22, 2, 4, 'G'); p.rect(14, 22, 2, 4, 'G');
  }
  p.rect(4, 35, 16, 3, 'f'); p.rect(3, 38, 18, 1, 'k');
  p.px(5, 5, 'G'); p.px(18, 5, 'G'); p.px(6, 36, 'a'); p.px(17, 36, 'a');
  return p.finish();
}

// ---------------------------------------------------------------------------
// Creature & explorer sprites
// ---------------------------------------------------------------------------

function buildHound() {
  const p = new Pix(28, 24);
  p.define('k', '#050706').define('d', '#1b1f1c').define('h', '#333832').define('b', '#c9be9b').define('t', '#f0e4c1').define('r', '#ff572b').define('o', '#ffd17b').define('n', '#080909').define('m', '#4a1711');

  // Ears (drawn first so the skull overlaps their roots).
  p.mirror(3, 1, 8, 6, 'k').mirror(4, 2, 6, 5, 'd').mirror(5, 2, 4, 3, 'h');
  // Haunches and hind paws.
  p.mirror(1, 13, 7, 10, 'k').mirror(2, 14, 5, 8, 'd').mirror(2, 15, 2, 3, 'h');
  p.mirror(1, 22, 6, 2, 'k').mirror(2, 22, 4, 1, 'd');
  // Barrel chest and shoulders.
  p.rect(7, 9, 14, 10, 'k').rect(8, 10, 12, 8, 'd').rect(9, 10, 10, 2, 'h').rect(9, 17, 10, 3, 'd');
  // Front legs, paws and claws.
  p.mirror(6, 18, 5, 6, 'k').mirror(7, 18, 3, 5, 'd').mirror(5, 22, 7, 2, 'k').mirror(6, 22, 5, 1, 'd');
  p.mirrorPx(6, 23, 'b').mirrorPx(8, 23, 'b').mirrorPx(2, 23, 'b');
  // Skull and brow.
  p.rect(7, 5, 14, 10, 'k').rect(8, 6, 12, 8, 'd').rect(9, 6, 10, 2, 'h');
  p.rect(8, 7, 12, 1, 'd');
  // Burning eyes.
  p.rect(9, 8, 3, 2, 'r').rect(16, 8, 3, 2, 'r').px(10, 8, 'o').px(17, 8, 'o').px(9, 8, 'r').px(16, 8, 'r');
  // Snout and wet nose.
  p.rect(10, 10, 8, 5, 'k').rect(11, 10, 6, 4, 'h').rect(11, 11, 6, 2, 'd').rect(12, 11, 4, 2, 'k').rect(13, 11, 2, 1, 'n');
  // Slathering jaw and fangs.
  p.rect(9, 14, 10, 3, 'k').rect(10, 15, 8, 1, 'm');
  for (const x of [10, 12, 14, 16]) p.px(x, 14, 't');
  for (const x of [11, 13, 15, 17]) p.px(x, 16, 't');
  p.rect(11, 17, 6, 2, 'd').rect(12, 18, 4, 1, 'h');
  // Exposed ribs on each flank.
  p.mirrorPx(4, 15, 'b').mirrorPx(5, 16, 'b').mirrorPx(6, 15, 'b');
  return p.finish();
}

function buildSmiler() {
  // Canvas fallback: the Smiler is only a glowing face floating in darkness.
  const p = new Pix(32, 26);
  p.define('k', '#04050a').define('s', '#171b23').define('w', '#fffbe7').define('p', '#fff1bd').define('m', '#2b0b10').define('t', '#fff5d0');
  // A few barely visible wisps of shadow behind the face (no humanoid body).
  for (const [x, y, w, h] of [[8, 4, 16, 4], [5, 20, 22, 2], [3, 8, 2, 10], [27, 8, 2, 10], [11, 22, 4, 2], [18, 23, 3, 2]]) p.rect(x, y, w, h, 's');
  // Two slanted, luminous, pupil-less eyes.
  p.rect(6, 8, 7, 2, 'w'); p.rect(19, 8, 7, 2, 'w');
  p.rect(9, 7, 4, 1, 'w'); p.rect(20, 7, 4, 1, 'w');
  p.rect(5, 9, 2, 1, 'p'); p.rect(25, 9, 2, 1, 'p');
  // A huge white crescent of tiny sharp teeth, corners curling upward.
  for (let x = 4; x <= 27; x += 1) {
    const t = (x - 15.5) / 11.5;
    const y = Math.round(18 - 3.4 * (1 - Math.cos(t * 1.38)));
    p.px(x, y - 1, 'm');
    p.px(x, y, 't');
    p.px(x, y + 1, x % 2 ? 'w' : 't');
    if (x % 2 === 0) p.px(x, y - 1, 'w');
    p.px(x, y + 2, 'm');
  }
  p.px(3, 14, 'w').px(3, 15, 't').px(28, 14, 'w').px(28, 15, 't');
  return p.finish();
}

function buildFacelingSprite() {
  const p = new Pix(24, 34);
  p.define('k', '#232a31').define('d', '#3b444d').define('l', '#59656c').define('s', '#d4c4b3').define('S', '#efe1d2').define('w', '#f7ecd8').define('r', '#7e2e38');
  p.rect(10, 3, 4, 4, 's'); p.rect(9, 7, 6, 1, 'k');
  p.rect(8, 8, 8, 3, 'w').rect(10, 8, 4, 3, 's'); p.rect(11, 9, 2, 3, 'r');
  p.rect(4, 10, 16, 11, 'd'); p.rect(6, 10, 3, 11, 'l'); p.rect(15, 10, 3, 11, 'l'); p.rect(10, 13, 4, 12, 'k');
  p.rect(11, 13, 2, 9, 'r').rect(12, 15, 1, 1, 'w').rect(12, 18, 1, 1, 'w').rect(12, 20, 1, 1, 'w');
  p.mirror(1, 12, 3, 11, 'k').mirror(2, 22, 3, 3, 's'); p.mirror(1, 25, 4, 3, 'k');
  p.rect(7, 21, 5, 10, 'k').rect(12, 21, 5, 10, 'k'); p.rect(6, 30, 6, 3, 'k').rect(12, 30, 6, 3, 'k');
  return p.finish();
}

function buildPartygoerSprite() {
  const p = new Pix(24, 34);
  p.define('k', '#2a180d').define('y', '#ffd540').define('Y', '#ffe987').define('o', '#d9a92d').define('m', '#24130c').define('w', '#fff7df').define('r', '#ff78ad').define('t', '#7ce6e0');
  p.rect(10, 0, 4, 3, 'r').rect(9, 3, 6, 1, 't'); p.rect(11, 0, 1, 3, 't');
  p.rect(7, 4, 10, 9, 'k').rect(8, 5, 8, 7, 'y'); p.rect(9, 7, 2, 2, 'm').rect(14, 7, 2, 2, 'm');
  p.rect(9, 10, 7, 2, 'm'); p.rect(10, 10, 1, 1, 'w').rect(12, 10, 2, 1, 'w').rect(15, 10, 1, 1, 'w');
  p.rect(6, 13, 12, 12, 'y'); p.rect(7, 13, 2, 12, 'Y'); p.rect(15, 13, 2, 12, 'o');
  p.mirror(1, 14, 4, 10, 'y'); p.mirror(1, 22, 4, 4, 'o'); p.rect(6, 24, 5, 8, 'y'); p.rect(13, 24, 5, 8, 'o');
  p.rect(5, 31, 6, 3, 'o').rect(13, 31, 6, 3, 'k');
  p.rect(1, 3, 4, 5, 'r').rect(0, 8, 1, 5, 'w'); p.rect(19, 4, 4, 5, 't').rect(23, 9, 1, 5, 'w');
  return p.finish();
}

function buildSkinStealerSprite() {
  const p = new Pix(24, 34);
  p.define('k', '#201b1a').define('s', '#b9aea2').define('S', '#d8cec0').define('d', '#877b72').define('m', '#290a0d').define('t', '#fff2d6').define('w', '#fff9e8');
  p.rect(7, 2, 10, 8, 'k').rect(8, 3, 8, 6, 's'); p.rect(9, 5, 1, 4, 'd').rect(14, 5, 1, 4, 'd');
  p.rect(9, 8, 6, 15, 'k').rect(10, 8, 4, 14, 'm');
  for (let y = 9; y < 22; y += 2) { p.px(10, y, 't'); p.px(13, y, 't'); if (y % 4 === 1) p.px(11, y, 'w').px(12, y, 'w'); }
  p.rect(5, 10, 14, 11, 's'); p.rect(6, 10, 2, 11, 'S'); p.rect(15, 11, 3, 10, 'd');
  p.rect(10, 20, 5, 9, 'k').rect(11, 20, 3, 8, 'm');
  p.mirror(1, 12, 4, 13, 's'); p.mirror(1, 24, 4, 3, 'd'); p.mirror(2, 26, 2, 3, 'w');
  p.rect(6, 27, 5, 7, 'k').rect(13, 27, 5, 7, 'k'); p.rect(5, 31, 6, 3, 'd').rect(13, 31, 6, 3, 'd');
  return p.finish();
}

function buildBacteriaSprite() {
  const p = new Pix(28, 36);
  p.define('k', '#131b1d').define('s', '#768384').define('S', '#a3afae').define('d', '#3e5052').define('m', '#0b1012').define('t', '#e8f1dc').define('w', '#c2d4cf');
  p.rect(10, 2, 8, 8, 'k').rect(11, 3, 6, 6, 's'); p.rect(12, 4, 1, 2, 'k').rect(16, 4, 1, 2, 'k');
  p.rect(8, 10, 12, 14, 'k').rect(9, 11, 10, 12, 'd'); p.rect(10, 11, 2, 12, 's'); p.rect(10, 14, 7, 7, 'm');
  for (let y = 15; y < 20; y += 2) { p.px(10, y, 't'); p.px(16, y, 't'); p.px(12, y + 1, 'w').px(14, y + 1, 'w'); }
  p.mirror(1, 12, 4, 14, 's'); p.mirror(2, 24, 2, 8, 'd'); p.mirror(3, 30, 1, 5, 'w'); p.mirrorPx(5, 35, 'w'); p.mirrorPx(1, 35, 'w');
  p.rect(7, 24, 5, 11, 'k').rect(8, 24, 3, 10, 's'); p.rect(15, 24, 5, 11, 'k').rect(16, 24, 3, 10, 'd');
  p.rect(6, 33, 6, 3, 'd').rect(15, 33, 6, 3, 'd');
  return p.finish();
}

function buildClumpSprite() {
  const p = new Pix(34, 24);
  p.define('k', '#2b1315').define('f', '#7d4b50').define('F', '#9d6467').define('d', '#54323a').define('m', '#260a0d').define('t', '#fff3d5').define('w', '#fff9e8').define('b', '#b5ad9c');
  p.rect(3, 6, 28, 16, 'k'); p.rect(4, 7, 26, 14, 'f'); p.rect(5, 7, 8, 5, 'F').rect(22, 13, 7, 6, 'd').rect(12, 16, 12, 4, 'd');
  p.rect(2, 4, 5, 4, 'k').rect(25, 3, 6, 5, 'k'); p.mirrorPx(4, 3, 'b'); p.mirrorPx(6, 3, 'b');
  p.rect(11, 9, 13, 9, 'k').rect(12, 11, 11, 7, 'm');
  for (let x = 12; x < 23; x += 2) { p.px(x, 10, 't'); p.px(x + 1, 11, 't'); p.px(x, 18, 'w'); p.px(x + 1, 17, 'w'); }
  p.px(9, 13, 't').px(9, 14, 'w').px(25, 13, 't').px(25, 14, 'w');
  p.rect(7, 15, 2, 6, 'k').rect(8, 17, 2, 5, 'b'); p.rect(23, 8, 2, 8, 'k').rect(22, 11, 2, 6, 'd');
  return p.finish();
}

function buildWatcherSprite() {
  const p = new Pix(24, 40);
  p.define('k', '#04060a').define('d', '#0b1118').define('g', '#1b2531').define('r', '#ff2d1f').define('R', '#ffb0a0').define('w', '#c7c1b4');
  p.rect(8, 2, 8, 8, 'k').rect(9, 3, 6, 6, 'd');
  p.rect(10, 5, 2, 2, 'r').rect(12, 5, 2, 2, 'r');
  p.px(10, 5, 'R').px(12, 5, 'R');
  p.rect(11, 7, 2, 2, 'k');
  p.rect(8, 10, 8, 14, 'k').rect(9, 11, 6, 12, 'd').rect(10, 12, 4, 9, 'g');
  p.mirror(3, 11, 5, 3, 'k').mirror(2, 14, 3, 12, 'k').mirror(3, 14, 1, 10, 'g');
  p.mirror(2, 26, 3, 4, 'd').mirror(1, 30, 3, 5, 'w');
  p.rect(8, 24, 3, 13, 'k').rect(13, 24, 3, 13, 'k').rect(7, 37, 4, 2, 'k').rect(13, 37, 4, 2, 'k');
  p.rect(6, 1, 2, 4, 'k').rect(16, 1, 2, 4, 'k');
  return p.finish();
}

function buildSpiderSprite() {
  const p = new Pix(38, 28);
  p.define('k', '#100d0b').define('d', '#261a13').define('h', '#4a3524').define('b', '#d3b97f').define('r', '#ff4e32').define('t', '#fff3d7').define('m', '#180707');
  const set = (x, y, ch) => {
    p.px(x, y, ch);
    p.px(37 - x, y, ch);
  };
  // Eight thick legs splayed from the cephalothorax.
  for (const [sy, ex, ey] of [[5, 1, 1], [8, 0, 8], [11, 1, 16], [14, 4, 24]]) {
    for (let j = 0; j < 14; j += 1) {
      const x = 18 - j;
      const y = Math.round(sy + ((ey - sy) * j) / 13);
      set(x, y, 'k');
      if (j > 1) set(x, y + 1, 'd');
      if (j < 5) set(x, y, 'h');
    }
    set(ex, ey, 'b');
    set(ex + 1, ey, 'b');
    set(ex, ey - 1, 'b');
  }
  // Fat abdomen, smaller head, many eyes and two pale fangs.
  p.rect(11, 11, 16, 13, 'k').rect(12, 12, 14, 11, 'd').rect(14, 12, 10, 2, 'h');
  p.rect(14, 17, 10, 7, 'k').rect(15, 18, 8, 5, 'h');
  for (const [x, y] of [[16, 18], [21, 18], [15, 20], [22, 20]]) p.px(x, y, 'r');
  p.px(18, 18, 'r').px(19, 18, 'r');
  p.rect(16, 22, 6, 2, 'm');
  for (const x of [16, 18, 19, 21]) p.px(x, 22, 't');
  p.px(13, 16, 'b').px(24, 16, 'b').px(12, 15, 'b').px(25, 15, 'b');
  return p.finish();
}

function buildScratcherSprite() {
  const p = new Pix(34, 24);
  p.define('k', '#1b1410').define('d', '#2f251e').define('h', '#4b3a2b').define('b', '#c8b58f').define('r', '#ff5a36').define('t', '#fff1d4').define('m', '#1a090a');
  const set = (x, y, ch) => {
    p.px(x, y, ch);
    p.px(33 - x, y, ch);
  };
  // Four pairs of long, splayed legs.
  for (const [sy, ex, ey] of [[5, 1, 0], [8, 0, 6], [11, 1, 12], [14, 3, 18]]) {
    for (let j = 0; j < 13; j += 1) {
      const x = 16 - j;
      const y = Math.round(sy + ((ey - sy) * j) / 12);
      set(x, y, 'k');
      if (j > 1) set(x, y + 1, 'd');
      if (j < 4) set(x, y, 'h');
    }
    set(ex, ey, 'b');
    set(ex + 1, ey, 'b');
    set(ex, ey - 1, 'b');
  }
  // Low body and head.
  p.rect(12, 8, 10, 10, 'k').rect(13, 9, 8, 8, 'd').rect(14, 9, 6, 2, 'h');
  p.rect(13, 13, 8, 8, 'k').rect(14, 14, 6, 6, 'h');
  p.rect(15, 15, 1, 1, 'r').rect(18, 15, 1, 1, 'r');
  p.rect(15, 18, 4, 1, 'm');
  for (const x of [15, 17, 18]) p.px(x, 18, 't');
  p.px(14, 13, 'b').px(19, 13, 'b').px(13, 12, 'b').px(20, 12, 'b');
  return p.finish();
}

function buildDeathmothSprite() {
  const p = new Pix(34, 30);
  p.define('k', '#1a120c').define('w', '#d8c49c').define('W', '#f1dfb9').define('d', '#8b6f4c').define('c', '#3d2b1d').define('f', '#8f7658').define('F', '#cbb58e').define('y', '#fff0b8');
  const set = (x, y, ch) => {
    p.px(x, y, ch);
    p.px(33 - x, y, ch);
  };
  for (let y = 2; y < 19; y += 1) {
    for (let x = 1; x < 16; x += 1) {
      const dx = (16 - x) / 15;
      const dy = (y - 10) / 9;
      if (dx * dx + dy * dy <= 1) set(x, y, (x + y) % 6 === 0 ? 'd' : (y < 6 ? 'W' : 'w'));
    }
  }
  for (let y = 14; y < 28; y += 1) {
    for (let x = 4; x < 16; x += 1) {
      const dx = (16 - x) / 12;
      const dy = (y - 20) / 8;
      if (dx * dx + dy * dy <= 1) set(x, y, (x + y) % 5 === 0 ? 'd' : 'w');
    }
  }
  // Eye spots on the wings.
  p.rect(6, 8, 4, 4, 'c').rect(7, 9, 2, 2, 'w');
  p.rect(23, 8, 4, 4, 'c').rect(24, 9, 2, 2, 'w');
  p.rect(9, 20, 3, 3, 'c').rect(22, 20, 3, 3, 'c');
  // Furry body, head, eyes and feathery antennae.
  p.rect(13, 10, 8, 16, 'k').rect(14, 11, 6, 14, 'f');
  p.rect(14, 9, 6, 6, 'k').rect(15, 10, 4, 4, 'F');
  p.rect(15, 14, 1, 1, 'y').rect(18, 14, 1, 1, 'y');
  for (const [x, y] of [[14, 8], [13, 6], [12, 4], [19, 8], [20, 6], [21, 4]]) p.px(x, y, 'F');
  p.px(12, 3, 'd').px(21, 3, 'd').px(11, 2, 'd').px(22, 2, 'd');
  return p.finish();
}

function buildWretchSprite() {
  const p = new Pix(26, 38);
  p.define('k', '#2a0c0b').define('r', '#b23a34').define('R', '#d46658').define('d', '#7a2422').define('m', '#24090b').define('e', '#f6f0df').define('t', '#fff2df');
  p.rect(7, 2, 12, 10, 'k').rect(8, 3, 10, 8, 'r');
  p.rect(11, 2, 5, 3, 'R').rect(8, 8, 3, 3, 'd').rect(15, 8, 3, 3, 'R');
  p.rect(10, 6, 2, 1, 'e').rect(14, 6, 2, 1, 'e');
  p.rect(10, 9, 6, 3, 'm');
  for (const x of [10, 12, 14, 15]) p.px(x, 9, 't');
  p.rect(7, 12, 12, 14, 'k').rect(8, 13, 10, 12, 'r').rect(9, 13, 4, 7, 'R');
  p.rect(10, 15, 6, 8, 'd');
  p.mirror(2, 13, 5, 13, 'd').mirror(1, 26, 5, 4, 'r').mirror(1, 30, 4, 2, 't');
  p.rect(8, 25, 4, 11, 'k').rect(14, 25, 4, 11, 'k').rect(7, 34, 5, 3, 'd').rect(14, 34, 5, 3, 'd');
  return p.finish();
}

// ---------------------------------------------------- v1.21 entity sprites ---
function buildBoneThiefSprite() {
  const p = new Pix(24, 36);
  p.define('k', '#17120d').define('b', '#d8c9a8').define('B', '#f0e4c8').define('d', '#9c8c6c').define('m', '#2a2118').define('w', '#f7f1dd').define('r', '#b33a32');
  // Hood and skull.
  p.rect(7, 1, 11, 10, 'k').rect(8, 2, 9, 8, 'd');
  p.rect(8, 4, 9, 8, 'k').rect(9, 5, 7, 6, 'b'); p.rect(9, 5, 7, 2, 'B');
  p.rect(10, 7, 2, 2, 'k').rect(13, 7, 2, 2, 'k'); p.rect(11, 9, 3, 1, 'k');
  // Ribcage.
  p.rect(8, 13, 9, 10, 'k').rect(9, 13, 7, 9, 'b');
  for (let y = 14; y < 21; y += 2) p.rect(9, y, 7, 1, 'k');
  p.rect(11, 13, 2, 10, 'm');
  // Hunched arms carrying a stolen bottle.
  p.rect(4, 14, 4, 11, 'k').rect(5, 15, 2, 9, 'b'); p.rect(3, 24, 5, 3, 'B');
  p.rect(17, 14, 4, 10, 'k').rect(17, 15, 2, 8, 'b'); p.rect(18, 23, 5, 7, 'r'); p.rect(19, 24, 3, 5, 'B'); p.rect(20, 22, 1, 2, 'w');
  // Long legs.
  p.rect(8, 23, 4, 11, 'k').rect(9, 24, 2, 9, 'b'); p.rect(14, 23, 4, 11, 'k').rect(14, 24, 2, 9, 'b');
  p.rect(7, 33, 6, 3, 'B'); p.rect(13, 33, 6, 3, 'B');
  p.px(11, 6, 'w');
  return p.finish();
}

function buildPartyHostSprite() {
  const p = new Pix(30, 40);
  p.define('k', '#2a170c').define('y', '#ffd540').define('Y', '#ffe987').define('o', '#cf9b25').define('m', '#2a160c').define('w', '#fff6dd').define('r', '#e8456e').define('t', '#6fe6df').define('p', '#b07cff');
  // Tall crooked top hat.
  p.rect(11, 0, 9, 8, 'k').rect(12, 1, 7, 6, 'p'); p.rect(9, 7, 14, 2, 'k'); p.rect(10, 7, 12, 1, 't');
  // Head with a huge grin.
  p.rect(8, 9, 15, 11, 'k').rect(9, 10, 13, 9, 'y');
  p.rect(10, 12, 3, 3, 'm').rect(18, 12, 3, 3, 'm'); p.rect(12, 16, 8, 2, 'm');
  p.rect(13, 16, 1, 1, 'w').rect(15, 16, 2, 1, 'w').rect(18, 16, 1, 1, 'w');
  // Broad yellow body with magenta bow tie.
  p.rect(6, 20, 19, 15, 'k').rect(7, 20, 17, 14, 'y'); p.rect(8, 20, 4, 14, 'Y'); p.rect(20, 20, 4, 14, 'o');
  p.rect(11, 21, 9, 3, 'r'); p.rect(13, 21, 2, 2, 'w'); p.rect(16, 21, 2, 2, 'w');
  // Arms, one holding a balloon-staff.
  p.rect(1, 21, 6, 14, 'k').rect(2, 22, 4, 12, 'y'); p.rect(0, 33, 6, 3, 'o');
  p.rect(24, 21, 5, 13, 'k').rect(24, 22, 3, 11, 'o'); p.rect(25, 33, 5, 3, 'k');
  p.rect(27, 17, 1, 18, 'w'); p.rect(23, 8, 9, 10, 'r'); p.rect(25, 7, 6, 11, 'r'); p.rect(26, 8, 3, 4, 'w');
  // Legs and big shoes.
  p.rect(8, 34, 6, 5, 'k').rect(17, 34, 6, 5, 'k'); p.rect(6, 37, 8, 3, 'r'); p.rect(17, 37, 9, 3, 'r');
  return p.finish();
}

function buildKilljoySprite() {
  const p = new Pix(24, 38);
  p.define('k', '#11151d').define('s', '#8fa7c4').define('S', '#b5c6dc').define('d', '#5f748f').define('m', '#1b2028').define('g', '#6f8f68').define('r', '#a8546b').define('w', '#dfe9f5');
  // Droopy party hat.
  p.rect(9, 1, 6, 2, 'd').rect(10, 3, 5, 2, 'd').rect(11, 5, 4, 2, 'd');
  // Long grey-blue face, hollow eyes.
  p.rect(8, 7, 9, 9, 'k').rect(9, 8, 7, 7, 's').rect(9, 9, 2, 2, 'm').rect(14, 9, 2, 2, 'm');
  p.rect(11, 13, 4, 1, 'm');
  // Narrow sloping body.
  p.rect(8, 16, 9, 15, 'k').rect(9, 17, 7, 13, 's'); p.rect(10, 17, 2, 13, 'S');
  for (let y = 19; y < 28; y += 3) p.rect(9, y, 7, 1, 'd');
  // Slumped arms and wilted flower in the lapel.
  p.rect(3, 18, 5, 15, 'k').rect(4, 19, 3, 13, 'd'); p.rect(2, 31, 5, 3, 'S');
  p.rect(17, 18, 5, 14, 'k').rect(17, 19, 3, 12, 'd'); p.rect(18, 31, 5, 3, 'S');
  p.rect(12, 18, 2, 3, 'r'); p.rect(11, 20, 2, 2, 'g'); p.rect(14, 20, 2, 2, 'g');
  // Thin legs.
  p.rect(9, 32, 3, 6, 'k').rect(15, 32, 3, 6, 'k'); p.rect(8, 36, 5, 2, 'm'); p.rect(14, 36, 5, 2, 'm');
  p.rect(5, 11, 1, 4, 'w');
  return p.finish();
}

function buildKittySprite() {
  const p = new Pix(28, 14);
  p.define('k', '#3a2434').define('w', '#fff5fa').define('W', '#ffd9ea').define('p', '#ffa8c6').define('e', '#5a4566').define('E', '#fff0a8').define('n', '#5d3e52');
  // Body and tucked paws.
  p.rect(5, 6, 18, 8, 'k').rect(6, 7, 16, 7, 'w'); p.rect(7, 8, 6, 3, 'W'); p.rect(17, 8, 4, 4, 'W');
  p.rect(20, 11, 5, 3, 'k').rect(21, 11, 4, 3, 'w');
  // Head with triangular ears.
  p.rect(2, 3, 12, 10, 'k').rect(3, 4, 10, 8, 'w');
  p.rect(3, 1, 3, 4, 'k').rect(4, 2, 2, 3, 'p'); p.rect(10, 1, 3, 4, 'k').rect(10, 2, 2, 3, 'p');
  // Big heterochromic eyes and tiny nose.
  p.rect(5, 6, 2, 3, 'e').rect(5, 7, 1, 1, 'E'); p.rect(9, 6, 2, 3, 'e').rect(9, 7, 1, 1, 'E');
  p.rect(7, 9, 2, 1, 'p'); p.px(6, 10, 'n'); p.px(9, 10, 'n');
  // Tail curling up.
  p.rect(23, 4, 2, 5, 'k'); p.rect(25, 2, 2, 4, 'k'); p.rect(24, 6, 2, 4, 'w'); p.rect(25, 3, 1, 4, 'W');
  // Collar bell.
  p.rect(4, 12, 9, 1, 'p'); p.px(8, 13, 'E');
  return p.finish();
}

function buildJesterSprite() {
  const p = new Pix(26, 38);
  p.define('k', '#1d1118').define('r', '#e24a5c').define('R', '#ff8b95').define('b', '#4d8fe6').define('B', '#9ac6ff').define('w', '#fff4dc').define('y', '#ffd75e').define('m', '#2a1017');
  // Two-pronged cap with bells.
  p.rect(7, 1, 6, 3, 'r').rect(13, 1, 6, 3, 'b'); p.rect(8, 4, 5, 3, 'r'); p.rect(13, 4, 5, 3, 'b');
  p.rect(11, 4, 4, 6, 'k'); p.px(6, 1, 'y').px(19, 1, 'y'); p.rect(12, 2, 3, 2, 'y');
  // White face, red nose and a painted grin.
  p.rect(7, 7, 12, 10, 'k').rect(8, 8, 10, 8, 'w');
  p.rect(10, 10, 2, 2, 'k').rect(14, 10, 2, 2, 'k'); p.rect(12, 12, 3, 2, 'r');
  p.rect(9, 14, 9, 2, 'r'); p.rect(10, 14, 1, 1, 'w'); p.rect(12, 14, 2, 1, 'w'); p.rect(16, 14, 1, 1, 'w');
  // Diamond-bodied harlequin suit: left red, right blue.
  p.rect(7, 17, 12, 14, 'k'); p.rect(8, 17, 5, 14, 'r'); p.rect(14, 17, 5, 14, 'b');
  p.rect(11, 18, 4, 12, 'y'); p.rect(10, 20, 2, 4, 'b'); p.rect(14, 25, 2, 4, 'r');
  // Frilled collar and cuffs.
  for (let x = 7; x < 19; x += 2) p.px(x, 17, 'y');
  // Long arms with floppy cuffs.
  p.rect(2, 19, 6, 13, 'k').rect(3, 20, 4, 11, 'b'); p.rect(1, 30, 7, 3, 'r');
  p.rect(18, 19, 6, 13, 'k').rect(19, 20, 4, 11, 'r'); p.rect(18, 30, 7, 3, 'b');
  // Legs and pointed shoes.
  p.rect(8, 31, 4, 5, 'k').rect(15, 31, 4, 5, 'k'); p.rect(6, 35, 7, 3, 'r'); p.rect(14, 35, 7, 3, 'b');
  p.px(4, 19, 'y'); p.px(22, 19, 'y');
  return p.finish();
}

function buildWindowSprite() {
  const p = new Pix(28, 40);
  p.define('k', '#1e1710').define('f', '#5a4128').define('F', '#8a6a42').define('s', '#cdb687').define('S', '#f0dfb7').define('g', '#2a2118').define('l', '#e9d39c').define('e', '#fff3cc').define('r', '#ff5e4d').define('d', '#8c7b5c');
  // Window frame and sill.
  p.rect(2, 1, 24, 36, 'k'); p.rect(3, 2, 22, 34, 'f'); p.rect(4, 3, 20, 31, 'k');
  p.rect(1, 36, 26, 3, 'k'); p.rect(2, 36, 24, 2, 'F'); p.rect(6, 0, 16, 2, 'k'); p.rect(8, 0, 12, 1, 'd');
  // Dark interior, then a pale face pressed behind the slats.
  p.rect(4, 3, 20, 31, 'g');
  p.rect(8, 9, 12, 16, 'k'); p.rect(9, 10, 10, 14, 'd'); p.rect(10, 11, 8, 10, 'S'); p.rect(11, 12, 6, 6, 's');
  // Hollow eyes and a thin mouth, mostly hidden by the blinds.
  p.rect(11, 15, 2, 3, 'k').rect(15, 15, 2, 3, 'k'); p.rect(12, 16, 1, 1, 'e'); p.rect(15, 16, 1, 1, 'e');
  p.rect(12, 20, 4, 1, 'k'); p.rect(13, 21, 2, 1, 'r');
  // Horizontal slats running across the whole window, broken by shadow gaps.
  for (let y = 5; y <= 32; y += 3) {
    p.rect(5, y, 18, 2, 's'); p.rect(5, y, 18, 1, 'S');
    p.rect(5, y + 2, 18, 1, 'k');
    if (y % 6 === 2) p.rect(6, y, 16, 1, 'l');
    if (y > 16 && y < 23) {
      p.rect(9, y, 2, 1, 'k'); p.rect(12, y, 2, 1, 'k');
    }
  }
  // A pair of eyes catching the light between two slats.
  p.rect(11, 18, 2, 2, 'k').rect(15, 18, 2, 2, 'k'); p.px(12, 18, 'e'); p.px(15, 18, 'e'); p.px(12, 19, 'r'); p.px(15, 19, 'r');
  // Vertical mullion and a faint reflection.
  p.rect(13, 4, 2, 30, 'f'); p.rect(13, 4, 1, 30, 'F');
  p.rect(5, 5, 1, 25, 'F'); p.px(22, 8, 'l').px(22, 9, 'l');
  return p.finish();
}

// ---------------------------------------------------------------------------
// Level ! horde picture
// ---------------------------------------------------------------------------
// A single picture of the whole pack: every creature family appears at least
// once, in three ranks. The back ranks are smaller, dimmer and cooler; the
// front rank is full-size. It is composed from the same original pixel art as
// the individual sprites, so there is no extra third-party asset involved.
// The renderers draw ONE billboard of this image for the Level ! pack, which
// is what the player sees bearing down on them.

export const HORDE_SPRITE_SIZE = { w: 512, h: 320 };
export const HORDE_SPRITE_KINDS = [
  'hound',
  'smiler',
  'faceling',
  'partygoer',
  'skinstealer',
  'bacteria',
  'clump',
  'watcher',
  'scratcher',
  'deathmoth',
  'wretch',
];

const HORDE_RANKS = [
  {
    brightness: 0.5,
    scale: 2,
    pieces: [
      ['watcher', 6, 72],
      ['faceling', 36, 84],
      ['partygoer', 64, 84],
      ['bacteria', 90, 80],
      ['skinstealer', 122, 84],
      ['smiler', 156, 100],
      ['wretch', 200, 78],
      ['scratcher', 250, 104],
      ['partygoer', 290, 84],
      ['hound', 332, 104],
      ['watcher', 378, 72],
      ['faceling', 410, 84],
      ['bacteria', 436, 80],
      ['smiler', 462, 100],
    ],
  },
  {
    brightness: 0.74,
    scale: 3,
    pieces: [
      ['hound', 0, 178],
      ['faceling', 30, 148],
      ['partygoer', 64, 148],
      ['skinstealer', 100, 148],
      ['wretch', 128, 136],
      ['bacteria', 188, 142],
      ['smiler', 236, 172],
      ['clump', 300, 178],
      ['partygoer', 344, 148],
      ['skinstealer', 392, 148],
      ['faceling', 424, 148],
      ['hound', 452, 178],
    ],
  },
  {
    brightness: 1.0,
    scale: 4,
    pieces: [
      ['hound', 0, 224],
      ['smiler', 44, 216],
      ['partygoer', 124, 184],
      ['clump', 184, 224],
      ['skinstealer', 262, 184],
      ['deathmoth', 304, 200],
      ['wretch', 404, 168],
    ],
  },
];

const HORDE_PIECE_BUILDERS = {
  hound: buildHound,
  smiler: buildSmiler,
  faceling: buildFacelingSprite,
  partygoer: buildPartygoerSprite,
  skinstealer: buildSkinStealerSprite,
  bacteria: buildBacteriaSprite,
  clump: buildClumpSprite,
  watcher: buildWatcherSprite,
  scratcher: buildScratcherSprite,
  deathmoth: buildDeathmothSprite,
  wretch: buildWretchSprite,
};

function buildHordeSprite() {
  const { w: W, h: H } = HORDE_SPRITE_SIZE;
  const covered = new Set(HORDE_RANKS.flatMap((rank) => rank.pieces.map(([kind]) => kind)));
  for (const kind of HORDE_SPRITE_KINDS) {
    if (!covered.has(kind)) throw new Error(`horde sprite is missing entity family: ${kind}`);
  }
  const data = new Uint8Array(W * H);
  const palette = [0];
  const paletteIndex = new Map();
  // texture.data is a Uint8Array, so the packed palette must stay at 256
  // entries or fewer. Quantising to 16 steps per channel merges the darkened
  // rank variants (and keeps the picture visually identical at this size).
  const quantize = (value) => clampByte(Math.round(clampByte(value) / 16) * 16);
  const lookup = (index) => {
    let entry = paletteIndex.get(index);
    if (entry === undefined) {
      entry = palette.length;
      palette.push(index);
      paletteIndex.set(index, entry);
    }
    return entry;
  };
  const base = {};
  for (const rank of HORDE_RANKS) {
    for (const [kind, px, py] of rank.pieces) {
      const sprite = base[kind] ?? (base[kind] = HORDE_PIECE_BUILDERS[kind]());
      const remap = new Uint8Array(sprite.palette.length);
      for (let index = 1; index < sprite.palette.length; index += 1) {
        const color = sprite.palette[index];
        const a = (color >>> 24) & 255;
        if (!a) continue;
        const r = quantize((color & 255) * rank.brightness);
        const g = quantize(((color >>> 8) & 255) * rank.brightness);
        const b = quantize(((color >>> 16) & 255) * rank.brightness);
        remap[index] = lookup(((a << 24) | (b << 16) | (g << 8) | r) >>> 0);
      }
      const scale = rank.scale;
      for (let sy = 0; sy < sprite.h; sy += 1) {
        for (let sx = 0; sx < sprite.w; sx += 1) {
          const source = sprite.data[sy * sprite.w + sx];
          if (!source) continue;
          const target = remap[source];
          if (!target) continue;
          const x0 = px + sx * scale;
          const y0 = py + sy * scale;
          for (let dy = 0; dy < scale; dy += 1) {
            const y = y0 + dy;
            if (y < 0 || y >= H) continue;
            for (let dx = 0; dx < scale; dx += 1) {
              const x = x0 + dx;
              if (x < 0 || x >= W) continue;
              data[y * W + x] = target;
            }
          }
        }
      }
    }
  }
  // Seat the crowd: darken the lowest rows so the front row does not look
  // pasted onto the floor.
  const groundRows = 24;
  for (let y = H - groundRows; y < H; y += 1) {
    const factor = 0.8;
    for (let x = 0; x < W; x += 1) {
      const index = data[y * W + x];
      if (!index) continue;
      const color = palette[index];
      const a = (color >>> 24) & 255;
      const r = quantize((color & 255) * factor);
      const g = quantize(((color >>> 8) & 255) * factor);
      const b = quantize(((color >>> 16) & 255) * factor);
      const key = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
      data[y * W + x] = lookup(key);
    }
  }
  if (palette.length > 256) throw new Error(`horde sprite palette overflow: ${palette.length}`);
  return { w: W, h: H, data, palette: Uint32Array.from(palette) };
}

function buildPlayer(color) {
  const base = hexToRgb(color);
  const shade = (factor) => rgbToHex(base[0] * factor, base[1] * factor, base[2] * factor);
  const p = new Pix(20, 36);
  // Minecraft-like blocky explorer: square head, clear torso, separate limbs.
  p.define('k', '#0b0e0e').define('c', rgbToHex(...base)).define('C', shade(1.24)).define('d', shade(0.64));
  p.define('s', '#c9a78a').define('S', '#a17e64').define('p', '#1b2834').define('P', '#2d4052').define('b', '#0c1114').define('l', '#9aa397');
  p.define('t', '#f4d77c').define('T', '#fff4c4').define('w', '#f6f6ee');
  // Legs and boots.
  p.rect(5, 21, 5, 12, 'p').rect(10, 21, 5, 12, 'p').rect(12, 21, 3, 12, 'P');
  p.rect(5, 33, 5, 2, 'b').rect(10, 33, 5, 2, 'b').rect(5, 32, 5, 1, 'p').rect(10, 32, 5, 1, 'P');
  // Arms with rolled sleeves and hands.
  p.rect(2, 11, 3, 11, 'd').rect(15, 11, 3, 11, 'd');
  p.rect(2, 11, 3, 1, 'c').rect(15, 11, 3, 1, 'c').rect(2, 12, 1, 8, 'c').rect(15, 12, 1, 8, 'c');
  p.rect(2, 22, 3, 2, 's').rect(15, 22, 3, 2, 's').px(2, 23, 'S').px(17, 23, 'S');
  // Torso, shoulder highlight, shirt seam and belt.
  p.rect(4, 10, 12, 12, 'k').rect(5, 10, 10, 11, 'c');
  p.rect(5, 10, 10, 1, 'C').rect(5, 11, 1, 9, 'C').rect(11, 11, 4, 10, 'd');
  p.rect(9, 12, 1, 6, 'd').rect(5, 20, 10, 1, 'k').px(8, 20, 'l').px(11, 20, 'l');
  // Backpack strap crossing the chest.
  p.rect(5, 11, 1, 8, 'd').px(6, 13, 'l').px(6, 16, 'l');
  // Neck and square head.
  p.rect(7, 10, 6, 1, 'S');
  p.rect(5, 2, 10, 9, 'k').rect(6, 3, 8, 7, 's').rect(12, 3, 2, 7, 'S').rect(6, 9, 8, 1, 'S');
  // Cap / hair.
  p.rect(6, 2, 8, 2, 'c').rect(6, 2, 8, 1, 'C').rect(11, 2, 3, 2, 'd');
  // Face: two 2-pixel eyes, nose shadow, mouth.
  p.rect(7, 6, 2, 1, 'k').rect(11, 6, 2, 1, 'k').px(7, 6, 'w').px(11, 6, 'w');
  p.rect(9, 7, 2, 1, 'S').rect(8, 9, 4, 1, 'S');
  // Flashlight in right hand, switched upward.
  p.rect(16, 16, 2, 7, 'k').rect(16, 17, 1, 3, 't').px(16, 16, 'T').px(17, 16, 'T').px(16, 20, 'l');
  return p.finish();
}

// ---------------------------------------------------------------------------
// First-person hand and decorative props
// ---------------------------------------------------------------------------

function buildHand(torch) {
  const p = new Pix(22, 30);
  p.define('k', '#1b130d').define('c', '#b88e4a').define('C', '#dab569').define('d', '#8d6a36');
  p.define('b', '#3c3125').define('l', '#9a8a69').define('s', '#d2aa88').define('S', '#a68164').define('H', '#e2bd9c');
  p.define('t', '#f0d278').define('T', '#fff3bd').define('g', '#555a54').define('G', '#9aa297').define('r', '#cc6246');
  // Sleeve and cuff.
  p.rect(12, 19, 10, 11, 'k').rect(13, 20, 8, 10, 'c').rect(13, 20, 2, 10, 'C').rect(19, 21, 2, 9, 'd');
  p.rect(8, 15, 11, 5, 'k').rect(9, 15, 9, 4, 'b').px(10, 16, 'l').px(14, 16, 'l').px(17, 16, 'l');
  // Blocky fist.
  p.rect(4, 7, 11, 10, 'k').rect(5, 8, 9, 8, 's').rect(10, 8, 4, 8, 'S').rect(5, 8, 3, 2, 'H');
  p.px(6, 10, 'H').px(8, 10, 'H').px(11, 11, 'S').px(7, 15, 'S').px(8, 15, 'S');
  if (torch) {
    // Hand-held torch pointing up-left.
    p.rect(1, 0, 9, 10, 'k');
    p.rect(2, 1, 7, 3, 'g').rect(2, 1, 7, 2, 'G').px(2, 1, 'T').px(7, 1, 'T');
    p.rect(4, 4, 4, 6, 'k').rect(5, 4, 2, 5, 't').px(5, 4, 'T');
    p.rect(3, 2, 1, 1, 'T').rect(7, 2, 1, 1, 'T');
    p.rect(5, 8, 3, 3, 's').rect(8, 9, 2, 2, 'S').px(5, 10, 'H');
  }
  return p.finish();
}

function buildBoxes() {
  const p = new Pix(22, 22);
  p.define('k', '#241a10').define('c', '#a98556').define('C', '#c4a06e').define('d', '#7c5c3a').define('t', '#d7bd8a').define('r', '#b65b45');
  p.rect(1, 9, 20, 12, 'k').rect(2, 10, 18, 10, 'c').rect(2, 10, 18, 1, 'C');
  p.rect(10, 10, 2, 10, 't').rect(3, 18, 16, 1, 'd').px(4, 12, 'd').px(5, 13, 'd').px(15, 14, 'r').px(16, 14, 'r').px(15, 15, 'r');
  p.rect(5, 2, 12, 8, 'k').rect(6, 3, 10, 6, 'c').rect(6, 3, 10, 1, 'C').rect(10, 3, 2, 6, 't').px(7, 5, 'd').px(8, 5, 'd');
  return p.finish();
}

function buildWetFloor() {
  const p = new Pix(16, 22);
  p.define('k', '#211d12').define('a', '#e0b93f').define('A', '#f8dd72').define('d', '#a17f2c');
  p.rect(2, 1, 12, 20, 'k').rect(3, 2, 10, 18, 'a').rect(3, 2, 1, 18, 'A').rect(11, 3, 2, 16, 'd');
  p.rect(7, 4, 2, 6, 'k').rect(7, 12, 2, 2, 'k').rect(4, 17, 8, 1, 'd');
  p.rect(5, 19, 2, 2, 'k').rect(9, 19, 2, 2, 'k');
  return p.finish();
}

function buildBin() {
  const p = new Pix(16, 20);
  p.define('k', '#111615').define('g', '#5f6a65').define('G', '#8d9991').define('d', '#3d4743').define('l', '#b3bdb4');
  p.rect(1, 2, 14, 4, 'k').rect(2, 3, 12, 2, 'g').rect(2, 3, 12, 1, 'G').rect(6, 1, 4, 2, 'k').rect(7, 1, 2, 1, 'l');
  p.rect(3, 6, 10, 13, 'k').rect(4, 7, 8, 11, 'g').rect(4, 7, 2, 11, 'G').rect(9, 8, 2, 9, 'd');
  p.rect(6, 8, 1, 8, 'd').px(11, 8, 'k').px(11, 17, 'd');
  return p.finish();
}

function buildCrate() {
  const p = new Pix(20, 20);
  p.define('k', '#23180d').define('c', '#866236').define('C', '#ae834c').define('d', '#5e4325').define('n', '#c9c3ae');
  p.rect(1, 1, 18, 18, 'k').rect(2, 2, 16, 16, 'c');
  p.rect(2, 2, 16, 2, 'C').rect(2, 6, 16, 1, 'd').rect(2, 13, 16, 1, 'd').rect(2, 16, 16, 2, 'd');
  p.rect(2, 2, 2, 16, 'C').rect(16, 2, 2, 16, 'd');
  for (let i = 0; i < 8; i += 1) p.rect(4 + i, 5 + i, 2, 1, 'C');
  p.px(3, 3, 'n').px(16, 3, 'n').px(3, 16, 'n').px(16, 16, 'n');
  return p.finish();
}

function buildBarrel() {
  const p = new Pix(16, 22);
  p.define('k', '#1d1511').define('r', '#805239').define('R', '#aa704e').define('d', '#553526').define('m', '#2e2722').define('n', '#b9ad97');
  p.rect(2, 2, 12, 19, 'k').rect(3, 3, 10, 17, 'r').rect(3, 4, 2, 15, 'R').rect(10, 4, 3, 15, 'd');
  p.rect(2, 6, 12, 2, 'm').rect(2, 11, 12, 2, 'm').rect(2, 16, 12, 2, 'm');
  p.px(4, 7, 'n').px(11, 12, 'n').px(5, 17, 'n');
  p.rect(4, 3, 8, 1, 'd').px(6, 10, 'k').px(7, 11, 'k').px(8, 10, 'k');
  return p.finish();
}

function buildShelf() {
  const p = new Pix(24, 36);
  p.define('k', '#101515').define('m', '#5b6763').define('M', '#89958d').define('d', '#37413f');
  p.define('c', '#886338').define('C', '#b08850').define('b', '#456878'); p.define('B', '#6c95a3').define('r', '#8b4d3c');
  // Uprights.
  p.rect(2, 1, 3, 35, 'k').rect(3, 2, 1, 33, 'M').rect(19, 1, 3, 35, 'k').rect(20, 2, 1, 33, 'm');
  // Shelves.
  for (const y of [8, 20, 32]) {
    p.rect(2, y, 20, 3, 'k').rect(3, y + 1, 18, 1, 'M');
  }
  // Upper shelf: boxes.
  p.rect(5, 2, 7, 6, 'k').rect(6, 3, 5, 4, 'c').rect(6, 3, 5, 1, 'C');
  p.rect(13, 3, 5, 5, 'k').rect(14, 4, 3, 3, 'b').rect(14, 4, 3, 1, 'B');
  // Middle shelf: tall bins and a red toolbox.
  p.rect(5, 11, 5, 9, 'k').rect(6, 12, 3, 7, 'b').rect(6, 12, 3, 1, 'B').rect(6, 15, 3, 1, 'd');
  p.rect(11, 12, 6, 8, 'k').rect(12, 13, 4, 6, 'c').rect(12, 13, 4, 1, 'C').px(13, 15, 'C').px(14, 15, 'C');
  p.rect(18, 14, 2, 6, 'r');
  // Bottom shelf: crate and rolled cable.
  p.rect(5, 23, 8, 9, 'k').rect(6, 24, 6, 7, 'c').rect(6, 24, 6, 1, 'C').rect(6, 27, 6, 1, 'd');
  p.rect(14, 25, 5, 7, 'k').rect(15, 26, 3, 5, 'd').px(15, 27, 'M').px(17, 29, 'm');
  return p.finish();
}

// v1.17: searchable item containers for the Canvas fallback. The pixel sprites
// are deliberately different heights so a drawer cabinet, a tall metal locker,
// a wooden cabinet, a wall medicine cabinet and a crate all read at a glance.
function buildContainerSprite(style, open = false) {
  if (style === 'drawer') {
    const p = new Pix(24, 36);
    p.define('k', '#15130e').define('d', '#4d4433').define('D', '#76694c').define('l', '#a6976e').define('o', '#231f18').define('h', '#e8c76d').define('g', '#6a7b68');
    p.rect(3, 34, 3, 2, 'k'); p.rect(18, 34, 3, 2, 'k');
    p.rect(2, 15, 20, 20, 'k'); p.rect(3, 16, 18, 18, 'd'); p.rect(3, 16, 18, 1, 'l'); p.rect(3, 33, 18, 1, 'o'); p.rect(3, 16, 1, 18, 'D');
    if (open) {
      p.rect(4, 18, 16, 5, 'o'); p.rect(5, 19, 14, 3, 'g');
      p.rect(3, 24, 18, 8, 'k'); p.rect(4, 25, 16, 6, 'D'); p.rect(4, 25, 16, 1, 'l'); p.rect(4, 30, 16, 1, 'd');
      p.rect(10, 27, 4, 1, 'h'); p.px(5, 26, 'k');
    } else {
      p.rect(5, 19, 14, 5, 'k'); p.rect(6, 20, 12, 3, 'D'); p.rect(6, 20, 12, 1, 'l'); p.rect(10, 22, 4, 1, 'h');
      p.rect(5, 26, 14, 5, 'k'); p.rect(6, 27, 12, 3, 'D'); p.rect(6, 27, 12, 1, 'l'); p.rect(10, 29, 4, 1, 'h');
    }
    return p.finish();
  }
  if (style === 'locker') {
    const p = new Pix(24, 36);
    p.define('k', '#0d1213').define('d', '#4d5c5d').define('D', '#78898a').define('i', '#101a1b').define('o', '#283233').define('h', '#d9c789').define('y', '#e4c65d').define('g', '#7c9ca0');
    p.rect(3, 2, 18, 32, 'k'); p.rect(4, 33, 3, 2, 'k'); p.rect(18, 33, 3, 2, 'k');
    if (open) {
      p.rect(4, 3, 16, 30, 'i'); p.rect(5, 4, 14, 28, 'o'); p.rect(5, 12, 14, 1, 'D'); p.rect(5, 23, 14, 1, 'D'); p.rect(5, 4, 1, 28, 'd');
      p.rect(1, 4, 4, 28, 'k'); p.rect(2, 5, 2, 26, 'd'); p.rect(3, 17, 1, 4, 'h');
    } else {
      p.rect(5, 4, 14, 28, 'k'); p.rect(6, 5, 12, 26, 'd'); p.rect(6, 5, 12, 1, 'D'); p.rect(6, 30, 12, 1, 'o');
      for (let y = 8; y <= 14; y += 3) p.rect(8, y, 8, 1, 'i');
      p.rect(9, 20, 6, 4, 'y'); p.rect(10, 21, 4, 2, 'k'); p.rect(16, 17, 2, 5, 'k'); p.rect(16, 18, 1, 3, 'h');
      p.px(7, 7, 'g'); p.px(16, 28, 'g');
    }
    return p.finish();
  }
  if (style === 'medcabinet') {
    const p = new Pix(24, 36);
    p.define('k', '#17211f').define('d', '#93aaa4').define('D', '#c8dbd5').define('l', '#effaf6').define('i', '#182a2b').define('o', '#314c4d').define('r', '#d94a42').define('g', '#7dc8a0');
    p.rect(2, 8, 20, 24, 'k'); p.rect(3, 9, 18, 22, 'd'); p.rect(3, 9, 18, 1, 'l'); p.rect(3, 30, 18, 1, 'o');
    if (open) {
      p.rect(5, 10, 14, 20, 'i'); p.rect(6, 11, 12, 18, 'o'); p.rect(6, 19, 12, 1, 'D'); p.rect(16, 22, 1, 3, 'h');
      p.rect(1, 10, 3, 20, 'd'); p.rect(2, 11, 1, 18, 'D'); p.rect(20, 10, 3, 20, 'd');
      p.rect(9, 2, 6, 2, 'D'); p.rect(11, 0, 2, 6, 'D');
    } else {
      p.rect(5, 11, 14, 18, 'l'); p.rect(6, 12, 12, 16, 'D'); p.rect(11, 14, 2, 10, 'r'); p.rect(8, 18, 8, 2, 'r'); p.rect(17, 20, 1, 4, 'k'); p.rect(17, 20, 1, 1, 'h');
      p.rect(17, 3, 5, 3, 'k'); p.rect(18, 4, 3, 1, 'g');
    }
    return p.finish();
  }
  if (style === 'crate') {
    const p = new Pix(24, 36);
    p.define('k', '#1e150c').define('c', '#866236').define('C', '#b08a53').define('d', '#5c4225').define('i', '#2a1d0f').define('g', '#8d7c55').define('h', '#d9c27c');
    p.rect(2, 17, 20, 16, 'k'); p.rect(3, 18, 18, 14, 'c'); p.rect(3, 30, 18, 2, 'd');
    if (open) {
      p.rect(4, 15, 16, 10, 'k'); p.rect(5, 16, 14, 8, 'i'); p.rect(5, 22, 14, 1, 'd'); p.rect(2, 13, 20, 3, 'k'); p.rect(3, 14, 18, 2, 'C');
      p.rect(3, 18, 2, 14, 'C'); p.rect(19, 18, 2, 14, 'd'); p.rect(10, 17, 4, 6, 'g');
    } else {
      p.rect(2, 11, 20, 7, 'k'); p.rect(3, 12, 18, 5, 'c'); p.rect(3, 12, 18, 1, 'C'); p.rect(3, 16, 18, 1, 'd');
      p.rect(3, 18, 2, 14, 'C'); p.rect(19, 18,2,14,'d'); p.rect(10, 12, 4, 15, 'd'); p.rect(11, 24, 2, 3, 'h');
    }
    return p.finish();
  }
  // Wooden double-door storage cabinet.
  const p = new Pix(24, 36);
  p.define('k', '#1a110b').define('c', '#6d4a2d').define('C', '#9b6d43').define('d', '#492f1c').define('i', '#180f0a').define('h', '#e2c377').define('g', '#d6b27b');
  p.rect(2, 7, 20, 28, 'k'); p.rect(3, 8, 18, 26, 'c'); p.rect(3, 8, 18, 1, 'C'); p.rect(3, 32, 18, 2, 'd'); p.rect(2, 34, 3, 2, 'k'); p.rect(19, 34, 3, 2, 'k');
  if (open) {
    p.rect(5, 10, 14, 21, 'i'); p.rect(6, 11, 12, 19, 'c'); p.rect(6, 19, 12, 1, 'C'); p.rect(6, 26, 12, 1, 'd');
    p.rect(1, 9, 4, 23, 'k'); p.rect(2, 10, 2, 21, 'C'); p.rect(19, 9, 4, 23, 'k'); p.rect(20, 10, 2, 21, 'd');
  } else {
    p.rect(5, 10, 13, 22, 'd'); p.rect(6, 11, 5, 20, 'c'); p.rect(13, 11, 5, 20, 'c'); p.rect(12, 11, 1, 20, 'k');
    p.rect(10, 19, 1, 3, 'h'); p.rect(14, 19, 1, 3, 'h'); p.rect(6, 12, 4, 1, 'g'); p.rect(14, 12, 4, 1, 'g');
  }
  return p.finish();
}

function buildFloat() {
  const p = new Pix(22, 12);
  p.define('k', '#3e2330').define('m', '#e07f9d').define('M', '#f6b7ca').define('w', '#f6f0e3');
  for (let y = 0; y < 12; y += 1) {
    for (let x = 0; x < 22; x += 1) {
      const rx = (x - 10.5) / 10.3;
      const ry = (y - 5.5) / 5.2;
      const d = rx * rx + ry * ry;
      if (d < 0.28 || d > 1.02) continue;
      const seg = Math.floor(((Math.atan2(ry, rx) + Math.PI) / (Math.PI * 2)) * 8) % 8;
      p.px(x, y, d > 0.8 ? 'k' : seg % 2 === 0 ? 'm' : 'w');
      if (seg % 2 === 0 && d < 0.62 && y < 5) p.px(x, y, 'M');
    }
  }
  return p.finish();
}

function buildLifebuoy() {
  const p = new Pix(16, 16);
  p.define('k', '#44261a').define('o', '#e27336').define('O', '#ffab62').define('w', '#f4eddf');
  for (let y = 1; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      const rx = (x - 7.5) / 7.2;
      const ry = (y - 8) / 6.8;
      const d = rx * rx + ry * ry;
      if (d < 0.22 || d > 1.0) continue;
      const seg = Math.floor(((Math.atan2(ry, rx) + Math.PI) / (Math.PI * 2)) * 4) % 4;
      p.px(x, y, d > 0.8 ? 'k' : seg % 2 === 0 ? 'o' : 'w');
      if (seg % 2 === 0 && d < 0.53 && y < 8) p.px(x, y, 'O');
    }
  }
  return p.finish();
}

function buildBucket() {
  const p = new Pix(16, 20);
  p.define('k', '#201b11').define('y', '#c6a23a').define('Y', '#efd872').define('d', '#8e7124').define('g', '#66706b').define('G', '#a0aba3');
  p.rect(2, 7, 12, 11, 'k').rect(3, 8, 10, 9, 'y').rect(3, 8, 2, 9, 'Y').rect(10, 9, 3, 8, 'd');
  p.rect(3, 16, 10, 2, 'd');
  p.rect(3, 3, 8, 5, 'k').rect(4, 4, 6, 3, 'g').rect(4, 4, 6, 1, 'G').rect(9, 5, 1, 2, 'k');
  p.rect(10, 1, 2, 4, 'g').rect(10, 1, 1, 4, 'G');
  return p.finish();
}

function buildCableDrum() {
  const p = new Pix(22, 22);
  p.define('k', '#1d140c').define('c', '#8a6238').define('C', '#b68a54').define('d', '#5b3e23').define('m', '#1d2225').define('M', '#b4773c');
  for (let y = 0; y < 22; y += 1) {
    for (let x = 0; x < 22; x += 1) {
      const dx = x - 10.5;
      const dy = y - 11;
      const d = Math.hypot(dx, dy);
      if (d > 10) continue;
      if (d > 8.8) p.px(x, y, 'k');
      else if (d > 5.2) p.px(x, y, d > 7.8 ? 'C' : ((x + y) % 5 === 0 ? 'd' : 'c'));
      else if (d > 1.8) p.px(x, y, ((x + 2 * y + 50) % 5 < 2) ? 'M' : 'm');
      else p.px(x, y, 'k');
    }
  }
  p.rect(3, 20, 16, 2, 'k').rect(4, 20, 14, 1, 'd');
  return p.finish();
}

function buildToolbox() {
  const p = new Pix(18, 13);
  p.define('k', '#211515').define('r', '#bb4d3e').define('R', '#e27c5f').define('d', '#813429').define('m', '#727a74').define('M', '#b3bcb2');
  p.rect(1, 4, 16, 9, 'k').rect(2, 5, 14, 7, 'r').rect(2, 5, 14, 1, 'R').rect(12, 6, 3, 6, 'd').rect(2, 8, 14, 1, 'k');
  p.rect(5, 1, 8, 3, 'k').rect(6, 1, 6, 2, 'm').rect(6, 1, 6, 1, 'M').rect(12, 1, 1, 2, 'k');
  p.rect(8, 4, 2, 3, 'm').rect(8, 5, 2, 1, 'M');
  return p.finish();
}

function buildGenerator() {
  const p = new Pix(28, 28);
  p.define('k', '#101412').define('g', '#3d5148').define('G', '#60796b').define('d', '#293832').define('y', '#e2ae43').define('Y', '#ffe58b');
  p.define('m', '#6c7770').define('M', '#a6b3a9').define('r', '#ff5d42').define('R', '#ffd0a6').define('b', '#1c2222');
  // Skid feet.
  p.rect(2, 23, 24, 4, 'k').rect(3, 24, 22, 2, 'm').rect(4, 24, 3, 1, 'M').rect(21, 24, 3, 1, 'M');
  // Main housing.
  p.rect(3, 6, 22, 18, 'k').rect(4, 7, 20, 16, 'g').rect(4, 7, 20, 2, 'G').rect(19, 10, 5, 13, 'd');
  // Top tank and exhaust.
  p.rect(5, 3, 10, 4, 'k').rect(6, 4, 8, 2, 'm').rect(6, 4, 8, 1, 'M');
  p.rect(18, 2, 3, 5, 'k').rect(19, 2, 1, 4, 'm').rect(17, 2, 5, 1, 'k');
  // Vents.
  for (let y = 11; y <= 18; y += 2) p.rect(6, y, 8, 1, 'b');
  p.rect(5, 10, 10, 1, 'G');
  // Yellow control panel.
  p.rect(15, 11, 8, 6, 'k').rect(16, 12, 6, 4, 'y').px(17, 13, 'k').px(18, 13, 'Y').px(19, 13, 'k').px(20, 13, 'k');
  p.px(17, 15, 'g').px(19, 15, 'g').px(21, 15, 'r');
  // Indicator light.
  p.rect(5, 8, 2, 2, 'r').px(5, 8, 'R');
  p.rect(22, 20, 3, 3, 'k').rect(23, 21, 1, 1, 'm');
  return p.finish();
}

function buildTree() {
  const p = new Pix(28, 44);
  p.define('k', '#1b2a16').define('d', '#2d5223').define('g', '#427a2d').define('G', '#62a33f').define('l', '#86c45a');
  p.define('t', '#5a3b24').define('T', '#7c5735').define('s', '#3d2a1a');
  p.rect(11, 25, 6, 19, 'k').rect(12, 26, 4, 17, 't').rect(12, 26, 1, 17, 'T').rect(15, 27, 1, 16, 's');
  p.rect(8, 40, 3, 4, 'k').rect(17, 40, 3, 4, 'k');
  p.rect(4, 7, 20, 18, 'k').rect(5, 8, 18, 16, 'd');
  p.rect(6, 9, 16, 7, 'g').rect(7, 10, 10, 3, 'G').rect(8, 11, 4, 2, 'l');
  p.rect(1, 12, 6, 10, 'k').rect(2, 13, 4, 8, 'g').rect(22, 13, 4, 8, 'G').rect(21, 12, 6, 10, 'k');
  p.rect(21, 12, 2, 10, 'k').rect(22, 13, 4, 8, 'g');
  p.rect(25, 11, 2, 6, 'k');
  p.rect(6, 2, 14, 7, 'k').rect(7, 3, 12, 5, 'g').rect(8, 3, 8, 2, 'G').rect(9, 3, 3, 1, 'l');
  p.rect(8, 24, 12, 5, 'k').rect(9, 25, 10, 3, 'd').rect(10, 25, 3, 2, 'g');
  p.px(12, 14, 'l').px(19, 17, 'l').px(7, 19, 'G').px(16, 10, 'G').px(13, 23, 'd').px(5, 15, 'l').px(18, 12, 'l');
  return p.finish();
}

function buildHaybale() {
  const p = new Pix(16, 16);
  p.define('k', '#3b2e16').define('d', '#a17c30').define('y', '#d8b650').define('Y', '#efd67b').define('s', '#7e6027');
  p.rect(1, 3, 14, 12, 'k').rect(2, 4, 12, 10, 'y').rect(2, 4, 12, 2, 'Y').rect(2, 7, 12, 1, 'd').rect(2, 11, 12, 1, 'd');
  p.rect(5, 4, 1, 10, 's').rect(10, 4, 1, 10, 's');
  p.px(3, 5, 'Y').px(8, 9, 'Y').px(12, 12, 'Y').px(7, 5, 'd').px(4, 13, 'd');
  return p.finish();
}

export const THEME_PROPS = {
  lobby: [
    { type: 'boxes', height: 1.0, width: 1.0 },
    { type: 'wetfloor', height: 0.9, width: 0.8 },
    { type: 'bin', height: 0.82, width: 0.78 },
  ],
  warehouse: [
    { type: 'crate', height: 0.9, width: 1.0 },
    { type: 'barrel', height: 1.0, width: 0.8 },
    { type: 'shelf', height: 1.95, width: 1.0 },
    { type: 'boxes', height: 0.95, width: 1.0 },
  ],
  redroom: [
    { type: 'mushroomCluster', height: 0.62, width: 0.95 },
    { type: 'mushroomCluster', height: 0.48, width: 0.8 },
    { type: 'moldColony', height: 0.32, width: 1.25 },
    { type: 'moldColony', height: 0.24, width: 1.4 },
    { type: 'darkroomLamp', height: 1.7, width: 0.8 },
    { type: 'darkroomLamp', height: 1.45, width: 0.72 },
  ],
  pool: [
    { type: 'float', height: 0.42, width: 1.25 },
    { type: 'bucket', height: 0.7, width: 0.8 },
    { type: 'lifebuoy', height: 0.62, width: 1.0 },
  ],
  power: [
    { type: 'generator', height: 1.25, width: 1.05 },
    { type: 'barrel', height: 1.0, width: 0.8 },
    { type: 'drum', height: 1.1, width: 1.05 },
    { type: 'crate', height: 0.9, width: 1.0 },
    { type: 'toolbox', height: 0.45, width: 1.05 },
  ],
  courtyard: [
    { type: 'tree', height: 3.15, width: 1.25 },
    { type: 'tree', height: 2.7, width: 1.1 },
    { type: 'haybale', height: 0.78, width: 0.86 },
    { type: 'crate', height: 0.85, width: 0.95 },
    { type: 'barrel', height: 0.95, width: 0.78 },
  ],
};

THEME_PROPS.carnival = THEME_PROPS.courtyard;
THEME_PROPS.mall = THEME_PROPS.lobby;
THEME_PROPS.fun = [
  { type: 'balloon', height: 2.65, width: 1.25 },
  { type: 'balloon', height: 2.4, width: 1.15 },
  { type: 'gift', height: 0.95, width: 1.05 },
  { type: 'cakeTable', height: 1.28, width: 1.7 },
  { type: 'gift', height: 0.8, width: 0.9 },
];
  THEME_PROPS.office = [
  { type: 'desk', height: 0.95, width: 1.6 },
  { type: 'crate', height: 0.9, width: 1.0 },
  { type: 'boxes', height: 0.95, width: 1.0 },
    { type: 'bin', height: 0.82, width: 0.78 },
  ];
  THEME_PROPS.lightsout = THEME_PROPS.office;
THEME_PROPS.blinds = THEME_PROPS.office;
THEME_PROPS.manila = [
  { type: 'boxes', height: 0.92, width: 0.95 },
  { type: 'crate', height: 0.88, width: 1.0 },
  { type: 'desk', height: 0.78, width: 1.05 },
  { type: 'shelf', height: 1.72, width: 1.0 },
  { type: 'desk', height: 0.78, width: 1.05 },
];
THEME_PROPS.portal = [
  { type: 'mirrorStand', height: 1.76, width: 0.9 },
  { type: 'crate', height: 0.82, width: 1.0 },
  { type: 'boxes', height: 1.0, width: 1.0 },
];
THEME_PROPS.hotel188 = [
  { type: 'gateSeats', height: 1.18, width: 1.0 },
  { type: 'gateSeats', height: 1.14, width: 1.0 },
  { type: 'desk', height: 0.78, width: 1.05 },
  { type: 'mirrorStand', height: 2.4, width: 0.85 },
  { type: 'boxes', height: 0.9, width: 0.92 },
  { type: 'bin', height: 0.86, width: 0.8 },
];
THEME_PROPS.cheat363 = [];
THEME_PROPS.run = [
  { type: 'boxes', height: 0.9, width: 1.0 },
  { type: 'bin', height: 0.82, width: 0.78 },
];
THEME_PROPS.parking = [
  { type: 'parkedCar', height: 1.42, width: 1.0 },
  { type: 'parkedCar', height: 1.36, width: 1.0 },
  { type: 'trafficCone', height: 0.72, width: 0.8 },
  { type: 'tireStack', height: 0.96, width: 0.9 },
  { type: 'barrier', height: 1.05, width: 1.0 },
  { type: 'barrel', height: 0.98, width: 0.8 },
];
THEME_PROPS.greenhouse = [
  { type: 'planterBed', height: 1.14, width: 1.0 },
  { type: 'planterBed', height: 1.08, width: 1.0 },
  { type: 'flowerCart', height: 1.58, width: 1.0 },
  { type: 'wateringCan', height: 0.6, width: 1.0 },
  { type: 'topiary', height: 2.55, width: 0.9 },
  { type: 'tree', height: 3.05, width: 1.05 },
];
THEME_PROPS.airport = [
  { type: 'gateSeats', height: 1.18, width: 1.0 },
  { type: 'gateSeats', height: 1.2, width: 1.0 },
  { type: 'flightBoard', height: 2.2, width: 1.0 },
  { type: 'luggageCart', height: 1.32, width: 1.0 },
  { type: 'stanchion', height: 1.1, width: 1.0 },
  { type: 'bin', height: 0.95, width: 0.8 },
];
THEME_PROPS.cinema = [
  { type: 'cinemaSeats', height: 1.36, width: 1.0 },
  { type: 'cinemaSeats', height: 1.32, width: 1.0 },
  { type: 'filmReelCart', height: 1.72, width: 1.0 },
  { type: 'popcornCart', height: 1.97, width: 1.0 },
  { type: 'posterStand', height: 2.0, width: 1.0 },
  { type: 'popcornCart', height: 1.9, width: 1.0 },
];
THEME_PROPS.ward = [
  { type: 'hospitalBed', height: 1.25, width: 1.0 },
  { type: 'hospitalBed', height: 1.22, width: 1.0 },
  { type: 'ivStand', height: 2.0, width: 1.0 },
  { type: 'curtainScreen', height: 1.95, width: 1.0 },
  { type: 'medicineCart', height: 1.33, width: 1.0 },
  { type: 'ivStand', height: 1.95, width: 1.0 },
];
THEME_PROPS.cathedral = [
  { type: 'pew', height: 1.15, width: 1.0 },
  { type: 'crystalCluster', height: 1.5, width: 0.9 },
  { type: 'candelabra', height: 1.9, width: 0.8 },
  { type: 'pew', height: 1.1, width: 1.0 },
  { type: 'crystalCluster', height: 1.15, width: 0.8 },
];
THEME_PROPS.ossuary = [
  { type: 'bonePile', height: 0.85, width: 1.1 },
  { type: 'skullStack', height: 1.25, width: 0.9 },
  { type: 'candelabra', height: 1.65, width: 0.8 },
  { type: 'bonePile', height: 0.65, width: 0.95 },
];
THEME_PROPS.partyhall = THEME_PROPS.fun;
THEME_PROPS.toyroom = [
  { type: 'toyBlocks', height: 1.15, width: 1.15 },
  { type: 'toyBlocks', height: 0.78, width: 1.0 },
  { type: 'balloon', height: 2.45, width: 1.1 },
  { type: 'gift', height: 0.95, width: 1.05 },
];
THEME_PROPS.circus = [
  { type: 'mirrorStand', height: 2.0, width: 1.0 },
  { type: 'circusHoop', height: 1.7, width: 1.0 },
  { type: 'balloon', height: 2.3, width: 1.05 },
  { type: 'popcornCart', height: 1.8, width: 1.0 },
];

function buildTaskSprite(type) {
  // Canvas fallback aliases for the new puzzle terminals: the riddle lockbox
  // and CRT terminal read as control boxes, the arcade as a machine.
  const alias = {
    panel: 'breaker',
    lockbox: 'radio',
    pump: 'valve',
    lantern: 'lamp',
    arcade: 'generator',
    terminal: 'radio',
    cake: 'generator',
    files: 'radio',
    elevator: 'terminal',
  };
  type = alias[type] ?? type;
  const p = new Pix(26, 32);
  p.define('k', '#131718').define('d', '#3b4340').define('D', '#68726b').define('l', '#9aa59c');
  p.define('y', '#e6bd4d').define('Y', '#ffe58a').define('o', '#ff9a5a').define('r', '#ff6957');
  p.define('g', '#8fe6a1').define('b', '#83dbe6').define('B', '#d9ffff').define('c', '#8a653d');
  p.define('C', '#d1ad72').define('p', '#ffc4d5').define('w', '#fff3cc');
  if (type === 'ladder') {
    p.rect(2, 2, 2, 29, 'c'); p.rect(22, 2, 2, 29, 'c');
    p.rect(3, 2, 1, 29, 'C').rect(23, 2, 1, 29, 'C');
    for (let i = 0; i < 7; i += 1) {
      p.rect(4, 6 + i * 4, 18, 2, 'k').rect(4, 6 + i * 4, 17, 1, 'y');
    }
    p.rect(3, 29, 20, 2, 'k');
  } else if (type === 'pitfalls') {
    p.rect(2, 18, 22, 3, 'k').rect(3, 18, 20, 1, 'y');
    p.rect(4, 21, 4, 3, 'r').rect(18, 21, 4, 3, 'b');
    p.rect(12, 21, 2, 8, 'k').rect(12, 21, 1, 8, 'b');
    p.rect(2, 28, 22, 2, 'k');
  } else if (type === 'tvwall') {
    p.rect(2, 4, 22, 25, 'k').rect(3, 5, 20, 23, 'd').rect(4, 6, 18, 3, 'D');
    for (const [tx, ty] of [[4, 10], [14, 10], [4, 20], [14, 20]]) {
      p.rect(tx, ty, 9, 8, 'k').rect(tx + 1, ty + 1, 7, 5, 'b');
      p.rect(tx + 1, ty + 1, 7, 1, 'B');
      p.px(tx + 7, ty + 7, 'y').px(tx + 5, ty + 7, 'o');
    }
    p.rect(5, 29, 16, 2, 'k'); p.rect(9, 31, 8, 1, 'k');
    p.px(18, 7, 'g').px(19, 7, 'g');
  } else if (type === 'ampbox') {
    p.rect(3, 5, 20, 23, 'k').rect(4, 6, 18, 21, 'd').rect(5, 7, 16, 4, 'D');
    p.rect(5, 12, 8, 5, 'k').rect(6, 13, 6, 3, 'b').rect(6, 14, 4, 1, 'B');
    p.rect(16, 11, 4, 6, 'k').rect(17, 12, 2, 4, 'r').rect(17, 11, 2, 1, 'y');
    for (let i = 0; i < 5; i += 1) p.rect(6 + i * 3, 19, 2, 5, i % 2 ? 'y' : 'C').px(6 + i * 3, 19, 'l').px(7 + i * 3, 23, 'o');
    p.rect(5, 25, 16, 2, 'k'); p.rect(7, 25, 8, 1, 'y');
    p.rect(3, 29, 20, 1, 'k').px(18, 8, 'g').px(5, 11, 'o');
  } else if (type === 'seedbed') {
    p.rect(4, 20, 7, 9, 'k').rect(5, 21, 5, 7, 'd').rect(6, 23, 3, 4, 'b');
    p.rect(13, 24, 2, 6, 'k').rect(19, 24, 2, 6, 'k').rect(4, 30, 20, 1, 'k');
    for (let r = 0; r < 4; r += 1) for (let c = 0; c < 4; c += 1) {
      const col = (r + c) % 4 === 0 ? 'd' : 'g';
      p.rect(6 + c * 4, 5 + r * 4, 3, 3, 'k').rect(7 + c * 4, 6 + r * 4, 1 + ((r + c) % 2), 1, col);
      if ((r + c) % 3 === 0) p.px(8 + c * 4, 5 + r * 4, 'B');
    }
    p.rect(11, 14, 9, 2, 'k').rect(12, 14, 7, 1, 'g');
    p.rect(9, 18, 1, 7, 'b').rect(5, 28, 18, 2, 'k').px(7, 22, 'Y');
  } else if (type === 'gate') {
    p.rect(3, 4, 20, 12, 'k').rect(4, 5, 18, 10, 'd').rect(5, 6, 16, 8, 'l');
    p.rect(5, 7, 16, 1, 'y').rect(6, 9, 3, 2, 'b').rect(10, 9, 3, 2, 'B').rect(14, 9, 3, 2, 'o');
    p.rect(6, 12, 8, 1, 'D');
    p.rect(10, 17, 6, 12, 'k').rect(11, 18, 4, 10, 'd').rect(12, 20, 2, 4, 'b');
    p.rect(7, 20, 4, 2, 'y').rect(16, 20, 4, 2, 'o'); p.rect(6, 29, 14, 2, 'k'); p.rect(10, 31, 6, 1, 'k');
    p.px(12, 6, 'B').px(16, 6, 'Y').px(20, 6, 'g');
  } else if (type === 'infusion') {
    p.rect(4, 28, 18, 2, 'k').rect(5, 28, 16, 1, 'd'); p.rect(12, 4, 2, 25, 'k').rect(13, 5, 1, 24, 'l');
    for (const [x, col] of [[3, 'b'], [8, 'g'], [17, 'b']]) { p.rect(x, 6, 4, 8, 'k').rect(x + 1, 7, 2, 6, col); p.px(x + 1, 8, 'w'); p.rect(x + 2, 14, 1, 8, 'l'); }
    p.rect(10, 5, 6, 1, 'k'); p.rect(11, 3, 4, 1, 'd'); p.rect(12, 3, 2, 1, 'y');
    p.rect(4, 22, 12, 7, 'k').rect(5, 23, 10, 5, 'd'); p.rect(6, 24, 8, 1, 'D'); p.rect(8, 26, 4, 2, 'g'); p.px(20, 24, 'Y');
  } else if (type === 'breaker') {
    p.rect(5, 4, 16, 27, 'k').rect(6, 5, 14, 24, 'd').rect(7, 6, 12, 4, 'D');
    p.rect(7, 11, 10, 3, 'k'); p.rect(8, 11, 7, 2, 'y').rect(16, 10, 2, 4, 'Y');
    p.rect(8, 16, 3, 3, 'g').rect(13, 16, 3, 3, 'o').rect(8, 21, 8, 2, 'l');
    p.rect(4, 29, 18, 2, 'k').px(19, 7, 'g');
  } else if (type === 'valve') {
    p.rect(10, 15, 6, 16, 'k').rect(11, 15, 4, 15, 'd').rect(12, 16, 1, 14, 'D');
    for (let y = 2; y < 26; y += 1) for (let x = 2; x < 24; x += 1) {
      const d = Math.hypot(x - 12.5, y - 12.5);
      if (d > 7.2 && d <= 9.2) p.px(x, y, 'k');
      else if (d > 4.6 && d <= 7.2) p.px(x, y, (x + y) % 3 === 0 ? 'r' : 'o');
      else if (d <= 4.6) p.px(x, y, 'k');
    }
    p.rect(11, 11, 4, 3, 'D').rect(12, 8, 2, 9, 'd').rect(8, 12, 9, 2, 'd');
    p.px(6, 24, 'b'); p.px(5, 27, 'b'); p.px(20, 25, 'b'); p.px(19, 28, 'b');
  } else if (type === 'lamp') {
    p.rect(11, 11, 4, 19, 'k').rect(12, 11, 2, 18, 'D').rect(8, 29, 10, 2, 'k').rect(9, 28, 8, 1, 'd');
    p.rect(5, 2, 16, 12, 'k').rect(6, 3, 14, 10, 'y').rect(7, 4, 12, 5, 'Y').rect(9, 4, 6, 2, 'w');
    p.rect(6, 12, 14, 2, 'k').rect(9, 14, 8, 2, 'y'); p.px(7, 6, 'w'); p.px(18, 6, 'w');
  } else if (type === 'generator') {
    p.rect(2, 11, 22, 17, 'k').rect(3, 12, 20, 15, 'd').rect(4, 12, 18, 3, 'D');
    p.rect(4, 17, 18, 2, 'k').rect(5, 18, 15, 1, 'l').rect(5, 22, 15, 2, 'k').rect(6, 23, 12, 1, 'D');
    p.rect(7, 8, 9, 4, 'k').rect(8, 9, 7, 2, 'D').rect(18, 7, 3, 5, 'k').rect(19, 7, 1, 4, 'l');
    p.rect(17, 26, 3, 3, 'o').rect(18, 27, 1, 1, 'Y').rect(5, 15, 2, 2, 'g');
    p.rect(4, 29, 4, 2, 'k').rect(18, 29, 4, 2, 'k');
  } else if (type === 'radio') {
    p.rect(3, 12, 20, 17, 'k').rect(4, 13, 18, 15, 'c').rect(5, 14, 16, 2, 'C');
    for (let y = 17; y < 27; y += 2) p.rect(6, y, 7, 1, 'k');
    p.rect(15, 16, 5, 5, 'k').rect(16, 17, 3, 3, 'Y').px(19, 18, 'o');
    p.rect(15, 23, 2, 2, 'g').rect(18, 23, 2, 2, 'r');
    p.rect(17, 2, 1, 11, 'k').rect(16, 2, 3, 2, 'D').rect(7, 30, 10, 2, 'k');
  } else if (type === 'projector') {
    p.rect(4, 13, 18, 15, 'k').rect(5, 14, 16, 13, 'd').rect(6, 15, 14, 2, 'D');
    for (const [cx, cy, rr] of [[9, 9, 6], [18, 8, 4.5]]) {
      for (let y = 1; y < 16; y += 1) for (let x = 1; x < 25; x += 1) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= rr && d > rr - 1.5) p.px(x, y, 'k');
        else if (d <= rr - 1.5 && d > 1.5) p.px(x, y, (x + y) % 3 === 0 ? 'l' : 'd');
        else if (d <= 1.5) p.px(x, y, 'Y');
      }
    }
    p.rect(20, 18, 4, 4, 'Y').rect(21, 19, 2, 2, 'w'); p.rect(7, 20, 6, 2, 'p').rect(7, 24, 3, 3, 'o');
    p.rect(2, 28, 5, 2, 'k').rect(19, 28, 5, 2, 'k').rect(8, 28, 2, 2, 'k');
  } else {
    p.rect(5, 7, 16, 21, 'k').rect(6, 8, 14, 19, 'd').rect(8, 11, 10, 5, 'D').rect(9, 19, 8, 4, 'o');
  }
  return p.finish();
}

// ---------------------------------------------------------------------------
// Exit door sprites (24x38)
// ---------------------------------------------------------------------------

const DOOR_THEMES = {
  lobby: { d: '#5a634d', D: '#7c8767', i: '#2e3530', f: '#252c28', F: '#47544b' },
  warehouse: { d: '#5b4534', D: '#896748', i: '#2e2721', f: '#2d2722', F: '#584a3c' },
  pool: { d: '#537b7f', D: '#7fb2b6', i: '#2c4347', f: '#263b3d', F: '#496f72' },
  power: { d: '#6b4a36', D: '#a46e4b', i: '#2c2621', f: '#2a2724', F: '#5b4c42' },
  carnival: { d: '#7a4d54', D: '#c0848b', i: '#31262c', f: '#3a2b32', F: '#6e4f5b' },
  mall: { d: '#5a4b84', D: '#8d79c6', i: '#29233e', f: '#28223b', F: '#61518c' },
  fun: { d: '#9a4577', D: '#f2a1c8', i: '#321c35', f: '#452333', F: '#8d4b6e' },
  office: { d: '#4f5b62', D: '#84959d', i: '#21292e', f: '#273036', F: '#58686f' },
  run: { d: '#6d1a1a', D: '#ca4c40', i: '#2a0a0b', f: '#2d0d0e', F: '#7b2624' },
  parking: { d: '#575049', D: '#8c8172', i: '#24221f', f: '#282521', F: '#5e554a' },
  greenhouse: { d: '#667f5d', D: '#a8c995', i: '#243124', f: '#2a3628', F: '#627c5c' },
  airport: { d: '#4f6b83', D: '#88a9c1', i: '#1e2c3b', f: '#202f3d', F: '#52718b' },
  cinema: { d: '#6d2c2a', D: '#bd5a45', i: '#28100f', f: '#2c1214', F: '#73322f' },
  ward: { d: '#547b79', D: '#91c6ba', i: '#203531', f: '#213632', F: '#527d74' },
};

function buildDoor(theme, open) {
  const slab = DOOR_THEMES[theme] ?? DOOR_THEMES.lobby;
  const p = new Pix(24, 38);
  p.define('k', '#080b0b').define('f', slab.f).define('F', slab.F).define('d', slab.d).define('D', slab.D).define('i', slab.i);
  p.define('w', open ? '#1b4a35' : '#10191a').define('W', open ? '#49b983' : '#3a4a4d').define('h', '#e0b044').define('H', '#ffd978');
  p.define('b', '#d5af58').define('l', '#a5b4a7');
  const signBg = open ? '#062b1b' : '#3c130f';
  const signBorder = open ? '#1c8b55' : '#a2372c';
  const signInk = open ? '#7dffb1' : '#ff8f7c';
  p.define('B', signBg).define('R', signBorder).define('E', signInk).define('X', signInk).define('I', signInk).define('T', signInk);
  // Outer frame.
  p.rect(1, 1, 22, 37, 'k').rect(2, 2, 20, 35, 'f');
  p.rect(3, 12, 2, 24, 'F').rect(20, 12, 2, 24, 'F');
  // Exit sign.
  p.rect(3, 2, 18, 7, 'R').rect(4, 3, 16, 5, 'B');
  drawText(p, 'EXIT', 5, 4, 'E');
  // Top beam and threshold.
  p.rect(2, 9, 20, 3, 'k').rect(3, 10, 18, 1, 'F');
  p.rect(1, 36, 22, 2, 'k').rect(2, 36, 20, 1, 'F');
  if (open) {
    // Open doorway: dark inner corridor with a green signal glow.
    p.rect(5, 12, 14, 25, 'k').rect(6, 13, 12, 23, 'i');
    p.rect(7, 15, 10, 19, 'w').rect(8, 17, 8, 15, 'W');
    p.rect(9, 20, 6, 10, 'w');
    // Clear up-arrow pointing through the doorway.
    p.rect(11, 26, 2, 8, 'H');
    p.rect(11, 25, 2, 1, 'H').px(10, 25, 'H').px(13, 25, 'H');
    p.px(9, 26, 'H').px(14, 26, 'H').px(10, 26, 'H').px(13, 26, 'H');
    p.px(8, 27, 'H').px(15, 27, 'H').px(9, 27, 'H').px(14, 27, 'H');
    p.rect(5, 35, 14, 2, 'w');
    // Open slab tucked against the left jamb.
    p.rect(4, 12, 2, 24, 'd').rect(4, 12, 1, 24, 'D');
  } else {
    // Closed slab.
    p.rect(5, 12, 14, 24, 'k').rect(6, 13, 12, 22, 'd').rect(6, 13, 12, 1, 'D');
    // Upper barred window.
    p.rect(8, 15, 8, 6, 'i').rect(9, 16, 6, 4, 'w').px(9, 16, 'W').px(14, 19, 'W');
    p.rect(11, 16, 1, 4, 'i').rect(9, 18, 6, 1, 'i');
    // Hazard stripe.
    p.rect(7, 23, 10, 3, 'k');
    for (let x = 7; x < 17; x += 2) {
      p.px(x, 23, 'h').px(x + 1, 24, 'h').px(x, 25, 'h');
    }
    // Lower panel.
    p.rect(8, 28, 8, 6, 'i').rect(9, 29, 6, 4, 'd').rect(9, 29, 6, 1, 'D');
    // Handle and rivets.
    p.rect(15, 25, 2, 4, 'k').rect(15, 25, 1, 3, 'b').px(15, 25, 'H');
    for (const [x, y] of [[7, 14], [16, 14], [7, 34], [16, 34]]) p.px(x, y, 'l');
    // Locked indicator.
    p.rect(10, 35, 4, 1, 'E');
  }
  return p.finish();
}

function buildGlow(color) {
  const [r, g, b] = hexToRgb(color);
  const p = new Pix(24, 24);
  const base = rgbToHex(r, g, b).slice(1);
  const hot = rgbToHex(r * 1.14 + 22, g * 1.14 + 22, b * 1.14 + 22).slice(1);
  const alphas = ['db', 'b8', '91', '6b', '49', '2d', '1a', '0d'];
  alphas.forEach((alpha, index) => {
    p.define(String(index + 1), `#${index < 2 ? hot : base}${alpha}`);
  });
  const thresholds = [2.3, 4.1, 5.8, 7.3, 8.7, 9.9, 10.9, 11.7];
  for (let y = 0; y < 24; y += 1) {
    for (let x = 0; x < 24; x += 1) {
      const distance = Math.hypot(x - 11.5, y - 11.5);
      const band = thresholds.findIndex((threshold) => distance < threshold);
      if (band >= 0) p.px(x, y, String(band + 1));
    }
  }
  return p.finish();
}

const spriteCache = new Map();

// v1.21 Canvas-fallback props for the new themes.
function buildPew() {
  const p = new Pix(32, 18);
  p.define('k', '#1b1320').define('d', '#4a3423').define('c', '#7a5633').define('C', '#a4784a').define('v', '#7a3a6b');
  p.rect(2, 4, 28, 5, 'k').rect(3, 5, 26, 3, 'v'); p.rect(3, 10, 28, 5, 'k').rect(4, 11, 26, 3, 'c');
  p.rect(4, 14, 3, 4, 'k').rect(25, 14, 3, 4, 'k'); p.rect(6, 3, 2, 12, 'C').rect(24, 3, 2, 12, 'C');
  return p.finish();
}

function buildCrystalCluster() {
  const p = new Pix(18, 30);
  p.define('k', '#1a1230').define('d', '#3d2a78').define('m', '#6d52c8').define('l', '#a996ff').define('h', '#efe9ff');
  p.rect(7, 8, 5, 22, 'k').rect(8, 9, 3, 20, 'm'); p.rect(8, 11, 1, 13, 'l'); p.rect(9, 10, 1, 2, 'h');
  p.rect(2, 17, 4, 13, 'k').rect(3, 18, 2, 11, 'd'); p.rect(3, 21, 1, 6, 'm');
  p.rect(12, 14, 4, 16, 'k').rect(13, 15, 2, 14, 'd'); p.rect(13, 18, 1, 7, 'm');
  p.rect(6, 4, 1, 5, 'l'); p.rect(11, 2, 2, 7, 'l'); p.rect(9, 0, 3, 3, 'h');
  return p.finish();
}

function buildCandelabra() {
  const p = new Pix(16, 32);
  p.define('k', '#20170e').define('g', '#8f6b32').define('G', '#d8b05c').define('y', '#ffe37a').define('w', '#fff6d4');
  p.rect(7, 6, 2, 26, 'k'); p.rect(8, 7, 1, 24, 'G'); p.rect(4, 30, 8, 2, 'k'); p.rect(5, 29, 6, 1, 'g');
  p.rect(2, 10, 12, 2, 'k'); p.rect(3, 10, 10, 1, 'G');
  for (const x of [2, 7, 12]) { p.rect(x, 6, 2, 5, 'k'); p.rect(x, 7, 1, 3, 'w'); p.rect(x, 4, 2, 3, 'y'); p.px(x + 1, 3, 'w'); }
  return p.finish();
}

function buildBonePile() {
  const p = new Pix(24, 16);
  p.define('k', '#1d1711').define('b', '#d8c9a8').define('B', '#f1e6ca').define('d', '#8f7e60');
  p.rect(2, 8, 20, 8, 'k'); p.rect(3, 9, 18, 6, 'b'); p.rect(5, 6, 14, 5, 'k'); p.rect(6, 7, 12, 4, 'B');
  p.rect(7, 2, 4, 6, 'k'); p.rect(8, 3, 2, 5, 'b'); p.rect(14, 3, 4, 6, 'k'); p.rect(15, 4, 2, 5, 'd');
  p.rect(5, 5, 1, 2, 'd'); p.rect(12, 4, 1, 2, 'd'); p.rect(21, 11, 1, 4, 'B'); p.rect(4, 12, 4, 1, 'd');
  return p.finish();
}

function buildSkullStack() {
  const p = new Pix(18, 26);
  p.define('k', '#1d1711').define('b', '#d8c9a8').define('B', '#f1e6ca').define('d', '#8f7e60').define('e', '#1a1410');
  for (const [y, x] of [[1, 6], [9, 2], [9, 10], [17, 6]]) {
    p.rect(x, y, 7, 7, 'k'); p.rect(x + 1, y + 1, 5, 5, 'b'); p.rect(x + 2, y + 2, 1, 2, 'e'); p.rect(x + 4, y + 2, 1, 2, 'e');
    p.rect(x + 2, y + 5, 3, 1, 'd');
  }
  return p.finish();
}

function buildToyBlocks() {
  const p = new Pix(30, 24);
  p.define('k', '#2a2030').define('r', '#f07a8e').define('R', '#ffb0bd').define('b', '#6fa8e8').define('B', '#a8ceff').define('y', '#ffd75e').define('Y', '#fff0a8').define('g', '#84d6a0');
  p.rect(2, 2, 12, 12, 'k'); p.rect(3, 3, 10, 10, 'r'); p.rect(4, 4, 8, 2, 'R'); p.rect(6, 8, 4, 3, 'k'); p.rect(7, 7, 2, 5, 'k');
  p.rect(10, 11, 12, 12, 'k'); p.rect(11, 12, 10, 10, 'b'); p.rect(12, 13, 8, 2, 'B'); p.rect(13, 16, 6, 2, 'k'); p.rect(15, 15, 2, 4, 'k');
  p.rect(21, 1, 8, 9, 'k'); p.rect(22, 2, 6, 7, 'y'); p.rect(23, 3, 4, 2, 'Y'); p.rect(24, 6, 2, 2, 'k');
  p.rect(20, 15, 9, 8, 'k'); p.rect(21, 16, 7, 6, 'g'); p.rect(22, 17, 5, 2, 'k'); p.px(23, 18, 'g'); p.px(26, 18, 'g');
  return p.finish();
}

function buildMirrorStand() {
  const p = new Pix(18, 32);
  p.define('k', '#1c1012').define('g', '#c99b4e').define('G', '#ffe2a0').define('m', '#7a8fc4').define('M', '#c6d8ff').define('d', '#3a4468');
  p.rect(4, 5, 10, 20, 'k'); p.rect(5, 6, 8, 18, 'g'); p.rect(6, 7, 6, 16, 'd'); p.rect(7, 8, 4, 14, 'm');
  p.rect(8, 10, 2, 10, 'M'); p.px(10, 12, 'M'); p.px(11, 14, 'M');
  p.rect(5, 0, 8, 5, 'k'); p.rect(6, 1, 6, 3, 'g'); p.px(8, 2, 'G'); p.px(10, 2, 'G');
  p.rect(3, 25, 12, 2, 'k'); p.rect(4, 25, 10, 1, 'g'); p.rect(7, 27, 4, 4, 'k'); p.rect(5, 30, 8, 2, 'g');
  return p.finish();
}

// v1.28 · the wooden lattice and the single double-sided plane from the
// 2:01–3:00 reference segment. One pane is deliberately "wrong" (red/magenta).
function buildPortalGridSprite() {
  const p = new Pix(48, 32);
  p.define('k', '#100f0d').define('d', '#4c331d').define('w', '#805a2d').define('W', '#bc8d4b')
    .define('g', '#101b22').define('b', '#183447').define('B', '#2d6377').define('y', '#e8c36a')
    .define('r', '#7c1830').define('R', '#d35766').define('c', '#e6e0cb');
  p.rect(0, 0, 48, 32, 'k');
  p.rect(1, 1, 46, 30, 'w');
  p.rect(2, 2, 44, 2, 'W').rect(2, 29, 44, 1, 'd');
  p.rect(2, 3, 2, 26, 'W').rect(44, 3, 2, 26, 'd');
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const x = 5 + col * 10;
      const y = 5 + row * 8;
      const wrong = col === 2 && row === 1;
      p.rect(x, y, 9, 7, 'd');
      p.rect(x + 1, y + 1, 7, 5, wrong ? 'r' : (col + row) % 2 ? 'g' : 'b');
      if (wrong) {
        p.rect(x + 4, y + 2, 1, 3, 'R').rect(x + 2, y + 3, 5, 1, 'R');
      } else {
        p.rect(x + 2, y + 1, 3, 1, 'y').rect(x + 4, y + 2, 1, 2, 'B');
        p.px(x + 1, y + 4, 'c').px(x + 7, y + 1, 'c');
      }
    }
  }
  return p.finish();
}

function buildPortalPlaneSprite() {
  const p = new Pix(24, 32);
  p.define('k', '#09080d').define('d', '#342e42').define('W', '#b9b4c6').define('p', '#2c1746')
    .define('P', '#6a3da1').define('b', '#2a5674').define('B', '#83bfd0').define('w', '#e5def2');
  p.rect(0, 0, 24, 32, 'k');
  p.rect(2, 1, 20, 30, 'd');
  p.rect(3, 2, 18, 2, 'W').rect(3, 28, 18, 1, 'd');
  p.rect(3, 4, 2, 24, 'W').rect(19, 4, 2, 24, 'd');
  p.rect(5, 4, 14, 24, 'p');
  for (let y = 5; y < 27; y += 3) {
    p.rect(5, y, 14, 1, y % 2 ? 'b' : 'P');
    p.rect(5, y + 1, 14, 1, y % 3 ? 'P' : 'b');
  }
  p.rect(10, 7, 3, 18, 'B').rect(11, 9, 1, 14, 'w');
  p.px(6, 5, 'w').px(17, 26, 'w');
  return p.finish();
}

function buildCircusHoop() {
  const p = new Pix(28, 28);
  p.define('k', '#241314').define('r', '#e24a5c').define('w', '#fff0d0').define('y', '#ffd75e').define('b', '#5a9fe8');
  for (let y = 0; y < 28; y += 1) {
    for (let x = 0; x < 28; x += 1) {
      const d = Math.hypot(x - 13.5, y - 13.5);
      if (d < 8.6 || d > 12) continue;
      const band = Math.floor((Math.atan2(y - 13.5, x - 13.5) + Math.PI) / (Math.PI / 6)) % 2;
      p.px(x, y, band ? 'r' : 'w');
      if (d > 11.2 || d < 9.4) p.px(x, y, 'k');
    }
  }
  p.rect(13, 1, 3, 3, 'y'); p.rect(2, 13, 3, 2, 'b'); p.rect(24, 13, 2, 2, 'b'); p.rect(12, 24, 5, 2, 'y');
  return p.finish();
}

function buildGarageCarSprite(body, trim) {
  const p = new Pix(30, 20);
  p.define('k', '#111416').define('g', '#8da0a6').define('w', '#b7d9e6').define('r', '#e2553f').define('y', '#ffe7a1');
  p.rect(2, 8, 26, 8, 'k').rect(3, 9, 24, 5, body);
  p.rect(8, 5, 12, 5, 'k').rect(9, 6, 10, 4, trim).rect(10, 7, 8, 3, 'w');
  p.rect(4, 13, 4, 4, 'k').rect(22, 13, 4, 4, 'k');
  p.rect(3, 17, 24, 1, 'k');
  p.rect(25, 10, 3, 1, 'y'); p.px(5, 10, 'r'); p.px(5, 11, 'r');
  return p.finish();
}

function buildOfficeChairSprite() {
  const p = new Pix(24, 32);
  p.define('k', '#111719').define('d', '#3d4951').define('D', '#596970').define('l', '#85959a');
  p.rect(5, 4, 14, 13, 'k').rect(6, 5, 12, 11, 'd').rect(7, 6, 10, 2, 'D');
  p.rect(4, 17, 16, 5, 'k').rect(5, 18, 14, 3, 'D');
  p.rect(11, 22, 3, 6, 'k'); p.rect(7, 28, 11, 2, 'k');
  p.rect(3, 29, 8, 2, 'k'); p.rect(13, 29, 8, 2, 'k');
  return p.finish();
}

function buildWaterCoolerSprite() {
  const p = new Pix(24, 36);
  p.define('k', '#111718').define('d', '#748486').define('D', '#a2b3b3').define('b', '#4d8fa8').define('B', '#8fd0e0').define('r', '#c6534c');
  p.rect(3, 12, 18, 22, 'k').rect(4, 13, 16, 20, 'd').rect(5, 14, 14, 2, 'D');
  p.rect(4, 3, 15, 8, 'k').rect(5, 4, 13, 6, 'b').rect(6, 5, 4, 4, 'B');
  p.rect(8, 13, 8, 5, 'k'); p.rect(9, 14, 2, 3, 'r'); p.rect(13, 14, 2, 3, 'B');
  p.rect(6, 23, 12, 2, 'D'); p.rect(6, 29, 12, 2, 'd');
  return p.finish();
}

function buildBookStackSprite() {
  const p = new Pix(28, 24);
  p.define('k', '#151315');
  for (let i = 0; i < 6; i += 1) p.define(`b${i}`, ['#7b3f3a', '#445b73', '#6d5b3d', '#3f5c4a', '#70607f', '#8a6a42'][i]);
  for (let i = 0; i < 6; i += 1) {
    const y = 19 - i * 3;
    const x = 3 + (i % 2) * 2;
    p.rect(x, y, 22 - (i % 2) * 3, 3, 'k');
    p.rect(x + 1, y, 20 - (i % 2) * 3, 1, `b${i}`);
    p.rect(x + 1, y + 2, 20 - (i % 2) * 3, 1, `b${i}`);
  }
  return p.finish();
}

// v1.46 — hotel guest-room furniture sprites for the Canvas 2D fallback.
// The WebGL path uses real 3D models in voxel3d.js; these keep low-spec mode
// from replacing beds and wardrobes with the default crate sprite.
function buildBedSprite() {
  const p = new Pix(30, 20);
  p.define('k', '#20140e').define('w', '#5a3a22').define('W', '#8b5f37');
  p.define('s', '#cfc4ad').define('S', '#f1eadb').define('r', '#6e2f2b').define('R', '#8c4038');
  p.rect(1, 6, 28, 12, 'k');
  p.rect(2, 7, 26, 10, 'w');
  p.rect(2, 7, 26, 2, 'W');
  p.rect(1, 3, 3, 16, 'k'); p.rect(2, 4, 1, 14, 'W');
  p.rect(27, 2, 2, 17, 'k'); p.rect(27, 3, 1, 15, 'W');
  p.rect(4, 8, 22, 7, 'k'); p.rect(5, 9, 20, 5, 's'); p.rect(5, 9, 20, 1, 'S');
  p.rect(5, 7, 7, 5, 'k'); p.rect(6, 8, 5, 3, 'S');
  p.rect(13, 8, 12, 6, 'k'); p.rect(14, 9, 10, 4, 'r'); p.rect(14, 9, 10, 1, 'R');
  return p.finish();
}

function buildWardrobeSprite() {
  const p = new Pix(20, 36);
  p.define('k', '#1a110c').define('w', '#3a2618').define('W', '#5b3d27').define('d', '#24160f').define('g', '#d6ae5c');
  p.rect(1, 1, 18, 34, 'k');
  p.rect(2, 2, 16, 32, 'w');
  p.rect(2, 2, 16, 2, 'W');
  p.rect(3, 7, 6, 24, 'd'); p.rect(11, 7, 6, 24, 'd');
  p.rect(4, 9, 4, 20, 'w'); p.rect(12, 9, 4, 20, 'w');
  p.px(9, 19, 'g').px(10, 19, 'g').px(9, 20, 'g').px(10, 20, 'g');
  p.rect(3, 31, 14, 2, 'd');
  return p.finish();
}

function buildBedsideLampSprite() {
  const p = new Pix(16, 24);
  p.define('k', '#1b120d').define('w', '#4a2f1e').define('W', '#6b472c');
  p.define('g', '#b18b4e').define('y', '#f1d393').define('Y', '#fff0c4');
  p.rect(3, 16, 10, 7, 'k'); p.rect(4, 17, 8, 5, 'w'); p.rect(4, 17, 8, 1, 'W');
  p.rect(7, 10, 2, 6, 'g'); p.rect(4, 4, 8, 7, 'k'); p.rect(5, 5, 6, 5, 'y'); p.rect(6, 6, 2, 3, 'Y');
  p.rect(3, 3, 10, 2, 'k'); p.rect(4, 3, 8, 1, 'y');
  return p.finish();
}

function buildArmchairSprite() {
  const p = new Pix(24, 22);
  p.define('k', '#1c120d').define('w', '#4b2e20').define('W', '#6f4631').define('d', '#321e15');
  p.rect(2, 8, 20, 11, 'k'); p.rect(3, 9, 18, 9, 'w'); p.rect(5, 10, 14, 5, 'W');
  p.rect(2, 2, 5, 14, 'k'); p.rect(3, 3, 3, 12, 'w');
  p.rect(17, 2, 5, 14, 'k'); p.rect(18, 3, 3, 12, 'w');
  p.rect(2, 19, 3, 3, 'k'); p.rect(19, 19, 3, 3, 'k');
  return p.finish();
}

function buildSofaSprite() {
  const p = new Pix(30, 20);
  p.define('k', '#1c120d').define('w', '#4b2e20').define('W', '#7a3a32').define('d', '#2d1a13');
  p.rect(1, 5, 28, 15, 'k'); p.rect(2, 6, 26, 13, 'w');
  p.rect(3, 5, 24, 6, 'W'); p.rect(2, 13, 26, 5, 'w');
  p.rect(1, 8, 4, 12, 'k'); p.rect(2, 9, 2, 10, 'w'); p.rect(25, 8, 4, 12, 'k'); p.rect(26, 9, 2, 10, 'w');
  p.rect(6, 12, 7, 4, 'W'); p.rect(17, 12, 7, 4, 'W');
  p.rect(3, 18, 3, 2, 'k'); p.rect(24, 18, 3, 2, 'k');
  return p.finish();
}

function buildHotelBarSprite() {
  const p = new Pix(32, 24);
  p.define('k', '#1c120d').define('w', '#4b2b1b').define('W', '#7c5433').define('d', '#2c190f');
  p.define('g', '#2d6a3c').define('G', '#6fbf7a').define('y', '#d6ae5c');
  p.rect(1, 8, 30, 14, 'k'); p.rect(2, 9, 28, 12, 'w'); p.rect(2, 9, 28, 2, 'W');
  p.rect(3, 12, 26, 1, 'd'); p.rect(3, 17, 26, 1, 'd');
  for (const x of [7, 13, 20]) {
    p.rect(x, 3, 3, 6, 'k'); p.rect(x + 1, 4, 1, 4, 'g'); p.rect(x + 1, 2, 1, 2, 'y');
  }
  p.rect(2, 21, 28, 2, 'd');
  return p.finish();
}

function buildBoilerPipeSprite() {
  const p = new Pix(30, 14);
  p.define('k', '#1a1410').define('p', '#735746').define('P', '#9b7962').define('d', '#42332a');
  p.rect(1, 4, 28, 7, 'k'); p.rect(2, 5, 26, 5, 'p'); p.rect(2, 5, 26, 1, 'P');
  p.rect(18, 8, 5, 5, 'k'); p.rect(19, 9, 3, 4, 'p');
  return p.finish();
}

function buildBoilerTankSprite() {
  const p = new Pix(18, 30);
  p.define('k', '#1a0f0c').define('r', '#8f2f2a').define('R', '#bd5144').define('d', '#4a2621').define('m', '#b06c55');
  p.rect(2, 5, 14, 24, 'k'); p.rect(3, 6, 12, 22, 'r'); p.rect(4, 7, 3, 20, 'R');
  p.rect(3, 14, 12, 2, 'd'); p.rect(6, 1, 6, 4, 'k'); p.rect(7, 2, 4, 2, 'm');
  return p.finish();
}

function buildValveWheelSprite() {
  const p = new Pix(22, 26);
  p.define('k', '#1c1210').define('r', '#b62f28').define('R', '#e05a4e').define('d', '#4b3d35');
  p.rect(10, 12, 2, 13, 'k'); p.rect(4, 23, 14, 2, 'd');
  p.rect(3, 3, 16, 2, 'k'); p.rect(4, 4, 14, 1, 'r'); p.rect(3, 15, 16, 2, 'k'); p.rect(4, 15, 14, 1, 'r');
  p.rect(3, 3, 2, 14, 'k'); p.rect(4, 4, 1, 12, 'r'); p.rect(17, 3, 2, 14, 'k'); p.rect(17, 4, 1, 12, 'r');
  p.rect(10, 4, 2, 12, 'R'); p.rect(5, 9, 12, 2, 'R');
  return p.finish();
}

function buildGaugeSprite() {
  const p = new Pix(18, 26);
  p.define('k', '#1b1713').define('d', '#5b5046').define('w', '#d9d7ca').define('r', '#b12e2a');
  p.rect(7, 13, 4, 12, 'k'); p.rect(8, 14, 2, 11, 'd');
  p.rect(2, 2, 14, 14, 'k'); p.rect(3, 3, 12, 12, 'w');
  p.rect(4, 4, 10, 10, 'k'); p.rect(5, 5, 8, 8, 'w');
  p.rect(8, 6, 2, 5, 'r'); p.rect(9, 9, 3, 2, 'r');
  return p.finish();
}

function buildExitLampSprite() {
  const p = new Pix(18, 20);
  p.define('k', '#161a17').define('g', '#1f7a4c').define('G', '#6dffb0');
  p.rect(4, 4, 10, 10, 'k'); p.rect(5, 5, 8, 8, 'g'); p.rect(6, 6, 6, 6, 'G');
  p.rect(8, 14, 2, 5, 'k');
  return p.finish();
}

function buildSteamVentSprite() {
  const p = new Pix(28, 14);
  p.define('k', '#121416').define('d', '#2c3236').define('g', '#5a6268').define('r', '#8a3a2a').define('w', '#b9c2c6');
  p.rect(1, 3, 26, 10, 'k'); p.rect(2, 4, 24, 8, 'd');
  for (let i = 0; i < 6; i += 1) p.rect(4 + i * 4, 6, 2, 4, 'g');
  p.rect(11, 5, 6, 2, 'r'); p.rect(3, 3, 22, 1, 'w');
  return p.finish();
}

const PROP_BUILDERS = {
  boxes: buildBoxes,
  wetfloor: buildWetFloor,
  bin: buildBin,
  crate: buildCrate,
  barrel: buildBarrel,
  shelf: buildShelf,
  float: buildFloat,
  bucket: buildBucket,
  lifebuoy: buildLifebuoy,
  drum: buildCableDrum,
  toolbox: buildToolbox,
  generator: buildGenerator,
  tree: buildTree,
  haybale: buildHaybale,
  mushroomCluster: buildTree,
  moldColony: buildHaybale,
  darkroomLamp: buildBin,
  pew: buildPew,
  crystalCluster: buildCrystalCluster,
  candelabra: buildCandelabra,
  bonePile: buildBonePile,
  skullStack: buildSkullStack,
  toyBlocks: buildToyBlocks,
  mirrorStand: buildMirrorStand,
  circusHoop: buildCircusHoop,
  portalGrid: buildPortalGridSprite,
  portalPlane: buildPortalPlaneSprite,
  officeChair: buildOfficeChairSprite,
  waterCooler: buildWaterCoolerSprite,
  bookStack: buildBookStackSprite,
  carRed: () => buildGarageCarSprite('#b84b3e', '#6e2b24'),
  carBlue: () => buildGarageCarSprite('#3f7fae', '#244b6e'),
  carGreen: () => buildGarageCarSprite('#47875a', '#285238'),
  carYellow: () => buildGarageCarSprite('#cfa947', '#80652a'),
  bed: buildBedSprite,
  wardrobe: buildWardrobeSprite,
  bedsideLamp: buildBedsideLampSprite,
  armchair: buildArmchairSprite,
  sofa: buildSofaSprite,
  hotelBar: buildHotelBarSprite,
  boilerPipe: buildBoilerPipeSprite,
  boilerTank: buildBoilerTankSprite,
  valveWheel: buildValveWheelSprite,
  gauge: buildGaugeSprite,
  exitLamp: buildExitLampSprite,
  steamVent: buildSteamVentSprite,
};

export function getSpriteTexture(kind, options = {}) {
  const key = `${kind}:${JSON.stringify(options)}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  let texture;
  switch (kind) {
    case 'item:fuse':
      texture = buildFuse();
      break;
    case 'item:keycard':
      texture = buildKeycard();
      break;
    case 'item:almond':
      texture = buildAlmond();
      break;
    case 'item:battery':
      texture = buildBattery();
      break;
    case 'item:flashlight':
      texture = buildFlashlight();
      break;
    case 'item:bandage':
      texture = buildBandage();
      break;
    case 'item:sedative':
      texture = buildSedative();
      break;
    case 'item:energy':
      texture = buildEnergy();
      break;
    case 'hound':
      texture = buildHound();
      break;
    case 'smiler':
      texture = buildSmiler();
      break;
    case 'faceling':
      texture = buildFacelingSprite();
      break;
    case 'partygoer':
      texture = buildPartygoerSprite();
      break;
    case 'skinstealer':
      texture = buildSkinStealerSprite();
      break;
    case 'bacteria':
      texture = buildBacteriaSprite();
      break;
    case 'clump':
      texture = buildClumpSprite();
      break;
    case 'watcher':
      texture = buildWatcherSprite();
      break;
    case 'scratcher':
      texture = buildScratcherSprite();
      break;
    case 'spider':
      texture = buildSpiderSprite();
      break;
    case 'deathmoth':
      texture = buildDeathmothSprite();
      break;
    case 'wretch':
      texture = buildWretchSprite();
      break;
    case 'bone_thief':
      texture = buildBoneThiefSprite();
      break;
    case 'party_host':
      texture = buildPartyHostSprite();
      break;
    case 'killjoy':
      texture = buildKilljoySprite();
      break;
    case 'kitty':
      texture = buildKittySprite();
      break;
    case 'jester':
      texture = buildJesterSprite();
      break;
    case 'window':
      texture = buildWindowSprite();
      break;
    case 'horde':
      texture = buildHordeSprite();
      break;
    case 'player':
      texture = buildPlayer(options.color || '#f2c14e');
      break;
    case 'hand':
      texture = buildHand(Boolean(options.torch));
      break;
    case 'exit':
      texture = buildDoor(options.theme || 'lobby', Boolean(options.open));
      break;
    case 'glow':
      texture = buildGlow(options.color || '#ffe29a');
      break;
    default:
      if (kind.startsWith('item:')) {
        texture = buildPantrySprite(kind.slice(5));
      } else if (kind.startsWith('portal:')) {
        texture = buildPortalSprite(kind.slice(7));
      } else if (kind.startsWith('container:')) {
        texture = buildContainerSprite(kind.slice('container:'.length), Boolean(options.open));
      } else if (kind.startsWith('task:')) {
        texture = buildTaskSprite(kind.slice(5));
      } else if (kind.startsWith('prop:')) {
        const builder = PROP_BUILDERS[kind.slice(5)] ?? buildCrate;
        texture = builder();
      } else {
        texture = buildBattery();
      }
  }
  spriteCache.set(key, texture);
  return texture;
}

export function makeNoiseDataUrl() {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(160, 160);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = Math.floor(Math.random() * 255);
    image.data[i] = value;
    image.data[i + 1] = value;
    image.data[i + 2] = value;
    image.data[i + 3] = 34;
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}
