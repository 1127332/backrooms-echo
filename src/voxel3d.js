// Dreamcore Minecraft-style 3D renderer.
// Uses WebGL/Three.js for real block geometry, perspective, lighting, shadows
// and 3D characters. The Canvas 2D software renderer in game.js stays available
// as a fallback when WebGL is unavailable (or ?renderer=canvas is requested).
import * as THREE from 'three';
import { CELL, PLAYER, TASK_INFO, WALL_HEIGHT } from '../shared/config.js';
import { cellToWorld, worldToCell } from '../shared/mapgen.js';
import { portalCenter } from '../shared/portal-geometry.js';
import { getThemeTextures, getSpriteTexture } from './textures.js';

const TAU = Math.PI * 2;
// v1.47 — hinged door leaf timing / max swing angle.
const SIDE_DOOR_SWING_SECONDS = 0.55;
const SIDE_DOOR_MAX_ANGLE = Math.PI * 0.56;
const PROFILES = {
  low: { dpr: 0.72, shadows: false, lights: 3, shadowSize: 512 },
  medium: { dpr: 1, shadows: true, lights: 6, shadowSize: 1024 },
  high: { dpr: 1.35, shadows: true, lights: 8, shadowSize: 2048 },
};

// Mood per level. The courtyard is deliberately pastel and sun-bleached, like
// a nostalgic dream; the indoor levels keep their liminal fluorescent mood but
// gain real light pools, smooth gradients, fog and proper 3D perspective.
const LOOKS = {
  lobby: {
    fog: 0x9b8e58,
    fogDensity: 0.017,
    hemiSky: 0xfff3c4,
    hemiGround: 0x4a4028,
    hemiIntensity: 1.55,
    lightColor: 0xffe7b0,
    lightIntensity: 32,
    flashIntensity: 55,
    wallHeight: 3,
    exposure: 1.08,
    fov: 76,
    litMod: 3,
  },
  warehouse: {
    fog: 0x8fa4a8,
    fogDensity: 0.012,
    hemiSky: 0xe7f5ff,
    hemiGround: 0x4d5a5c,
    hemiIntensity: 1.65,
    lightColor: 0xe6f7ff,
    lightIntensity: 26,
    flashIntensity: 42,
    wallHeight: 4,
    exposure: 1.04,
    fov: 76,
    litMod: 3,
  },
  redroom: {
    fog: 0x190606,
    fogDensity: 0.028,
    hemiSky: 0x78201c,
    hemiGround: 0x140404,
    hemiIntensity: 0.58,
    lightColor: 0xff382b,
    lightIntensity: 14,
    flashIntensity: 30,
    wallHeight: 4,
    exposure: 0.84,
    fov: 78,
    litMod: 4,
  },
  pool: {
    fog: 0xbce8eb,
    fogDensity: 0.008,
    hemiSky: 0xf3ffff,
    hemiGround: 0x5f9fa4,
    hemiIntensity: 1.9,
    lightColor: 0xd7ffff,
    lightIntensity: 14,
    flashIntensity: 26,
    wallHeight: 4,
    exposure: 1.04,
    fov: 77,
    litMod: 4,
  },
  courtyard: {
    fog: 0xf4dfe9,
    fogDensity: 0.0042,
    hemiSky: 0xe8f3ff,
    hemiGround: 0x8eb47f,
    hemiIntensity: 1.85,
    sunColor: 0xffe1c1,
    sunIntensity: 2.6,
    flashIntensity: 18,
    wallHeight: 5,
    exposure: 1.04,
    fov: 79,
    openSky: true,
    skyCss:
      'linear-gradient(180deg,#78b3ec 0%,#9fcbf5 30%,#c7dcf7 54%,#e6cfee 73%,#ffd9c7 90%,#ffe8c8 100%)',
  },
  power: {
    fog: 0x4e332c,
    fogDensity: 0.018,
    hemiSky: 0xffc5a1,
    hemiGround: 0x2e1d18,
    hemiIntensity: 1.2,
    lightColor: 0xff9d69,
    lightIntensity: 26,
    flashIntensity: 44,
    wallHeight: 3,
    exposure: 1.06,
    fov: 76,
  },
  lightsout: {
    fog: 0x030405,
    fogDensity: 0.055,
    hemiSky: 0x39434a,
    hemiGround: 0x050607,
    hemiIntensity: 0.22,
    lightColor: 0x8a9aa5,
    lightIntensity: 2,
    flashIntensity: 30,
    wallHeight: 3,
    exposure: 1.05,
    fov: 76,
    litMod: 1000,
  },
  carnival: {
    fog: 0xc58fa7,
    fogDensity: 0.0046,
    hemiSky: 0xffc4dc,
    hemiGround: 0x6a4a74,
    hemiIntensity: 1.65,
    sunColor: 0xffb179,
    sunIntensity: 2.9,
    flashIntensity: 18,
    wallHeight: 5,
    exposure: 1.02,
    fov: 79,
    openSky: true,
    skyCss:
      'linear-gradient(180deg,#3e2c6d 0%,#75468d 26%,#bb5f97 48%,#ef898f 68%,#ffb37c 84%,#ffe0aa 100%)',
  },
  mall: {
    fog: 0x3c2e62,
    fogDensity: 0.012,
    hemiSky: 0xffc9ef,
    hemiGround: 0x3b3966,
    hemiIntensity: 1.55,
    lightColor: 0xff9be2,
    lightIntensity: 32,
    flashIntensity: 42,
    wallHeight: 3,
    exposure: 1.08,
    fov: 76,
    litMod: 4,
  },
  fun: {
    fog: 0x8d5a86,
    fogDensity: 0.011,
    hemiSky: 0xffc1e3,
    hemiGround: 0x4a3552,
    hemiIntensity: 1.4,
    lightColor: 0xff8dbb,
    lightIntensity: 27,
    flashIntensity: 32,
    wallHeight: 3,
    exposure: 1.04,
    fov: 77,
    litMod: 3,
  },
  office: {
    fog: 0x33404b,
    fogDensity: 0.016,
    hemiSky: 0xc8d8ff,
    hemiGround: 0x28323c,
    hemiIntensity: 1.35,
    lightColor: 0xc8e2ff,
    lightIntensity: 30,
    flashIntensity: 40,
    wallHeight: 3,
    exposure: 1.05,
    fov: 76,
    litMod: 3,
  },
  run: {
    fog: 0x230305,
    fogDensity: 0.027,
    hemiSky: 0x9c211b,
    hemiGround: 0x140303,
    hemiIntensity: 0.62,
    lightColor: 0xff2f22,
    lightIntensity: 22,
    flashIntensity: 30,
    wallHeight: 3.2,
    exposure: 0.92,
    fov: 82,
    litMod: 2,
  },
  parking: {
    fog: 0x3d3329,
    fogDensity: 0.018,
    hemiSky: 0xffc68d,
    hemiGround: 0x2f2a26,
    hemiIntensity: 1.2,
    lightColor: 0xffb067,
    lightIntensity: 28,
    flashIntensity: 38,
    wallHeight: 3,
    exposure: 1.02,
    fov: 77,
    litMod: 4,
  },
  greenhouse: {
    fog: 0xb6d2ad,
    fogDensity: 0.0045,
    hemiSky: 0xd5f0c7,
    hemiGround: 0x587553,
    hemiIntensity: 1.65,
    sunColor: 0xffe4a1,
    sunIntensity: 2.7,
    flashIntensity: 20,
    wallHeight: 5,
    exposure: 1.03,
    fov: 78,
    openSky: true,
    skyCss:
      'linear-gradient(180deg,#6fa9b8 0%,#a9cfbd 36%,#e3e6b5 62%,#ffe3a3 84%,#fff1c4 100%)',
  },
  airport: {
    fog: 0x465c74,
    fogDensity: 0.014,
    hemiSky: 0xc7e0ff,
    hemiGround: 0x2c3b4c,
    hemiIntensity: 1.4,
    lightColor: 0xd7ecff,
    lightIntensity: 30,
    flashIntensity: 42,
    wallHeight: 4,
    exposure: 1.06,
    fov: 77,
    litMod: 4,
  },
  cinema: {
    fog: 0x270b0f,
    fogDensity: 0.02,
    hemiSky: 0xffa080,
    hemiGround: 0x261215,
    hemiIntensity: 1.1,
    lightColor: 0xff8a55,
    lightIntensity: 24,
    flashIntensity: 40,
    wallHeight: 3,
    exposure: 1.0,
    fov: 76,
    litMod: 3,
  },
  ward: {
    fog: 0x5a7a70,
    fogDensity: 0.013,
    hemiSky: 0xd5fff2,
    hemiGround: 0x354b49,
    hemiIntensity: 1.45,
    lightColor: 0xccfff2,
    lightIntensity: 30,
    flashIntensity: 40,
    wallHeight: 3,
    exposure: 1.05,
    fov: 76,
    litMod: 3,
  },
  blinds: {
    fog: 0x8c7a5a,
    fogDensity: 0.014,
    hemiSky: 0xffe3b0,
    hemiGround: 0x3a3024,
    hemiIntensity: 1.35,
    lightColor: 0xffe2b0,
    lightIntensity: 28,
    flashIntensity: 40,
    wallHeight: 3,
    exposure: 1.04,
    fov: 77,
    litMod: 3,
  },
  manila: {
    fog: 0x75603a,
    fogDensity: 0.012,
    hemiSky: 0xffe5ae,
    hemiGround: 0x473522,
    hemiIntensity: 1.5,
    lightColor: 0xffd18a,
    lightIntensity: 30,
    flashIntensity: 40,
    wallHeight: 3,
    exposure: 1.06,
    fov: 76,
    litMod: 3,
  },
  portal: {
    fog: 0x241d3f,
    fogDensity: 0.013,
    hemiSky: 0xc3b2ff,
    hemiGround: 0x1b1730,
    hemiIntensity: 1.15,
    lightColor: 0xb8a2ff,
    lightIntensity: 27,
    flashIntensity: 44,
    wallHeight: 3,
    exposure: 1.02,
    fov: 77,
    litMod: 4,
  },
  hotel188: {
    fog: 0xac9674,
    fogDensity: 0.0085,
    hemiSky: 0xfff0d5,
    hemiGround: 0x5c4630,
    hemiIntensity: 1.75,
    lightColor: 0xffdfaa,
    lightIntensity: 34,
    flashIntensity: 28,
    wallHeight: 3,
    exposure: 1.12,
    fov: 76,
    litMod: 3,
  },
  cheat363: {
    fog: 0xe3dfd6,
    fogDensity: 0.007,
    hemiSky: 0xffffff,
    hemiGround: 0xa8a49b,
    hemiIntensity: 1.95,
    lightColor: 0xfffaf0,
    lightIntensity: 28,
    flashIntensity: 20,
    wallHeight: 3,
    exposure: 1.08,
    fov: 76,
    litMod: 3,
  },
  cathedral: {
    fog: 0x2c1854,
    fogDensity: 0.0096,
    hemiSky: 0xd8c6ff,
    hemiGround: 0x2a1a4a,
    hemiIntensity: 1.55,
    lightColor: 0xd9c4ff,
    lightIntensity: 32,
    flashIntensity: 40,
    wallHeight: 6,
    exposure: 1.06,
    fov: 78,
    litMod: 3,
  },
  ossuary: {
    fog: 0x2c241c,
    fogDensity: 0.017,
    hemiSky: 0xd8c9a8,
    hemiGround: 0x1c1712,
    hemiIntensity: 1.15,
    lightColor: 0xffcf8f,
    lightIntensity: 24,
    flashIntensity: 36,
    wallHeight: 4,
    exposure: 1.0,
    fov: 77,
    litMod: 4,
  },
  partyhall: {
    fog: 0x3e1a48,
    fogDensity: 0.012,
    hemiSky: 0xffb3e6,
    hemiGround: 0x2a1838,
    hemiIntensity: 1.35,
    lightColor: 0xff8fd8,
    lightIntensity: 28,
    flashIntensity: 36,
    wallHeight: 4,
    exposure: 1.04,
    fov: 77,
    litMod: 3,
  },
  toyroom: {
    fog: 0x9a8fb5,
    fogDensity: 0.008,
    hemiSky: 0xffe9f4,
    hemiGround: 0x7a6a8f,
    hemiIntensity: 1.7,
    lightColor: 0xffe6a8,
    lightIntensity: 22,
    flashIntensity: 22,
    wallHeight: 3,
    exposure: 1.08,
    fov: 78,
    litMod: 4,
  },
  circus: {
    fog: 0x2f1a16,
    fogDensity: 0.015,
    hemiSky: 0xffcf9a,
    hemiGround: 0x241310,
    hemiIntensity: 1.2,
    lightColor: 0xffb26b,
    lightIntensity: 26,
    flashIntensity: 38,
    wallHeight: 5,
    exposure: 1.02,
    fov: 78,
    litMod: 4,
  },
};

const PROP_BUILDERS = {
  tree: buildTreeModel,
  haybale: buildHaybaleModel,
  crate: buildCrateModel,
  barrel: buildBarrelModel,
  boxes: buildBoxesModel,
  wetfloor: buildWetFloorModel,
  bin: buildBinModel,
  shelf: buildShelfModel,
  float: buildFloatModel,
  bucket: buildBucketModel,
  lifebuoy: buildLifebuoyModel,
  drum: buildDrumModel,
  toolbox: buildToolboxModel,
  generator: buildGeneratorModel,
  balloon: buildBalloonModel,
  gift: buildGiftModel,
  cakeTable: buildCakeTableModel,
  desk: buildDeskModel,
  officeChair: buildOfficeChairModel,
  waterCooler: buildWaterCoolerModel,
  bookStack: buildBookStackModel,
  parkedCar: buildParkedCarModel,
  carRed: buildCarRedModel,
  carBlue: buildCarBlueModel,
  carGreen: buildCarGreenModel,
  carYellow: buildCarYellowModel,
  trafficCone: buildTrafficConeModel,
  tireStack: buildTireStackModel,
  barrier: buildBarrierModel,
  planterBed: buildPlanterBedModel,
  flowerCart: buildFlowerCartModel,
  wateringCan: buildWateringCanModel,
  topiary: buildTopiaryModel,
  gateSeats: buildGateSeatsModel,
  flightBoard: buildFlightBoardModel,
  luggageCart: buildLuggageCartModel,
  stanchion: buildStanchionModel,
  cinemaSeats: buildCinemaSeatsModel,
  filmReelCart: buildFilmReelCartModel,
  popcornCart: buildPopcornCartModel,
  posterStand: buildPosterStandModel,
  hospitalBed: buildHospitalBedModel,
  ivStand: buildIvStandModel,
  curtainScreen: buildCurtainScreenModel,
  medicineCart: buildMedicineCartModel,
  mushroomCluster: buildMushroomClusterModel,
  moldColony: buildMoldColonyModel,
  darkroomLamp: buildDarkroomLampModel,
  pew: buildPewModel,
  crystalCluster: buildCrystalClusterModel,
  candelabra: buildCandelabraModel,
  bonePile: buildBonePileModel,
  skullStack: buildSkullStackModel,
  toyBlocks: buildToyBlocksModel,
  mirrorStand: buildMirrorStandModel,
  circusHoop: buildCircusHoopModel,
  portalGrid: buildPortalGridModel,
  portalPlane: buildPortalPlaneModel,
  bed: buildHotelBedModel,
  wardrobe: buildHotelWardrobeModel,
  bedsideLamp: buildBedsideLampModel,
  armchair: buildHotelArmchairModel,
  sofa: buildHotelSofaModel,
  hotelBar: buildHotelBarModel,
  boilerPipe: buildBoilerPipeModel,
  boilerTank: buildBoilerTankModel,
  valveWheel: buildValveWheelModel,
  gauge: buildGaugeModel,
  exitLamp: buildExitLampModel,
  steamVent: buildSteamVentModel,
};

// Level ! replaces the pursuers with ONE picture of the whole pack. It is
// composed from the game's own pixel-art roster (all eleven creature
// families; see HORDE_SPRITE_* in textures.js). No third-party sprite sheet is
// used. The image covers most of the 4 m × 3.2 m corridor so the pack reads as
// a wall of bodies bearing down behind the runner.
const HORDE_WORLD_HEIGHT = 2.5;
let hordeSpriteTexture = null;

function getHordeSpriteTexture() {
  if (hordeSpriteTexture) return hordeSpriteTexture;
  const sprite = getSpriteTexture('horde');
  const canvas = document.createElement('canvas');
  canvas.width = sprite.w;
  canvas.height = sprite.h;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(sprite.w, sprite.h);
  const pixels = image.data;
  for (let i = 0; i < sprite.data.length; i += 1) {
    const index = sprite.data[i];
    if (!index) continue;
    const color = sprite.palette[index];
    const offset = i * 4;
    pixels[offset] = color & 255;
    pixels[offset + 1] = (color >>> 8) & 255;
    pixels[offset + 2] = (color >>> 16) & 255;
    pixels[offset + 3] = (color >>> 24) & 255;
  }
  ctx.putImageData(image, 0, 0);
  hordeSpriteTexture = new THREE.CanvasTexture(canvas);
  hordeSpriteTexture.magFilter = THREE.NearestFilter;
  hordeSpriteTexture.minFilter = THREE.NearestFilter;
  hordeSpriteTexture.colorSpace = THREE.SRGBColorSpace;
  hordeSpriteTexture.generateMipmaps = false;
  return hordeSpriteTexture;
}

// v1.22: low-sanity phantom billboards. They reuse the original pixel-art
// sprites, rendered as flickering translucent sprites that only this client
// can see (the room simulation never knows they exist).
const phantomTextureCache = new Map();
function getPhantomSpriteTexture(type) {
  if (phantomTextureCache.has(type)) return phantomTextureCache.get(type);
  const sprite = getSpriteTexture(type);
  const canvas = document.createElement('canvas');
  canvas.width = sprite.w;
  canvas.height = sprite.h;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(sprite.w, sprite.h);
  for (let i = 0; i < sprite.data.length; i += 1) {
    const index = sprite.data[i];
    if (!index) continue;
    const color = sprite.palette[index];
    const offset = i * 4;
    image.data[offset] = color & 255;
    image.data[offset + 1] = (color >>> 8) & 255;
    image.data[offset + 2] = (color >>> 16) & 255;
    image.data[offset + 3] = (color >>> 24) & 255;
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  phantomTextureCache.set(type, texture);
  return texture;
}

const PHANTOM_HEIGHTS = {
  kitty: 1.1,
  deathmoth: 1.9,
  clump: 1.95,
  window: 2.95,
  watcher: 2.4,
  party_host: 3.0,
};

function buildHordeBillboardModel() {
  const g = new THREE.Group();
  const texture = getHordeSpriteTexture();
  const width = HORDE_WORLD_HEIGHT * (texture.image.width / texture.image.height);
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.05,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, HORDE_WORLD_HEIGHT), material);
  plane.position.y = HORDE_WORLD_HEIGHT / 2;
  g.add(plane);
  const glow = addSprite(g, 0xff2a1a, 4.8, 0.2);
  glow.position.set(0, 1.15, -0.08);
  g.userData.plane = plane;
  g.userData.height = HORDE_WORLD_HEIGHT;
  return g;
}

function animateHordeBillboard(group, time, phase, chasing) {
  const baseY = group.userData.baseY ?? 0;
  group.position.y = baseY + Math.abs(Math.sin(time * (chasing ? 10.5 : 4) + phase)) * 0.05;
  group.rotation.z = Math.sin(time * (chasing ? 8 : 3.2) + phase) * (chasing ? 0.016 : 0.006);
}

function addBox(group, w, h, d, color, x = 0, y = 0, z = 0, materials = null) {
  // Last argument: true = unlit/basic (eyes, teeth, glowing parts), an array =
  // multi-material faces (e.g. pool coping), null = normal lit material.
  const mat = materials === true ? getBasic(color) : materials ?? getMat(color);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function roundRect(group, radius, height, color, sides = 10) {
  const mat = getMat(color);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, sides), mat);
  group.add(mesh);
  return mesh;
}

const lambertCache = new Map();
const basicCache = new Map();
function getMat(hex) {
  if (!lambertCache.has(hex)) lambertCache.set(hex, new THREE.MeshLambertMaterial({ color: hex }));
  return lambertCache.get(hex);
}
function getBasic(hex) {
  if (!basicCache.has(hex)) basicCache.set(hex, new THREE.MeshBasicMaterial({ color: hex }));
  return basicCache.get(hex);
}

let glowTexture = null;
function getGlowTexture() {
  if (glowTexture) return glowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.28, 'rgba(255,255,255,0.72)');
  gradient.addColorStop(0.65, 'rgba(255,255,255,0.2)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  glowTexture = new THREE.CanvasTexture(canvas);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

let roseWindowTexture = null;
// A procedural mandala rose window: concentric glowing rings, radial petals
// and a bright star core. Cached and shared by every cathedral build.
function getRoseWindowTexture() {
  if (roseWindowTexture) return roseWindowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  ctx.save();
  ctx.translate(256, 256);
  const bg = ctx.createRadialGradient(0, 0, 20, 0, 0, 252);
  bg.addColorStop(0, 'rgba(238,228,255,0.98)');
  bg.addColorStop(0.16, 'rgba(188,164,255,0.92)');
  bg.addColorStop(0.42, 'rgba(92,64,192,0.58)');
  bg.addColorStop(0.82, 'rgba(44,28,102,0.32)');
  bg.addColorStop(1, 'rgba(20,12,48,0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, 252, 0, TAU);
  ctx.fill();
  // Petal rings.
  for (let ring = 0; ring < 4; ring += 1) {
    const petals = 8 + ring * 8;
    const inner = 26 + ring * 44;
    const outer = 108 + ring * 38;
    for (let i = 0; i < petals; i += 1) {
      const angle = (i / petals) * TAU + ring * 0.2;
      ctx.save();
      ctx.rotate(angle);
      const petal = ctx.createLinearGradient(inner, 0, outer, 0);
      petal.addColorStop(0, ring % 2 ? 'rgba(180,246,255,0.85)' : 'rgba(255,246,220,0.9)');
      petal.addColorStop(0.55, ring % 2 ? 'rgba(128,180,255,0.55)' : 'rgba(190,150,255,0.55)');
      petal.addColorStop(1, 'rgba(80,50,160,0)');
      ctx.fillStyle = petal;
      ctx.beginPath();
      ctx.moveTo(inner, -((outer - inner) * 0.08));
      ctx.quadraticCurveTo((inner + outer) * 0.5, -(outer - inner) * 0.36, outer, 0);
      ctx.quadraticCurveTo((inner + outer) * 0.5, (outer - inner) * 0.36, inner, (outer - inner) * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = ring % 2 ? 'rgba(194,236,255,0.8)' : 'rgba(240,226,190,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 30 + ring * 50, 0, TAU);
    ctx.stroke();
  }
  // Central star.
  ctx.fillStyle = 'rgba(255,252,246,0.98)';
  for (let i = 0; i < 8; i += 1) {
    ctx.save();
    ctx.rotate((i / 8) * TAU);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(60 + (i % 2) * 26, 0);
    ctx.lineTo(0, -12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.98)';
  ctx.fill();
  // Outer tracery dots.
  for (let i = 0; i < 32; i += 1) {
    ctx.save();
    ctx.rotate((i / 32) * TAU);
    ctx.beginPath();
    ctx.arc(0, 234, 5.2, 0, TAU);
    ctx.fillStyle = 'rgba(232,216,255,0.9)';
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  roseWindowTexture = new THREE.CanvasTexture(canvas);
  roseWindowTexture.colorSpace = THREE.SRGBColorSpace;
  roseWindowTexture.anisotropy = 4;
  return roseWindowTexture;
}

function makeSpriteTextureFromPix(pix) {
  const canvas = document.createElement('canvas');
  canvas.width = pix.w;
  canvas.height = pix.h;
  const ctx = canvas.getContext('2d');
  const data = ctx.createImageData(pix.w, pix.h);
  for (let i = 0; i < pix.data.length; i += 1) {
    const color = pix.palette[pix.data[i]] || 0;
    data.data[i * 4] = color & 255;
    data.data[i * 4 + 1] = (color >>> 8) & 255;
    data.data[i * 4 + 2] = (color >>> 16) & 255;
    data.data[i * 4 + 3] = (color >>> 24) & 255;
  }
  ctx.putImageData(data, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

let exitSignTexture = null;
function getExitSignTexture() {
  if (exitSignTexture) return exitSignTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#240202';
  ctx.fillRect(0, 0, 256, 80);
  ctx.strokeStyle = '#ff3a2e';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 74);
  ctx.fillStyle = '#ff2f23';
  ctx.font = 'bold 58px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', 128, 43);
  exitSignTexture = new THREE.CanvasTexture(canvas);
  exitSignTexture.colorSpace = THREE.SRGBColorSpace;
  return exitSignTexture;
}

function surfaceToTexture(surface, palette, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = surface.w;
  canvas.height = surface.h;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(surface.w, surface.h);
  for (let i = 0; i < surface.data.length; i += 1) {
    let color = palette[surface.data[i]] || 0;
    let alpha = (color >>> 24) & 255;
    if (!alpha) {
      color = 0xff1b1b1b;
      alpha = 255;
    }
    image.data[i * 4] = color & 255;
    image.data[i * 4 + 1] = (color >>> 8) & 255;
    image.data[i * 4 + 2] = (color >>> 16) & 255;
    image.data[i * 4 + 3] = alpha;
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 4;
  return texture;
}

function makeCanvasTexture(width, height, draw, { repeat = [1, 1], colorSpace = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  if (colorSpace) texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  return texture;
}

function makeRoofTexture() {
  return makeCanvasTexture(
    16,
    16,
    (ctx) => {
      ctx.fillStyle = '#d893a4';
      ctx.fillRect(0, 0, 16, 16);
      for (let y = 0; y < 16; y += 4) {
        for (let x = 0; x < 16; x += 4) {
          ctx.fillStyle = (x + y) % 8 === 0 ? '#f1b4bf' : '#c67f92';
          ctx.fillRect(x, y, 4, 3);
          ctx.fillStyle = '#b56b7e';
          ctx.fillRect(x, y + 3, 4, 1);
        }
      }
    },
    { repeat: [1, 1] },
  );
}

function makeWaterTexture() {
  return makeCanvasTexture(
    32,
    32,
    (ctx) => {
      ctx.fillStyle = '#83dbe6';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#b6f0f3';
      for (let y = 2; y < 32; y += 5) {
        for (let x = -4; x < 32; x += 9) ctx.fillRect(x + ((y * 3) % 7), y, 5, 1);
      }
      ctx.fillStyle = '#63c7d5';
      for (let y = 5; y < 32; y += 7) {
        for (let x = 0; x < 32; x += 11) ctx.fillRect(x + (y % 5), y, 4, 1);
      }
    },
    { repeat: [6, 6] },
  );
}

export class VoxelDreamRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.width = 1;
    this.height = 1;
    this.pixelWidth = 1;
    this.pixelHeight = 1;
    this.quality = 'medium';
    this.profile = PROFILES.medium;
    this.world = null;
    this.levelKey = '';
    this.theme = null;
    this.map = null;
    this.kit = null;
    this.kits = new Map();
    this.look = LOOKS.lobby;
    this.itemGroups = new Map();
    this.monsterGroups = new Map();
    this.portalGroups = new Map();
    this.phantomSprites = new Map();
    this.debugCollisions = false;
    this.debugGroup = null;
    this.debugMaterials = new Map();
    this.debugLabelMaterials = new Map();
    this.debugLastBuiltAt = 0;
    this.debugCellKey = '';
    this.playerGroups = new Map();
    this.taskGroups = new Map();
    this.hordeGroup = null;
    this.particlePool = [];
    this.poolFloats = [];
    this.waterMaterial = null;
    this.litCells = [];

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(76, 1, 0.05, 260);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.hemi = new THREE.HemisphereLight(0xfff3c4, 0x4a4028, 1.5);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffe1c1, 2.4);
    this.sun.position.set(34, 56, -22);
    this.sun.target.position.set(0, 0, 0);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -52;
    this.sun.shadow.camera.right = 52;
    this.sun.shadow.camera.top = 52;
    this.sun.shadow.camera.bottom = -52;
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 150;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.035;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.lights = [];
    for (let i = 0; i < 8; i += 1) {
      const light = new THREE.PointLight(0xffffff, 0, 20, 2);
      light.visible = false;
      this.scene.add(light);
      this.lights.push(light);
    }

    this.flashLight = new THREE.SpotLight(0xfff1d6, 0, 34, 0.58, 0.55, 1.35);
    this.flashLight.position.set(0.18, -0.08, 0.1);
    this.flashTarget = new THREE.Object3D();
    this.flashTarget.position.set(0, -0.05, -8);
    this.camera.add(this.flashLight);
    this.camera.add(this.flashTarget);
    this.flashLight.target = this.flashTarget;

    this._buildSky();
    this._buildFirstPersonArm();
    this._buildParticlePool();
    this._buildKit('lobby');
    this.setQuality('medium');
  }

  setQuality(quality) {
    const profile = PROFILES[quality] || PROFILES.medium;
    this.quality = quality;
    this.profile = profile;
    const dpr = Math.min(window.devicePixelRatio || 1, profile.dpr);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.pixelWidth = this.renderer.domElement.width;
    this.pixelHeight = this.renderer.domElement.height;
    const shadows = profile.shadows && Boolean(this.look?.openSky);
    this.renderer.shadowMap.enabled = shadows;
    this.sun.castShadow = shadows;
    this.sun.shadow.mapSize.set(profile.shadowSize, profile.shadowSize);
    if (this.map && this.game) this._updateLights(this.game);
  }

  resize(width, height) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    const profile = this.profile;
    const dpr = Math.min(window.devicePixelRatio || 1, profile.dpr);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.pixelWidth = this.renderer.domElement.width;
    this.pixelHeight = this.renderer.domElement.height;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  // -------------------------------------------------------------------------
  // Persistent sky, arm, particle pool
  // -------------------------------------------------------------------------

  _buildSky() {
    this.skyGroup = new THREE.Group();
    this.skyGroup.visible = false;
    this.scene.add(this.skyGroup);
    this.clouds = [];
    const cloudColors = [0xfff7fb, 0xf5e9ff, 0xffffff, 0xffedf1];
    const cloudSpecs = [
      [-46, 31, -62, 13, 1.5, 4],
      [19, 36, -72, 9, 1.2, 3],
      [48, 27, -48, 12, 1.5, 4],
      [-22, 42, -82, 7, 1, 2.6],
      [60, 33, 12, 10, 1.2, 3],
      [-56, 29, 19, 11, 1.4, 3.5],
      [6, 27, -92, 15, 1.7, 4.5],
      [-66, 38, -22, 8, 1.1, 3],
    ];
    cloudSpecs.forEach((spec, index) => {
      const [x, y, z, w, h, d] = spec;
      const material = new THREE.MeshBasicMaterial({
        color: cloudColors[index % cloudColors.length],
        transparent: true,
        opacity: 0.82,
        fog: false,
        depthWrite: false,
        toneMapped: false,
      });
      const cloud = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
      cloud.position.set(x, y, z);
      cloud.scale.set(w, h, d);
      cloud.userData.baseX = x;
      cloud.userData.drift = 0.3 + (index % 3) * 0.12;
      this.skyGroup.add(cloud);
      this.clouds.push(cloud);
      // A second smaller block gives the clouds their chunky stepped silhouette.
      const puff = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
      puff.position.set(x + w * 0.28, y + h * 0.55, z + (index % 2 ? 0.4 : -0.3));
      puff.scale.set(w * 0.45, h * 0.8, d * 0.7);
      this.skyGroup.add(puff);
      cloud.userData.puff = puff;
    });

    // A big pale square sun, like a soft-cut piece of paper in a dream sky.
    const sunBlock = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 13),
      new THREE.MeshBasicMaterial({ color: 0xfff4d6, fog: false, toneMapped: false }),
    );
    sunBlock.position.set(-42, 45, -112);
    sunBlock.lookAt(0, 2, 15);
    this.skyGroup.add(sunBlock);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: 0xffe3cf,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    halo.position.copy(sunBlock.position);
    halo.scale.set(62, 62, 1);
    this.skyGroup.add(halo);
    this.sunBlock = sunBlock;
    this.halo = halo;

    // Floating pastel rings: the uncanny, dreamcore note above the courtyard.
    this.rings = [];
    const ringSpecs = [
      [-30, 37, -75, 16, 0xf8bcd6, 0.32],
      [44, 44, -95, 22, 0xa8e6ee, 0.26],
      [68, 30, -55, 12, 0xd7c2fa, 0.28],
    ];
    for (const [x, y, z, r, color, opacity] of ringSpecs) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, r * 0.032, 6, 40),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, fog: false, depthWrite: false, toneMapped: false }),
      );
      ring.position.set(x, y, z);
      ring.rotation.set(1.02 + (r % 3) * 0.1, 0.4, r * 0.02);
      this.skyGroup.add(ring);
      this.rings.push(ring);
    }
  }

  _buildFirstPersonArm() {
    const arm = new THREE.Group();
    const sleeve = addBox(arm, 0.16, 0.34, 0.18, 0xa77f43, 0.03, -0.18, 0.05);
    const cuff = addBox(arm, 0.18, 0.06, 0.2, 0x3c3125, 0.03, -0.02, 0.05);
    const hand = addBox(arm, 0.16, 0.16, 0.17, 0xc69d7b, 0.03, 0.08, 0.02);
    addBox(arm, 0.035, 0.13, 0.03, 0xa68164, 0.105, 0.08, 0.1);
    // Chunky torch / lamp pointing forward into the scene.
    const body = addBox(arm, 0.1, 0.12, 0.32, 0x4e5652, 0.03, 0.15, -0.24);
    addBox(arm, 0.12, 0.06, 0.17, 0xf0cf77, 0.03, 0.2, -0.2);
    addBox(arm, 0.17, 0.17, 0.09, 0xf1c956, 0.03, 0.15, -0.42);
    this.torchLens = addBox(arm, 0.13, 0.13, 0.025, 0xfff5c0, 0.03, 0.15, -0.475);
    this.torchLens.material = new THREE.MeshBasicMaterial({ color: 0xfff5c0, toneMapped: false });
    this.armGroup = arm;
    this.armBase = { x: 0.45, y: -0.34, z: -0.78 };
    arm.position.set(this.armBase.x, this.armBase.y, this.armBase.z);
    arm.rotation.set(-0.08, -0.42, 0.2);
    arm.scale.setScalar(0.74);
    arm.visible = false;
    this.camera.add(arm);
    void sleeve;
    void cuff;
    void hand;
    void body;
  }

  _buildParticlePool() {
    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);
    for (let i = 0; i < 70; i += 1) {
      const material = new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: 0xffffff,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(material);
      sprite.visible = false;
      this.particleGroup.add(sprite);
      this.particlePool.push(sprite);
    }
  }

  // -------------------------------------------------------------------------
  // Theme kits (material/texture cache)
  // -------------------------------------------------------------------------

  _buildKit(theme) {
    if (this.kits.has(theme)) return this.kits.get(theme);
    const surfaces = getThemeTextures(theme);
    const look = LOOKS[theme] || LOOKS.lobby;
    const wallH = look.wallHeight;
    const palette = surfaces.palette;
    // Walls are built from real 1m x 1m x 1m blocks, so each block face shows
    // exactly one 16x16 pixel-art tile — classic crisp Minecraft block scale.
    const wallMats = surfaces.walls.map(
      (surface) => new THREE.MeshLambertMaterial({ map: surfaceToTexture(surface, palette, 1, 1) }),
    );
    const floorMat = new THREE.MeshLambertMaterial({ map: surfaceToTexture(surfaces.floor, palette, 4, 4) });
    const floorAltMat = new THREE.MeshLambertMaterial({ map: surfaceToTexture(surfaces.floorAlt, palette, 4, 4) });
    const ceilMat = new THREE.MeshLambertMaterial({ map: surfaceToTexture(surfaces.ceiling, palette, 4, 4) });
    const ceilAltMat = new THREE.MeshLambertMaterial({ map: surfaceToTexture(surfaces.ceilingAlt, palette, 4, 4) });
    const ceilLitMat = new THREE.MeshBasicMaterial({
      map: surfaceToTexture(surfaces.ceilingLit, palette, 4, 4),
      toneMapped: false,
    });
    const kit = {
      theme,
      wallMats,
      wallThresholds: surfaces.wallThresholds,
      wallWeightTotal: surfaces.wallWeightTotal,
      floorMat,
      floorAltMat,
      ceilMat,
      ceilAltMat,
      ceilLitMat,
    };
    this.kits.set(theme, kit);
    return kit;
  }

  _getMat(hex) {
    return getMat(hex);
  }

  _glowSprite(color, scale = 1, opacity = 0.55) {
    const material = new THREE.SpriteMaterial({
      map: getGlowTexture(),
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(scale, scale, 1);
    return sprite;
  }

  // -------------------------------------------------------------------------
  // World construction
  // -------------------------------------------------------------------------

  _clearEntities() {
    for (const map of [this.itemGroups, this.monsterGroups, this.playerGroups, this.taskGroups]) {
      for (const group of map.values()) {
        group.parent?.remove(group);
        group.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
        });
      }
      map.clear();
    }
    for (const group of this.portalGroups.values()) {
      group.parent?.remove(group);
      group.traverse((obj) => {
        obj.geometry?.dispose();
        if (obj.material && obj.material !== obj.userData?.sharedMaterial) obj.material.dispose?.();
      });
    }
    this.portalGroups.clear();
    for (const sprite of this.particlePool) sprite.visible = false;
    if (this.hordeGroup) {
      this.hordeGroup.parent?.remove(this.hordeGroup);
      this.hordeGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
      this.hordeGroup = null;
    }
    for (const sprite of this.phantomSprites.values()) {
      sprite.parent?.remove(sprite);
      sprite.material?.dispose();
    }
    this.phantomSprites.clear();
    this.doorGroup = null;
  }

  _disposeWorld() {
    if (!this.world) return;
    this._clearEntities();
    this.world.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
    });
    this.scene.remove(this.world);
    this.world = null;
    this.balanceRope = null;
  }

  _buildWorld(game) {
    this._disposeWorld();
    this.balanceRope = null;
    this.cathedralFx = null;
    const map = game.map;
    const size = map.size;
    const theme = game.levelInfo.theme;
    this.theme = theme;
    this.map = map;
    this.look = LOOKS[theme] || LOOKS.lobby;
    this.kit = this._buildKit(theme);
    this.wallHeight = this.look.wallHeight;
    this.levelKey = `${game.level}:${map.seed}:${theme}`;
    const world = new THREE.Group();
    this.world = world;
    this.scene.add(world);
    const grid = map.grid;
    const seed = map.seed >>> 0;

    const floor = [];
    const floorAlt = [];
    const ceiling = [];
    const ceilingAlt = [];
    const ceilingLit = [];
    const wallGroups = this.kit.wallMats.map(() => []);
    this.litCells = [];
    const openSky = Boolean(this.look.openSky);

    for (let cz = 0; cz < size; cz += 1) {
      for (let cx = 0; cx < size; cx += 1) {
        const x = (cx + 0.5 - size / 2) * CELL;
        const z = (cz + 0.5 - size / 2) * CELL;
        if (grid[cz][cx] === 0) {
          const alt = (cx * 5 + cz * 7 + (seed & 0xffff)) % 61 === 0;
          (alt ? floorAlt : floor).push({ x, z });
          if (!openSky) {
            const lit = (cx === 1 && cz === 1) || (cx * 7 + cz * 5 + (seed & 0xffff)) % (this.look.litMod ?? 4) === 0;
            if (lit) {
              this.litCells.push({
                x: cx,
                z: cz,
                power: 1,
                phase: !(cx === 1 && cz === 1) && (cx * 11 + cz * 7 + seed) % 8 === 0 ? (cx * 1.7 + cz * 2.9) % TAU : null,
              });
            }
            const ceilAlt = !lit && (cx * 7 + cz * 3 + (seed & 0xffff)) % 47 === 0;
            (lit ? ceilingLit : ceilAlt ? ceilingAlt : ceiling).push({ x, z });
          }
        } else {
          // Only wall cells touching a walkable cell need real geometry.
          let touchesFloor = false;
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (grid[cz + dz]?.[cx + dx] === 0) {
              touchesFloor = true;
              break;
            }
          }
          if (!touchesFloor) continue;
          // Build true 1m x 1m x 1m Minecraft-style blocks: 4x4 columns across
          // each 4m map cell, stacked up to the wall height. Each individual
          // block gets its own weighted variant, so posters/vents/panels are
          // scattered single landmark blocks instead of repeated wall-wide grids.
          for (let iz = 0; iz < 4; iz += 1) {
            for (let ix = 0; ix < 4; ix += 1) {
              const bx = x - CELL / 2 + 0.5 + ix;
              const bz = z - CELL / 2 + 0.5 + iz;
              for (let iy = 0; iy < Math.round(this.wallHeight); iy += 1) {
                const roll =
                  ((Math.imul(cx * 4 + ix + 1, 73856093) ^
                    Math.imul(cz * 4 + iz + 1, 19348863) ^
                    Math.imul(iy + 1, 83492791) ^
                    Math.imul(seed & 0xffff, 2654435761)) >>>
                    0) % this.kit.wallWeightTotal;
                let variant = 0;
                while (variant < this.kit.wallThresholds.length - 1 && roll >= this.kit.wallThresholds[variant]) variant += 1;
                wallGroups[variant].push({ x: bx, z: bz, y: iy + 0.5 });
              }
            }
          }
        }
      }
    }

    const floorGeometry = new THREE.PlaneGeometry(CELL, CELL);
    this._addInstanced(floorGeometry, this.kit.floorMat, floor, -Math.PI / 2, false, true);
    this._addInstanced(floorGeometry.clone(), this.kit.floorAltMat, floorAlt, -Math.PI / 2, false, true);
    if (!openSky) {
      const baseCeiling = this._addInstanced(floorGeometry.clone(), this.kit.ceilMat, ceiling, Math.PI / 2, false, false);
      if (baseCeiling) baseCeiling.position.y = this.wallHeight;
      const altMesh = this._addInstanced(floorGeometry.clone(), this.kit.ceilAltMat, ceilingAlt, Math.PI / 2, false, false);
      if (altMesh) altMesh.position.y = this.wallHeight;
      const litMesh = this._addInstanced(floorGeometry.clone(), this.kit.ceilLitMat, ceilingLit, Math.PI / 2, false, false);
      if (litMesh) litMesh.position.y = this.wallHeight;
      // Soft additive halos over the fluorescent panels: visible, dreamy light
      // pools on the ceiling even when the nearest dynamic lights are elsewhere.
      if (this.litCells.length) {
        const glowMaterial = new THREE.MeshBasicMaterial({
          map: getGlowTexture(),
          color: this.look.lightColor ?? 0xfff0c0,
          transparent: true,
          opacity: 0.7,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        });
        const glowCells = this.litCells.map((cell) => ({
          x: (cell.x + 0.5 - size / 2) * CELL,
          z: (cell.z + 0.5 - size / 2) * CELL,
        }));
        const glowMesh = this._addInstanced(
          new THREE.PlaneGeometry(CELL * 1.5, CELL * 1.5),
          glowMaterial,
          glowCells,
          Math.PI / 2,
          false,
          false,
        );
        if (glowMesh) glowMesh.position.y = this.wallHeight - 0.06;
      }
    }
    const wallGeometry = new THREE.BoxGeometry(1, 1, 1);
    wallGroups.forEach((blocks, variant) => {
      this._addInstanced(wallGeometry.clone(), this.kit.wallMats[variant], blocks, 0, true, true);
    });
    floorGeometry.dispose();
    wallGeometry.dispose();

    if (openSky) {
      if (game.levelInfo?.theme === 'greenhouse') this._addGreenhouseExtras(game, world);
      else this._addCourtyardExtras(game, world);
    }
    if (game.map?.liminal?.voidRoom) this._addLiminalVoid(game, world);
    this._addDecor(game, world);
    this._addWhiteRooms(game, world);
    this._addBoilerRoom(game, world);
    this._addBalanceRoom(game, world);
    this._addPitLowerRoom(game, world);
    this.balanceRope = this._buildBalanceRope(game, world);
    this._addLobbyRedFall(game, world);
    if (game.levelInfo?.theme === 'cathedral') this._addCathedralExtras(game, world);
    this._buildSideDoors(game, world);
    this._buildSlides(game.slides || []);
    this._buildEscapeDressing(game, world);
    this._applyEnvironment(game);

    game.particles.forEach(() => {});
  }

  _addInstanced(geometry, material, items, rotX = 0, cast = true, receive = true, opts = {}) {
    if (!items.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      dummy.position.set(item.x, item.y ?? opts.y ?? 0, item.z);
      dummy.rotation.set(rotX, 0, 0);
      dummy.scale.set(item.sx ?? 1, item.sy ?? 1, item.sz ?? 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.frustumCulled = false;
    this.world.add(mesh);
    return mesh;
  }

  _applyEnvironment(game) {
    const look = this.look;
    const openSky = Boolean(look.openSky);
    this.scene.fog = new THREE.FogExp2(look.fog, look.fogDensity);
    if (openSky) {
      this.scene.background = null;
      this.renderer.setClearColor(0x000000, 0);
      this.canvas.style.background = look.skyCss;
      this.skyGroup.visible = true;
      // The greenhouse is also open-sky, but it must not inherit the dreamcore
      // courtyard's square sun, pink halo or floating pastel rings.
      const greenhouse = game.levelInfo?.theme === 'greenhouse';
      if (this.sunBlock) this.sunBlock.visible = !greenhouse;
      if (this.halo) this.halo.visible = !greenhouse;
      for (const ring of this.rings) ring.visible = !greenhouse;
      this.sun.visible = true;
      this.renderer.shadowMap.enabled = Boolean(this.profile.shadows);
      this.sun.castShadow = Boolean(this.profile.shadows);
    } else {
      this.scene.background = new THREE.Color(look.fog);
      this.renderer.setClearColor(look.fog, 1);
      this.canvas.style.background = '#000';
      this.skyGroup.visible = false;
      this.sun.visible = false;
      this.sun.castShadow = false;
      this.renderer.shadowMap.enabled = false;
    }
    this.hemi.color.setHex(look.hemiSky);
    this.hemi.groundColor.setHex(look.hemiGround);
    this.hemi.intensity = look.hemiIntensity;
    this.sun.color.setHex(look.sunColor ?? 0xffe1c1);
    this.sun.intensity = look.sunIntensity ?? 2.2;
    this.renderer.toneMappingExposure = look.exposure ?? 1.05;
    this.camera.fov = look.fov ?? 76;
    this.camera.updateProjectionMatrix();
    this._updateLights(game);
  }

  // -------------------------------------------------------------------------
  // Courtyard: pool, columns, dreamcore furniture
  // -------------------------------------------------------------------------

  _addCourtyardExtras(game, world) {
    const size = this.map.size;
    // Right in front of the spawn corridor so the first courtyard view is the
    // dreamcore pool + colonnade rather than just another plain lawn.
    const poolX0 = 4;
    const poolZ0 = 1;
    const poolW = 3;
    const poolD = 3;
    const cx = (poolX0 + (poolW - 1) / 2 + 0.5 - size / 2) * CELL;
    const cz = (poolZ0 + (poolD - 1) / 2 + 0.5 - size / 2) * CELL;
    const width = poolW * CELL;
    const depth = poolD * CELL;
    const poolTheme = getThemeTextures('pool');
    const poolMaterial = new THREE.MeshLambertMaterial({
      map: surfaceToTexture(poolTheme.floor, poolTheme.palette, width, depth),
    });
    const poolFloor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), poolMaterial);
    poolFloor.rotation.x = -Math.PI / 2;
    poolFloor.position.set(cx, 0.035, cz);
    poolFloor.receiveShadow = true;
    world.add(poolFloor);

    const waterMaterial = new THREE.MeshLambertMaterial({
      map: makeWaterTexture(),
      color: 0xb3f4f4,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.waterMaterial = waterMaterial;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.set(cx, 0.085, cz);
    water.renderOrder = 2;
    world.add(water);

    const borderMat = getMat(0xf2e7d3);
    const borderTop = getMat(0xdacbb5);
    const borderH = 0.26;
    const borderW = 0.42;
    const edges = [
      [width + borderW * 2, borderW, 0, depth / 2 + borderW / 2],
      [width + borderW * 2, borderW, 0, -depth / 2 - borderW / 2],
      [borderW, depth, width / 2 + borderW / 2, 0],
      [borderW, depth, -width / 2 - borderW / 2, 0],
    ];
    for (const [w, d, ox, oz] of edges) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, borderH, d), [borderMat, borderMat, borderTop, borderMat, borderMat, borderMat]);
      mesh.position.set(cx + ox, borderH / 2, cz + oz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      world.add(mesh);
    }

    // Four tall columns with simple bases/capitals frame the pool.
    const columnMat = getMat(0xf3e8d6);
    const columnAccent = getMat(0xe5d4bf);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = cx + sx * (width / 2 - 0.75);
        const pz = cz + sz * (depth / 2 - 0.75);
        addWorldBox(world, 1.05, 0.28, 1.05, columnAccent, px, 0.14, pz, true);
        addWorldBox(world, 0.74, 4.7, 0.74, columnMat, px, 2.6, pz, true);
        addWorldBox(world, 1.05, 0.28, 1.05, columnAccent, px, 5.05, pz, true);
        addWorldBox(world, 1.28, 0.18, 1.28, columnMat, px, 5.23, pz, true);
      }
    }

    // Pastel pool rings, gently bobbing.
    this.poolFloats = [];
    const floatColors = [0xf5a9bd, 0x8de1e6, 0xfff1da];
    for (let i = 0; i < 3; i += 1) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.52, 0.18, 7, 14),
        getMat(floatColors[i]),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(cx - 2.5 + i * 2.4, 0.22, cz - 1.6 + i * 1.2);
      ring.castShadow = true;
      ring.userData.baseY = ring.position.y;
      ring.userData.phase = i * 1.7;
      world.add(ring);
      this.poolFloats.push(ring);
    }
  }

  // Greenhouse uses the open-sky lighting path but NOT the dreamcore pool: its
  // spawn view is a working glasshouse with raised beds and a gabled glass roof.
  _addGreenhouseExtras(game, world) {
    const size = this.map.size;
    const cx = (5.5 - size / 2) * CELL;
    const cz = (3 - size / 2) * CELL;
    const frameMat = getMat(0x4f7260);
    const glassMat = new THREE.MeshLambertMaterial({
      color: 0xc4ece0,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    // Two raised beds in front of the corridor mouth: timber sides, dark soil,
    // and rows of original coloured blooms.
    for (const [ox, oz, len] of [[-2.35, -1.1, 4.6], [2.1, 1.55, 4.2]]) {
      addWorldBox(world, len, 0.5, 1.35, 0x76583d, cx + ox, 0.25, cz + oz, true);
      addWorldBox(world, len - 0.16, 0.08, 1.2, 0x3d3227, cx + ox, 0.54, cz + oz, true);
      addWorldBox(world, len + 0.1, 0.095, 1.43, 0x98734d, cx + ox, 0.46, cz + oz, true);
      const count = Math.floor(len / 0.52);
      for (let i = 0; i < count; i += 1) {
        const bx = cx + ox - len / 2 + 0.42 + i * 0.52;
        const bz = cz + oz + (i % 2 === 0 ? -0.29 : 0.28);
        addWorldBox(world, 0.055, 0.28 + (i % 3) * 0.08, 0.055, 0x4d8d53, bx, 0.72, bz, true);
        addWorldBox(world, 0.2, 0.13, 0.18, 0x6fab65, bx, 0.78, bz, true);
        addWorldBox(world, 0.17, 0.16, 0.17, [0xff9bbf, 0xffd166, 0xb7a7ff, 0xffa65c][i % 4], bx + 0.03, 0.96 + (i % 3) * 0.05, bz, true);
      }
    }
    // White-green steel frame: eight slender posts and a pitched glasshouse roof.
    const halfX = 5.0;
    const halfZ = 4.25;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addWorldBox(world, 0.16, 5.15, 0.16, frameMat, cx + sx * halfX, 2.57, cz + sz * halfZ, true);
        addWorldBox(world, 0.16, 5.15, 0.16, frameMat, cx + sx * 1.65, 2.57, cz + sz * halfZ, true);
      }
    }
    for (const sz of [-1, 1]) addWorldBox(world, halfX * 2 + 0.2, 0.16, 0.16, frameMat, cx, 5.16, cz + sz * halfZ, true);
    addWorldBox(world, 0.16, 0.16, halfZ * 2 + 0.2, frameMat, cx - halfX, 5.16, cz, true);
    addWorldBox(world, 0.16, 0.16, halfZ * 2 + 0.2, frameMat, cx + halfX, 5.16, cz, true);
    // Ridge beam along Z and two real sloped glass panes meeting it at the top.
    // Each pane lies in its own eave→ridge plane: local X is the slope vector,
    // local Y runs along Z, and the normal points up-outward. (The first draft
    // wrongly hung the ribs horizontally and left the panes vertical.)
    const eaveY = 5.16;
    const ridgeY = 6.55;
    const rise = ridgeY - eaveY;
    const slopeLength = Math.hypot(halfX, rise);
    const roofDepth = halfZ * 2 + 0.3;
    addWorldBox(world, 0.18, 0.18, roofDepth, frameMat, cx, ridgeY, cz, true);
    for (const sx of [-1, 1]) {
      const xAxis = new THREE.Vector3((-sx * halfX) / slopeLength, rise / slopeLength, 0);
      const yAxis = new THREE.Vector3(0, 0, sx);
      const normal = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
      const basis = new THREE.Matrix4().makeBasis(xAxis, yAxis, normal);
      const midX = cx + (sx * halfX) / 2;
      const midY = (eaveY + ridgeY) / 2;
      basis.setPosition(midX, midY, cz);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(slopeLength + 0.08, roofDepth), glassMat);
      panel.matrixAutoUpdate = false;
      panel.matrix.copy(basis);
      panel.renderOrder = 1;
      world.add(panel);
      // Slim frame members following the same slope at every Z rib position.
      for (let i = 0; i < 7; i += 1) {
        const rz = cz - halfZ + i * ((halfZ * 2) / 6);
        const rib = addWorldBox(world, slopeLength + 0.12, 0.09, 0.09, frameMat, midX, midY, rz, true);
        rib.rotation.z = Math.atan2(rise, -sx * halfX);
      }
    }
    // Four pale mist columns (soft transparent blobs drifting over the beds).
    const mist = new THREE.MeshBasicMaterial({ color: 0xd8f5e8, transparent: true, opacity: 0.09, depthWrite: false });
    for (const [mx, mz, my, r] of [[-3.0, -1.9, 1.8, 1.15], [1.4, -1.8, 2.15, 1.3], [3.4, 1.2, 1.75, 1.0], [-1.3, 2.0, 2.0, 1.2]]) {
      const blob = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 7), mist);
      blob.position.set(cx + mx, my, cz + mz);
      blob.scale.y = 1.5;
      blob.renderOrder = 1;
      world.add(blob);
    }
  }

  _addDecor(game, world) {
    for (const decor of game.decor || []) {
      const builder = PROP_BUILDERS[decor.type];
      if (!builder) continue;
      const model = builder();
      if (!model) continue;
      const naturalHeight = model.userData.height || 1;
      const scale = (decor.worldH || naturalHeight) / naturalHeight;
      model.scale.setScalar(scale);
      model.position.set(decor.x, 0, decor.z);
      model.rotation.y = decor.phase || 0;
      model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      world.add(model);
    }
  }

  // v1.58 — Level 1's white-room annex. The collision grid is authoritative;
  // this only overlays pale walls/floor/ceiling and leaves the corridor and
  // hinged door cells open. Furniture comes from the map's normal props.
  _addWhiteRooms(game, world) {
    const rooms = [
      ...(game.map?.garage?.whiteRooms ?? []),
      ...(game.map?.flashlightRoom ? [game.map.flashlightRoom] : []),
    ];
    if (!rooms?.length) return;
    const size = game.map.size;
    const h = this.wallHeight || 3;
    const floorMat = new THREE.MeshLambertMaterial({ color: 0xd8d4c8, emissive: 0x24221e });
    const wallMat = new THREE.MeshLambertMaterial({ color: 0xe9e4d8, emissive: 0x34312b });
    const ceilMat = new THREE.MeshLambertMaterial({ color: 0xcfcbc0, emissive: 0x24221e });
    for (const room of rooms) {
      const left = (room.x0 - size / 2) * CELL;
      const right = (room.x1 + 1 - size / 2) * CELL;
      const top = (room.z0 - size / 2) * CELL;
      const bottom = (room.z1 + 1 - size / 2) * CELL;
      const cx = (left + right) / 2;
      const cz = (top + bottom) / 2;
      const w = right - left;
      const d = bottom - top;
      addBox(world, w, 0.035, d, 0, cx, 0.02, cz, floorMat);
      addBox(world, w, 0.035, d, 0, cx, h - 0.02, cz, ceilMat);
      const openings = room.openings ?? {};
      const openAt = (side, cell) => Array.isArray(openings[side]) && openings[side].includes(cell);
      for (let x = room.x0; x <= room.x1; x += 1) {
        const px = (x + 0.5 - size / 2) * CELL;
        if (!openAt('north', x)) addBox(world, CELL, h - 0.1, 0.06, 0, px, h / 2, top + 0.04, wallMat);
        if (!openAt('south', x)) addBox(world, CELL, h - 0.1, 0.06, 0, px, h / 2, bottom - 0.04, wallMat);
      }
      for (let z = room.z0; z <= room.z1; z += 1) {
        const pz = (z + 0.5 - size / 2) * CELL;
        if (!openAt('west', z)) addBox(world, 0.06, h - 0.1, CELL, 0, left + 0.04, h / 2, pz, wallMat);
        if (!openAt('east', z)) addBox(world, 0.06, h - 0.1, CELL, 0, right - 0.04, h / 2, pz, wallMat);
      }
    }
  }

  // v1.60 — P8 boiler room: overlay the hotel188 wallpaper/carpet with a dark
  // concrete industrial shell. The corridor entrance and the exit-wall cell
  // stay uncovered; the two offset partition columns are clad as well.
  _addBoilerRoom(game, world) {
    const boiler = game.map?.hotel?.boiler;
    if (!boiler?.dark) return;
    const size = game.map.size;
    const h = this.wallHeight || 3;
    const left = (boiler.x0 - size / 2) * CELL;
    const right = (boiler.x1 + 1 - size / 2) * CELL;
    const top = (boiler.z0 - size / 2) * CELL;
    const bottom = (boiler.z1 + 1 - size / 2) * CELL;
    const cx = (left + right) / 2;
    const cz = (top + bottom) / 2;
    const w = right - left;
    const d = bottom - top;
    const floorMat = new THREE.MeshLambertMaterial({ color: 0x292826, emissive: 0x090908 });
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x393832, emissive: 0x0e0e0b });
    const ceilMat = new THREE.MeshLambertMaterial({ color: 0x20211f, emissive: 0x070706 });
    const partitionMat = new THREE.MeshLambertMaterial({ color: 0x34332e, emissive: 0x0c0c0a });
    addBox(world, w, 0.04, d, 0, cx, 0.025, cz, floorMat);
    addBox(world, w, 0.04, d, 0, cx, h - 0.025, cz, ceilMat);
    const exitCell = { x: game.map.exit?.cellX, z: game.map.exit?.cellZ };
    const exitWallX = game.map.exit?.doorWallX ?? 0;
    const exitWallZ = game.map.exit?.doorWallZ ?? 0;
    const openNorth = (x) => x === boiler.entranceX
      || (exitWallZ === -1 && exitCell.z === boiler.z0 && exitCell.x === x);
    const openSouth = (x) => exitWallZ === 1 && exitCell.z === boiler.z1 && exitCell.x === x;
    const openWest = (z) => exitWallX === -1 && exitCell.x === boiler.x0 && exitCell.z === z;
    const openEast = (z) => exitWallX === 1 && exitCell.x === boiler.x1 && exitCell.z === z;
    for (let x = boiler.x0; x <= boiler.x1; x += 1) {
      const px = (x + 0.5 - size / 2) * CELL;
      if (!openNorth(x)) addBox(world, CELL, h - 0.1, 0.06, 0, px, h / 2, top + 0.04, wallMat);
      if (!openSouth(x)) addBox(world, CELL, h - 0.1, 0.06, 0, px, h / 2, bottom - 0.04, wallMat);
    }
    for (let z = boiler.z0; z <= boiler.z1; z += 1) {
      const pz = (z + 0.5 - size / 2) * CELL;
      if (!openWest(z)) addBox(world, 0.06, h - 0.1, CELL, 0, left + 0.04, h / 2, pz, wallMat);
      if (!openEast(z)) addBox(world, 0.06, h - 0.1, CELL, 0, right - 0.04, h / 2, pz, wallMat);
    }
    const bc = Math.round((boiler.x0 + boiler.x1) / 2);
    for (let z = boiler.z0; z <= boiler.z1 - 1; z += 1) {
      addBox(world, CELL + 0.03, h - 0.1, CELL + 0.03, 0,
        (bc - 2 + 0.5 - size / 2) * CELL, h / 2, (z + 0.5 - size / 2) * CELL, partitionMat);
    }
    for (let z = boiler.z0 + 1; z <= boiler.z1; z += 1) {
      addBox(world, CELL + 0.03, h - 0.1, CELL + 0.03, 0,
        (bc + 2 + 0.5 - size / 2) * CELL, h / 2, (z + 0.5 - size / 2) * CELL, partitionMat);
    }
    const lamp = new THREE.PointLight(0x87b39a, 6, 15, 2);
    lamp.position.set(cx, h - 0.35, cz);
    world.add(lamp);
  }

  // v1.64 — a dark red collapsing-floor pocket in Level 0. It is the only
  // entrance to the Red Room; there is no longer a red door portal.
  _addLobbyRedFall(game, world) {
    const fall = game.map?.redFall;
    if (!fall) return;
    const size = game.map.size;
    const x = (fall.x + 0.5 - size / 2) * CELL;
    const z = (fall.z + 0.5 - size / 2) * CELL;
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x1a0707 });
    const rimMat = new THREE.MeshBasicMaterial({ color: 0x8a1f17 });
    addBox(world, CELL * 0.72, 0.03, CELL * 0.72, 0, x, 0.04, z, holeMat);
    for (const [ox, oz, w, d] of [
      [0, -CELL * 0.38, CELL * 0.8, 0.1],
      [0, CELL * 0.38, CELL * 0.8, 0.1],
      [-CELL * 0.38, 0, 0.1, CELL * 0.8],
      [CELL * 0.38, 0, 0.1, CELL * 0.8],
    ]) {
      addBox(world, w, 0.025, d, 0, x + ox, 0.05, z + oz, rimMat);
    }
  }

  // v1.64 — Level 0's balance room is a real room with a dark pit and one
  // narrow beam. Server-side tilt/reset logic is authoritative; this overlay
  // only makes the room readable as a balancing space instead of a terminal.
  _addBalanceRoom(game, world) {
    const room = game.map?.balanceRoom;
    if (!room) return;
    const size = game.map.size;
    const left = (room.x0 - size / 2) * CELL;
    const right = (room.x1 + 1 - size / 2) * CELL;
    const top = (room.z0 - size / 2) * CELL;
    const bottom = (room.z1 + 1 - size / 2) * CELL;
    const cx = (left + right) / 2;
    const cz = (top + bottom) / 2;
    const w = right - left;
    const d = bottom - top;
    const pitMat = new THREE.MeshBasicMaterial({ color: 0x090909 });
    const beamMat = new THREE.MeshLambertMaterial({ color: 0x716751, emissive: 0x16130e });
    addBox(world, w, 0.025, d, 0, cx, 0.04, cz, pitMat);
    for (const cell of room.beamCells ?? []) {
      const bx = (cell.x + 0.5 - size / 2) * CELL;
      const bz = (cell.z + 0.5 - size / 2) * CELL;
      // v1.70 — narrow real beams like the reference, not 4 m-wide slabs.
      // h = beam running east-west, v = beam running north-south.
      if (cell.h === undefined && cell.v === undefined) {
        addBox(world, CELL * 0.94, 0.12, CELL * 0.94, 0, bx, 0.08, bz, beamMat);
        continue;
      }
      if (cell.h) addBox(world, CELL * 0.99, 0.11, 0.72, 0, bx, 0.075, bz, beamMat);
      if (cell.v) addBox(world, 0.72, 0.115, CELL * 0.99, 0, bx, 0.078, bz, beamMat);
    }
  }

  // v1.70 — the "second layer" beneath the pitfalls. The server teleports a
  // failed walker into this sealed landing; this overlay only differentiates
  // it from the upper yellow maze and places a readable staircase at its exit.
  _addPitLowerRoom(game, world) {
    const room = game.map?.balanceRoom?.lower;
    if (!room) return;
    const size = game.map.size;
    const x0 = (room.x0 - size / 2) * CELL;
    const x1 = (room.x1 + 1 - size / 2) * CELL;
    const z0 = (room.z0 - size / 2) * CELL;
    const z1 = (room.z1 + 1 - size / 2) * CELL;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const w = x1 - x0;
    const d = z1 - z0;
    const h = this.wallHeight || WALL_HEIGHT;
    const floorTint = new THREE.MeshLambertMaterial({
      color: 0x201d14,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const ceilTint = new THREE.MeshLambertMaterial({
      color: 0x17150f,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    addBox(world, w, 0.01, d, 0, cx, 0.055, cz, floorTint);
    addBox(world, w, 0.01, d, 0, cx, h - 0.05, cz, ceilTint);
    const pillarMat = new THREE.MeshLambertMaterial({ color: 0xbba974, emissive: 0x1a150b });
    for (const [px, pz] of [[15, 22], [17, 25], [18, 22]]) {
      addBox(
        world,
        0.7,
        h,
        0.7,
        0,
        (px + 0.5 - size / 2) * CELL,
        h / 2,
        (pz + 0.5 - size / 2) * CELL,
        pillarMat,
      );
    }
    // A short staircase rising toward the north wall at the server's exit cell.
    const ex = (room.exit.x + 0.5 - size / 2) * CELL;
    const ez = (room.exit.z + 0.5 - size / 2) * CELL;
    for (let i = 0; i < 5; i += 1) {
      const stepH = 0.26 * (i + 1);
      addBox(world, 1.75, stepH, 0.36, 0x82765a, ex, stepH / 2, ez - 1.25 + i * 0.34);
    }
    // v1.75 — the painted floor arrows from the reference lower section.
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.95);
    arrowShape.lineTo(-0.38, 0.45);
    arrowShape.lineTo(-0.13, 0.45);
    arrowShape.lineTo(-0.13, -0.45);
    arrowShape.lineTo(0.13, -0.45);
    arrowShape.lineTo(0.13, 0.45);
    arrowShape.lineTo(0.38, 0.45);
    arrowShape.closePath();
    const arrowGeometry = new THREE.ShapeGeometry(arrowShape);
    const arrowMaterial = new THREE.MeshBasicMaterial({
      color: 0xe5cf7d,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    });
    for (const arrow of room.arrows ?? []) {
      const pos = cellToWorld(arrow.x, arrow.z, size);
      const group = new THREE.Group();
      const mesh = new THREE.Mesh(arrowGeometry, arrowMaterial);
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 2;
      group.add(mesh);
      group.position.set(pos.x, 0.09, pos.z);
      group.rotation.y = Math.atan2(-(arrow.dx ?? 0), -(arrow.dz ?? -1));
      world.add(group);
    }
    const lamp = new THREE.PointLight(0xffe8a3, 4, 13, 2);
    lamp.position.set(cx, h - 0.5, cz);
    world.add(lamp);
  }

  // v1.71 — a rope coil on the vent side of the Level 0 pitfalls. When a
  // player lowers it, the coil disappears and a rope stub hangs into the pit;
  // the actual rescue (teleporting a lower teammate back up) is server-side.
  _buildBalanceRope(game, world) {
    const room = game.map?.balanceRoom;
    if (!room?.lower) return null;
    const size = game.map.size;
    const goal = cellToWorld(room.beamX, room.goalZ, size);
    const ropeMat = new THREE.MeshLambertMaterial({ color: 0xb59a68, emissive: 0x1c160a });
    const group = new THREE.Group();
    const coil = new THREE.Group();
    for (let i = 0; i < 4; i += 1) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.30 - i * 0.025, 0.035, 5, 18), ropeMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.06 + i * 0.034;
      coil.add(ring);
    }
    coil.position.set(goal.x + 0.95, 0.07, goal.z - 0.55);
    group.add(coil);
    const hanging = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.0, 6), ropeMat);
    shaft.position.set(goal.x, 0.02, goal.z - 0.45);
    hanging.add(shaft);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), ropeMat);
    knot.position.set(goal.x, 0.48, goal.z - 0.45);
    hanging.add(knot);
    const lowered = Boolean(game.objectives?.pitRopeLowered);
    hanging.visible = lowered;
    coil.visible = !lowered;
    group.add(hanging);
    group.userData = { coil, hanging };
    world.add(group);
    return group;
  }

  _syncBalanceRope(game) {
    if (!this.balanceRope) return;
    const lowered = Boolean(game.objectives?.pitRopeLowered);
    const { coil, hanging } = this.balanceRope.userData;
    if (hanging) hanging.visible = lowered;
    if (coil) coil.visible = !lowered;
  }

  // v1.28: the dark chamber behind Level 0's double-sided portal. The room is
  // part of the same authoritative Level 0 grid; only its visual shell is dark.
  _addLiminalVoid(game, world) {
    const room = game.map?.liminal?.voidRoom;
    if (!room) return;
    const size = game.map.size;
    const x0 = (room.x0 - size / 2) * CELL;
    const x1 = (room.x1 + 1 - size / 2) * CELL;
    const z0 = (room.z0 - size / 2) * CELL;
    const z1 = (room.z1 + 1 - size / 2) * CELL;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const w = x1 - x0;
    const d = z1 - z0;
    const h = this.wallHeight || 3.2;
    addBox(world, w, 0.05, d, 0x08060e, cx, 0.03, cz, true);
    addBox(world, w, 0.05, d, 0x08060e, cx, h - 0.03, cz, true);
    addBox(world, 0.07, h, d, 0x0d0917, x0 + 0.04, h / 2, cz, true);
    addBox(world, 0.07, h, d, 0x0d0917, x1 - 0.04, h / 2, cz, true);
    addBox(world, w, h, 0.07, 0x0d0917, cx, h / 2, z0 + 0.04, true);
    addBox(world, w, h, 0.07, 0x0d0917, cx, h / 2, z1 - 0.04, true);
    for (const [ox, oz] of [[-2.8, -2.8], [2.8, 2.8]]) {
      addBox(world, 0.16, h * 0.42, 0.16, 0x6d3fa0, cx + ox, h * 0.25, cz + oz, true);
    }
  }

  // v1.21 紫晶圣堂 set dressing: ribbed pointed arches down the nave, a giant
  // slowly rotating rose window above the exit, drifting star points and a
  // translucent star-jelly (the creature in the reference image) gliding near
  // the chancel. Everything is procedural and only built for this theme.
  _addCathedralExtras(game, world) {
    const map = game.map;
    if (!map) return;
    const size = map.size;
    const cx = Math.floor(size / 2);
    const centerX = (cx + 0.5 - size / 2) * CELL;
    const halfSpan = 5.9;
    const columnTop = 4.55;
    const apexY = 5.82;
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xa78fff, toneMapped: false });
    const cyanMat = new THREE.MeshBasicMaterial({ color: 0x8fe8ff, toneMapped: false, transparent: true, opacity: 0.82 });
    const stoneMat = organicMat(0x46347a, { roughness: 0.5, emissive: 0x160d38, emissiveIntensity: 0.7 });
    for (let cz = Math.ceil(size * 0.27); cz <= size - 8; cz += 4) {
      if (Math.abs(cz - Math.floor(size / 2)) <= 2) continue;
      const z = (cz + 0.5 - size / 2) * CELL;
      for (const sx of [-1, 1]) {
        const column = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.27, columnTop, 7), stoneMat);
        column.position.set(centerX + sx * halfSpan, columnTop / 2, z);
        world.add(column);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.055, columnTop * 0.78, 0.055), sx < 0 ? cyanMat : beamMat);
        strip.position.set(centerX + sx * (halfSpan + 0.25), columnTop * 0.5, z);
        world.add(strip);
        const beamLength = Math.hypot(halfSpan, apexY - columnTop);
        const beam = new THREE.Mesh(new THREE.BoxGeometry(beamLength, 0.22, 0.26), sx < 0 ? beamMat : cyanMat);
        beam.position.set(centerX + (sx * halfSpan) / 2, (columnTop + apexY) / 2, z);
        beam.rotation.z = -sx * Math.atan2(apexY - columnTop, halfSpan);
        world.add(beam);
      }
      const star = addSprite(world, 0xd9c8ff, 2.6, 0.42);
      star.position.set(centerX, apexY - 0.45, z);
      // Two drifting star-lanterns under each arch to give the nave a strong
      // line of lights receding toward the rose window.
      for (const offset of [-2.6, 2.6]) {
        const lantern = addSprite(world, offset < 0 ? 0xb7e9ff : 0xe2c9ff, 1.35, 0.38);
        lantern.position.set(centerX + offset, 4.15 + Math.sin((cz + offset) * 0.7) * 0.25, z);
      }
    }
    const exit = map.exit;
    const roseMaterial = new THREE.MeshBasicMaterial({
      map: getRoseWindowTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const rose = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), roseMaterial);
    rose.position.set(
      exit.x + exit.doorWallX * (CELL / 2 - 0.08),
      4.15,
      exit.z + exit.doorWallZ * (CELL / 2 - 0.08),
    );
    rose.rotation.y = Math.atan2(-exit.doorWallX, -exit.doorWallZ);
    world.add(rose);
    const halo = addSprite(world, 0x9d86ff, 9.5, 0.26);
    halo.position.set(rose.position.x - exit.doorWallX * 0.3, rose.position.y, rose.position.z - exit.doorWallZ * 0.3);
    // Drifting star points throughout the nave.
    let seed = (map.seed >>> 0) || 12345;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const count = 140;
    const positions = new Float32Array(count * 3);
    const zMin = (8.5 - size / 2) * CELL;
    const zMax = (size - 8.5 - size / 2) * CELL;
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = centerX + (rand() - 0.5) * 25;
      positions[i * 3 + 1] = 1.8 + rand() * 3.9;
      positions[i * 3 + 2] = zMin + rand() * (zMax - zMin);
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const stars = new THREE.Points(
      starGeometry,
      new THREE.PointsMaterial({
        color: 0xd9c8ff,
        size: 0.16,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        toneMapped: false,
        sizeAttenuation: true,
      }),
    );
    world.add(stars);
    // The star-jelly: the crystalline, holographic sea-creature from the
    // reference picture, rendered as a soft translucent wanderer.
    const jelly = new THREE.Group();
    const bodyMat = new THREE.MeshBasicMaterial({
      color: 0x8f7dff,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x9ff3ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      toneMapped: false,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 11), bodyMat);
    body.scale.set(0.82, 0.6, 1.55);
    jelly.add(body);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 9), innerMat);
    inner.scale.set(0.8, 0.6, 1.4);
    inner.position.z = 0.18;
    jelly.add(inner);
    for (const sx of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.8, 5), bodyMat);
      fin.position.set(sx * 1.05, -0.05, -0.3);
      fin.rotation.z = sx * -0.9;
      fin.rotation.x = 0.2;
      jelly.add(fin);
    }
    for (let i = 0; i < 5; i += 1) {
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 2.5 + i * 0.25, 5), bodyMat);
      tail.position.set((i - 2) * 0.35, -0.2, -2.2 - (i % 2) * 0.4);
      tail.rotation.x = -Math.PI / 2 - 0.25;
      tail.rotation.z = (i - 2) * 0.08;
      jelly.add(tail);
    }
    const core = addSprite(jelly, 0xa8f4ff, 3.1, 0.55);
    core.position.set(0, 0.15, 0.5);
    const tentacles = new THREE.Group();
    for (let i = 0; i < 6; i += 1) {
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.012, 2.3 + (i % 3) * 0.5, 4), cyanMat);
      strand.position.set((i - 2.5) * 0.2, -1.25 - (i % 2) * 0.2, 0.7 + (i % 2) * 0.35);
      strand.rotation.x = 0.3 + (i % 3) * 0.18;
      tentacles.add(strand);
    }
    jelly.add(tentacles);
    jelly.position.set(centerX, 3.55, exit.z - 22);
    jelly.userData = { baseX: centerX, baseY: 3.55, baseZ: exit.z - 22, phase: rand() * TAU, tentacles };
    world.add(jelly);
    this.cathedralFx = { jelly, stars, rose };
  }

  _animateCathedral(time) {
    const fx = this.cathedralFx;
    if (!fx) return;
    const jelly = fx.jelly;
    const data = jelly.userData;
    jelly.position.x = data.baseX + Math.sin(time * 0.14) * 2.8;
    jelly.position.y = data.baseY + Math.sin(time * 0.52) * 0.35;
    jelly.position.z = data.baseZ + Math.sin(time * 0.19) * 9.5;
    jelly.rotation.y = Math.sin(time * 0.17) * 0.35;
    jelly.rotation.z = Math.sin(time * 0.3) * 0.08;
    if (data.tentacles) data.tentacles.rotation.x = Math.sin(time * 0.6) * 0.12;
    if (fx.rose) fx.rose.rotation.z = time * 0.035;
    if (fx.stars) fx.stars.rotation.z = Math.sin(time * 0.08) * 0.015;
  }

  _buildSideDoors(game, world) {
    // v1.47 — hinged real doors. The frame stays in place and the leaf is
    // attached to a pivot at its left edge; the pivot rotates from 0° (closed)
    // to about 100° (open, swinging into the room). Doors are never removed
    // when opened: the leaf stays visible and can swing back to close.
    this.sideDoorGroups = new Map();
    for (const door of game.sideDoors ?? []) {
      const group = new THREE.Group();
      group.name = 'side-door';
      group.userData.doorId = door.id;
      // v1.46: doors can sit in either a z-normal wall (Level ! side rooms)
      // or an x-normal wall (Terror Hotel guest rooms). panelX/panelZ is the
      // corridor-facing surface; fall back to the old offset for old saves.
      const panelX = Number.isFinite(door.panelX)
        ? door.panelX
        : door.x - (door.wallX || 0) * 1.992;
      const panelZ = Number.isFinite(door.panelZ)
        ? door.panelZ
        : door.z - (door.wallZ || 0) * 1.992;
      group.position.set(panelX, 0, panelZ);
      if ((door.wallZ || 0) !== 0) {
        group.rotation.y = door.wallZ > 0 ? Math.PI : 0;
      } else {
        // local +z (the door front) must face away from the room, toward the
        // corridor: direction = -wallX on the x axis.
        group.rotation.y = -door.wallX * Math.PI / 2;
      }
      const whiteDoor = door.kind === 'keyRoom' || door.kind === 'whiteRoom';
      const frameMat = new THREE.MeshLambertMaterial({ color: whiteDoor ? 0xdfd9cb : 0xb48a52 });
      for (const x of [-1.36, 1.36]) addBox(group, 0.22, 3.3, 0.26, frameMat, x, 1.65, 0.03);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.24, 0.26), frameMat);
      lintel.position.set(0, 3.2, 0.03);
      group.add(lintel);

      const leafPivot = new THREE.Group();
      leafPivot.name = 'door-leaf-pivot';
      leafPivot.position.set(-1.25, 0, 0.02);
      group.add(leafPivot);
      const doorMat = new THREE.MeshLambertMaterial({ color: door.marked ? 0x5c1e1a : whiteDoor ? 0xe7e2d5 : 0x4d3729 });
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3.05, 0.16), doorMat);
      panel.position.set(1.25, 1.55, 0);
      leafPivot.add(panel);
      // Raised inset panels make the swing readable even at low resolution.
      const insetMat = new THREE.MeshLambertMaterial({ color: door.marked ? 0x6d2620 : whiteDoor ? 0xd8d2c4 : 0x5d4432 });
      for (const y of [0.92, 2.2]) {
        addBox(leafPivot, 1.72, 0.98, 0.05, insetMat, 1.25, y, 0.095);
      }
      addBox(leafPivot, 0.17, 0.28, 0.19, new THREE.MeshBasicMaterial({ color: 0xe9c66b }), 2.11, 1.5, 0.14);
      // Small brass number plate (the HUD shows the actual room number).
      addBox(leafPivot, 0.58, 0.22, 0.045, new THREE.MeshBasicMaterial({ color: 0xb8944f }), 1.25, 1.8, 0.105);
      if (door.marked) {
        const xMat = new THREE.MeshBasicMaterial({ color: 0xff3d35, toneMapped: false });
        for (const angle of [-0.68, 0.68]) {
          const stroke = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.1, 0.1), xMat);
          stroke.position.set(1.25, 1.72, 0.18);
          stroke.rotation.z = angle;
          leafPivot.add(stroke);
        }
        const glow = this._glowSprite(0xff3b2e, 3.4, 0.45);
        glow.position.set(1.25, 1.72, 0.27);
        leafPivot.add(glow);
      }
      const progress = Number.isFinite(door.progress) ? door.progress : (door.opened ? 1 : 0);
      leafPivot.rotation.y = progress * SIDE_DOOR_MAX_ANGLE;
      group.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      world.add(group);
      this.sideDoorGroups.set(door.id, leafPivot);
    }
  }

  _syncSideDoors(game, dt) {
    if (!this.sideDoorGroups) return;
    for (const door of game.sideDoors ?? []) {
      const leaf = this.sideDoorGroups.get(door.id);
      if (!leaf) continue;
      const state = door.state ?? (door.opened ? 'open' : 'closed');
      let current = Number.isFinite(door.progress) ? door.progress : (door.opened ? 1 : 0);
      if (state === 'opening') current = Math.min(1, current + dt / SIDE_DOOR_SWING_SECONDS);
      else if (state === 'closing') current = Math.max(0, current - dt / SIDE_DOOR_SWING_SECONDS);
      else if (state === 'open') current = 1;
      else current = 0;
      door.progress = current;
      leaf.rotation.y = current * SIDE_DOOR_MAX_ANGLE;
    }
  }

  _buildSlides(slides) {
    if (!slides.length) return;
    for (const slide of slides) {
      const group = new THREE.Group();
      const color = new THREE.Color(slide.color || '#ffd23f');
      const mat = new THREE.MeshLambertMaterial({ color, emissive: color.clone().multiplyScalar(0.25) });
      const railMat = new THREE.MeshLambertMaterial({ color: 0xf7e8cf });
      // A chunky playground slide: ladder tower + sloped glossy chute.
      addBox(group, 0.72, 2.3, 0.72, mat, 0, 1.15, -1.3);
      const chute = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.18, 3.9), mat);
      chute.position.set(0, 1.25, 0.45);
      chute.rotation.x = 0.42;
      group.add(chute);
      for (const sx of [-0.62, 0.62]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 3.9), railMat);
        rail.position.set(sx, 1.42, 0.45);
        rail.rotation.x = 0.42;
        group.add(rail);
      }
      for (const sy of [0.45, 0.95, 1.45, 1.95]) addBox(group, 0.86, 0.1, 0.12, railMat, 0, sy, -1.66);
      const sign = this._glowSprite(color, 2.6, 0.4);
      sign.position.set(0, 2.85, -1.2);
      group.add(sign);
      group.position.set(slide.x, 0, slide.z);
      group.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      this.world?.add(group);
    }
  }

  // -------------------------------------------------------------------------
  // Entities: items, monsters, teammates, particles, door
  // -------------------------------------------------------------------------

  _buildEscapeDressing(game, world) {
    if (game.levelInfo?.theme !== 'run') return;
    const size = game.map?.size ?? 37;
    const center = Math.floor(size / 2);
    const centerZ = (center + 0.5 - size / 2) * CELL;
    // Ceiling EXIT signs are the only bright sources in the reference Level !;
    // alternate them along the corridor and add a soft red haze around each.
    // EXIT signs repeat down the full 1.16 km corridor (every 32 m).
    for (let cellX = 12; cellX <= size - 8; cellX += 8) {
      const x = (cellX + 0.5 - size / 2) * CELL;
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(2.15, 0.68),
        new THREE.MeshBasicMaterial({ map: getExitSignTexture(), toneMapped: false, side: THREE.DoubleSide }),
      );
      sign.position.set(x, this.wallHeight - 0.24, centerZ);
      sign.rotation.y = -Math.PI / 2;
      world.add(sign);
      const haze = this._glowSprite(0xff2d20, 3.6, 0.32);
      haze.position.set(x, this.wallHeight - 0.35, centerZ);
      world.add(haze);
    }
    const steel = new THREE.MeshLambertMaterial({ color: 0x9aa2a2 });
    const cloth = new THREE.MeshLambertMaterial({ color: 0xcac2b2 });
    const dark = new THREE.MeshLambertMaterial({ color: 0x1c2022 });
    const red = new THREE.MeshLambertMaterial({ color: 0x8e211a });
    for (const obstacle of game.escapeObstacles ?? []) {
      const g = new THREE.Group();
      const { w, d, type } = obstacle;
      if (type === 'cart') {
        addBox(g, w * 0.8, 0.9, d * 0.8, cloth, 0, 0.64, 0);
        addBox(g, w * 0.86, 0.1, d * 0.86, steel, 0, 1.12, 0);
        addBox(g, w * 0.56, 0.055, d * 0.9, red, 0.04, 1.175, 0);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 8), dark);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(sx * w * 0.3, 0.13, sz * d * 0.29);
          g.add(wheel);
        }
        addBox(g, w * 0.6, 0.08, 0.05, steel, 0, 0.88, d * 0.42);
      } else {
        addBox(g, w, 0.09, d, steel, 0, 0.68, 0);
        addBox(g, w * 0.93, 0.16, d * 0.9, cloth, 0, 0.8, 0);
        if (type === 'bed') addBox(g, 0.52, 0.11, d * 0.66, new THREE.MeshLambertMaterial({ color: 0xe5dfd1 }), -w * 0.26, 0.92, 0);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          addBox(g, 0.075, 0.58, 0.075, steel, sx * (w / 2 - 0.12), 0.33, sz * (d / 2 - 0.1));
        }
        for (const sx of [-1, 1]) addBox(g, 0.055, 0.3, d * 0.95, steel, sx * (w / 2 - 0.02), 0.92, 0);
        if (type === 'gurney') {
          addBox(g, 0.05, 1.75, 0.05, steel, w * 0.32, 1.05, -d * 0.24);
          addBox(g, 0.05, 0.05, 0.48, steel, w * 0.32, 1.9, -d * 0.24 + 0.2);
          addBox(g, 0.28, 0.4, 0.1, new THREE.MeshLambertMaterial({ color: 0xd7d6bd }), w * 0.32, 1.54, -d * 0.24 + 0.2);
        }
      }
      g.position.set(obstacle.x, 0, obstacle.z);
      g.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = false;
          child.receiveShadow = false;
        }
      });
      world.add(g);
    }
  }

  _syncDoor(game, time) {
    if (!this.world) return;
    if (!this.doorGroup) {
      const group = new THREE.Group();
      this.world.add(group);
      this.doorGroup = group;
      this.exitBuiltKind = null;
    }
    const door = game.door;
    if (!door) {
      this.doorGroup.visible = false;
      return;
    }
    this.doorGroup.visible = true;
    const wanted = game.objectives?.powered || door.open;
    const kind = door.kind ?? 'door';
    if (this.exitBuiltKind !== kind) {
      while (this.doorGroup.children.length) this.doorGroup.remove(this.doorGroup.children[0]);
      this.exitBuiltKind = kind;
      this.exitKit = this._buildExitProp(kind);
      this.doorGroup.add(this.exitKit.group);
    }
    const kit = this.exitKit;
    kit.opening += ((wanted ? 1 : 0) - kit.opening) * 0.1;
    if (kit.kind === 'elevator') {
      for (const leaf of kit.leaves) leaf.position.x = leaf.userData.baseX + Math.sign(leaf.userData.baseX) * kit.opening * 0.86;
      kit.glow.material.color.setHex(wanted ? 0x6dffb0 : 0xff3a2a);
      kit.glow.material.opacity = (wanted ? 0.56 : 0.4) + Math.sin(time * 4.4) * 0.08;
      kit.indicator.material.color.setHex(wanted ? 0x7dffb0 : 0xff4433);
      kit.inner.material.color.setHex(wanted ? 0x0d3d30 : 0x030505);
    } else if (kit.kind === 'pipe') {
      kit.glow.material.color.setHex(wanted ? 0x69ffcb : 0xff503c);
      kit.glow.material.opacity = (wanted ? 0.48 : 0.32) + Math.sin(time * 3.4) * 0.06;
      kit.inner.material.color.setHex(wanted ? 0x135a4d : 0x020706);
    } else if (kit.kind === 'slide') {
      kit.glow.material.color.setHex(wanted ? 0xffe078 : 0xff503c);
      kit.glow.material.opacity = (wanted ? 0.5 : 0.32) + Math.sin(time * 3.3) * 0.06;
      kit.inner.material.color.setHex(wanted ? 0x6a3418 : 0x020706);
    } else {
      kit.glow.material.color.setHex(wanted ? 0x7dffb0 : 0xff503c);
      kit.glow.material.opacity = (wanted ? 0.5 : 0.34) + Math.sin(time * 3.1) * 0.06;
      kit.leaf.material.color.setHex(wanted ? 0x3e6e5c : 0x6d2d25);
    }
    this.doorGroup.position.set(door.x, 0, door.z);
    // Face into the room, away from the wall the door is mounted on.
    this.doorGroup.lookAt(door.x - door.wallX * 2, 0, door.z - door.wallZ * 2);
  }

  _buildExitProp(kind) {
    const group = new THREE.Group();
    const kit = { group, kind, opening: 0, leaves: [], glow: null, indicator: null, inner: null, leaf: null };
    const metal = new THREE.MeshLambertMaterial({ color: 0x77858a });
    const darkMetal = new THREE.MeshLambertMaterial({ color: 0x2e383a });
    const yellow = new THREE.MeshBasicMaterial({ color: 0xffc04a });
    if (kind === 'elevator') {
      addBox(group, 0.42, 3.02, 0.58, metal, -1.62, 1.51, -0.2);
      addBox(group, 0.42, 3.02, 0.58, metal, 1.62, 1.51, -0.2);
      addBox(group, 3.66, 0.42, 0.58, metal, 0, 2.92, -0.2);
      addBox(group, 3.7, 0.16, 0.04, yellow, 0, 2.15, 0.1);
      addBox(group, 2.76, 2.58, 0.22, new THREE.MeshBasicMaterial({ color: 0x040607 }), 0, 1.3, -0.38);
      for (const baseX of [-0.69, 0.69]) {
        const leaf = addBox(group, 1.32, 2.58, 0.16, darkMetal, baseX, 1.3, -0.02);
        leaf.userData.baseX = baseX;
        kit.leaves.push(leaf);
        addBox(group, 0.05, 2.2, 0.05, metal, baseX + (baseX < 0 ? 0.44 : -0.44), 1.32, 0.08);
      }
      kit.inner = addBox(group, 2.56, 2.38, 0.02, new THREE.MeshBasicMaterial({ color: 0x030505 }), 0, 1.3, -0.28);
      kit.indicator = addBox(group, 1.15, 0.24, 0.06, new THREE.MeshBasicMaterial({ color: 0xff4433 }), 0, 2.64, 0.24);
      addBox(group, 0.28, 0.9, 0.12, darkMetal, 1.88, 1.32, 0.03);
      addBox(group, 0.16, 0.16, 0.05, yellow, 1.88, 1.58, 0.1);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.37), new THREE.MeshBasicMaterial({ map: getExitSignTexture(), toneMapped: false, side: THREE.DoubleSide }));
      sign.position.set(0, 2.8, 0.3);
      group.add(sign);
      kit.glow = this._glowSprite(0xff3a2a, 4.6, 0.4);
      kit.glow.position.set(0, 1.6, 0.35);
      group.add(kit.glow);
    } else if (kind === 'pipe') {
      const pipeMat = new THREE.MeshLambertMaterial({ color: 0x5e7868, side: THREE.DoubleSide });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.8, 22, 1, true), pipeMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 1.4, -0.32);
      group.add(shaft);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.16, 8, 28), metal);
      rim.position.set(0, 1.4, 0.04);
      group.add(rim);
      for (let index = 0; index < 10; index += 1) {
        const angle = (index / 10) * Math.PI * 2;
        const bolt = addBox(group, 0.13, 0.13, 0.14, yellow, Math.cos(angle) * 1.31, 1.4 + Math.sin(angle) * 1.31, 0.13);
        bolt.rotation.z = angle;
      }
      kit.inner = new THREE.Mesh(new THREE.CircleGeometry(1.08, 24), new THREE.MeshLambertMaterial({ color: 0x020706 }));
      kit.inner.position.set(0, 1.4, -0.24);
      group.add(kit.inner);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.23), new THREE.MeshBasicMaterial({ map: getExitSignTexture(), toneMapped: false }));
      sign.position.set(0, 2.95, 0.27);
      group.add(sign);
      kit.glow = this._glowSprite(0xff503c, 4.2, 0.32);
      kit.glow.position.set(0, 1.5, 0.25);
      group.add(kit.glow);
    } else if (kind === 'slide') {
      const slideMat = new THREE.MeshLambertMaterial({ color: 0xff9b45, side: THREE.DoubleSide });
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 3.2, 22, 1, true), slideMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, 1.35, -0.18);
      group.add(tube);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.16, 8, 28), yellow);
      rim.position.set(0, 1.35, 0.06);
      group.add(rim);
      for (let index = 0; index < 8; index += 1) {
        const angle = (index / 8) * Math.PI * 2;
        addBox(group, 0.2, 0.12, 0.3, index % 2 ? 0x4fc9d8 : 0xffd45a, Math.cos(angle) * 1.29, 1.35 + Math.sin(angle) * 1.29, 0.2);
      }
      kit.inner = new THREE.Mesh(new THREE.CircleGeometry(1.06, 24), new THREE.MeshLambertMaterial({ color: 0x020706 }));
      kit.inner.position.set(0, 1.35, -0.24);
      group.add(kit.inner);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.23), new THREE.MeshBasicMaterial({ map: getExitSignTexture(), toneMapped: false }));
      sign.position.set(0, 2.9, 0.28);
      group.add(sign);
      kit.glow = this._glowSprite(0xffc04a, 4.2, 0.34);
      kit.glow.position.set(0, 1.45, 0.25);
      group.add(kit.glow);
    } else {
      addBox(group, 0.36, 2.98, 0.46, metal, -1.35, 1.49, -0.1);
      addBox(group, 0.36, 2.98, 0.46, metal, 1.35, 1.49, -0.1);
      addBox(group, 3.05, 0.34, 0.46, metal, 0, 2.9, -0.1);
      kit.leaf = addBox(group, 2.35, 2.62, 0.17, new THREE.MeshLambertMaterial({ color: 0x6d2d25 }), 0, 1.3, -0.02);
      addBox(group, 0.12, 0.26, 0.12, yellow, 0.82, 1.25, 0.12);
      addBox(group, 0.72, 0.5, 0.04, new THREE.MeshBasicMaterial({ color: 0x0b1012 }), 0, 2.05, 0.1);
      addBox(group, 1.28, 0.08, 0.48, metal, 0, 0.04, -0.08);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.33), new THREE.MeshBasicMaterial({ map: getExitSignTexture(), toneMapped: false, side: THREE.DoubleSide }));
      sign.position.set(0, 2.72, 0.12);
      group.add(sign);
      kit.glow = this._glowSprite(0xff503c, 4.3, 0.34);
      kit.glow.position.set(0, 1.5, 0.28);
      group.add(kit.glow);
    }
    return kit;
  }

  _syncItems(game, time) {
    if (!this.world) return;
    const seen = new Set();
    for (const [id, item] of game.itemMeshes) {
      seen.add(id);
      if (item.container) {
        let group = this.itemGroups.get(id);
        if (group && group.userData.containerStyle !== item.container.style) {
          group.parent?.remove(group);
          group.traverse((o) => o.geometry?.dispose());
          this.itemGroups.delete(id);
          group = null;
        }
        if (!group) {
          group = buildContainerModel(item.container.style);
          group.userData.containerStyle = item.container.style;
          group.position.set(item.container.x, 0, item.container.z);
          group.rotation.y = Math.atan2(-(item.container.wallX ?? 0), -(item.container.wallZ ?? -1));
          const inner = buildItemModel(item.type);
          const scale = item.container.style === 'drawer'
            ? 0.66
            : item.container.style === 'medcabinet'
              ? 0.62
              : item.container.style === 'crate'
                ? 0.72
                : 0.8;
          inner.scale.setScalar(scale);
          inner.visible = false;
          group.userData.itemMount?.add(inner);
          group.userData.itemModel = inner;
          this.world.add(group);
          this.itemGroups.set(id, group);
        }
        const kit = group.userData;
        const targetOpen = item.container.opened ? 1 : 0;
        kit.open = (kit.open ?? 0) + (targetOpen - (kit.open ?? 0)) * 0.22;
        if (Math.abs(targetOpen - kit.open) < 0.002) kit.open = targetOpen;
        kit.applyOpen?.(kit.open);
        const showItem = Boolean(item.container.opened) && !item.taken;
        if (kit.itemModel) {
          kit.itemModel.visible = showItem;
          const glow = kit.itemModel.userData.glow;
          if (glow) {
            glow.visible = showItem;
            glow.material.opacity = 0.34 + 0.1 * Math.sin(time * 3 + item.phase);
          }
        }
        continue;
      }
      let group = this.itemGroups.get(id);
      if (!group) {
        group = buildItemModel(item.type);
        group.position.set(item.x, 1.05, item.z);
        this.world.add(group);
        this.itemGroups.set(id, group);
      }
      const bob = Math.sin(time * 1.8 + item.phase) * 0.09;
      group.position.set(item.x, 1.04 + bob, item.z);
      group.rotation.y = time * 0.65 + item.phase;
      const glow = group.userData.glow;
      if (glow) glow.material.opacity = 0.4 + 0.08 * Math.sin(time * 2.6 + item.phase);
    }
    for (const [id, group] of [...this.itemGroups]) {
      if (seen.has(id)) continue;
      group.parent?.remove(group);
      group.traverse((o) => o.geometry?.dispose());
      this.itemGroups.delete(id);
    }
  }

  _syncTasks(game, time) {
    if (!this.world) return;
    const seen = new Set();
    for (const task of game.tasks ?? []) {
      // The ladder is a permanent result: before assembly it is a pile of
      // parts, after assembly the finished ladder stays in the lobby.
      const keepDoneLadder = task.type === 'ladder' && task.done;
      if (task.done && !keepDoneLadder) continue;
      seen.add(task.id);
      const assembled = Boolean(task.done);
      let group = this.taskGroups.get(task.id);
      const needsRebuild = group && task.type === 'ladder'
        && Boolean(group.userData.assembled) !== assembled;
      if (!group || needsRebuild) {
        if (group) {
          group.parent?.remove(group);
          group.traverse((o) => o.geometry?.dispose());
        }
        group = buildTaskModel(task.type, assembled);
        group.userData.assembled = assembled;
        this.world.add(group);
        this.taskGroups.set(task.id, group);
      }
      const taskInfo = TASK_INFO[task.type] ?? {};
      const wallMounted = taskInfo.mount === 'wall';
      if (wallMounted) {
        // Mounted on the wall face at eye / chest height, front facing the room.
        group.position.set(task.x, taskInfo.mountY ?? 0.5, task.z);
        group.rotation.y = Math.atan2(-(task.wallX ?? 0), -(task.wallZ ?? -1));
      } else {
        group.position.set(task.x, 0, task.z);
        // Floor devices turn toward the player so their front stays readable.
        group.rotation.y = Math.atan2(game.view.x - task.x, game.view.z - task.z);
      }
      const glow = group.userData.glow;
      if (glow) {
        glow.visible = !assembled;
        glow.material.opacity = 0.46 + 0.12 * Math.sin(time * 2.4 + task.x);
      }
    }
    for (const [id, group] of [...this.taskGroups]) {
      if (seen.has(id)) continue;
      group.parent?.remove(group);
      group.traverse((o) => o.geometry?.dispose());
      this.taskGroups.delete(id);
    }
  }

  _syncPortals(game, time) {
    if (!this.world) return;
    const seen = new Set();
    for (const [index, portal] of (game.map?.portals ?? []).entries()) {
      seen.add(portal.id);
      let group = this.portalGroups.get(portal.id);
      if (!group) {
        group = buildPortalModel(portal.kind);
        group.position.set(portal.x, 0, portal.z);
        group.rotation.y = portal.yaw;
        group.userData.phase = index * 1.37 + portal.x * 0.04;
        this.world.add(group);
        this.portalGroups.set(portal.id, group);
      }
      const data = group.userData;
      const pulse = 0.5 + 0.5 * Math.sin(time * (portal.kind === 'loop' ? 7.5 : 2.8) + data.phase);
      if (data.surface) {
        data.surface.material.opacity = 0.68 + pulse * 0.24;
        data.surface.scale.x = 1 + Math.sin(time * 2.2 + data.phase) * 0.018;
        if (portal.kind === 'loop' || portal.kind === 'mirror') {
          data.surface.position.x = Math.sin(time * 17 + data.phase) * 0.025;
        }
      }
      if (data.glowSprite) data.glowSprite.material.opacity = 0.24 + pulse * 0.18;
    }
    for (const [id, group] of [...this.portalGroups]) {
      if (seen.has(id)) continue;
      group.parent?.remove(group);
      group.traverse((obj) => {
        obj.geometry?.dispose();
        obj.material?.dispose?.();
      });
      this.portalGroups.delete(id);
    }
  }

  _syncMonsters(game, time) {
    if (!this.world) return;
    const seen = new Set();
    let hordeCount = 0;
    let hordeX = 0;
    let hordeY = 0;
    let hordeZ = 0;
    let hordeChasing = false;
    for (const [id, monster] of game.monsterMeshes) {
      if (monster.horde) {
        // The Level ! pack is drawn as one all-entity picture below; never
        // create individual models for these monsters.
        if (!monster.hidden) {
          hordeCount += 1;
          hordeX += monster.target.x;
          hordeY += monster.target.y ?? 0;
          hordeZ += monster.target.z;
          if (monster.mode === 'chase') hordeChasing = true;
        }
        continue;
      }
      seen.add(id);
      let group = this.monsterGroups.get(id);
      if (!group) {
        group = buildMonsterModel(monster.type);
        this.world.add(group);
        this.monsterGroups.set(id, group);
      }
      if (monster.hidden) {
        group.visible = false;
        continue;
      }
      group.visible = true;
      const target = monster.target;
      const mode = monster.mode ?? 'patrol';
      const chasing = mode === 'chase';
      group.position.set(target.x, target.y ?? 0, target.z);
      // Monsters are the uncanny things in the dream: let them face the camera
      // directly (a 2D-billboard-style stare in full 3D), so their eyes and
      // grins are never accidentally shown from the back.
      // v1.22 · LEVEL 188 windows are fixed to the wall and keep the yaw
      // chosen by mapgen so they face into their room.
      group.rotation.y =
        monster.type === 'window'
          ? target.yaw ?? 0
          : Math.atan2(game.view.x - target.x, game.view.z - target.z);
      animateMonster(group, monster.type, time, monster.phase, chasing, monster.lit || monster.stunned, mode);
    }
    for (const [id, group] of [...this.monsterGroups]) {
      if (seen.has(id)) continue;
      group.parent?.remove(group);
      group.traverse((o) => o.geometry?.dispose());
      this.monsterGroups.delete(id);
    }
    if (hordeCount > 0) {
      if (!this.hordeGroup) {
        this.hordeGroup = buildHordeBillboardModel();
        this.hordeGroup.name = 'level-bang-horde';
        this.world.add(this.hordeGroup);
      }
      const group = this.hordeGroup;
      const x = hordeX / hordeCount;
      const y = hordeY / hordeCount;
      const z = hordeZ / hordeCount;
      group.userData.baseY = y;
      group.position.set(x, y, z);
      // v1.21: the Level ! horde is a corridor runner, NOT a camera-facing
      // billboard. Facing the camera made the whole pack swivel around like a
      // cardboard cutout whenever the player looked back. Keep it locked to
      // the corridor's escape direction (the run is a single straight +X
      // corridor; escapeSpawn.yaw = π/2) so the pack always runs "forward"
      // down the hall and only its position/roll changes.
      group.rotation.y = game.map?.escapeSpawn?.yaw ?? Math.PI / 2;
      animateHordeBillboard(group, time, 0.7, hordeChasing);
    } else if (this.hordeGroup) {
      this.hordeGroup.parent?.remove(this.hordeGroup);
      this.hordeGroup.traverse((o) => o.geometry?.dispose());
      this.hordeGroup = null;
    }
  }

  _syncPhantoms(game, time) {
    if (!this.world) return;
    const phantoms = game.phantoms;
    const seen = new Set();
    if (phantoms?.size) {
      for (const [id, phantom] of phantoms) {
        seen.add(id);
        let sprite = this.phantomSprites.get(id);
        if (!sprite) {
          const texture = getPhantomSpriteTexture(phantom.type);
          const material = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            opacity: 0.55,
            depthWrite: false,
            color: 0xd9c9ff,
            toneMapped: false,
          });
          sprite = new THREE.Sprite(material);
          this.world.add(sprite);
          this.phantomSprites.set(id, sprite);
        }
        const height = PHANTOM_HEIGHTS[phantom.type] ?? 2.25;
        const texture = sprite.material.map;
        const width = height * (texture.image.width / texture.image.height);
        const fade = Math.min(1, phantom.life * 3.2);
        const flicker = Math.sin(time * 21 + phantom.phase);
        sprite.scale.set(width, height, 1);
        sprite.position.set(phantom.x, height * 0.5 + Math.sin(time * 4.2 + phantom.phase) * 0.07, phantom.z);
        sprite.material.opacity = (game.self.sanity <= 0.01 ? 0.74 : 0.52) * fade * (0.58 + 0.42 * Math.abs(flicker));
        sprite.visible = flicker > -0.86;
      }
    }
    for (const [id, sprite] of [...this.phantomSprites]) {
      if (seen.has(id)) continue;
      sprite.parent?.remove(sprite);
      sprite.material?.dispose();
      this.phantomSprites.delete(id);
    }
  }

  _syncPlayers(game, time) {
    if (!this.world) return;
    const seen = new Set();
    for (const [id, remote] of game.remoteMeshes) {
      seen.add(id);
      const target = remote.target;
      let group = this.playerGroups.get(id);
      if (!group) {
        group = buildPlayerModel(target.color);
        this.world.add(group);
        this.playerGroups.set(id, group);
      }
      if (!target.alive) {
        group.visible = false;
        continue;
      }
      group.visible = true;
      group.position.set(target.x, 0, target.z);
      group.rotation.y = target.yaw || 0;
      const moving = target.moving ? 1 : 0;
      const sprint = target.sprinting ? 1.35 : 1;
      const swing = Math.sin(time * 10.5 * sprint + target.x * 0.7) * 0.55 * moving;
      group.userData.legLeft.rotation.x = swing;
      group.userData.legRight.rotation.x = -swing;
      group.userData.armLeft.rotation.x = -swing * 0.8;
      group.userData.armRight.rotation.x = swing * 0.8;
      group.position.y = (target.y ?? 0) + Math.abs(Math.sin(time * 10.5 * sprint + target.x)) * 0.035 * moving;
      group.userData.lamp.visible = Boolean(target.flash);
    }
    for (const [id, group] of [...this.playerGroups]) {
      if (seen.has(id)) continue;
      group.parent?.remove(group);
      group.traverse((o) => o.geometry?.dispose());
      this.playerGroups.delete(id);
    }
  }

  // ---------------------------------------------------------------------------
  // v1.26 developer collision visualisation
  // ---------------------------------------------------------------------------
  setDebugCollisions(enabled) {
    this.debugCollisions = Boolean(enabled);
    if (this.debugGroup) this.debugGroup.visible = this.debugCollisions;
    if (this.debugCollisions) this.debugLastBuiltAt = 0;
  }

  _debugMaterial(color, opacity = 0.82) {
    const key = `${color}:${opacity}`;
    if (!this.debugMaterials.has(key)) {
      this.debugMaterials.set(key, new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthTest: false,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }));
    }
    return this.debugMaterials.get(key);
  }

  _debugLabelMaterial(text, color) {
    const key = `${color}:${text}`;
    if (this.debugLabelMaterials.has(key)) return this.debugLabelMaterials.get(key);
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = 'rgba(5, 10, 12, 0.82)';
    ctx.fillRect(4, 22, 504, 84);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 22, 504, 84);
    ctx.font = 'bold 42px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(String(text).slice(0, 22), 256, 66, 476);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.debugLabelMaterials.set(key, material);
    return material;
  }

  _clearDebugGroup() {
    if (!this.debugGroup) return;
    for (const child of [...this.debugGroup.children]) {
      this.debugGroup.remove(child);
      child.geometry?.dispose?.();
    }
  }

  _syncDebugCollisions(game, time) {
    if (!this.world || !game.map) return;
    if (!this.debugGroup) {
      this.debugGroup = new THREE.Group();
      this.debugGroup.name = 'debug-collision-boxes';
      this.debugGroup.renderOrder = 1000;
      this.scene.add(this.debugGroup);
    }
    if (!this.debugCollisions) {
      this.debugGroup.visible = false;
      return;
    }
    const now = performance.now();
    const map = game.map;
    const pcell = worldToCell(game.local.x, game.local.z, map.size);
    const cellKey = `${game.level}:${map.seed}:${pcell.x}:${pcell.z}`;
    if (this.debugGroup.visible && cellKey === this.debugCellKey && now - this.debugLastBuiltAt < 260) return;
    this.debugLastBuiltAt = now;
    this.debugCellKey = cellKey;
    this.debugGroup.visible = true;
    this._clearDebugGroup();

    const wallLines = [];
    const portalLines = [];
    const selfLines = [];
    const remoteLines = [];
    const monsterLines = [];
    const obstacleLines = [];
    const labels = [];
    const pushEdge = (arr, ax, ay, az, bx, by, bz) => {
      arr.push(ax, ay, az, bx, by, bz);
    };
    const pushBox = (arr, cx, cy, cz, w, h, d) => {
      const x0 = cx - w / 2;
      const x1 = cx + w / 2;
      const y0 = cy - h / 2;
      const y1 = cy + h / 2;
      const z0 = cz - d / 2;
      const z1 = cz + d / 2;
      const corners = [
        [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
        [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1],
      ];
      for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) {
        pushEdge(arr, ...corners[a], ...corners[b]);
      }
    };
    const pushCylinder = (arr, cx, cz, radius, height, baseY = 0.04, segments = 20) => {
      const top = baseY + height;
      for (let i = 0; i < segments; i += 1) {
        const a0 = (i / segments) * TAU;
        const a1 = ((i + 1) / segments) * TAU;
        const x0 = cx + Math.cos(a0) * radius;
        const z0 = cz + Math.sin(a0) * radius;
        const x1 = cx + Math.cos(a1) * radius;
        const z1 = cz + Math.sin(a1) * radius;
        pushEdge(arr, x0, baseY, z0, x1, baseY, z1);
        pushEdge(arr, x0, top, z0, x1, top, z1);
        if (i % 4 === 0) pushEdge(arr, x0, baseY, z0, x0, top, z0);
      }
    };
    const addLabel = (text, color, x, y, z) => {
      const sprite = new THREE.Sprite(this._debugLabelMaterial(text, color));
      sprite.name = `debug-label:${text}`;
      sprite.position.set(x, y, z);
      sprite.scale.set(2.5, 0.625, 1);
      sprite.renderOrder = 1001;
      labels.push(sprite);
    };

    // Nearby solid wall cells.
    const wallHeight = this.wallHeight || WALL_HEIGHT;
    const range = 8;
    for (let cz = Math.max(0, pcell.z - range); cz <= Math.min(map.size - 1, pcell.z + range); cz += 1) {
      for (let cx = Math.max(0, pcell.x - range); cx <= Math.min(map.size - 1, pcell.x + range); cx += 1) {
        if (map.grid[cz]?.[cx] === 0) continue;
        const pos = cellToWorld(cx, cz, map.size);
        pushBox(wallLines, pos.x, wallHeight / 2, pos.z, CELL, wallHeight, CELL);
      }
    }
    for (const obstacle of game.escapeObstacles ?? []) {
      pushBox(obstacleLines, obstacle.x, 0.95, obstacle.z, obstacle.w, 1.9, obstacle.d);
    }
    for (const portal of map.portals ?? []) {
      const center = portalCenter(portal);
      if (portal.trigger) {
        pushBox(
          portalLines,
          center.x,
          1.14,
          center.z,
          portal.trigger.x1 - portal.trigger.x0,
          2.2,
          portal.trigger.z1 - portal.trigger.z0,
        );
      } else {
        pushCylinder(portalLines, center.x, center.z, portal.radius, 2.2);
      }
      addLabel(portal.id, '#ffd24a', center.x, 2.45, center.z);
    }
    pushCylinder(selfLines, game.local.x, game.local.z, PLAYER.RADIUS, 1.8);
    addLabel('YOU', '#7dff98', game.local.x, 2.1, game.local.z);
    for (const remote of game.remoteMeshes?.values?.() ?? []) {
      if (!remote.target?.alive) continue;
      pushCylinder(remoteLines, remote.target.x, remote.target.z, PLAYER.RADIUS, 1.8);
      addLabel(remote.target.name || 'PLAYER', '#b4ff7e', remote.target.x, 2.1, remote.target.z);
    }
    const monsterRadius = {
      clump: 0.95, party_host: 0.72, bacteria: 0.62, hound: 0.5, window: 0.38,
      kitty: 0.28, deathmoth: 0.55, wretch: 0.62, scratcher: 0.55, spider: 1.05,
    };
    for (const monster of game.monsterMeshes?.values?.() ?? []) {
      if (!monster.target || monster.hidden) continue;
      const radius = monsterRadius[monster.type] ?? 0.55;
      const height = monster.type === 'window' ? 2.4 : monster.type === 'kitty' ? 0.8 : 1.9;
      pushCylinder(monsterLines, monster.target.x, monster.target.z, radius, height);
      addLabel(String(monster.type), '#ff6957', monster.target.x, height + 0.35, monster.target.z);
    }

    const addLines = (coords, color, opacity = 0.82) => {
      if (!coords.length) return;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
      const lines = new THREE.LineSegments(geometry, this._debugMaterial(color, opacity));
      lines.frustumCulled = false;
      lines.renderOrder = 1000;
      this.debugGroup.add(lines);
    };
    addLines(wallLines, 0x48d7ff, 0.46);
    addLines(obstacleLines, 0xffab4d, 0.9);
    addLines(portalLines, 0xffd24a, 0.95);
    addLines(selfLines, 0x7dff98, 0.95);
    addLines(remoteLines, 0xb4ff7e, 0.95);
    addLines(monsterLines, 0xff6957, 0.95);
    for (const sprite of labels) this.debugGroup.add(sprite);
    void time;
  }

  _syncParticles(game, time) {
    for (const sprite of this.particlePool) sprite.visible = false;
    const particles = game.particles || [];
    const visible = Math.min(particles.length, this.particlePool.length);
    for (let i = 0; i < visible; i += 1) {
      const particle = particles[i];
      const sprite = this.particlePool[i];
      const ratio = Math.max(0, particle.life / particle.maxLife);
      sprite.visible = true;
      sprite.position.set(particle.x, particle.y, particle.z);
      sprite.material.color.set(particle.color || '#ffe3a0');
      sprite.material.opacity = Math.min(1, ratio * 1.3);
      const scale = (particle.size || 0.22) * (1.3 + (1 - ratio) * 0.8);
      sprite.scale.set(scale, scale, 1);
    }
    void time;
  }

  // -------------------------------------------------------------------------
  // Lights, camera, animation
  // -------------------------------------------------------------------------

  _updateLights(game) {
    const look = this.look;
    const sources = this.litCells || [];
    if (sources.length) {
      const px = game.local.x;
      const pz = game.local.z;
      const nearest = sources
        .map((source) => ({ source, d: Math.hypot(source.x * CELL - (this.map.size * CELL) / 2 - px, source.z * CELL - (this.map.size * CELL) / 2 - pz) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, this.profile.lights);
      for (let i = 0; i < this.lights.length; i += 1) {
        const light = this.lights[i];
        const item = nearest[i];
        if (!item || i >= this.profile.lights) {
          light.visible = false;
          continue;
        }
        const s = item.source;
        light.visible = true;
        light.position.set((s.x + 0.5 - this.map.size / 2) * CELL, this.wallHeight - 0.35, (s.z + 0.5 - this.map.size / 2) * CELL);
        light.color.setHex(look.lightColor);
        let power = s.power ?? 1;
        if (s.phase !== null && s.phase !== undefined) {
          power *= 0.8 + 0.2 * Math.sin(game.time * 11 + s.phase);
          if (Math.sin(game.time * 2.3 + s.phase * 0.6) > 0.9) power *= 0.45;
        }
        light.intensity = (look.lightIntensity ?? 20) * power;
        light.distance = 20;
        light.decay = 2;
      }
    } else {
      for (const light of this.lights) light.visible = false;
    }
    for (const light of this.lights) {
      if (light.visible) {
        light.position.y = this.wallHeight - 0.35;
      }
    }
    const v = game.view;
    this.flashLight.visible = Boolean(v && v.flash);
    this.flashLight.intensity = v && v.flash ? (look.flashIntensity ?? 35) : 0;
    void this.flashTarget;
  }

  _updateArm(game, time) {
    const arm = this.armGroup;
    if (!arm) return;
    const playing = game.mode === 'playing';
    const alive = game.self?.alive && !game.dead;
    const show = playing && alive;
    arm.visible = show;
    if (!show) return;
    const local = game.local;
    const bob = local.moveBlend || 0;
    const swing = Math.max(0, Math.min(1, local.swing || 0));
    const bx = Math.sin(local.bobPhase || 0) * 0.022 * bob;
    const by = Math.abs(Math.cos(local.bobPhase || 0)) * 0.03 * bob;
    arm.position.set(
      this.armBase.x + bx - swing * 0.07,
      this.armBase.y + by - swing * 0.19,
      this.armBase.z + swing * 0.11,
    );
    arm.rotation.set(-0.08 - swing * 0.35, -0.42 + Math.sin(time * 1.3) * 0.008, 0.2 + Math.sin(local.bobPhase || 0) * 0.025 * bob);
    const flashOn = Boolean(game.view?.flash);
    this.torchLens.material.color.setHex(flashOn ? 0xfff6c8 : 0x7e826e);
    // Arm materials use Lambert shading; the emissive lens stays visibly warm.
    if (this.armGroup.userData.lensBase !== undefined) {
      void this.armGroup.userData.lensBase;
    }
  }

  _updateSky(time) {
    if (!this.skyGroup.visible) return;
    for (const cloud of this.clouds) {
      const baseX = cloud.userData.baseX;
      const offset = Math.sin(time * 0.03 * cloud.userData.drift) * 4.5 + time * cloud.userData.drift * 0.3;
      const x = baseX + ((offset + 110) % 220) - 110;
      cloud.position.x = x;
      if (cloud.userData.puff) cloud.userData.puff.position.x = x + cloud.scale.x * 0.28;
    }
    for (let i = 0; i < this.rings.length; i += 1) {
      this.rings[i].rotation.z = this.rings[i].rotation.z + 0.0003 * (i + 1);
      this.rings[i].rotation.y += 0.0005 * (i % 2 ? 1 : -1);
    }
    if (this.waterMaterial) {
      this.waterMaterial.map.offset.x = time * 0.012;
      this.waterMaterial.map.offset.y = time * 0.008;
      this.waterMaterial.opacity = 0.5 + Math.sin(time * 1.6) * 0.04;
    }
    for (const ring of this.poolFloats) {
      ring.position.y = ring.userData.baseY + Math.sin(time * 1.6 + ring.userData.phase) * 0.035;
      ring.rotation.z = Math.sin(time * 0.7 + ring.userData.phase) * 0.08;
    }
  }

  render(game) {
    if (!game.map || !game.view) return;
    this.game = game;
    if (!this.world || this.levelKey !== `${game.level}:${game.map.seed}:${game.levelInfo.theme}`) {
      this._buildWorld(game);
      this.resize(this.width, this.height);
    }
    const v = game.view;
    const time = game.time;
    const dt = Math.min(0.1, Math.max(0, time - (this._sideDoorLastTime ?? time)));
    this._sideDoorLastTime = time;
    this.camera.position.set(v.x, v.eye, v.z);
    this.camera.rotation.set(
      (v.pitch || 0) + Math.sin(time * 1.3) * 0.002 * (v.fear || 0),
      v.yaw + Math.PI,
      Math.sin(time * 53) * 0.011 * (v.shake || 0) + Math.sin(time * 1.7) * 0.012 * (v.fear || 0),
    );
    if (this.camera.fov !== (this.look.fov ?? 76)) {
      this.camera.fov = this.look.fov ?? 76;
      this.camera.updateProjectionMatrix();
    }
    const look = this.look;
    this.hemi.color.setHex(look.hemiSky);
    this.hemi.groundColor.setHex(look.hemiGround);
    // v1.21: while a hunter is actively on the player the ambient light
    // stutters and the fog tightens — the room itself feels the pursuit.
    const hunt = Math.max(0, Math.min(1, Number(game.huntLevel) || 0));
    const huntFlicker = hunt > 0.02 ? Math.sin(time * 31) * 0.035 * hunt + Math.sin(time * 17.3) * 0.02 * hunt : 0;
    this.hemi.intensity = look.hemiIntensity * (1 - 0.18 * hunt) + huntFlicker;
    if (this.scene.fog && Number.isFinite(look.fogDensity)) {
      this.scene.fog.density = look.fogDensity * (1 + 0.34 * hunt) + (hunt > 0.02 ? Math.sin(time * 27) * 0.03 * hunt : 0);
    }

    this._updateLights(game);
    this._updateArm(game, time);
    this._updateSky(time);
    this._syncDoor(game, time);
    this._syncSideDoors(game, dt);
    this._syncItems(game, time);
    this._syncTasks(game, time);
    this._syncBalanceRope(game);
    // v1.24: portal/seam gates are intentionally invisible (no models, no
    // glow, no portal surface) so crossings read as ordinary corners.
    this._syncMonsters(game, time);
    this._syncPhantoms(game, time);
    this._syncPlayers(game, time);
    this._syncParticles(game, time);
    this._syncDebugCollisions(game, time);
    this._animateCathedral(time);

    this.renderer.render(this.scene, this.camera);
  }

  project(x, y, z) {
    const vector = new THREE.Vector3(x, y, z).project(this.camera);
    return {
      x: (vector.x * 0.5 + 0.5) * this.width,
      y: (-vector.y * 0.5 + 0.5) * this.height,
      front: vector.z > -1 && vector.z < 1,
    };
  }
}

function addWorldBox(world, w, h, d, material, x, y, z, shadow = false) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  world.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------------------
// Models (all built from boxes/cylinders, Minecraft-like)
// ---------------------------------------------------------------------------

function finishModel(group, height) {
  group.userData.height = height;
  return group;
}

function buildTreeModel() {
  const g = new THREE.Group();
  addBox(g, 0.55, 2.25, 0.55, 0x6a4a2d, 0, 1.125, 0);
  addBox(g, 0.68, 0.22, 0.68, 0x795535, 0, 2.28, 0);
  addBox(g, 2.3, 0.95, 2.3, 0x3f7c32, 0, 2.8, 0);
  addBox(g, 1.8, 0.8, 1.8, 0x4f903a, -0.25, 3.55, 0.15);
  addBox(g, 1.2, 0.6, 1.2, 0x67a84b, 0.2, 4.2, -0.1);
  addBox(g, 1.0, 0.7, 1.0, 0x35712b, 1.0, 2.8, 0.45);
  addBox(g, 0.9, 0.65, 0.9, 0x5b9d43, -1.05, 2.75, -0.3);
  addBox(g, 0.8, 0.55, 0.8, 0x488a37, 0.2, 2.55, -1.05);
  return finishModel(g, 4.5);
}

function buildHaybaleModel() {
  const g = new THREE.Group();
  addBox(g, 1.45, 0.78, 1.05, 0xd7b854, 0, 0.39, 0);
  addBox(g, 1.48, 0.08, 1.08, 0x9d7e30, 0, 0.17, 0);
  addBox(g, 1.48, 0.08, 1.08, 0x9d7e30, 0, 0.62, 0);
  addBox(g, 0.06, 0.79, 1.09, 0x7e6127, -0.35, 0.39, 0);
  addBox(g, 0.06, 0.79, 1.09, 0x7e6127, 0.35, 0.39, 0);
  return finishModel(g, 0.8);
}

function buildPortalGridModel() {
  const g = new THREE.Group();
  addBox(g, 4.08, 2.92, 0.12, 0x17110c, 0, 1.46, 0);
  addBox(g, 4.16, 0.16, 0.26, 0x9c7038, 0, 2.84, 0.08);
  addBox(g, 4.16, 0.16, 0.26, 0x6f4b26, 0, 0.1, 0.08);
  addBox(g, 0.16, 2.9, 0.26, 0x9c7038, -2.0, 1.46, 0.08);
  addBox(g, 0.16, 2.9, 0.26, 0x6f4b26, 2.0, 1.46, 0.08);
  const cols = 4;
  const rows = 3;
  const paneW = 3.64 / cols;
  const paneH = 2.52 / rows;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = -1.82 + (col + 0.5) * paneW;
      const y = 0.22 + (row + 0.5) * paneH;
      const wrong = col === 2 && row === 1;
      const color = wrong ? 0xa92b43 : (col + row) % 2 ? 0x183d4c : 0x111e2a;
      addBox(g, paneW - 0.12, paneH - 0.12, 0.055, color, x, y, 0.09, true);
      if (!wrong) {
        addBox(g, 0.18, 0.32, 0.03, 0x8ee0e2, x - 0.12, y + 0.12, 0.125, true);
        addBox(g, 0.34, 0.07, 0.03, 0xe3c06b, x + 0.1, y - 0.2, 0.125, true);
      } else {
        addBox(g, 0.08, 0.62, 0.03, 0xf1b3bb, x, y, 0.125, true);
        addBox(g, 0.46, 0.08, 0.03, 0xf1b3bb, x, y, 0.125, true);
      }
    }
  }
  return finishModel(g, 2.95);
}

function buildPortalPlaneModel() {
  const g = new THREE.Group();
  addBox(g, 1.62, 2.42, 0.13, 0x2b2435, 0, 1.22, 0);
  addBox(g, 1.86, 0.15, 0.25, 0xc4bed1, 0, 2.38, 0.06);
  addBox(g, 1.86, 0.15, 0.25, 0x696274, 0, 0.08, 0.06);
  addBox(g, 0.14, 2.36, 0.25, 0xc4bed1, -0.86, 1.22, 0.06);
  addBox(g, 0.14, 2.36, 0.25, 0x696274, 0.86, 1.22, 0.06);
  addBox(g, 1.38, 2.12, 0.06, 0x2b1248, 0, 1.22, 0.1, true);
  for (let i = 0; i < 5; i += 1) {
    addBox(g, 1.28 - i * 0.11, 0.07, 0.035, i % 2 ? 0x76b7d0 : 0x7b4cb6, 0, 0.36 + i * 0.43, 0.145, true);
  }
  addBox(g, 0.16, 1.82, 0.04, 0xb5eef0, 0, 1.22, 0.15, true);
  return finishModel(g, 2.45);
}

function buildCrateModel() {
  const g = new THREE.Group();
  addBox(g, 0.95, 0.95, 0.95, 0x8b6338, 0, 0.475, 0);
  addBox(g, 1.0, 0.09, 0.14, 0x5f4325, 0, 0.89, 0.445);
  addBox(g, 1.0, 0.09, 0.14, 0x5f4325, 0, 0.06, 0.445);
  addBox(g, 0.14, 0.9, 1.0, 0x5f4325, -0.44, 0.47, 0);
  addBox(g, 0.14, 0.9, 1.0, 0x5f4325, 0.44, 0.47, 0);
  addBox(g, 0.13, 0.13, 0.13, 0xb18a54, 0, 0.5, 0.45);
  return finishModel(g, 0.98);
}

function buildBarrelModel() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 10), getMat(0x7d5140));
  b.position.y = 0.5;
  g.add(b);
  for (const y of [0.2, 0.5, 0.8]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.035, 5, 10), getMat(0x403832));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    g.add(ring);
  }
  addBox(g, 0.12, 0.12, 0.12, 0x2e2823, 0.15, 0.95, 0.05);
  return finishModel(g, 1.02);
}

function buildBoxesModel() {
  const g = new THREE.Group();
  addBox(g, 1.15, 0.62, 0.9, 0xa98556, 0, 0.31, 0);
  addBox(g, 1.2, 0.06, 0.94, 0x7a5a38, 0, 0.6, 0);
  addBox(g, 0.42, 0.65, 0.93, 0xd2b787, -0.1, 0.32, 0);
  addBox(g, 0.72, 0.55, 0.7, 0xb08d5f, 0.12, 0.9, 0.02);
  addBox(g, 0.34, 0.57, 0.73, 0xd6bc8e, 0.14, 0.91, 0.02);
  return finishModel(g, 1.2);
}

function buildWetFloorModel() {
  const g = new THREE.Group();
  addBox(g, 0.7, 0.06, 0.55, 0xe4bd48, 0, 0.54, 0);
  const a = addBox(g, 0.7, 0.78, 0.08, 0xe9c44f, 0, 0.43, 0.16);
  a.rotation.x = -0.12;
  const b = addBox(g, 0.7, 0.78, 0.08, 0xd8b142, 0, 0.43, -0.16);
  b.rotation.x = 0.12;
  addBox(g, 0.09, 0.28, 0.035, 0x27231a, 0.02, 0.57, 0.215);
  addBox(g, 0.1, 0.09, 0.04, 0x27231a, 0.02, 0.39, 0.225);
  return finishModel(g, 0.85);
}

function buildBinModel() {
  const g = new THREE.Group();
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.31, 0.82, 10), getMat(0x6c7872));
  bin.position.y = 0.41;
  g.add(bin);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.1, 10), getMat(0x89968f));
  lid.position.y = 0.87;
  g.add(lid);
  addBox(g, 0.2, 0.09, 0.08, 0x3c4743, 0, 0.97, 0);
  return finishModel(g, 0.98);
}

function buildShelfModel() {
  const g = new THREE.Group();
  for (const x of [-0.55, 0.55]) addBox(g, 0.09, 2.0, 0.55, 0x4d5a55, x, 1.0, 0);
  for (const y of [0.16, 0.82, 1.5, 1.96]) addBox(g, 1.24, 0.08, 0.6, 0x7b8b84, 0, y, 0);
  addBox(g, 0.48, 0.45, 0.47, 0x8a6338, -0.28, 1.16, 0);
  addBox(g, 0.34, 0.5, 0.47, 0x456878, 0.28, 1.18, 0);
  addBox(g, 0.54, 0.42, 0.47, 0xb18a54, -0.25, 0.52, 0);
  addBox(g, 0.35, 0.55, 0.47, 0x985443, 0.28, 0.57, 0);
  return finishModel(g, 2.05);
}

function buildFloatModel() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.23, 7, 14), getMat(0xf0a0b7));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.23;
  g.add(ring);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.235, 7, 14, Math.PI * 0.7), getBasic(0xfff4e8));
  stripe.rotation.x = Math.PI / 2;
  stripe.rotation.z = 0.6;
  stripe.position.y = 0.235;
  g.add(stripe);
  return finishModel(g, 0.3);
}

function buildBucketModel() {
  const g = new THREE.Group();
  addBox(g, 0.7, 0.6, 0.7, 0xc8a23b, 0, 0.3, 0);
  addBox(g, 0.74, 0.08, 0.74, 0xe7d071, 0, 0.62, 0);
  addBox(g, 0.5, 0.25, 0.54, 0x66706b, 0, 0.77, 0);
  addBox(g, 0.07, 0.35, 0.07, 0x8e7124, 0.33, 0.85, -0.2);
  return finishModel(g, 0.95);
}

function buildLifebuoyModel() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.16, 7, 14), getMat(0xe4773b));
  ring.position.y = 1.05;
  g.add(ring);
  addBox(g, 0.13, 1.15, 0.13, 0xbfc7bd, 0, 0.58, 0);
  addBox(g, 0.8, 0.08, 0.45, 0x828d85, 0, 0.08, 0);
  return finishModel(g, 1.6);
}

function buildDrumModel() {
  const g = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.15, 12), getMat(0x876039));
  drum.rotation.z = Math.PI / 2;
  drum.position.y = 0.6;
  g.add(drum);
  for (const x of [-0.48, 0, 0.48]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.59, 0.045, 5, 12), getMat(0x563c25));
    band.rotation.y = Math.PI / 2;
    band.position.set(x, 0.6, 0);
    g.add(band);
  }
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.0, 10), getMat(0x23282a));
  cable.rotation.z = Math.PI / 2;
  cable.position.y = 0.6;
  g.add(cable);
  addBox(g, 0.22, 0.14, 1.0, 0x5f452b, 0, 0.08, 0);
  return finishModel(g, 1.2);
}

function buildToolboxModel() {
  const g = new THREE.Group();
  addBox(g, 1.0, 0.46, 0.52, 0xc85343, 0, 0.3, 0);
  addBox(g, 1.04, 0.07, 0.56, 0x8d372e, 0, 0.55, 0);
  addBox(g, 0.48, 0.08, 0.1, 0x7d877f, -0.06, 0.64, 0);
  addBox(g, 0.08, 0.16, 0.1, 0x7d877f, -0.28, 0.6, 0);
  addBox(g, 0.08, 0.16, 0.1, 0x7d877f, 0.16, 0.6, 0);
  addBox(g, 0.14, 0.13, 0.54, 0xc5cfc4, 0, 0.32, 0);
  return finishModel(g, 0.7);
}

function buildGeneratorModel() {
  const g = new THREE.Group();
  addBox(g, 1.5, 0.88, 0.95, 0x3f5349, 0, 0.6, 0);
  addBox(g, 1.6, 0.16, 1.05, 0x2b3a34, 0, 0.12, 0);
  addBox(g, 0.7, 0.22, 0.5, 0x75877e, -0.25, 1.13, 0);
  addBox(g, 0.26, 0.46, 0.26, 0x626f67, 0.53, 1.2, -0.22);
  addBox(g, 0.7, 0.4, 0.05, 0xe6b445, -0.22, 0.6, 0.5);
  addBox(g, 0.1, 0.1, 0.06, 0xff5e42, -0.42, 0.7, 0.54);
  for (let i = 0; i < 4; i += 1) addBox(g, 0.4, 0.06, 0.04, 0x1c2320, -0.36, 0.36 + i * 0.1, 0.51);
  for (let i = 0; i < 4; i += 1) addBox(g, 0.05, 0.36, 0.04, 0x1c2320, 0.1 + i * 0.085, 0.58, 0.51);
  return finishModel(g, 1.5);
}

// ------------------------------------------------ late-wing theme landmarks ---
// v1.12 identity props: a car park, a greenhouse, an airport gate, a cinema
// foyer and a hospital ward each get their own silhouettes, not warehouse crates.
function buildParkedCarModel() {
  return buildColoredCarModel(0x527c86, 0x36545c);
}

function buildColoredCarModel(bodyColor, lowerColor) {
  const g = new THREE.Group();
  addBox(g, 2.16, 0.5, 0.96, bodyColor, 0, 0.58, 0);
  addBox(g, 2.0, 0.12, 0.9, lowerColor, 0, 0.3, 0);
  addBox(g, 1.18, 0.49, 0.86, bodyColor, -0.1, 1.02, 0);
  addBox(g, 1.1, 0.35, 0.84, 0x17262e, -0.1, 1.04, 0);
  addBox(g, 0.05, 0.3, 0.7, 0x273b43, 1.06, 1.04, 0);
  addBox(g, 0.05, 0.3, 0.7, 0x273b43, -1.27, 1.03, 0);
  for (const sx of [-0.66, 0.66]) for (const sz of [-0.53, 0.53]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.16, 10), getMat(0x141617));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(sx, 0.31, sz);
    g.add(wheel);
    addBox(g, 0.16, 0.16, 0.18, 0x7d8a8a, sx, 0.31, sz);
  }
  for (const sz of [-0.3, 0.3]) {
    addBox(g, 0.06, 0.14, 0.2, 0xffdf9c, 1.08, 0.62, sz, true);
    addBox(g, 0.06, 0.11, 0.2, 0xe55940, -1.08, 0.62, sz, true);
  }
  addBox(g, 0.1, 0.12, 0.98, 0xb6c3bc, 1.07, 0.35, 0);
  addBox(g, 0.1, 0.12, 0.98, 0x9fada6, -1.07, 0.35, 0);
  addBox(g, 0.3, 0.035, 0.12, 0xe5c15c, -0.1, 1.28, 0);
  return finishModel(g, 1.4);
}

function buildCarRedModel() { return buildColoredCarModel(0xb84b3e, 0x6e2b24); }
function buildCarBlueModel() { return buildColoredCarModel(0x3f7fae, 0x244b6e); }
function buildCarGreenModel() { return buildColoredCarModel(0x47875a, 0x285238); }
function buildCarYellowModel() { return buildColoredCarModel(0xcfa947, 0x80652a); }

function buildTrafficConeModel() {
  const g = new THREE.Group();
  addBox(g, 0.56, 0.06, 0.56, 0x333734, 0, 0.03, 0);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.2, 0.62, 8), getMat(0xd86b2d));
  cone.position.y = 0.37;
  g.add(cone);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.145, 0.1, 8), getMat(0xf3e6c8));
  band.position.y = 0.42;
  g.add(band);
  addBox(g, 0.3, 0.06, 0.3, 0xe0893c, 0, 0.08, 0);
  return finishModel(g, 0.7);
}

function buildTireStackModel() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i += 1) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.115, 6, 13), getMat(i % 2 ? 0x1e2222 : 0x272b2b));
    tire.rotation.x = Math.PI / 2;
    tire.rotation.z = i * 0.6;
    tire.position.set(i % 2 ? 0.045 : -0.03, 0.13 + i * 0.19, i % 2 ? -0.025 : 0.02);
    g.add(tire);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.045, 10), getMat(0x75817e));
  hub.position.y = 0.84;
  g.add(hub);
  addBox(g, 0.12, 0.045, 0.3, 0x3b4646, 0, 0.86, 0);
  addBox(g, 0.3, 0.045, 0.12, 0x3b4646, 0, 0.86, 0);
  return finishModel(g, 0.95);
}

function buildBarrierModel() {
  const g = new THREE.Group();
  addBox(g, 1.68, 0.3, 0.11, 0xf3ead2, 0, 0.88, 0);
  for (const x of [-0.58, 0, 0.58]) addBox(g, 0.3, 0.25, 0.13, 0xe27f32, x, 0.88, 0.01);
  for (const sx of [-0.64, 0.64]) {
    addBox(g, 0.09, 0.9, 0.09, 0xb8c0b4, sx, 0.45, 0);
    addBox(g, 0.72, 0.08, 0.42, 0x343b37, sx, 0.05, 0);
  }
  addBox(g, 1.54, 0.06, 0.06, 0xe27f32, 0, 0.4, 0.05);
  return finishModel(g, 1.05);
}

function buildPlanterBedModel() {
  const g = new THREE.Group();
  addBox(g, 2.25, 0.44, 0.84, 0x6e5139, 0, 0.24, 0);
  addBox(g, 2.3, 0.08, 0.9, 0x9a7450, 0, 0.48, 0);
  addBox(g, 2.08, 0.08, 0.7, 0x3e3327, 0, 0.52, 0);
  for (let i = 0; i < 7; i += 1) {
    const x = -0.9 + i * 0.3;
    addBox(g, 0.045, 0.34 + (i % 3) * 0.08, 0.045, 0x4e8a4d, x, 0.73, i % 2 ? 0.14 : -0.12);
    addBox(g, 0.2, 0.13, 0.18, i % 3 === 0 ? 0x76ae64 : 0x4f8e58, x + 0.07, 0.8, i % 2 ? 0.14 : -0.12);
    addBox(g, 0.1, 0.11, 0.1, [0xff9bc0, 0xffd166, 0xa995ff][i % 3], x - 0.02, 0.96 + (i % 3) * 0.04, i % 2 ? 0.13 : -0.13);
  }
  return finishModel(g, 1.15);
}

function buildFlowerCartModel() {
  const g = new THREE.Group();
  addBox(g, 1.45, 0.12, 0.75, 0x705539, 0, 0.74, 0);
  addBox(g, 1.38, 0.13, 0.7, 0x936b44, 0, 0.84, 0);
  for (const sx of [-0.58, 0.58]) for (const sz of [-0.27, 0.27]) addBox(g, 0.09, 0.7, 0.09, 0x4e4033, sx, 0.36, sz);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 6, 12), getMat(0x3c352d));
  wheel.position.set(0.2, 0.3, 0.42);
  g.add(wheel);
  for (let i = 0; i < 4; i += 1) {
    const x = -0.5 + i * 0.32;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.2, 7), getMat(i % 2 ? 0xb5674b : 0x8e9ca0));
    pot.position.set(x, 0.99, i % 2 ? 0.1 : -0.12);
    g.add(pot);
    addBox(g, 0.035, 0.28, 0.035, 0x4f8948, x, 1.22, i % 2 ? 0.1 : -0.12);
    addBox(g, 0.19, 0.13, 0.16, [0xff8eb5, 0xffdc66, 0xb3a0ff, 0xffa25f][i], x, 1.37, i % 2 ? 0.1 : -0.12);
  }
  return finishModel(g, 1.55);
}

function buildWateringCanModel() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.42, 10), getMat(0x4f8a88));
  body.position.y = 0.24;
  g.add(body);
  const spout = addBox(g, 0.5, 0.07, 0.07, 0x68aaa2, 0.34, 0.34, 0);
  spout.rotation.z = 0.55;
  addBox(g, 0.14, 0.11, 0.14, 0xc4d9c7, 0.56, 0.44, 0);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.035, 5, 10, Math.PI * 1.3), getMat(0x396b6e));
  handle.rotation.z = -0.55;
  handle.position.set(-0.22, 0.38, 0);
  g.add(handle);
  return finishModel(g, 0.58);
}

function buildTopiaryModel() {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.42, 8), getMat(0xb0714a));
  pot.position.y = 0.21;
  g.add(pot);
  addBox(g, 0.12, 1.1, 0.12, 0x604a32, 0, 0.9, 0);
  addBox(g, 0.82, 0.56, 0.82, 0x3f7d50, 0, 1.38, 0);
  addBox(g, 0.62, 0.52, 0.62, 0x4c9160, 0.03, 1.88, -0.02);
  addBox(g, 0.4, 0.4, 0.4, 0x70ac78, -0.02, 2.3, 0.01);
  addBox(g, 0.65, 0.1, 0.65, 0x8a6a46, 0, 0.44, 0);
  return finishModel(g, 2.5);
}

function buildGateSeatsModel() {
  const g = new THREE.Group();
  addBox(g, 2.0, 0.11, 0.12, 0x849497, 0, 0.3, 0);
  for (const x of [-0.78, 0.78]) addBox(g, 0.08, 0.3, 0.55, 0x66777b, x, 0.16, 0);
  for (let i = 0; i < 4; i += 1) {
    const x = -0.75 + i * 0.5;
    addBox(g, 0.41, 0.085, 0.47, 0x376d8f, x, 0.48, 0.04);
    addBox(g, 0.41, 0.055, 0.45, 0x2b5875, x, 0.535, 0.04);
    const back = addBox(g, 0.41, 0.55, 0.085, 0x3f7a9d, x, 0.82, -0.24);
    back.rotation.x = -0.13;
    addBox(g, 0.43, 0.055, 0.46, 0x8d9c9c, x, 0.58, -0.14);
    if (i < 3) addBox(g, 0.045, 0.065, 0.43, 0x9dacaa, x + 0.25, 0.7, 0.02);
  }
  return finishModel(g, 1.18);
}

// v1.46 — real furniture for the Terror Hotel guest rooms. The old hotel
// corridor only had wall-texture doors; these models give every enterable
// room an actual bed, wardrobe, bedside lamp and armchair.
function buildHotelBedModel() {
  const g = new THREE.Group();
  addBox(g, 2.08, 0.16, 1.42, 0x2b1b12, 0, 0.24, 0);
  addBox(g, 0.14, 0.92, 1.42, 0x3d2718, -1.0, 0.64, 0);
  addBox(g, 0.1, 0.42, 1.4, 0x2b1b12, 1.0, 0.44, 0);
  addBox(g, 1.92, 0.26, 1.3, 0xd8cdb7, 0, 0.46, 0);
  addBox(g, 1.86, 0.08, 1.25, 0xf0eadb, 0, 0.62, 0);
  addBox(g, 0.62, 0.14, 0.9, 0xf4efe3, -0.62, 0.72, 0);
  addBox(g, 1.18, 0.12, 1.26, 0x6b2d2d, 0.37, 0.69, 0);
  addBox(g, 1.18, 0.05, 1.28, 0x873b38, 0.37, 0.77, 0);
  for (const z of [-0.58, 0.58]) addBox(g, 0.1, 1.02, 0.12, 0x4c301d, -1.0, 0.64, z);
  return finishModel(g, 1.12);
}

function buildHotelWardrobeModel() {
  const g = new THREE.Group();
  addBox(g, 1.26, 2.22, 0.62, 0x2a1b13, 0, 1.11, 0);
  addBox(g, 1.16, 0.12, 0.68, 0x503421, 0, 2.18, 0);
  addBox(g, 1.1, 1.88, 0.06, 0x472c1c, 0, 1.12, 0.33);
  addBox(g, 0.04, 1.78, 0.08, 0x1b110c, 0, 1.12, 0.36);
  addBox(g, 0.05, 0.18, 0.09, 0xd9b25e, -0.11, 1.12, 0.39);
  addBox(g, 0.05, 0.18, 0.09, 0xd9b25e, 0.11, 1.12, 0.39);
  addBox(g, 1.16, 0.16, 0.56, 0x1f140e, 0, 0.08, 0);
  return finishModel(g, 2.25);
}

function buildBedsideLampModel() {
  const g = new THREE.Group();
  addBox(g, 0.64, 0.08, 0.56, 0x4a2f1e, 0, 0.56, 0);
  for (const x of [-0.25, 0.25]) for (const z of [-0.2, 0.2]) {
    addBox(g, 0.06, 0.56, 0.06, 0x2e1d13, x, 0.28, z);
  }
  addBox(g, 0.5, 0.07, 0.42, 0x2a1b12, 0, 0.3, 0);
  addBox(g, 0.05, 0.38, 0.05, 0x8c6a37, 0, 0.78, 0);
  addBox(g, 0.42, 0.3, 0.42, 0xf0d191, 0, 0.98, 0, true);
  addBox(g, 0.5, 0.06, 0.5, 0x4b2e20, 0, 1.15, 0);
  return finishModel(g, 1.2);
}

function buildHotelArmchairModel() {
  const g = new THREE.Group();
  addBox(g, 0.9, 0.16, 0.82, 0x4a2e20, 0, 0.52, 0);
  addBox(g, 0.72, 0.16, 0.7, 0x6e4430, 0, 0.64, 0.02);
  addBox(g, 0.9, 0.86, 0.16, 0x40271b, 0, 0.94, -0.36);
  addBox(g, 0.18, 0.52, 0.82, 0x3a2419, -0.4, 0.67, 0);
  addBox(g, 0.18, 0.52, 0.82, 0x3a2419, 0.4, 0.67, 0);
  for (const x of [-0.35, 0.35]) for (const z of [-0.33, 0.33]) {
    addBox(g, 0.08, 0.44, 0.08, 0x26170f, x, 0.22, z);
  }
  return finishModel(g, 1.38);
}

// v1.48 — grand hotel lobby furniture from the Bilibili P6 reference.
function buildHotelSofaModel() {
  const g = new THREE.Group();
  addBox(g, 2.35, 0.24, 0.95, 0x2f1a12, 0, 0.22, 0);
  addBox(g, 2.2, 0.26, 0.82, 0x6b2f2a, 0, 0.47, 0.03);
  addBox(g, 2.35, 0.72, 0.22, 0x4a211b, 0, 0.86, -0.37);
  addBox(g, 0.26, 0.6, 0.95, 0x3a1f16, -1.06, 0.58, 0.02);
  addBox(g, 0.26, 0.6, 0.95, 0x3a1f16, 1.06, 0.58, 0.02);
  for (const x of [-0.6, 0, 0.6]) addBox(g, 0.5, 0.14, 0.7, 0x7b352f, x, 0.65, 0.06);
  for (const x of [-0.95, 0.95]) for (const z of [-0.35, 0.35]) {
    addBox(g, 0.12, 0.2, 0.12, 0x1c100c, x, 0.1, z);
  }
  return finishModel(g, 1.2);
}

function buildHotelBarModel() {
  const g = new THREE.Group();
  addBox(g, 3.5, 1.02, 0.82, 0x4b2b1b, 0, 0.54, 0);
  addBox(g, 3.75, 0.12, 0.98, 0x7c5433, 0, 1.12, 0);
  addBox(g, 3.3, 0.08, 0.07, 0x2c190f, 0, 0.36, 0.42);
  addBox(g, 3.3, 0.08, 0.07, 0x2c190f, 0, 0.78, 0.42);
  for (const x of [-1.15, 1.15]) addBox(g, 0.22, 1.1, 0.86, 0x2a1710, x, 0.55, 0);
  for (const x of [-0.95, -0.55, 0.05]) {
    addBox(g, 0.16, 0.46, 0.16, 0x2d6a3c, x, 1.42, 0.1, true);
    addBox(g, 0.09, 0.1, 0.09, 0xc4a14e, x, 1.7, 0.1, true);
  }
  return finishModel(g, 1.75);
}

// v1.51 — P8 boiler-room props (pipes, red tank, valve wheel, thermometer,
// green exit lamp). They are fixed visual landmarks, not yet interactive.
function buildBoilerPipeModel() {
  const g = new THREE.Group();
  const pipeMat = 0x735746;
  addBox(g, 1.55, 0.3, 0.3, pipeMat, 0, 0.6, 0);
  addBox(g, 0.16, 0.44, 0.44, 0x4b382d, -0.68, 0.6, 0);
  addBox(g, 0.16, 0.44, 0.44, 0x4b382d, 0.68, 0.6, 0);
  addBox(g, 0.3, 0.62, 0.3, pipeMat, 0.55, 0.32, 0);
  addBox(g, 0.38, 0.1, 0.38, 0x352820, 0.55, 0.05, 0);
  return finishModel(g, 0.82);
}

function buildBoilerTankModel() {
  const g = new THREE.Group();
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.85, 14), getMat(0x8f2f2a));
  tank.position.y = 0.925;
  g.add(tank);
  addBox(g, 1.04, 0.12, 1.04, 0x3a201c, 0, 0.08, 0);
  addBox(g, 1.04, 0.1, 1.04, 0x4a2621, 0, 0.95, 0);
  addBox(g, 0.2, 0.16, 0.2, 0xb06c55, 0, 1.9, 0);
  addBox(g, 0.14, 0.55, 0.14, 0x5b4033, 0.42, 2.15, 0);
  return finishModel(g, 2.45);
}

function buildValveWheelModel() {
  const g = new THREE.Group();
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.075, 6, 14), getMat(0xb62f28));
  wheel.position.set(0, 1.15, 0.18);
  g.add(wheel);
  addBox(g, 0.09, 0.78, 0.09, 0x8a2722, 0, 1.15, 0.18);
  addBox(g, 0.78, 0.09, 0.09, 0x8a2722, 0, 1.15, 0.18);
  addBox(g, 0.14, 0.14, 0.24, 0x4d4038, 0, 1.15, 0.04);
  addBox(g, 0.14, 1.15, 0.14, 0x5a4a3f, 0, 0.58, 0);
  addBox(g, 0.42, 0.1, 0.42, 0x322a25, 0, 0.05, 0);
  return finishModel(g, 1.6);
}

function buildGaugeModel() {
  const g = new THREE.Group();
  addBox(g, 0.12, 1.0, 0.12, 0x5b5046, 0, 0.5, 0);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 20), getMat(0xd9d7ca));
  face.rotation.x = Math.PI / 2;
  face.position.set(0, 1.08, 0.08);
  g.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 6, 18), getMat(0x3c342e));
  rim.position.set(0, 1.08, 0.13);
  g.add(rim);
  const needle = addBox(g, 0.035, 0.24, 0.02, 0xb12e2a, 0.04, 1.17, 0.14);
  needle.rotation.z = -0.5;
  return finishModel(g, 1.2);
}

function buildExitLampModel() {
  const g = new THREE.Group();
  addBox(g, 0.42, 0.14, 0.28, 0x1c1f1c, 0, 0.42, 0);
  addBox(g, 0.36, 0.26, 0.2, 0x1f7a4c, 0, 0.33, 0.02);
  addBox(g, 0.28, 0.18, 0.22, 0x6dffb0, 0, 0.33, 0.05, true);
  addBox(g, 0.08, 0.24, 0.08, 0x2a2a26, 0, 0.2, 0);
  return finishModel(g, 0.7);
}

function buildSteamVentModel() {
  const g = new THREE.Group();
  addBox(g, 1.15, 0.1, 1.15, 0x2c3236, 0, 0.06, 0);
  for (let i = 0; i < 4; i += 1) {
    addBox(g, 0.15, 0.055, 0.86, 0x5a6268, -0.34 + i * 0.23, 0.125, 0);
  }
  addBox(g, 0.22, 0.1, 0.5, 0x8a3a2a, 0, 0.17, 0);
  addBox(g, 0.8, 0.06, 0.16, 0xb9c2c6, 0, 0.2, 0);
  return finishModel(g, 0.4);
}

function buildFlightBoardModel() {
  const g = new THREE.Group();
  for (const x of [-0.64, 0.64]) addBox(g, 0.09, 2.15, 0.09, 0x64757c, x, 1.08, 0);
  addBox(g, 1.7, 1.15, 0.15, 0x263038, 0, 1.54, 0);
  addBox(g, 1.56, 1.0, 0.05, 0x0c1622, 0, 1.54, 0.095, true);
  addBox(g, 1.35, 0.07, 0.04, 0xf1bc54, -0.02, 1.92, 0.13, true);
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      addBox(g, 0.29, 0.052, 0.03, [(col === 0 ? 0x7bd8e8 : 0xe6ede2), (col === 1 ? 0xf2e8c7 : 0xf5cc71), 0xd5ded3][row % 3], -0.42 + col * 0.42, 1.78 - row * 0.135, 0.13, true);
    }
  }
  addBox(g, 1.65, 0.1, 0.36, 0x36454c, 0, 0.93, 0);
  addBox(g, 1.36, 0.06, 0.27, 0x6d858a, 0, 0.99, 0);
  return finishModel(g, 2.18);
}

function buildLuggageCartModel() {
  const g = new THREE.Group();
  addBox(g, 1.08, 0.09, 0.62, 0x74888c, 0, 0.3, 0);
  for (const sx of [-0.49, 0.49]) for (const sz of [-0.27, 0.27]) addBox(g, 0.05, 0.75, 0.05, 0x9dadaa, sx, 0.66, sz);
  for (const sx of [-0.49, 0.49]) addBox(g, 0.06, 0.06, 0.62, 0x7b8d8e, sx, 1.04, 0);
  addBox(g, 0.08, 0.08, 0.08, 0x95a5a2, -0.49, 1.11, 0);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.68, 6), getMat(0x56686b));
  handle.rotation.x = Math.PI / 2;
  handle.position.set(-0.49, 1.12, -0.02);
  g.add(handle);
  addBox(g, 0.56, 0.36, 0.4, 0x8d5b46, 0.17, 0.56, 0.02);
  addBox(g, 0.27, 0.09, 0.42, 0xc2936c, 0.17, 0.77, 0.02);
  addBox(g, 0.36, 0.28, 0.46, 0x426678, -0.25, 0.95, 0);
  addBox(g, 0.38, 0.25, 0.43, 0x587e8d, -0.25, 1.21, 0);
  for (const sx of [-0.42, 0.42]) for (const sz of [-0.28, 0.28]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.035, 5, 9), getMat(0x292f2e));
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(sx, 0.13, sz);
    g.add(wheel);
  }
  return finishModel(g, 1.3);
}

function buildStanchionModel() {
  const g = new THREE.Group();
  for (const sx of [-0.72, 0.72]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.055, 10), getMat(0x3d4344));
    base.position.set(sx, 0.03, 0);
    g.add(base);
    addBox(g, 0.055, 0.94, 0.055, 0x667576, sx, 0.5, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.11, 8), getMat(0xc7ccba));
    cap.position.set(sx, 1.03, 0);
    g.add(cap);
  }
  addBox(g, 1.3, 0.075, 0.022, 0x2a5777, 0, 0.82, 0.02);
  addBox(g, 0.16, 0.1, 0.06, 0xd5c382, -0.72, 0.82, 0.03);
  return finishModel(g, 1.1);
}

function buildCinemaSeatsModel() {
  const g = new THREE.Group();
  addBox(g, 2.05, 0.18, 0.72, 0x3a2423, 0, 0.14, 0);
  for (let i = 0; i < 3; i += 1) {
    const x = -0.64 + i * 0.64;
    addBox(g, 0.53, 0.17, 0.54, 0x762e3c, x, 0.48, 0.03);
    addBox(g, 0.52, 0.13, 0.48, 0x963b47, x, 0.61, 0.05);
    const back = addBox(g, 0.55, 0.66, 0.18, 0x6f2b39, x, 0.92, -0.22);
    back.rotation.x = -0.16;
    addBox(g, 0.52, 0.5, 0.035, 0x8b3442, x, 0.94, -0.318);
    addBox(g, 0.55, 0.08, 0.23, 0xc4a15f, x, 1.26, -0.26);
    if (i < 2) addBox(g, 0.07, 0.1, 0.5, 0xb6904e, x + 0.32, 0.68, 0.03);
  }
  addBox(g, 2.02, 0.08, 0.12, 0x8d6a43, 0, 0.25, -0.4);
  return finishModel(g, 1.35);
}

function buildFilmReelCartModel() {
  const g = new THREE.Group();
  addBox(g, 1.3, 0.72, 0.74, 0x4c3a35, 0, 0.48, 0);
  addBox(g, 1.36, 0.08, 0.78, 0x806044, 0, 0.87, 0);
  for (const sx of [-0.5, 0.5]) for (const sz of [-0.28, 0.28]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8), getMat(0x201b1a));
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx, 0.13, sz);
    g.add(wheel);
  }
  for (const [x, y, r] of [[-0.32, 1.36, 0.32], [0.31, 1.27, 0.27]]) {
    const reel = new THREE.Mesh(new THREE.TorusGeometry(r, 0.055, 5, 14), getMat(0xb3955e));
    reel.position.set(x, y, 0.16);
    g.add(reel);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.05, 10), getMat(0x252727));
    core.rotation.x = Math.PI / 2;
    core.position.set(x, y, 0.15);
    g.add(core);
    addBox(g, r * 1.55, 0.05, 0.08, 0x7b6643, x, y, 0.16);
  }
  addBox(g, 0.57, 0.11, 0.32, 0xbf6841, 0.02, 1.24, -0.17);
  addBox(g, 0.32, 0.25, 0.32, 0x2a3031, 0.37, 1.02, 0.04);
  addBox(g, 0.17, 0.17, 0.05, 0xffe0a0, 0.37, 1.04, 0.21, true);
  addBox(g, 0.07, 0.16, 0.1, 0x6d5440, -0.42, 0.92, 0.25);
  return finishModel(g, 1.7);
}

function buildPopcornCartModel() {
  const g = new THREE.Group();
  addBox(g, 1.14, 0.66, 0.76, 0x913937, 0, 0.68, 0);
  addBox(g, 1.2, 0.09, 0.8, 0xdfd0ae, 0, 0.35, 0);
  for (let i = 0; i < 6; i += 1) addBox(g, 0.15, 0.58, 0.03, i % 2 ? 0xe9d8b5 : 0xc95349, -0.46 + i * 0.184, 0.71, 0.395);
  addBox(g, 0.95, 0.05, 0.6, 0xe1c68c, 0, 1.03, 0);
  addBox(g, 0.86, 0.48, 0.56, 0x562a29, 0, 1.3, 0);
  addBox(g, 0.78, 0.4, 0.05, 0xd7cda3, 0, 1.3, 0.305);
  for (let i = 0; i < 13; i += 1) addBox(g, 0.12, 0.12, 0.09, i % 3 === 0 ? 0xffe6a0 : 0xf0c65a, -0.3 + (i % 5) * 0.15, 1.19 + Math.floor(i / 5) * 0.09, 0.33);
  addBox(g, 1.35, 0.08, 0.86, 0xdb4f4b, 0, 1.73, 0);
  addBox(g, 1.3, 0.19, 0.82, 0xe9dbc1, 0, 1.84, 0);
  for (let i = 0; i < 5; i += 1) addBox(g, 0.2, 0.2, 0.84, 0xc94546, -0.52 + i * 0.26, 1.84, 0);
  addBox(g, 0.06, 0.62, 0.06, 0x7f673d, 0.52, 1.24, -0.32);
  for (const sx of [-0.45, 0.45]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.1, 10), getMat(0x302826));
    wheel.rotation.z = Math.PI / 2;
    wheel.rotation.x = 0.4;
    wheel.position.set(sx, 0.26, -0.08);
    g.add(wheel);
  }
  return finishModel(g, 1.96);
}

function buildPosterStandModel() {
  const g = new THREE.Group();
  for (const sx of [-0.5, 0.5]) addBox(g, 0.1, 1.67, 0.1, 0x7e603d, sx, 0.86, -0.2);
  addBox(g, 0.8, 0.09, 0.8, 0x4b3a33, 0, 0.07, -0.24);
  addBox(g, 1.16, 1.45, 0.14, 0x2c1e23, 0, 1.2, -0.17);
  addBox(g, 1.24, 0.09, 0.18, 0xc69d5b, 0, 1.91, -0.16);
  addBox(g, 1.24, 0.09, 0.18, 0xc69d5b, 0, 0.5, -0.16);
  for (const sx of [-0.58, 0.58]) addBox(g, 0.08, 1.42, 0.18, 0xc69d5b, sx, 1.2, -0.16);
  addBox(g, 1.1, 0.62, 0.04, 0x273e60, 0, 1.4, -0.07);
  addBox(g, 0.48, 0.18, 0.04, 0xf3d077, 0.04, 1.58, -0.04);
  addBox(g, 0.9, 0.05, 0.04, 0xe3d9b6, 0, 1.01, -0.04);
  addBox(g, 0.68, 0.055, 0.04, 0xb5d2db, -0.04, 0.9, -0.04);
  return finishModel(g, 2.0);
}

function buildHospitalBedModel() {
  const g = new THREE.Group();
  addBox(g, 2.05, 0.16, 0.96, 0xdfe7dd, 0, 0.63, 0);
  addBox(g, 2.08, 0.055, 0.99, 0x86a8a0, 0, 0.54, 0);
  addBox(g, 2.0, 0.08, 0.9, 0xa2d4c4, 0, 0.74, 0);
  addBox(g, 0.62, 0.11, 0.72, 0xf0f3e6, -0.64, 0.86, 0);
  addBox(g, 0.74, 0.06, 0.88, 0x7ab9ab, 0.57, 0.81, 0);
  for (const sx of [-0.9, 0.9]) {
    addBox(g, 0.08, 0.9, 0.08, 0x7d9694, sx, 0.55, 0.42);
    addBox(g, 0.08, 0.9, 0.08, 0x7d9694, sx, 0.55, -0.42);
    addBox(g, 0.08, 0.08, 0.92, 0x9eb0a9, sx, 1.0, 0);
  }
  addBox(g, 0.07, 0.52, 0.96, 0xb9c8c0, 0, 0.42, 0);
  for (const sz of [-0.51, 0.51]) {
    addBox(g, 1.36, 0.05, 0.055, 0x9bb0aa, -0.15, 0.98, sz);
    for (const sx of [-0.65, -0.15, 0.35]) addBox(g, 0.05, 0.26, 0.055, 0x9bb0aa, sx, 0.9, sz);
  }
  for (const sx of [-0.82, 0.82]) for (const sz of [-0.36, 0.36]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.035, 5, 9), getMat(0x303837));
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(sx, 0.17, sz);
    g.add(wheel);
  }
  return finishModel(g, 1.25);
}

function buildIvStandModel() {
  const g = new THREE.Group();
  for (const [dx, dz, rot] of [[1, 0, 0], [0, 1, Math.PI / 2], [-1, 0, 0], [0, -1, Math.PI / 2]]) {
    addBox(g, 0.48, 0.055, 0.07, 0x7d918d, dx * 0.2, 0.065, dz * 0.2).rotation.y = rot;
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.75, 6), getMat(0xb4c3bd));
  pole.position.y = 1.0;
  g.add(pole);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 5, 10, Math.PI), getMat(0x9fb1aa));
  hook.position.set(0.22, 1.88, 0);
  hook.rotation.z = 0.05;
  g.add(hook);
  addBox(g, 0.28, 0.055, 0.04, 0x9fb1aa, 0.12, 1.89, 0);
  addBox(g, 0.26, 0.4, 0.12, 0xbce4d8, 0.34, 1.61, 0);
  addBox(g, 0.15, 0.12, 0.135, 0xe4f5eb, 0.34, 1.62, 0);
  addBox(g, 0.025, 0.6, 0.025, 0xe1f0e3, 0.36, 1.08, 0.02);
  addBox(g, 0.13, 0.2, 0.1, 0xbce4d8, 0.4, 1.86, 0);
  return finishModel(g, 2.0);
}

function buildCurtainScreenModel() {
  const g = new THREE.Group();
  for (const [x, rot] of [[-0.74, -0.45], [0, 0], [0.74, 0.45]]) {
    const panel = new THREE.Group();
    addBox(panel, 0.78, 0.06, 0.07, 0x9cb0a8, 0, 1.84, 0);
    addBox(panel, 0.78, 0.06, 0.07, 0x9cb0a8, 0, 0.35, 0);
    for (const sx of [-0.36, 0.36]) addBox(panel, 0.045, 1.5, 0.055, 0x7b938c, sx, 1.08, 0);
    for (let i = 0; i < 7; i += 1) addBox(panel, 0.1, 1.35, 0.05, i % 2 ? 0x8ab9b3 : 0x9fc9bf, -0.3 + i * 0.102, 1.08, 0.025);
    panel.position.set(x, 0, 0);
    panel.rotation.y = rot;
    g.add(panel);
  }
  return finishModel(g, 1.95);
}

function buildMedicineCartModel() {
  const g = new THREE.Group();
  addBox(g, 0.9, 0.82, 0.55, 0x8eaba3, 0, 0.61, 0);
  addBox(g, 0.94, 0.075, 0.59, 0xd4e0d6, 0, 1.05, 0);
  addBox(g, 0.94, 0.07, 0.59, 0x637b77, 0, 0.22, 0);
  for (let i = 0; i < 3; i += 1) {
    addBox(g, 0.76, 0.19, 0.05, 0xa9c1b7, 0, 0.4 + i * 0.23, 0.29);
    addBox(g, 0.2, 0.04, 0.05, 0x405450, 0, 0.45 + i * 0.23, 0.33);
  }
  for (const sx of [-0.34, 0.34]) for (const sz of [-0.19, 0.19]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.065, 8), getMat(0x2b3230));
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx, 0.1, sz);
    g.add(wheel);
  }
  addBox(g, 0.16, 0.22, 0.16, 0xe1ded0, -0.28, 1.2, 0);
  addBox(g, 0.14, 0.18, 0.14, 0xd46a5c, 0.02, 1.18, 0.04);
  addBox(g, 0.2, 0.13, 0.15, 0x7ba8c3, 0.28, 1.15, -0.04);
  addBox(g, 0.13, 0.16, 0.13, 0x8ecfa8, -0.1, 1.17, -0.1);
  return finishModel(g, 1.33);
}

function finishTaskDevice(g, glowColor, glowScale, glowY, height) {
  g.userData.glow = addSprite(g, glowColor, glowScale, 0.4);
  g.userData.glow.position.set(0, glowY, 0.25);
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return finishModel(g, height);
}

function buildTaskModel(type, done = false) {
  const g = new THREE.Group();
  // v1.12: each late-wing puzzle has its own physical device rather than a
  // renamed breaker / lamp / terminal / arcade silhouette.
  if (type === 'elevator') {
    addBox(g, 0.94, 1.02, 0.22, 0x2d3133, 0, 1.2, 0);
    addBox(g, 1.0, 0.08, 0.25, 0x7d8582, 0, 1.75, 0);
    addBox(g, 0.74, 0.14, 0.05, 0x0e1718, 0, 1.55, 0.15, true);
    const colors = [0xb84b3e, 0x3f7fae, 0x47875a, 0xcfa947];
    colors.forEach((color, index) => addBox(g, 0.2, 0.2, 0.07, color, -0.27 + index * 0.18, 1.3, 0.17, true));
    for (const sx of [-0.3, 0.3]) addBox(g, 0.18, 0.18, 0.07, sx < 0 ? 0xd9c78e : 0x6c7575, sx, 0.98, 0.17, true);
    addBox(g, 0.06, 0.08, 0.06, 0xffd66b, 0, 2.0, 0.16, true);
    return finishTaskDevice(g, 0xf0b35b, 1.5, 2.05, 2.1);
  }
  if (type === 'keyturn') {
    // v1.72 — the Level 1 white key door: a brass key in a lock plate.
    addBox(g, 0.34, 0.5, 0.08, 0x514b3f, 0, 0, 0.02);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 6, 14), getMat(0xc4a24a));
    ring.position.set(0, 0.12, 0.11);
    g.add(ring);
    addBox(g, 0.065, 0.3, 0.05, 0x9b8444, 0, -0.1, 0.11);
    addBox(g, 0.15, 0.06, 0.05, 0x9b8444, 0.1, -0.29, 0.11);
    addBox(g, 0.09, 0.11, 0.038, 0x17130c, 0, 0.12, 0.14, true);
    return finishTaskDevice(g, 0xffd66b, 0.9, 0.42, 0.78);
  }
  if (type === 'huboverride') {
    // v1.74 — green gate-override paddle in the Hub tunnel.
    addBox(g, 0.38, 0.48, 0.09, 0x27352b, 0, 0, 0.02);
    addBox(g, 0.28, 0.28, 0.04, 0x4b7b52, 0, 0.02, 0.09, true);
    addBox(g, 0.07, 0.32, 0.07, 0xc4ffd0, 0, -0.02, 0.12);
    addBox(g, 0.16, 0.07, 0.07, 0x8fe6a1, 0.1, 0.14, 0.12, true);
    addBox(g, 0.2, 0.06, 0.06, 0x0e160f, 0, -0.29, 0.1);
    return finishTaskDevice(g, 0x7de28f, 0.9, 0.24, 0.62);
  }
  if (type === 'ladder') {
    if (!done) {
      // v1.64 — before the four parts are assembled this is only a loose
      // pile of rails/rungs, not a finished ladder.
      addBox(g, 1.2, 0.08, 0.16, 0x9a6c39, 0.05, 0.08, -0.22);
      addBox(g, 1.05, 0.08, 0.16, 0x9a6c39, -0.15, 0.18, -0.02);
      for (let i = 0; i < 4; i += 1) {
        addBox(g, 0.78, 0.07, 0.12, 0xc99755, -0.25 + i * 0.17, 0.26 + i * 0.025, 0.16 + i * 0.07);
      }
      addBox(g, 0.88, 0.1, 0.35, 0x5c3e20, 0.05, 0.08, 0.26);
      return finishTaskDevice(g, 0xffcf7a, 1.0, 0.7, 0.9);
    }
    for (const sx of [-0.34, 0.34]) {
      addBox(g, 0.09, 2.55, 0.09, 0x9a6c39, sx, 1.36, 0);
      addBox(g, 0.11, 0.1, 0.12, 0x5c3e20, sx, 2.62, 0);
    }
    for (let i = 0; i < 7; i += 1) addBox(g, 0.77, 0.07, 0.08, 0xc99755, 0, 0.28 + i * 0.36, 0);
    addBox(g, 0.92, 0.09, 0.2, 0x5c3e20, 0, 0.08, 0.04);
    return finishTaskDevice(g, 0xffcf7a, 1.3, 2.35, 2.7);
  }
  if (type === 'pitfalls') {
    addBox(g, 1.5, 0.1, 0.46, 0x4a4237, 0, 0.33, 0);
    addBox(g, 1.16, 0.08, 0.29, 0x9c8657, 0, 0.42, 0);
    for (const sx of [-0.58, 0.58]) addBox(g, 0.2, 0.1, 0.47, sx < 0 ? 0xd6aa46 : 0x4b98bb, sx, 0.36, 0);
    for (const sx of [-0.58, 0.58]) for (const sz of [-0.17, 0.17]) addBox(g, 0.08, 0.5, 0.08, 0x394148, sx, 0.2, sz);
    addBox(g, 0.08, 0.62, 0.08, 0x8fd3ff, 0, 0.66, 0, true);
    return finishTaskDevice(g, 0x8fd3ff, 1.4, 1.0, 1.15);
  }
  if (type === 'tvwall') {
    addBox(g, 1.82, 1.42, 0.34, 0x2b2a28, 0, 1.48, 0);
    addBox(g, 1.94, 0.12, 0.42, 0x141413, 0, 2.23, 0);
    addBox(g, 0.08, 1.55, 0.36, 0x111211, -0.82, 0.95, 0);
    addBox(g, 0.08, 1.55, 0.36, 0x111211, 0.82, 0.95, 0);
    addBox(g, 1.4, 0.18, 0.62, 0x3a2e26, 0, 0.5, 0.08);
    for (const sx of [-0.44, 0.44]) {
      for (const sy of [1.72, 1.12]) {
        addBox(g, 0.74, 0.5, 0.16, 0x77705f, sx, sy, 0.25);
        addBox(g, 0.62, 0.38, 0.045, 0x101b1e, sx, sy + 0.01, 0.345, true);
        addBox(g, 0.48, 0.045, 0.03, 0xa8ecdf, sx - 0.02, sy + 0.09, 0.375, true);
        addBox(g, 0.24, 0.035, 0.03, 0x7fd6ca, sx - 0.14, sy - 0.08, 0.375, true);
        addBox(g, 0.07, 0.07, 0.035, 0xe1bb62, sx + 0.26, sy - 0.14, 0.375, true);
      }
    }
    return finishTaskDevice(g, 0xf3d58a, 2.8, 1.75, 2.05);
  }
  if (type === 'ampbox') {
    addBox(g, 0.9, 0.82, 0.22, 0x344143, 0, 0.93, 0);
    addBox(g, 0.96, 0.07, 0.27, 0x1a2222, 0, 1.36, 0);
    addBox(g, 0.84, 0.05, 0.25, 0xddb76b, 0, 0.5, 0);
    addBox(g, 0.31, 0.2, 0.055, 0x0b1415, -0.2, 1.24, 0.135);
    addBox(g, 0.23, 0.1, 0.035, 0x75e1b6, -0.2, 1.24, 0.17, true);
    addBox(g, 0.08, 0.24, 0.04, 0xd25f43, 0.3, 1.2, 0.14);
    addBox(g, 0.17, 0.07, 0.055, 0xf3d27a, 0.3, 1.35, 0.14, true);
    for (let i = 0; i < 5; i += 1) {
      addBox(g, 0.09, 0.17, 0.07, 0xb8b29c, -0.28 + i * 0.14, 0.94, 0.14);
      addBox(g, 0.09, 0.035, 0.08, 0x566866, -0.28 + i * 0.14, 1.035, 0.14);
      addBox(g, 0.09, 0.035, 0.08, 0x80513c, -0.28 + i * 0.14, 0.845, 0.14);
    }
    addBox(g, 0.65, 0.07, 0.045, 0x1b2524, 0, 0.72, 0.14);
    for (let i = 0; i < 4; i += 1) addBox(g, 0.035, 0.11, 0.05, i % 2 ? 0xf0bd5d : 0x75d9ba, -0.22 + i * 0.14, 0.72, 0.17, true);
    return finishTaskDevice(g, 0xffb36b, 2.35, 1.08, 1.55);
  }
  if (type === 'seedbed') {
    addBox(g, 1.2, 0.08, 0.8, 0x263a31, 0, 0.11, 0);
    for (const sx of [-0.5, 0.5]) for (const sz of [-0.29, 0.29]) addBox(g, 0.075, 0.66, 0.075, 0x4a6355, sx, 0.42, sz);
    const tray = new THREE.Group();
    addBox(tray, 1.26, 0.1, 0.82, 0x5c806b, 0, 0, 0);
    addBox(tray, 1.1, 0.045, 0.68, 0x192b25, 0, 0.065, 0);
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        const wet = (row + col * 3) % 4 !== 0;
        addBox(tray, 0.16, 0.05, 0.1, wet ? 0x68c49d : 0x314d40, -0.375 + col * 0.25, 0.1, -0.23 + row * 0.155);
        if (wet) addBox(tray, 0.035, 0.11, 0.035, 0x86d9a5, -0.375 + col * 0.25, 0.17, -0.23 + row * 0.155, true);
      }
    }
    tray.position.set(0, 0.83, 0);
    tray.rotation.x = -0.24;
    g.add(tray);
    addBox(g, 0.22, 0.36, 0.22, 0x355a55, -0.42, 0.34, 0.04);
    addBox(g, 0.15, 0.23, 0.045, 0x76e2bd, -0.42, 0.36, 0.17, true);
    for (const [x, z] of [[-0.3, -0.06], [-0.1, 0.03], [0.16, -0.05]]) {
      addBox(g, 0.04, 0.36, 0.04, 0x5fa895, x, 0.62, z).rotation.z = x < 0 ? -0.55 : 0.25;
    }
    return finishTaskDevice(g, 0xb8f2b0, 2.25, 1.02, 1.45);
  }
  if (type === 'gate') {
    addBox(g, 0.8, 0.12, 0.65, 0x28383d, 0, 0.06, 0);
    addBox(g, 0.43, 0.88, 0.35, 0x71888d, 0, 0.52, 0);
    addBox(g, 0.09, 0.74, 0.06, 0x23363c, 0, 0.58, 0.19);
    const screen = new THREE.Group();
    addBox(screen, 0.94, 0.6, 0.08, 0x1b2a31, 0, 0, 0);
    addBox(screen, 0.84, 0.49, 0.04, 0x0b202b, 0, 0, 0.06, true);
    addBox(screen, 0.5, 0.055, 0.035, 0x77d9ea, -0.08, 0.14, 0.095, true);
    for (let i = 0; i < 4; i += 1) {
      addBox(screen, 0.105, 0.105, 0.035, [0xf5e8b4, 0xffb76b, 0xd3b9ff, 0xa6ebd1][i], -0.26 + i * 0.17, -0.06, 0.1, true);
    }
    addBox(screen, 0.45, 0.04, 0.035, 0x5aa5b0, -0.1, -0.18, 0.095, true);
    screen.position.set(0, 1.38, 0.02);
    screen.rotation.x = -0.23;
    g.add(screen);
    addBox(g, 0.57, 0.2, 0.42, 0x4c6d74, 0, 1.05, 0.03);
    addBox(g, 0.31, 0.045, 0.35, 0xe5cf84, 0.15, 1.09, 0.24);
    return finishTaskDevice(g, 0x9fd5ff, 2.5, 1.46, 1.72);
  }
  if (type === 'projector') {
    addBox(g, 1.25, 0.16, 0.82, 0x3b2c2a, 0, 0.54, 0);
    addBox(g, 1.0, 0.72, 0.66, 0x513e39, 0, 0.95, 0);
    for (const sx of [-0.43, 0.43]) for (const sz of [-0.27, 0.27]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 8), getMat(0x1e1c1c));
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx, 0.25, sz);
      g.add(wheel);
    }
    for (const [x, r, y] of [[-0.34, 0.31, 1.67], [0.32, 0.25, 1.74]]) {
      const reel = new THREE.Mesh(new THREE.TorusGeometry(r, 0.052, 5, 14), getMat(0xc2a46b));
      reel.position.set(x, y, 0.1);
      g.add(reel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, 0.06, 10), getMat(0x252827));
      hub.rotation.x = Math.PI / 2;
      hub.position.set(x, y, 0.1);
      g.add(hub);
      addBox(g, r * 1.48, 0.045, 0.08, 0x8e7550, x, y, 0.1);
    }
    addBox(g, 0.7, 0.08, 0.12, 0x3c2f2b, 0.05, 1.48, -0.1);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.35, 10), getMat(0x232a2b));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0.05, 1.18, 0.44);
    g.add(lens);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.13, 12), getBasic(0xffe7a8));
    glass.position.set(0.05, 1.18, 0.625);
    g.add(glass);
    addBox(g, 0.34, 0.2, 0.09, 0xd68a52, -0.31, 1.17, 0.34);
    addBox(g, 0.16, 0.12, 0.04, 0xffe5a8, -0.31, 1.18, 0.4, true);
    return finishTaskDevice(g, 0xffb57a, 2.7, 1.4, 2.0);
  }
  if (type === 'infusion') {
    addBox(g, 1.22, 0.1, 0.72, 0x31413d, 0, 0.08, 0);
    addBox(g, 1.08, 0.7, 0.54, 0x6b8980, 0, 0.48, 0);
    addBox(g, 1.12, 0.1, 0.58, 0xbfd5cb, 0, 0.86, 0);
    for (let i = 0; i < 3; i += 1) {
      addBox(g, 0.28, 0.19, 0.055, 0x9bbcb2, -0.3 + i * 0.3, 0.68 - i * 0.13, 0.3);
      addBox(g, 0.12, 0.035, 0.05, 0x3e5550, -0.3 + i * 0.3, 0.69 - i * 0.13, 0.34);
    }
    for (const sx of [-0.34, 0.34]) addBox(g, 0.06, 1.65, 0.06, 0xb4c7be, sx, 1.36, -0.17);
    addBox(g, 0.88, 0.06, 0.06, 0x99b0a7, 0, 2.15, -0.17);
    for (const [x, color, y] of [[-0.32, 0xbce9de, 1.8], [0.06, 0xe0f3e8, 1.72], [0.34, 0xb3d8f0, 1.82]]) {
      addBox(g, 0.23, 0.36, 0.17, color, x, y, -0.04);
      addBox(g, 0.23, 0.055, 0.18, 0xf3fff9, x, y + 0.15, -0.04);
      addBox(g, 0.035, 0.44, 0.035, 0xc4e9dd, x, y - 0.39, -0.03, true);
    }
    addBox(g, 0.045, 0.24, 0.045, 0xc4e9dd, 0.34, 1.08, -0.03, true);
    addBox(g, 0.32, 0.31, 0.22, 0x253b39, 0.09, 1.03, 0.16);
    addBox(g, 0.2, 0.17, 0.05, 0x69d8b7, 0.09, 1.05, 0.29, true);
    addBox(g, 0.2, 0.55, 0.2, 0x324b45, -0.34, 0.34, 0.03);
    addBox(g, 0.14, 0.26, 0.05, 0x65d6b1, -0.34, 0.56, 0.14, true);
    return finishTaskDevice(g, 0xc5f3ea, 2.65, 1.55, 2.2);
  }
  // The puzzle levels reuse the old puzzle-terminal silhouettes where fitting;
  // arcade, lockbox and terminal get new dedicated models below.
  const alias = {
    panel: 'breaker',
    hubpower: 'breaker',
    pump: 'valve',
    lantern: 'lamp',
    cake: 'arcade',
    files: 'terminal',
  };
  type = alias[type] ?? type;
  if (type === 'breaker') {
    addBox(g, 0.98, 1.5, 0.38, 0x2f3837, 0, 0.88, 0);
    addBox(g, 0.86, 1.3, 0.08, 0x4d5b58, 0, 0.88, 0.23);
    addBox(g, 0.74, 0.12, 0.1, 0x1c2222, 0, 1.35, 0.28);
    addBox(g, 0.15, 0.42, 0.12, 0xffd166, 0.1, 1.36, 0.31);
    addBox(g, 0.27, 0.16, 0.1, 0xffe69a, 0.18, 1.46, 0.34);
    addBox(g, 0.17, 0.17, 0.1, 0x8fe6a1, -0.24, 1.28, 0.29, true);
    addBox(g, 0.17, 0.17, 0.1, 0xff6957, 0.02, 1.28, 0.29, true);
    addBox(g, 0.62, 0.27, 0.06, 0x8e9c94, 0, 0.85, 0.28);
    addBox(g, 0.2, 0.55, 0.2, 0x232c2b, -0.31, 0.28, 0.02);
    addBox(g, 0.2, 0.55, 0.2, 0x232c2b, 0.31, 0.28, 0.02);
    g.userData.glow = addSprite(g, 0xffd166, 2.7, 0.4);
    g.userData.glow.position.set(0, 1.2, 0.25);
  } else if (type === 'valve') {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.6, 8), getMat(0x687b80));
    pipe.position.y = 0.8;
    g.add(pipe);
    addBox(g, 0.46, 0.2, 0.46, 0x425358, 0, 0.11, 0);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.085, 6, 16), getMat(0xd7654e));
    wheel.position.set(0, 1.42, 0.17);
    g.add(wheel);
    addBox(g, 0.62, 0.1, 0.11, 0xe98568, 0, 1.42, 0.19);
    addBox(g, 0.11, 0.62, 0.11, 0xe98568, 0, 1.42, 0.19);
    addBox(g, 0.21, 0.21, 0.14, 0xffd166, 0, 1.42, 0.28, true);
    addBox(g, 1.25, 0.045, 0.85, 0x59c9d9, 0, 0.03, 0.45).material = new THREE.MeshBasicMaterial({ color: 0x59c9d9, transparent: true, opacity: 0.55 });
    g.userData.glow = addSprite(g, 0x7ce6ef, 2.5, 0.35);
    g.userData.glow.position.set(0, 1.2, 0.2);
  } else if (type === 'lamp') {
    addBox(g, 0.55, 0.22, 0.55, 0x4b5551, 0, 0.11, 0);
    addBox(g, 0.2, 2.3, 0.2, 0x3f4d4c, 0, 1.3, 0);
    addBox(g, 0.33, 0.13, 0.33, 0x77847e, 0, 0.42, 0);
    addBox(g, 0.8, 0.66, 0.8, 0x6a7872, 0, 2.7, 0);
    addBox(g, 0.64, 0.48, 0.84, 0xffe7a1, 0, 2.7, 0, true);
    addBox(g, 0.95, 0.13, 0.95, 0x3e4a44, 0, 3.07, 0);
    addBox(g, 0.2, 0.17, 0.2, 0x3e4a44, 0, 3.2, 0);
    g.userData.glow = addSprite(g, 0xffe3a0, 5.6, 0.55);
    g.userData.glow.position.set(0, 2.74, 0.25);
  } else if (type === 'generator') {
    const base = buildGeneratorModel();
    g.add(base);
    g.userData.glow = addSprite(g, 0xffb27a, 3.4, 0.44);
    g.userData.glow.position.set(0, 0.95, 0.2);
  } else if (type === 'radio') {
    addBox(g, 0.95, 0.58, 0.62, 0x554238, 0, 0.3, 0);
    addBox(g, 1.02, 0.09, 0.68, 0x8a634f, 0, 0.63, 0);
    addBox(g, 0.84, 0.62, 0.44, 0x4a3429, 0, 1.02, 0);
    addBox(g, 0.62, 0.38, 0.07, 0xcfaa75, 0, 1.06, 0.25);
    for (let i = 0; i < 5; i += 1) addBox(g, 0.5, 0.035, 0.08, 0x5c4636, 0, 0.91 + i * 0.065, 0.275);
    addBox(g, 0.18, 0.2, 0.09, 0xffd36e, 0.33, 1.25, 0.255, true);
    addBox(g, 0.08, 0.09, 0.09, 0xff6c59, -0.31, 1.25, 0.255, true);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.6, 5), getMat(0x8a8f86));
    antenna.position.set(0.28, 2.1, -0.08);
    antenna.rotation.z = -0.18;
    g.add(antenna);
    g.userData.glow = addSprite(g, 0xffc27a, 3.0, 0.36);
    g.userData.glow.position.set(0, 1.1, 0.2);
  } else if (type === 'lockbox') {
    addBox(g, 0.88, 1.14, 0.32, 0x272f33, 0, 0.82, 0);
    addBox(g, 0.74, 0.96, 0.09, 0x3b4c50, 0, 0.82, 0.19);
    addBox(g, 0.6, 0.25, 0.06, 0x0d1718, 0, 1.14, 0.245, true);
    addBox(g, 0.37, 0.1, 0.065, 0x9fe9ba, -0.07, 1.14, 0.27, true);
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        addBox(g, 0.14, 0.135, 0.065, col === 2 && row === 2 ? 0xff7c73 : 0xe8c86a, -0.22 + col * 0.22, 0.93 - row * 0.19, 0.245, true);
      }
    }
    addBox(g, 0.08, 0.38, 0.09, 0x85948e, 0.385, 0.92, 0.225);
    addBox(g, 0.11, 0.11, 0.07, 0x8fe6a1, -0.28, 0.32, 0.235, true);
    addBox(g, 0.11, 0.11, 0.07, 0xff6d61, 0.28, 0.32, 0.235, true);
    g.userData.glow = addSprite(g, 0x8fd3ff, 2.8, 0.38);
    g.userData.glow.position.set(0, 1.1, 0.25);
  } else if (type === 'arcade') {
    addBox(g, 1.3, 0.55, 0.82, 0x281d3d, 0, 0.28, 0);
    addBox(g, 1.14, 1.38, 0.58, 0x3c295b, 0, 1.22, 0);
    addBox(g, 0.12, 1.2, 0.6, 0xff72b8, -0.575, 1.24, 0);
    addBox(g, 0.12, 1.2, 0.6, 0x62d9df, 0.575, 1.24, 0);
    addBox(g, 1.02, 0.55, 0.08, 0x121023, 0, 1.66, 0.31);
    addBox(g, 0.88, 0.42, 0.05, 0x80f1e4, 0, 1.67, 0.365, true);
    for (let i = 0; i < 5; i += 1) addBox(g, 0.07, 0.07, 0.03, i % 2 ? 0x302e5c : 0xff8bc7, -0.28 + i * 0.135, 1.77 - (i % 2) * 0.2, 0.395, true);
    addBox(g, 1.28, 0.28, 0.1, 0xff78b9, 0, 2.13, 0.25, true);
    addBox(g, 0.72, 0.08, 0.05, 0xfff2b0, 0, 2.13, 0.31, true);
    addBox(g, 1.26, 0.13, 0.82, 0x181525, 0, 1.0, 0.44);
    const arcadeColors = [0xff746b, 0xffcf60, 0x6ddc9d, 0x67c8ff];
    for (let i = 0; i < 4; i += 1) addBox(g, 0.13, 0.09, 0.14, arcadeColors[i], -0.39 + i * 0.24, 1.09, 0.56, true);
    addBox(g, 0.08, 0.36, 0.08, 0x9a9d9e, 0.35, 1.22, 0.56);
    addBox(g, 0.16, 0.13, 0.16, 0xff6b65, 0.35, 1.4, 0.56, true);
    g.userData.glow = addSprite(g, 0xff86c8, 3.7, 0.4);
    g.userData.glow.position.set(0, 1.55, 0.3);
  } else if (type === 'terminal') {
    addBox(g, 1.22, 0.24, 0.86, 0x232731, 0, 0.12, 0);
    addBox(g, 1.05, 0.1, 0.72, 0x3a414b, 0, 0.29, 0);
    addBox(g, 0.98, 0.68, 0.65, 0x3a4048, 0, 1.02, 0);
    addBox(g, 0.88, 0.55, 0.08, 0x0a1214, 0, 1.22, 0.32);
    addBox(g, 0.75, 0.4, 0.035, 0x70e8c3, 0, 1.23, 0.365, true);
    for (let row = 0; row < 3; row += 1) {
      addBox(g, 0.48 + row * 0.07, 0.035, 0.025, 0x123e35, -0.08 + row * 0.02, 1.34 - row * 0.09, 0.39, true);
    }
    addBox(g, 0.92, 0.13, 0.34, 0x2c3138, 0, 0.62, 0.45);
    const keyColors = [0xffd166, 0x70c9c5, 0xdca4ff, 0xff8e87];
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        addBox(g, 0.13, 0.055, 0.11, keyColors[(row + col) % 4], -0.3 + col * 0.2, 0.66 + row * 0.045, 0.54, true);
      }
    }
    addBox(g, 0.26, 0.2, 0.18, 0x1a1e22, -0.44, 0.4, 0.3);
    addBox(g, 0.17, 0.08, 0.07, 0xffd36e, -0.44, 0.4, 0.4, true);
    const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.25, 5), getMat(0x8e9690));
    aerial.position.set(0.37, 1.95, -0.05);
    aerial.rotation.z = -0.18;
    g.add(aerial);
    g.userData.glow = addSprite(g, 0xc9a7ff, 3.4, 0.4);
    g.userData.glow.position.set(0, 1.45, 0.3);
  } else {
    addBox(g, 0.82, 0.2, 0.82, 0x2f3534, 0, 0.1, 0);
    addBox(g, 0.13, 0.75, 0.13, 0x4d5754, 0, 0.52, 0);
    addBox(g, 1.02, 0.58, 0.72, 0x39433f, 0, 1.24, 0);
    addBox(g, 1.08, 0.08, 0.78, 0x68766f, 0, 1.56, 0);
    for (const [x, r] of [[-0.28, 0.27], [0.29, 0.23]]) {
      const reel = new THREE.Mesh(new THREE.TorusGeometry(r, 0.075, 6, 16), getMat(0x8c9b93));
      reel.position.set(x, 1.82, 0);
      g.add(reel);
      addBox(g, r * 1.1, r * 1.1, 0.07, 0x2a3330, x, 1.82, 0);
      addBox(g, 0.08, 0.08, 0.1, 0xd8b5ff, x, 1.82, 0.04, true);
    }
    addBox(g, 0.33, 0.3, 0.2, 0x14191a, 0.47, 1.24, 0.4);
    addBox(g, 0.22, 0.2, 0.09, 0xffe7ad, 0.47, 1.24, 0.5, true);
    addBox(g, 0.27, 0.28, 0.08, 0xd8b5ff, -0.3, 1.28, 0.39, true);
    g.userData.glow = addSprite(g, 0xd8b5ff, 3.5, 0.4);
    g.userData.glow.position.set(0, 1.45, 0.35);
  }
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return finishModel(g, type === 'lamp' ? 3.25 : type === 'radio' ? 2.0 : 1.95);
}

// v1.17: searchable item furniture. Every container exposes an `itemMount`
// (a THREE.Group inside the moving drawer/door/cabinet interior) and an
// `applyOpen(0..1)` function used to animate it. Items are parented to the
// mount, so they slide/swing with the furniture and are never floor pickups.
function buildContainerModel(style) {
  const g = new THREE.Group();
  const mount = new THREE.Group();
  g.userData.open = 0;
  g.userData.itemMount = mount;

  if (style === 'drawer') {
    const caseColor = 0x5c5141;
    const trim = 0x3d3428;
    const front = 0x7a6b50;
    const hole = 0x1c1812;
    const brass = 0xd4b25d;
    addBox(g, 1.06, 0.07, 0.62, trim, 0, 1.12, -0.01);
    addBox(g, 1.02, 0.06, 0.6, trim, 0, 0.03, 0);
    addBox(g, 0.055, 1.07, 0.59, caseColor, -0.49, 0.575, 0);
    addBox(g, 0.055, 1.07, 0.59, caseColor, 0.49, 0.575, 0);
    addBox(g, 1.0, 1.07, 0.05, 0x2a241b, 0, 0.575, -0.285);
    // Fixed lower drawer.
    addBox(g, 0.93, 0.42, 0.06, front, 0, 0.32, 0.305);
    addBox(g, 0.86, 0.025, 0.015, 0x9b885f, 0, 0.49, 0.335);
    addBox(g, 0.26, 0.045, 0.055, brass, 0, 0.32, 0.36);
    addBox(g, 0.12, 0.06, 0.12, trim, -0.4, 0.0, 0.2);
    addBox(g, 0.12, 0.06, 0.12, trim, 0.4, 0.0, 0.2);
    // Top drawer that slides out toward +Z.
    const drawer = new THREE.Group();
    drawer.position.set(0, 0.82, 0);
    g.add(drawer);
    addBox(drawer, 0.94, 0.42, 0.06, front, 0, 0, 0.305);
    addBox(drawer, 0.86, 0.025, 0.015, 0x9b885f, 0, 0.17, 0.335);
    addBox(drawer, 0.26, 0.05, 0.06, brass, 0, 0.03, 0.36);
    addBox(drawer, 0.84, 0.035, 0.54, 0x3b3328, 0, -0.19, 0.02);
    addBox(drawer, 0.035, 0.23, 0.54, 0x3b3328, -0.42, -0.08, 0.02);
    addBox(drawer, 0.035, 0.23, 0.54, 0x3b3328, 0.42, -0.08, 0.02);
    addBox(drawer, 0.84, 0.23, 0.035, 0x3b3328, 0, -0.08, -0.245);
    addBox(drawer, 0.78, 0.02, 0.48, hole, 0, -0.165, 0.03);
    mount.position.set(0, 0.04, 0.04);
    drawer.add(mount);
    g.userData.applyOpen = (amount) => { drawer.position.z = amount * 0.34; };
    g.userData.height = 1.16;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  if (style === 'locker') {
    const metal = 0x536465;
    const doorColor = 0x6b7e80;
    const trim = 0x3a4445;
    const inside = 0x142021;
    addBox(g, 0.84, 0.07, 0.6, trim, 0, 0.035, 0);
    addBox(g, 0.84, 0.06, 0.6, trim, 0, 1.96, 0);
    addBox(g, 0.06, 1.9, 0.58, metal, -0.39, 0.99, 0);
    addBox(g, 0.06, 1.9, 0.58, metal, 0.39, 0.99, 0);
    addBox(g, 0.72, 1.9, 0.05, inside, 0, 0.99, -0.27);
    addBox(g, 0.72, 0.04, 0.54, metal, 0, 0.94, -0.01);
    addBox(g, 0.72, 0.035, 0.54, metal, 0, 1.52, -0.01);
    addBox(g, 0.1, 0.06, 0.1, trim, -0.32, 0.0, 0.22);
    addBox(g, 0.1, 0.06, 0.1, trim, 0.32, 0.0, 0.22);
    const hinge = new THREE.Group();
    hinge.position.set(-0.35, 0, 0.3);
    g.add(hinge);
    addBox(hinge, 0.72, 1.84, 0.045, doorColor, 0.36, 1.01, 0.015);
    addBox(hinge, 0.6, 0.05, 0.025, trim, 0.36, 1.82, 0.04);
    addBox(hinge, 0.6, 0.05, 0.025, trim, 0.36, 0.28, 0.04);
    for (const y of [1.5, 1.58, 1.66]) addBox(hinge, 0.36, 0.025, 0.018, trim, 0.36, y, 0.045);
    addBox(hinge, 0.28, 0.16, 0.025, 0xe2c35d, 0.36, 1.16, 0.043, true);
    addBox(hinge, 0.2, 0.04, 0.03, trim, 0.36, 1.16, 0.06);
    addBox(hinge, 0.055, 0.32, 0.06, 0x2b3435, 0.64, 1.02, 0.055);
    addBox(hinge, 0.075, 0.07, 0.075, 0xe2c35d, 0.64, 0.98, 0.07);
    mount.position.set(0, 1.17, -0.05);
    g.add(mount);
    g.userData.applyOpen = (amount) => { hinge.rotation.y = -amount * 1.3; };
    g.userData.height = 2.0;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  if (style === 'crate') {
    const wood = 0x8a6237;
    const light = 0xa97d48;
    const dark = 0x5c4125;
    const iron = 0x383633;
    const interior = 0x24180c;
    addBox(g, 1.06, 0.06, 0.66, dark, 0, 0.03, 0);
    addBox(g, 0.06, 0.66, 0.66, wood, -0.5, 0.36, 0);
    addBox(g, 0.06, 0.66, 0.66, wood, 0.5, 0.36, 0);
    addBox(g, 1.06, 0.66, 0.06, wood, 0, 0.36, 0.3);
    addBox(g, 1.06, 0.66, 0.06, wood, 0, 0.36, -0.3);
    addBox(g, 0.96, 0.02, 0.56, interior, 0, 0.075, 0);
    addBox(g, 0.09, 0.66, 0.022, iron, -0.34, 0.36, 0.335);
    addBox(g, 0.09, 0.66, 0.022, iron, 0.34, 0.36, 0.335);
    addBox(g, 1.02, 0.08, 0.025, light, 0, 0.66, 0.335);
    const lid = new THREE.Group();
    lid.position.set(0, 0.72, -0.34);
    g.add(lid);
    addBox(lid, 1.12, 0.08, 0.72, wood, 0, 0, 0.37);
    addBox(lid, 0.09, 0.09, 0.75, iron, -0.34, 0, 0.37);
    addBox(lid, 0.09, 0.09, 0.75, iron, 0.34, 0, 0.37);
    addBox(lid, 0.26, 0.06, 0.16, iron, 0, 0.06, 0.04);
    mount.position.set(0, 0.33, 0);
    g.add(mount);
    g.userData.applyOpen = (amount) => { lid.rotation.x = -amount * 1.18; };
    g.userData.height = 0.86;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  if (style === 'medcabinet') {
    const metal = 0x9bb3ad;
    const trim = 0x6c8581;
    const inside = 0x1a2c2d;
    const white = 0xd9ebe5;
    addBox(g, 0.94, 0.06, 0.3, trim, 0, 1.01, 0);
    addBox(g, 0.94, 0.06, 0.3, trim, 0, 1.76, 0);
    addBox(g, 0.06, 0.72, 0.28, metal, -0.44, 1.385, 0);
    addBox(g, 0.06, 0.72, 0.28, metal, 0.44, 1.385, 0);
    addBox(g, 0.82, 0.72, 0.04, inside, 0, 1.385, -0.12);
    addBox(g, 0.82, 0.035, 0.24, metal, 0, 1.21, -0.01);
    addBox(g, 0.82, 0.035, 0.24, metal, 0, 1.56, -0.01);
    const hinge = new THREE.Group();
    hinge.position.set(-0.42, 0, 0.155);
    g.add(hinge);
    addBox(hinge, 0.84, 0.72, 0.04, white, 0.42, 1.385, 0.015);
    addBox(hinge, 0.16, 0.055, 0.022, 0xd64c45, 0.42, 1.385, 0.043, true);
    addBox(hinge, 0.055, 0.16, 0.022, 0xd64c45, 0.42, 1.385, 0.043, true);
    addBox(hinge, 0.035, 0.22, 0.05, trim, 0.8, 1.33, 0.055);
    addBox(hinge, 0.2, 0.08, 0.03, 0x334c4b, 0.34, 1.72, 0.04);
    mount.position.set(0, 1.34, -0.01);
    g.add(mount);
    g.userData.applyOpen = (amount) => { hinge.rotation.y = -amount * 1.22; };
    g.userData.height = 1.82;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  // Wooden double-door storage cabinet.
  const wood = 0x6f4a2b;
  const light = 0x9a6c43;
  const dark = 0x482e1b;
  addBox(g, 1.12, 0.07, 0.64, dark, 0, 0.035, 0);
  addBox(g, 1.12, 0.06, 0.64, dark, 0, 1.61, 0);
  addBox(g, 0.06, 1.56, 0.6, wood, -0.52, 0.83, 0);
  addBox(g, 0.06, 1.56, 0.6, wood, 0.52, 0.83, 0);
  addBox(g, 1.04, 1.56, 0.05, 0x2b1b10, 0, 0.83, -0.285);
  addBox(g, 1.0, 0.04, 0.54, wood, 0, 0.96, -0.01);
  addBox(g, 1.0, 0.04, 0.54, wood, 0, 0.48, -0.01);
  addBox(g, 0.12, 0.06, 0.12, dark, -0.44, 0.0, 0.22);
  addBox(g, 0.12, 0.06, 0.12, dark, 0.44, 0.0, 0.22);
  const leftDoor = new THREE.Group();
  const rightDoor = new THREE.Group();
  leftDoor.position.set(-0.5, 0, 0.315);
  rightDoor.position.set(0.5, 0, 0.315);
  g.add(leftDoor, rightDoor);
  for (const [door, direction] of [[leftDoor, 1], [rightDoor, -1]]) {
    const cx = direction * 0.24;
    addBox(door, 0.48, 1.44, 0.045, light, cx, 0.84, 0.012);
    addBox(door, 0.36, 0.5, 0.02, wood, cx, 1.18, 0.04);
    addBox(door, 0.36, 0.5, 0.02, wood, cx, 0.62, 0.04);
    addBox(door, 0.055, 0.18, 0.06, 0x2c2117, cx - direction * 0.13, 0.86, 0.055);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), getMat(0xd9bd74));
    knob.position.set(cx - direction * 0.12, 0.86, 0.075);
    door.add(knob);
  }
  mount.position.set(0, 1.25, -0.03);
  g.add(mount);
  g.userData.applyOpen = (amount) => {
    leftDoor.rotation.y = -amount * 1.22;
    rightDoor.rotation.y = amount * 1.22;
  };
  g.userData.height = 1.66;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// v1.23 · immersive portals. The WebGL gate is a real free-standing frame with
// an animated additive surface. It is deliberately a threshold rather than a
// second camera: entering it hands the player to the server's portal graph.
const portalTextureCache = new Map();
function getPortalTexture(kind) {
  if (portalTextureCache.has(kind)) return portalTextureCache.get(kind);
  const palettes = {
    manila: ['#ffc56d', '#8b4c22', '#fff1bd'],
    return: ['#82efd6', '#1f716b', '#e5fff9'],
    red: ['#ff473b', '#6b1413', '#ffc1aa'],
    loop: ['#b48cff', '#3531a8', '#8ef5ff'],
    mirror: ['#8fd9ff', '#2c5f9d', '#ffffff'],
  };
  const [core, dark, bright] = palettes[kind] ?? palettes.loop;
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 192, 320);
  bg.addColorStop(0, dark);
  bg.addColorStop(0.48, core);
  bg.addColorStop(1, '#090711');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 192, 320);
  const glow = ctx.createRadialGradient(96, 160, 8, 96, 160, 138);
  glow.addColorStop(0, bright);
  glow.addColorStop(0.22, core);
  glow.addColorStop(0.72, dark);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 192, 320);
  ctx.lineWidth = 5;
  for (let i = 0; i < 7; i += 1) {
    ctx.strokeStyle = i % 2 === 0 ? bright : core;
    ctx.globalAlpha = 0.2 + i * 0.07;
    ctx.beginPath();
    ctx.ellipse(96, 164, 30 + i * 10, 58 + i * 18, i * 0.18, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (kind === 'loop' || kind === 'mirror') {
    for (let y = 18; y < 318; y += 23) {
      ctx.fillStyle = kind === 'mirror' ? 'rgba(255,255,255,.32)' : 'rgba(142,245,255,.34)';
      const shift = (y * 7) % 34;
      ctx.fillRect(shift, y, 138, 3);
      ctx.fillStyle = 'rgba(15,8,35,.42)';
      ctx.fillRect(0, y + 7, 58 + shift, 2);
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,.36)';
    ctx.fillRect(94, 10, 4, 298);
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    for (let y = 0; y < 320; y += 19) ctx.fillRect(0, y, 192, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  portalTextureCache.set(kind, texture);
  return texture;
}

function buildPortalModel(kind) {
  const configs = {
    manila: { wood: 0x3b2416, trim: 0x8a5a2f, glow: 0xffc56d },
    return: { wood: 0x1d3734, trim: 0x62a69b, glow: 0x82efd6 },
    red: { wood: 0x3a0d0d, trim: 0xba2e25, glow: 0xff473b },
    loop: { wood: 0x1c1835, trim: 0x7a62e6, glow: 0xb48cff },
    mirror: { wood: 0x182b40, trim: 0x7cbde6, glow: 0x8fd9ff },
  };
  const conf = configs[kind] ?? configs.loop;
  const g = new THREE.Group();
  // Chunky free-standing portal frame: two posts, a lintel and a threshold.
  addBox(g, 0.2, 2.95, 0.28, conf.wood, -0.98, 1.48, 0);
  addBox(g, 0.2, 2.95, 0.28, conf.wood, 0.98, 1.48, 0);
  addBox(g, 2.18, 0.22, 0.34, conf.wood, 0, 2.99, 0);
  addBox(g, 1.96, 0.1, 0.38, conf.wood, 0, 0.05, 0);
  addBox(g, 0.07, 2.65, 0.06, conf.trim, -0.86, 1.48, 0.16);
  addBox(g, 0.07, 2.65, 0.06, conf.trim, 0.86, 1.48, 0.16);
  addBox(g, 1.79, 0.08, 0.08, conf.trim, 0, 2.82, 0.16);
  if (kind === 'loop' || kind === 'mirror') {
    // Two extra offset strips suggest the two glued-together ends of space.
    addBox(g, 0.05, 2.55, 0.05, conf.glow, -1.1, 1.48, 0.08, true);
    addBox(g, 0.05, 2.55, 0.05, conf.glow, 1.1, 1.48, 0.08, true);
  }
  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(1.64, 2.63),
    new THREE.MeshBasicMaterial({
      map: getPortalTexture(kind),
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
      blending: kind === 'loop' || kind === 'mirror' ? THREE.AdditiveBlending : THREE.NormalBlending,
    }),
  );
  surface.position.set(0, 1.5, 0.17);
  g.add(surface);
  const glowSprite = addSprite(g, conf.glow, 3.8, 0.36);
  glowSprite.position.set(0, 1.5, 0.3);
  g.userData = { surface, glowSprite, kind, phase: 0 };
  g.userData.height = 3.15;
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = false;
  });
  return g;
}

function buildItemModel(type) {
  const g = new THREE.Group();
  const mkBox = (w, h, d, color, x = 0, y = 0, z = 0, basic = false) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), basic ? getBasic(color) : getMat(color));
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  if (type === 'fuse') {
    mkBox(0.2, 0.44, 0.2, 0xd77732);
    mkBox(0.25, 0.11, 0.25, 0x504137, 0, 0.27, 0);
    mkBox(0.25, 0.11, 0.25, 0x504137, 0, -0.27, 0);
    mkBox(0.1, 0.26, 0.06, 0xffe9b7, 0, 0, 0.11, true);
    g.userData.glow = addSprite(g, 0xffa95c, 1.5, 0.5);
  } else if (type === 'keycard') {
    mkBox(0.52, 0.34, 0.05, 0x49c9e8);
    mkBox(0.52, 0.08, 0.06, 0xfff2bf, 0, 0.14, 0.01, true);
    mkBox(0.2, 0.14, 0.06, 0x1e3945, -0.12, -0.04, 0.01);
    g.userData.glow = addSprite(g, 0x7be5ff, 1.4, 0.42);
  } else if (type === 'flashlight') {
    mkBox(0.2, 0.18, 0.5, 0x2c3032);
    mkBox(0.28, 0.25, 0.18, 0x4f5557, 0, 0.02, 0.3);
    mkBox(0.2, 0.15, 0.04, 0xffe08a, 0, 0.02, 0.4, true);
    mkBox(0.16, 0.05, 0.2, 0xe2c15b, 0, 0.11, -0.02);
    g.userData.glow = addSprite(g, 0xffd36b, 1.3, 0.45);
  } else if (type === 'almond') {
    mkBox(0.21, 0.5, 0.21, 0xece4cc);
    mkBox(0.23, 0.22, 0.23, 0x68a8c2, 0, -0.02, 0);
    mkBox(0.15, 0.1, 0.15, 0xe6c353, 0, 0.3, 0);
    g.userData.glow = addSprite(g, 0xdfeeff, 1.25, 0.4);
  } else if (type === 'bandage') {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 10), getMat(0xf4e8d5));
    roll.rotation.x = Math.PI / 2;
    g.add(roll);
    mkBox(0.12, 0.22, 0.04, 0xe06c71, 0.14, 0, 0.12, true);
    mkBox(0.22, 0.12, 0.04, 0xe06c71, 0.14, 0, 0.12, true);
    g.userData.glow = addSprite(g, 0xf2e3cb, 1.2, 0.38);
  } else if (type === 'sedative') {
    mkBox(0.2, 0.42, 0.16, 0xdfefff);
    mkBox(0.22, 0.16, 0.18, 0x6aa9e0, 0, 0.02, 0);
    mkBox(0.14, 0.1, 0.14, 0xf2f8ff, 0, 0.28, 0);
    g.userData.glow = addSprite(g, 0x9ed5ff, 1.25, 0.4);
  } else if (type === 'energy') {
    mkBox(0.2, 0.46, 0.2, 0xf2c852);
    mkBox(0.21, 0.18, 0.21, 0xe3554e, 0, -0.03, 0);
    mkBox(0.12, 0.2, 0.04, 0xfff8db, 0, 0.06, 0.11, true);
    g.userData.glow = addSprite(g, 0xffd166, 1.3, 0.44);
  } else if (type === 'crt') {
    mkBox(0.72, 0.56, 0.5, 0x8ea3a1);
    mkBox(0.56, 0.39, 0.04, 0xb9ddd7, 0, 0.04, 0.27, true);
    mkBox(0.1, 0.1, 0.05, 0x314449, 0.27, -0.15, 0.27);
    mkBox(0.08, 0.08, 0.05, 0xff5a43, 0.27, -0.02, 0.27, true);
    mkBox(0.5, 0.08, 0.3, 0x1b1b19, 0, -0.31, 0);
    g.userData.glow = addSprite(g, 0x9be8ff, 1.35, 0.34);
  } else if (type === 'megfile') {
    mkBox(0.46, 0.62, 0.045, 0xf0dfae);
    mkBox(0.36, 0.025, 0.055, 0x8a6c3f, 0, 0.18, 0.03, true);
    mkBox(0.28, 0.025, 0.055, 0x8a6c3f, -0.03, 0.06, 0.03, true);
    mkBox(0.32, 0.025, 0.055, 0x8a6c3f, -0.01, -0.06, 0.03, true);
    mkBox(0.14, 0.14, 0.06, 0xd65b47, 0.18, -0.22, 0.04, true);
    g.userData.glow = addSprite(g, 0xffe6a6, 1.35, 0.38);
  } else if (type === 'ration') {
    mkBox(0.54, 0.4, 0.26, 0xb68b55);
    mkBox(0.55, 0.08, 0.27, 0x75532f, 0, 0.08, 0);
    mkBox(0.18, 0.3, 0.28, 0xe0bd83, 0, 0, 0);
    g.userData.glow = addSprite(g, 0xe0bd83, 1.25, 0.36);
  } else if (type === 'bread') {
    mkBox(0.56, 0.26, 0.34, 0xc9975e);
    mkBox(0.6, 0.12, 0.38, 0x4b3420, 0, -0.13, 0);
    mkBox(0.46, 0.07, 0.3, 0xe5bb7c, 0, 0.12, 0);
    g.userData.glow = addSprite(g, 0xe5bb7c, 1.25, 0.36);
  } else if (type === 'cookie') {
    const cookie = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.1, 10), getMat(0xc7894c));
    cookie.rotation.x = Math.PI / 2;
    g.add(cookie);
    for (const [cx, cy] of [[-0.11, 0.08], [0.12, 0.03], [0.02, -0.11], [-0.06, -0.03], [0.13, -0.1]]) {
      mkBox(0.07, 0.07, 0.12, 0x5d3720, cx, cy, 0.01, true);
    }
    g.userData.glow = addSprite(g, 0xe4af6d, 1.25, 0.36);
  } else if (type.startsWith('canned_')) {
    const colors = {
      canned_meat: [0xd8c7ba, 0xb98574, 0xa34f45],
      canned_fish: [0xc6d6da, 0x7ea9bb, 0x3e6c89],
      canned_veg: [0xd0d7b4, 0x92b676, 0x4e7846],
    };
    const [tin, label, dark] = colors[type] ?? colors.canned_meat;
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.42, 12), getMat(tin));
    g.add(can);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.23, 12), getMat(label));
    g.add(band);
    mkBox(0.22, 0.04, 0.3, dark, 0, 0.03, 0.01, true);
    g.userData.glow = addSprite(g, label, 1.25, 0.36);
  } else {
    mkBox(0.19, 0.34, 0.19, 0x6edb7a);
    mkBox(0.24, 0.08, 0.24, 0xe2c65d, 0, 0.2, 0);
    mkBox(0.24, 0.08, 0.24, 0x2a3a2d, 0, -0.2, 0);
    mkBox(0.1, 0.28, 0.06, 0xe5ffe8, 0, 0, 0.11, true);
    g.userData.glow = addSprite(g, 0x8effa4, 1.25, 0.4);
  }
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return finishModel(g, 0.6);
}

function addSprite(group, color, scale, opacity = 0.5) {
  const material = new THREE.SpriteMaterial({
    map: getGlowTexture(),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(scale, scale, 1);
  group.add(sprite);
  return sprite;
}

function buildBalloonModel() {
  const g = new THREE.Group();
  addBox(g, 0.48, 0.14, 0.48, 0x4b3f56, 0, 0.07, 0);
  const colors = [0xff86b9, 0xffe078, 0x89e7d2, 0xd7b2ff, 0xfff1de];
  const offsets = [
    [-0.42, 1.86, 0.12],
    [0.02, 2.26, 0.04],
    [0.42, 2.0, 0.16],
    [0.22, 1.56, -0.2],
    [-0.25, 1.48, -0.14],
  ];
  const stringMat = getMat(0x99a19c);
  for (let i = 0; i < colors.length; i += 1) {
    const [x, y, z] = offsets[i];
    addOrganic(g, new THREE.CylinderGeometry(0.011, 0.011, y - 0.15, 4), stringMat, x, 0.15 + (y - 0.15) / 2, z, { z: -x * 0.28 });
    addEllipsoid(g, x, y, z, 0.225, 0.29, 0.225, organicMat(colors[i], { roughness: 0.32, flatShading: false }));
    addEllipsoid(g, x - 0.07, y + 0.09, z + 0.17, 0.055, 0.1, 0.035, getBasic(0xfffdf2));
    addOrganic(g, new THREE.ConeGeometry(0.05, 0.12, 5), getMat(colors[i]), x, y - 0.33, z, { x: Math.PI });
  }
  return finishModel(g, 2.65);
}

function buildGiftModel() {
  const g = new THREE.Group();
  const boxes = [
    [0.66, 0.42, 0.62, 0xff8bb8, 0, 0.21, 0],
    [0.48, 0.36, 0.46, 0x8ee2d0, 0.08, 0.6, -0.02],
    [0.32, 0.25, 0.32, 0xffe083, -0.16, 0.75, 0.13],
  ];
  for (const [w, h, d, color, x, y, z] of boxes) {
    addBox(g, w, h, d, color, x, y, z);
    addBox(g, w + 0.02, h + 0.015, 0.09, 0xfff1d6, x, y, z);
    addBox(g, 0.09, h + 0.015, d + 0.02, 0xfff1d6, x, y, z);
    addBox(g, 0.2, 0.09, 0.1, 0xfff1d6, x - 0.06, y + h / 2 + 0.035, z);
    addBox(g, 0.2, 0.09, 0.1, 0xfff1d6, x + 0.06, y + h / 2 + 0.035, z);
  }
  return finishModel(g, 0.98);
}

function buildCakeTableModel() {
  const g = new THREE.Group();
  addBox(g, 1.62, 0.12, 0.96, 0x5a3a50, 0, 0.82, 0);
  addBox(g, 1.56, 0.06, 0.9, 0xffd7e6, 0, 0.9, 0);
  for (const [x, z] of [[-0.66, -0.32], [0.66, -0.32], [-0.66, 0.32], [0.66, 0.32]]) {
    addBox(g, 0.09, 0.78, 0.09, 0x6b455d, x, 0.39, z);
  }
  // tiered cake, icing drips, cherries and candles
  addEllipsoid(g, 0, 1.12, 0, 0.48, 0.17, 0.48, organicMat(0xffa6c9, { roughness: 0.65 }));
  addEllipsoid(g, 0, 1.28, 0, 0.34, 0.15, 0.34, organicMat(0xfff0dc, { roughness: 0.6 }));
  addEllipsoid(g, 0, 1.41, 0, 0.22, 0.12, 0.22, organicMat(0x8ee2d0, { roughness: 0.6 }));
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    addEllipsoid(g, Math.cos(a) * 0.37, 1.28, Math.sin(a) * 0.37, 0.055, 0.055, 0.055, getBasic(0xff6f85));
  }
  const candleColors = [0xff86b9, 0xffe078, 0x89e7d2, 0xd7b2ff, 0xfff1de];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * 0.24;
    const z = Math.sin(a) * 0.24;
    addBox(g, 0.045, 0.3, 0.045, candleColors[i], x, 1.68, z);
    addOrganic(g, new THREE.ConeGeometry(0.045, 0.14, 5), getBasic(0xffe08d), x, 1.92, z);
  }
  return finishModel(g, 2.0);
}

function buildDeskModel() {
  const g = new THREE.Group();
  addBox(g, 1.58, 0.1, 0.8, 0x9b8066, 0, 0.76, 0);
  addBox(g, 0.52, 0.68, 0.7, 0x52606a, -0.48, 0.38, 0);
  for (let i = 0; i < 3; i += 1) addBox(g, 0.43, 0.16, 0.04, 0x71838c, -0.48, 0.18 + i * 0.2, 0.37);
  addBox(g, 0.07, 0.7, 0.67, 0x3e4b54, 0.68, 0.37, 0);
  addBox(g, 0.76, 0.52, 0.08, 0x1b2428, 0.05, 1.12, -0.1);
  addBox(g, 0.66, 0.4, 0.03, 0x9fe5e0, 0.05, 1.12, -0.05, true);
  addBox(g, 0.42, 0.055, 0.22, 0xe5ded0, -0.1, 0.83, 0.2);
  addBox(g, 0.22, 0.16, 0.08, 0xb0484c, 0.45, 0.88, 0.13);
  addBox(g, 0.3, 0.26, 0.3, 0xd1b48b, -0.6, 0.94, 0.05);
  return finishModel(g, 1.45);
}

function buildOfficeChairModel() {
  const g = new THREE.Group();
  addBox(g, 0.72, 0.13, 0.72, 0x3d4951, 0, 0.55, 0);
  addBox(g, 0.72, 0.72, 0.11, 0x4e5c65, 0, 0.98, -0.31);
  addBox(g, 0.1, 0.56, 0.1, 0x252d31, 0, 0.28, 0);
  for (const [x, z] of [[-0.32, 0], [0.32, 0], [0, -0.32], [0, 0.32]]) {
    addBox(g, 0.12, 0.08, 0.58, 0x232a2e, x, 0.06, z);
  }
  return finishModel(g, 1.36);
}

function buildWaterCoolerModel() {
  const g = new THREE.Group();
  addBox(g, 0.56, 1.0, 0.54, 0x98a7a8, 0, 0.5, 0);
  addBox(g, 0.62, 0.08, 0.6, 0x5f6d70, 0, 1.02, 0);
  addBox(g, 0.4, 0.56, 0.4, 0x6aa9c2, 0, 1.34, 0);
  addBox(g, 0.46, 0.06, 0.46, 0x4d869c, 0, 1.64, 0);
  addBox(g, 0.16, 0.14, 0.08, 0x9b3f39, -0.13, 0.88, 0.3);
  addBox(g, 0.16, 0.14, 0.08, 0x3b6f9b, 0.13, 0.88, 0.3);
  return finishModel(g, 1.72);
}

function buildBookStackModel() {
  const g = new THREE.Group();
  const colors = [0x7b3f3a, 0x445b73, 0x6d5b3d, 0x3f5c4a, 0x70607f, 0x8a6a42];
  for (let i = 0; i < 6; i += 1) {
    addBox(g, 0.62 - (i % 2) * 0.05, 0.11, 0.44 + (i % 3) * 0.02, colors[i], (i % 2 ? 0.03 : -0.02), 0.07 + i * 0.105, 0);
  }
  return finishModel(g, 0.72);
}

function buildHoundModel() {
  const g = new THREE.Group();
  const black = 0x030506;
  const hide = 0x070c0f;
  const hideMid = 0x0d1518;
  const hideHi = 0x1b272b;
  const rib = 0x49534d;
  const tooth = 0xfff3d4;
  const paleEye = 0xf6ffe8;
  const maw = 0x1c070b;

  // Emaciated, hunched all-fours torso: narrow hips, barrel ribs, high shoulders.
  addBox(g, 0.5, 0.38, 0.5, hide, 0, 1.0, -0.52);
  addBox(g, 0.42, 0.38, 0.64, hide, 0, 1.08, -0.04);
  addBox(g, 0.74, 0.56, 0.66, hideMid, 0, 1.16, 0.36);
  addBox(g, 0.54, 0.34, 0.46, hide, 0, 1.46, 0.4);
  addBox(g, 0.36, 0.36, 0.54, hideMid, 0, 1.54, 0.7);

  // Vertebrae and bony spikes breaking through the skin.
  for (let i = 0; i < 6; i += 1) {
    const z = -0.74 + i * 0.24;
    const y = 1.36 + (i > 2 ? 0.12 : 0) - (i === 5 ? 0.05 : 0);
    addBox(g, 0.11, 0.14, 0.11, rib, 0, y, z);
    const spike = addBox(g, 0.055, 0.23 + (i % 2) * 0.08, 0.075, hideHi, 0, y + 0.17, z - 0.05);
    spike.rotation.x = -0.28;
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) {
      const arc = addBox(g, 0.045, 0.42 - i * 0.035, 0.075, rib, sx * 0.35, 1.13, 0.1 + i * 0.16);
      arc.rotation.z = sx * 0.17;
      arc.rotation.x = -0.06;
    }
  }

  // Long, whip-like tail trailing behind.
  let tailZ = -0.78;
  let tailY = 1.05;
  for (let i = 0; i < 5; i += 1) {
    const w = 0.11 - i * 0.016;
    const seg = addBox(g, w, w, 0.34 - i * 0.025, i % 2 ? hide : hideHi, 0, tailY, tailZ);
    seg.rotation.x = 0.24 + i * 0.11;
    tailZ -= 0.29;
    tailY -= 0.1;
  }

  // Long bony limbs on all fours; each paw ends in pale claws.
  const legs = [];
  const addLeg = (x, y, z, upperLen, lowerLen, front) => {
    const leg = new THREE.Group();
    addBox(leg, front ? 0.15 : 0.17, upperLen, front ? 0.17 : 0.21, hide, 0, -upperLen / 2, 0);
    addBox(leg, 0.2, 0.12, 0.2, hideHi, 0, -upperLen - 0.02, 0.01);
    addBox(leg, front ? 0.1 : 0.11, lowerLen, 0.125, hideMid, 0, -upperLen - 0.07 - lowerLen / 2, front ? 0.02 : -0.02);
    addBox(leg, 0.17, 0.095, 0.26, hide, 0, -upperLen - lowerLen - 0.11, front ? 0.07 : 0.02);
    for (const cx of [-0.055, 0, 0.055]) {
      const claw = addBox(leg, 0.035, 0.055, 0.13, rib, cx, -upperLen - lowerLen - 0.13, front ? 0.205 : 0.16);
      claw.rotation.x = 0.35;
    }
    leg.position.set(x, y, z);
    g.add(leg);
    legs.push(leg);
  };
  addLeg(-0.3, 1.25, 0.42, 0.58, 0.42, true);
  addLeg(0.3, 1.25, 0.42, 0.58, 0.42, true);
  addLeg(-0.27, 1.1, -0.46, 0.48, 0.36, false);
  addLeg(0.27, 1.1, -0.46, 0.48, 0.36, false);

  // Over-sized canine skull with blank white eyes, ears and shaggy black hair.
  const head = new THREE.Group();
  addBox(head, 0.56, 0.44, 0.48, hideMid, 0, 0, 0);
  addBox(head, 0.44, 0.28, 0.3, hide, 0, -0.03, 0.33);
  addBox(head, 0.36, 0.2, 0.44, hideMid, 0, -0.06, 0.52);
  addBox(head, 0.27, 0.13, 0.2, black, 0, 0.02, 0.77);
  for (const sx of [-1, 1]) {
    const eye = addBox(head, 0.18, 0.105, 0.045, paleEye, sx * 0.19, 0.125, 0.255, true);
    eye.rotation.z = sx * -0.2;
    addBox(head, 0.075, 0.082, 0.05, paleEye, sx * 0.275, 0.086, 0.24, true);
    addBox(head, 0.25, 0.055, 0.06, hideHi, sx * 0.19, 0.227, 0.25);
    const ear = addBox(head, 0.13, 0.36, 0.09, hide, sx * 0.24, 0.37, -0.13);
    ear.rotation.z = sx * 0.28;
    ear.rotation.x = -0.45;
  }
  addBox(head, 0.62, 0.17, 0.56, black, 0, 0.22, -0.02);
  for (let i = 0; i < 9; i += 1) {
    const x = -0.29 + i * 0.072;
    const len = 0.28 + ((i * 37) % 4) * 0.095;
    const strand = addBox(head, 0.07, len, 0.08, i % 3 === 0 ? hideHi : i % 3 === 1 ? hide : black, x, 0.13 - len / 2, -0.245 - (i % 2) * 0.035);
    strand.rotation.x = i % 2 ? 0.26 : 0.14;
    strand.rotation.z = (i - 4) * 0.035;
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const strand = addBox(head, 0.08, 0.48 + i * 0.09, 0.1, i % 2 ? hideHi : hide, sx * (0.27 + i * 0.028), -0.06 - i * 0.02, -0.06 + i * 0.12);
      strand.rotation.z = sx * (0.2 + i * 0.08);
    }
    // Loose bangs over the brow, framing the luminous white eyes.
    for (let i = 0; i < 2; i += 1) {
      const bang = addBox(head, 0.085, 0.38 + i * 0.08, 0.09, i ? hideHi : hide, sx * (0.225 - i * 0.08), 0.2 - i * 0.025, 0.24);
      bang.rotation.z = sx * (0.18 + i * 0.12);
      bang.rotation.x = 0.08;
    }
  }

  // A jaw hinged wide open, wet dark maw and two rows of needle fangs.
  const jaw = new THREE.Group();
  addBox(jaw, 0.34, 0.1, 0.5, hideMid, 0, -0.055, 0.25);
  addBox(jaw, 0.26, 0.06, 0.4, maw, 0, 0.012, 0.27, true);
  addBox(jaw, 0.1, 0.028, 0.33, 0x86404a, 0, 0.04, 0.28, true);
  for (let i = 0; i < 5; i += 1) {
    const z = 0.29 + i * 0.075;
    for (const sx of [-1, 1]) {
      addBox(jaw, 0.034, 0.07 + ((i * 3) % 3) * 0.018, 0.042, tooth, sx * (0.108 - i * 0.005), 0.075, z, true);
    }
  }
  for (const sx of [-1, 1]) addBox(jaw, 0.045, 0.125, 0.045, tooth, sx * 0.104, 0.12, 0.655, true);
  addBox(head, 0.29, 0.075, 0.38, maw, 0, -0.16, 0.43, true);
  addBox(head, 0.22, 0.045, 0.24, 0x6f2b35, 0, -0.19, 0.49, true);
  for (let i = 0; i < 5; i += 1) {
    const z = 0.3 + i * 0.075;
    for (const sx of [-1, 1]) {
      addBox(head, 0.032, 0.07 + ((i * 4) % 3) * 0.018, 0.04, tooth, sx * (0.108 - i * 0.005), -0.22, z, true);
    }
  }
  for (const sx of [-1, 1]) addBox(head, 0.05, 0.135, 0.05, tooth, sx * 0.106, -0.255, 0.675, true);
  jaw.position.set(0, -0.19, 0.13);
  jaw.rotation.x = 0.29;
  head.add(jaw);
  head.position.set(0, 1.56, 0.97);
  head.rotation.x = -0.08;
  g.add(head);

  // Wild hair strands hanging down the neck and shoulders.
  for (let i = 0; i < 7; i += 1) {
    const x = -0.27 + i * 0.09;
    const strand = addBox(g, 0.09, 0.42 + (i % 3) * 0.1, 0.11, i % 2 ? hideHi : hide, x, 1.35, 0.78 + (i % 2) * 0.05);
    strand.rotation.x = 0.22 + (i % 2) * 0.12;
    strand.rotation.z = (i - 3) * 0.055;
  }
  g.userData = { legs, head, jaw };
  return finishModel(g, 2.05);
}

function buildSmilerModel() {
  const g = new THREE.Group();
  const voidC = 0x05080a;
  const black = 0x0a1013;
  const shade = 0x121b1f;
  const edge = 0x1a282d;
  const tooth = 0xfffdf0;
  const glowEye = 0xfffbe6;
  const maw = 0x17090c;
  const claw = 0x8f978c;

  // A lanky black silhouette: narrow waist, long ribs and too-wide shoulders.
  addBox(g, 0.42, 0.34, 0.28, black, 0, 1.2, 0);
  addBox(g, 0.32, 0.44, 0.24, shade, 0, 1.55, -0.02);
  addBox(g, 0.46, 0.42, 0.3, black, 0, 1.92, -0.04);
  addBox(g, 0.64, 0.18, 0.3, shade, 0, 2.14, -0.06);
  addBox(g, 0.16, 0.5, 0.1, edge, 0, 1.71, 0.125);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const rib = addBox(g, 0.28, 0.045, 0.07, edge, sx * 0.18, 1.82 - i * 0.115, 0.095);
      rib.rotation.z = sx * 0.25;
    }
    addBox(g, 0.12, 0.24, 0.18, edge, sx * 0.43, 2.22, -0.04);
  }
  addBox(g, 0.22, 0.3, 0.22, black, 0, 2.33, -0.01);

  // The face is pure shadow: just two luminous eyes and a grin that is too wide.
  const head = new THREE.Group();
  addBox(head, 0.43, 0.5, 0.38, black, 0, 0, 0);
  addBox(head, 0.37, 0.25, 0.34, shade, 0, -0.27, 0.06);
  addBox(head, 0.32, 0.12, 0.09, shade, 0, 0.2, 0.2);
  for (const sx of [-1, 1]) {
    const eye = addBox(head, 0.15, 0.075, 0.055, glowEye, sx * 0.118, 0.13, 0.215, true);
    eye.rotation.z = sx * -0.23;
    addBox(head, 0.07, 0.07, 0.06, glowEye, sx * 0.19, 0.098, 0.205, true);
  }
  // Deep dark mouth, then a curved double row of long, uneven white fangs.
  addBox(head, 0.52, 0.21, 0.06, maw, 0, -0.105, 0.2, true);
  for (const sx of [-1, 1]) {
    const corner = addBox(head, 0.2, 0.085, 0.065, tooth, sx * 0.235, -0.035, 0.215, true);
    corner.rotation.z = sx * 0.62;
    addBox(head, 0.055, 0.05, 0.07, maw, sx * 0.273, -0.005, 0.2, true);
  }
  for (let i = 0; i < 12; i += 1) {
    const x = -0.215 + i * 0.039;
    const lift = Math.pow(Math.abs(x) / 0.24, 2) * 0.075;
    const h = 0.085 + ((i * 7) % 4) * 0.018 + (i === 2 || i === 9 ? 0.055 : 0);
    addBox(head, 0.032, h, 0.04, tooth, x, -0.06 + lift - h / 2, 0.235, true);
    addBox(head, 0.031, 0.072 + ((i * 5) % 4) * 0.02, 0.04, tooth, x, -0.195 + lift + 0.035, 0.236, true);
  }
  for (const sx of [-1, 1]) {
    addBox(head, 0.055, 0.2, 0.055, tooth, sx * 0.166, -0.09, 0.244, true).rotation.z = sx * -0.12;
    addBox(head, 0.065, 0.2, 0.08, shade, sx * 0.195, -0.18, 0.16);
  }
  const faceGlow = addSprite(head, 0xfff1c4, 0.82, 0.2);
  faceGlow.position.set(0, 0.0, 0.34);
  head.position.set(0, 2.5, 0.07);
  g.add(head);

  // Long, thin arms ending in oversized clawed hands.
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    addBox(arm, 0.135, 0.72, 0.16, shade, 0, -0.36, 0);
    addBox(arm, 0.17, 0.14, 0.17, edge, 0, -0.74, 0);
    addBox(arm, 0.105, 0.64, 0.13, black, 0, -1.07, 0.015);
    addBox(arm, 0.18, 0.2, 0.14, black, 0, -1.42, 0.03);
    for (let i = 0; i < 4; i += 1) {
      const f = addBox(arm, 0.038, 0.29 + (i % 2) * 0.065, 0.055, claw, -0.066 + i * 0.044, -1.63 - (i % 2) * 0.035, 0.06);
      f.rotation.x = 0.16 + i * 0.04;
      f.rotation.z = (i - 1.5) * -0.055;
    }
    const thumb = addBox(arm, 0.042, 0.22, 0.055, claw, sx * 0.115, -1.5, 0.055);
    thumb.rotation.z = sx * -0.62;
    arm.position.set(sx * 0.45, 2.14, -0.02);
    arm.rotation.x = -0.1;
    arm.rotation.z = sx * 0.06;
    g.add(arm);
    arms.push(arm);
  }

  // Long legs with a visible knee joint, feet and dark toes.
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    addBox(leg, 0.145, 0.56, 0.16, black, 0, -0.28, 0);
    addBox(leg, 0.17, 0.12, 0.18, shade, 0, -0.56, 0);
    addBox(leg, 0.095, 0.48, 0.115, shade, 0, -0.82, -0.005);
    addBox(leg, 0.16, 0.09, 0.31, black, 0, -1.08, 0.085);
    for (let i = 0; i < 3; i += 1) {
      addBox(leg, 0.04, 0.045, 0.09, claw, -0.052 + i * 0.052, -1.08, 0.25);
    }
    leg.position.set(sx * 0.15, 1.18, 0);
    g.add(leg);
  }
  g.userData = { arms, head };
  return finishModel(g, 2.78);
}

// ---------------------------------------------------------------------------
// v1.8 organic low-poly entities (spheres, tapered limbs, curved jaws, fang
// arcs and fur tufts instead of stacked boxes). These are original procedural
// designs inspired by the common Backrooms depictions of Hounds / Smilers.
// ---------------------------------------------------------------------------

const organicMaterialCache = new Map();

function organicMat(hex, { roughness = 0.94, flatShading = true, emissive = 0x000000, emissiveIntensity = 0 } = {}) {
  const key = `${hex}:${roughness}:${flatShading}:${emissive}:${emissiveIntensity}`;
  if (!organicMaterialCache.has(key)) {
    organicMaterialCache.set(
      key,
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness,
        metalness: 0,
        flatShading,
        emissive,
        emissiveIntensity,
      }),
    );
  }
  return organicMaterialCache.get(key);
}

function addOrganic(group, geometry, material, x = 0, y = 0, z = 0, rotation = null) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  if (rotation) mesh.rotation.set(rotation.x ?? 0, rotation.y ?? 0, rotation.z ?? 0);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

function addEllipsoid(group, x, y, z, rx, ry, rz, material, rotation = null) {
  const mesh = addOrganic(group, new THREE.SphereGeometry(1, 9, 7), material, x, y, z, rotation);
  mesh.scale.set(rx, ry, rz);
  return mesh;
}

function buildHoundOrganicModel() {
  const g = new THREE.Group();
  const hide = organicMat(0x080d0f, { roughness: 0.97, emissive: 0x05090b, emissiveIntensity: 0.65 });
  const hideLight = organicMat(0x111c1f, { roughness: 0.94, emissive: 0x060c0e, emissiveIntensity: 0.55 });
  const fur = organicMat(0x1c2a2d, { roughness: 0.98, emissive: 0x060c0d, emissiveIntensity: 0.4 });
  const bone = organicMat(0x6f7a70, { roughness: 0.82 });
  const mawMat = organicMat(0x1d0508, { roughness: 0.55, emissive: 0x0a0203, emissiveIntensity: 0.8 });
  const tongueMat = organicMat(0x5d2027, { roughness: 0.45 });
  const toothMat = getBasic(0xfff1cc);
  const eyeMat = getBasic(0xf4ffe6);
  const noseMat = organicMat(0x020303, { roughness: 0.72 });

  // Gaunt torso: sagging belly, barrel ribcage and high shoulder hump.
  addEllipsoid(g, 0, 1.0, -0.62, 0.26, 0.32, 0.36, hide);
  addEllipsoid(g, 0, 1.07, -0.2, 0.24, 0.32, 0.46, hide);
  addEllipsoid(g, 0, 1.24, 0.27, 0.36, 0.43, 0.5, hideLight);
  addEllipsoid(g, 0, 1.48, 0.38, 0.31, 0.3, 0.33, hide);
  addEllipsoid(g, 0, 1.55, 0.68, 0.23, 0.24, 0.36, hide);
  addEllipsoid(g, 0, 1.61, 0.9, 0.21, 0.21, 0.24, hideLight);

  // Exposed spine: bone-tipped vertebrae poking through the fur along the back.
  for (let i = 0; i < 9; i += 1) {
    const z = -0.92 + i * 0.15;
    const y = 1.31 + (i > 2 ? 0.12 : 0) + (z > 0.5 ? 0.08 : 0);
    addOrganic(g, new THREE.ConeGeometry(0.038, 0.2 + (i % 3) * 0.05, 5), i % 3 === 0 ? bone : hideLight, 0, y + 0.12, z, { x: -0.42 });
  }
  // Rib arches pressing through the hide at each side.
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) {
      addOrganic(g, new THREE.CylinderGeometry(0.022, 0.03, 0.46 - i * 0.035, 5), bone, sx * (0.33 - i * 0.008), 1.16, 0.06 + i * 0.16, {
        x: -0.12,
        z: sx * 0.24,
      });
    }
  }

  // Long, shaggy hair: tapered tufts sweeping back from spine, flank and neck.
  const tufts = [
    [0, 1.55, -0.8, 0.52, -0.95, 0],
    [0, 1.6, -0.5, 0.56, -0.82, 0],
    [0, 1.65, -0.18, 0.48, -0.66, 0],
    [0, 1.72, 0.1, 0.5, -0.54, 0],
    [0, 1.78, 0.38, 0.54, -0.44, 0],
    [0, 1.65, 0.62, 0.5, -0.28, 0],
    [0, 1.55, 0.94, 0.56, -0.22, 0],
    [-0.26, 1.59, 0.14, 0.5, -0.55, -0.5],
    [0.26, 1.59, 0.14, 0.5, -0.55, 0.5],
    [-0.36, 1.47, 0.33, 0.45, -0.4, -0.9],
    [0.36, 1.47, 0.33, 0.45, -0.4, 0.9],
    [-0.22, 1.5, 0.82, 0.5, -0.25, -0.25],
    [0.22, 1.5, 0.82, 0.5, -0.25, 0.25],
    [-0.23, 1.19, -0.39, 0.34, -0.85, -0.35],
    [0.23, 1.19, -0.39, 0.34, -0.85, 0.35],
    [-0.29, 1.4, -0.06, 0.36, -0.55, -0.62],
    [0.29, 1.4, -0.06, 0.36, -0.55, 0.62],
  ];
  for (let i = 0; i < tufts.length; i += 1) {
    const [x, y, z, len, rx, rz] = tufts[i];
    addOrganic(g, new THREE.ConeGeometry(0.068, len, 5), i % 4 === 0 ? fur : hideLight, x, y, z, { x: rx, z: rz });
  }

  // Tail: a curved, tapering whip with a ragged tuft at the end.
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.04, -0.82),
    new THREE.Vector3(0, 0.95, -1.14),
    new THREE.Vector3(0.03, 0.72, -1.39),
    new THREE.Vector3(-0.03, 0.46, -1.58),
    new THREE.Vector3(0.02, 0.3, -1.68),
  ]);
  addOrganic(g, new THREE.TubeGeometry(tailCurve, 12, 0.05, 5, false), hideLight);
  addOrganic(g, new THREE.ConeGeometry(0.07, 0.3, 5), fur, 0.02, 0.22, -1.77, { x: -2.5 });
  for (const sx of [-1, 1]) addOrganic(g, new THREE.ConeGeometry(0.045, 0.21, 5), hideLight, sx * 0.06, 0.35, -1.65, { x: -2.1, z: sx * 0.45 });

  // Head: faceted canine skull, hollow-looking snout and wide toothy jaw.
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.265, 0.23, 0.27, hideLight);
  addEllipsoid(head, 0, 0.005, 0.3, 0.19, 0.15, 0.3, hide);
  addEllipsoid(head, 0, 0.035, 0.615, 0.115, 0.092, 0.13, noseMat);
  addEllipsoid(head, 0, -0.08, 0.3, 0.21, 0.105, 0.31, mawMat);
  for (const sx of [-1, 1]) {
    addEllipsoid(head, sx * 0.19, 0.18, 0.218, 0.16, 0.062, 0.095, hide, { z: sx * -0.19 });
    addEllipsoid(head, sx * 0.19, 0.102, 0.236, 0.094, 0.047, 0.045, eyeMat, { z: sx * -0.23 });
    addEllipsoid(head, sx * 0.268, 0.068, 0.218, 0.038, 0.036, 0.035, eyeMat, { z: sx * -0.23 });
    // Tall swept-back ears, half buried in the mane.
    addOrganic(head, new THREE.ConeGeometry(0.082, 0.46, 5), hide, sx * 0.215, 0.3, -0.12, { x: -0.78, z: sx * 0.28 });
    // Cheek and mane tufts.
    for (let i = 0; i < 3; i += 1) {
      addOrganic(head, new THREE.ConeGeometry(0.072, 0.32 + i * 0.07, 5), i === 0 ? hideLight : fur, sx * (0.24 + i * 0.03), 0.08 - i * 0.12, -0.02 + i * 0.07, {
        x: 0.14,
        z: sx * (0.56 + i * 0.08),
      });
    }
    // Curved upper-lip teeth: cones along both sides of the muzzle.
    for (let i = 0; i < 5; i += 1) {
      const h = 0.095 + ((i * 3) % 3) * 0.023;
      addOrganic(head, new THREE.ConeGeometry(0.025, h, 5), toothMat, sx * (0.132 - i * 0.008), -0.125, 0.27 + i * 0.072, { x: Math.PI });
    }
    addOrganic(head, new THREE.ConeGeometry(0.036, 0.21, 5), toothMat, sx * 0.132, -0.19, 0.62, { x: Math.PI });
  }
  addOrganic(head, new THREE.ConeGeometry(0.082, 0.36, 5), fur, 0, 0.22, 0.05, { x: -0.95 });
  addOrganic(head, new THREE.ConeGeometry(0.07, 0.3, 5), hideLight, -0.08, 0.245, 0.0, { x: -0.95, z: -0.2 });

  // Hinged lower jaw: dark scoop with two rows of upward needles.
  const jaw = new THREE.Group();
  addEllipsoid(jaw, 0, -0.075, 0.21, 0.17, 0.062, 0.35, hideLight);
  addEllipsoid(jaw, 0, -0.04, 0.22, 0.105, 0.04, 0.24, tongueMat);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) {
      const h = 0.085 + ((i * 4) % 3) * 0.023;
      addOrganic(jaw, new THREE.ConeGeometry(0.024, h, 5), toothMat, sx * (0.11 - i * 0.007), -0.015 + h / 2, 0.26 + i * 0.07);
    }
    addOrganic(jaw, new THREE.ConeGeometry(0.033, 0.17, 5), toothMat, sx * 0.112, 0.056, 0.61);
  }
  jaw.position.set(0, -0.15, 0.1);
  jaw.rotation.x = 0.27;
  head.add(jaw);
  head.position.set(0, 1.62, 0.92);
  head.rotation.x = -0.07;
  g.add(head);

  // Four long, jointed legs ending in pale hooked claws.
  const legs = [];
  const makeLeg = (sx, z, pivotY, upperLen, lowerLen, front) => {
    const leg = new THREE.Group();
    const upper = addOrganic(leg, new THREE.CylinderGeometry(0.077, 0.056, upperLen, 6), hide, 0, -upperLen / 2, 0);
    upper.rotation.x = front ? 0.15 : -0.1;
    addEllipsoid(leg, 0, -upperLen, front ? 0.045 : -0.025, 0.08, 0.07, 0.08, hideLight);
    const lower = addOrganic(
      leg,
      new THREE.CylinderGeometry(0.05, 0.034, lowerLen, 6),
      hideLight,
      0,
      -upperLen - lowerLen / 2 - 0.03,
      front ? 0.07 : 0.02,
      { x: front ? 0.22 : -0.15 },
    );
    addEllipsoid(leg, 0, -upperLen - lowerLen - 0.075, front ? 0.125 : 0.045, 0.09, 0.055, 0.155, hide);
    for (const cx of [-0.052, 0, 0.052]) {
      addOrganic(leg, new THREE.ConeGeometry(0.024, 0.15, 5), bone, cx, -upperLen - lowerLen - 0.095, front ? 0.27 : 0.19, { x: 1.93 });
    }
    leg.position.set(sx * 0.3, pivotY, z);
    g.add(leg);
    legs.push(leg);
    void lower;
  };
  makeLeg(-1, 0.39, 1.27, 0.62, 0.5, true);
  makeLeg(1, 0.39, 1.27, 0.62, 0.5, true);
  makeLeg(-1, -0.45, 1.1, 0.55, 0.42, false);
  makeLeg(1, -0.45, 1.1, 0.55, 0.42, false);
  g.userData = { legs, head, jaw };
  return finishModel(g, 2.05);
}

function buildSmilerOrganicModel() {
  const g = new THREE.Group();
  const shadow = organicMat(0x06080a, { roughness: 0.96, emissive: 0x030506, emissiveIntensity: 0.9 });
  const shadow2 = organicMat(0x0d1316, { roughness: 0.92, emissive: 0x05090b, emissiveIntensity: 0.7 });
  const clawMat = organicMat(0x8d9388, { roughness: 0.82 });
  const mawMat = organicMat(0x190a0d, { roughness: 0.6, emissive: 0x0c0406, emissiveIntensity: 0.7 });
  const toothMat = getBasic(0xfff8e4);
  const eyeMat = getBasic(0xfff6dc);

  // Narrow, elongated torso with a spine-like ridge and too-wide shoulders.
  addEllipsoid(g, 0, 1.12, 0, 0.19, 0.22, 0.16, shadow);
  addEllipsoid(g, 0, 1.5, -0.02, 0.13, 0.3, 0.11, shadow2);
  addEllipsoid(g, 0, 1.9, -0.04, 0.235, 0.33, 0.16, shadow);
  addEllipsoid(g, 0, 2.15, -0.05, 0.33, 0.11, 0.155, shadow2);
  addEllipsoid(g, 0, 2.3, 0, 0.075, 0.19, 0.075, shadow);
  for (let i = 0; i < 5; i += 1) {
    addOrganic(g, new THREE.ConeGeometry(0.032, 0.2, 5), shadow2, 0, 1.55 + i * 0.13, -0.13, { x: -0.9 });
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      addOrganic(g, new THREE.CylinderGeometry(0.018, 0.025, 0.28, 5), shadow2, sx * 0.17, 1.8 - i * 0.105, 0.095, { z: sx * 0.38 });
    }
    // Wispy shadow tendrils sweeping down from the shoulders.
    for (let i = 0; i < 2; i += 1) {
      addOrganic(g, new THREE.ConeGeometry(0.036, 0.62 + i * 0.16, 5), shadow2, sx * (0.33 + i * 0.045), 2.04 - i * 0.07, -0.14 - i * 0.06, {
        x: -0.48,
        z: sx * (0.42 + i * 0.18),
      });
    }
  }

  // The face is made of darkness, a crescent of teeth, and two luminous eyes.
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.215, 0.27, 0.2, shadow2);
  addEllipsoid(head, 0, -0.22, 0.025, 0.17, 0.13, 0.17, shadow);
  addEllipsoid(head, 0, -0.14, 0.155, 0.24, 0.14, 0.06, mawMat);
  for (const sx of [-1, 1]) {
    addEllipsoid(head, sx * 0.105, 0.17, 0.155, 0.14, 0.038, 0.045, shadow, { z: sx * -0.21 });
    addEllipsoid(head, sx * 0.105, 0.105, 0.182, 0.088, 0.041, 0.027, eyeMat, { z: sx * -0.26 });
    addEllipsoid(head, sx * 0.172, 0.068, 0.17, 0.045, 0.032, 0.025, eyeMat, { z: sx * -0.26 });
  }
  for (let i = 0; i < 17; i += 1) {
    const t = i / 16 - 0.5;
    const ang = t * 2.16;
    const x = 0.265 * Math.sin(ang);
    const arch = -0.15 - 0.115 * Math.cos(ang);
    const upperH = 0.075 + ((i * 5) % 4) * 0.019 + (i === 3 || i === 13 ? 0.055 : 0);
    addOrganic(head, new THREE.ConeGeometry(0.026, upperH, 5), toothMat, x, arch + 0.07 - upperH / 2, 0.175, { x: Math.PI });
    const lowerH = 0.065 + ((i * 7) % 3) * 0.023;
    addOrganic(head, new THREE.ConeGeometry(0.024, lowerH, 5), toothMat, x, arch - 0.07 + lowerH / 2, 0.177);
  }
  for (const sx of [-1, 1]) {
    addOrganic(head, new THREE.ConeGeometry(0.032, 0.19, 5), toothMat, sx * 0.185, -0.16, 0.176, { x: Math.PI, z: sx * 0.42 });
  }
  const faceGlow = addSprite(head, 0xfff1c9, 0.84, 0.17);
  faceGlow.position.set(0, 0.0, 0.29);
  head.position.set(0, 2.46, 0.045);
  g.add(head);

  // Long arms: thin tapered forearms, elbow knuckles and five bony fingers.
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    const shoulder = addEllipsoid(arm, 0, -0.04, 0, 0.083, 0.09, 0.09, shadow2);
    void shoulder;
    addOrganic(arm, new THREE.CylinderGeometry(0.074, 0.053, 0.55, 6), shadow, 0, -0.31, 0);
    addEllipsoid(arm, 0, -0.61, 0, 0.078, 0.07, 0.08, shadow2);
    addOrganic(arm, new THREE.CylinderGeometry(0.052, 0.035, 0.62, 6), shadow, 0, -0.95, 0.01);
    addEllipsoid(arm, 0, -1.29, 0.025, 0.085, 0.105, 0.065, shadow2);
    for (let i = 0; i < 4; i += 1) {
      addOrganic(arm, new THREE.ConeGeometry(0.021, 0.29 + (i % 2) * 0.075, 5), clawMat, -0.06 + i * 0.04, -1.48 - (i % 2) * 0.035, 0.055, {
        x: 1.52 + i * 0.04,
        z: (i - 1.5) * -0.06,
      });
    }
    addOrganic(arm, new THREE.ConeGeometry(0.024, 0.23, 5), clawMat, sx * 0.092, -1.36, 0.055, { z: sx * -0.9 });
    arm.position.set(sx * 0.37, 2.14, -0.02);
    arm.rotation.x = -0.12;
    arm.rotation.z = sx * 0.08;
    g.add(arm);
    arms.push(arm);
  }

  // Long, spindly legs with pointed toes.
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    addOrganic(leg, new THREE.CylinderGeometry(0.065, 0.045, 0.55, 6), shadow, 0, -0.275, 0);
    addEllipsoid(leg, 0, -0.56, 0, 0.065, 0.06, 0.065, shadow2);
    addOrganic(leg, new THREE.CylinderGeometry(0.044, 0.031, 0.46, 6), shadow2, 0, -0.82, -0.005);
    addEllipsoid(leg, 0, -1.075, 0.08, 0.07, 0.06, 0.17, shadow);
    for (let i = 0; i < 3; i += 1) {
      addOrganic(leg, new THREE.ConeGeometry(0.025, 0.15, 5), clawMat, -0.05 + i * 0.05, -1.08, 0.24, { x: 1.55 });
    }
    leg.position.set(sx * 0.14, 1.16, 0);
    g.add(leg);
  }
  g.userData = { arms, head };
  return finishModel(g, 2.82);
}

function buildPlayerModel(colorHex) {
  const g = new THREE.Group();
  const color = new THREE.Color(colorHex || '#f2c14e');
  const jerseyHex = color.getHex();
  const dark = 0x31383a;
  const skin = 0xd7ad8b;
  const head = new THREE.Group();
  addBox(head, 0.46, 0.46, 0.46, skin, 0, 0, 0);
  addBox(head, 0.48, 0.15, 0.48, 0x3b2c22, 0, 0.18, 0);
  addBox(head, 0.065, 0.065, 0.03, 0x27211d, -0.11, 0.02, 0.24);
  addBox(head, 0.065, 0.065, 0.03, 0x27211d, 0.11, 0.02, 0.24);
  addBox(head, 0.17, 0.035, 0.03, 0x8c5d4d, 0, -0.12, 0.24);
  head.position.set(0, 1.73, 0);
  g.add(head);
  addBox(g, 0.54, 0.72, 0.3, jerseyHex, 0, 1.12, 0);
  addBox(g, 0.56, 0.11, 0.32, 0x262b2d, 0, 0.79, 0);
  const armLeft = new THREE.Group();
  addBox(armLeft, 0.18, 0.61, 0.2, jerseyHex, 0, -0.27, 0);
  addBox(armLeft, 0.19, 0.2, 0.21, skin, 0, -0.67, 0);
  armLeft.position.set(-0.38, 1.44, 0);
  g.add(armLeft);
  const armRight = new THREE.Group();
  addBox(armRight, 0.18, 0.61, 0.2, jerseyHex, 0, -0.27, 0);
  addBox(armRight, 0.19, 0.2, 0.21, skin, 0, -0.67, 0);
  armRight.position.set(0.38, 1.44, 0);
  g.add(armRight);
  const legLeft = new THREE.Group();
  addBox(legLeft, 0.21, 0.7, 0.23, dark, 0, -0.35, 0);
  legLeft.position.set(-0.14, 0.79, 0);
  g.add(legLeft);
  const legRight = new THREE.Group();
  addBox(legRight, 0.21, 0.7, 0.23, dark, 0, -0.35, 0);
  legRight.position.set(0.14, 0.79, 0);
  g.add(legRight);
  const lamp = addSprite(armRight, 0xfff0b0, 1.3, 0.55);
  lamp.position.set(0, -0.78, 0.22);
  lamp.visible = false;
  g.userData = { armLeft, armRight, legLeft, legRight, lamp };
  return finishModel(g, 2.0);
}

// ---------------------------------------------------------------------------
// Additional Backrooms-inspired entities: floating Smiler face, Partygoers,
// Skin-Stealers, Facelings, Bacteria / Howler and the Level ! Clump.
// Again: original procedural shapes, not copied game assets.
// ---------------------------------------------------------------------------

function buildMonsterModel(type) {
  switch (type) {
    case 'smiler':
      return buildSmilerFaceModel();
    case 'faceling':
      return buildFacelingModel();
    case 'partygoer':
      return buildPartygoerModel();
    case 'skinstealer':
      return buildSkinStealerModel();
    case 'bacteria':
      return buildBacteriaModel();
    case 'clump':
      return buildClumpModel();
    case 'watcher':
      return buildWatcherModel();
    case 'scratcher':
      return buildScratcherModel();
    case 'spider':
      return buildSpiderModel();
    case 'deathmoth':
      return buildDeathmothModel();
    case 'wretch':
      return buildWretchModel();
    case 'bone_thief':
      return buildBoneThiefModel();
    case 'party_host':
      return buildPartyHostModel();
    case 'killjoy':
      return buildKilljoyModel();
    case 'kitty':
      return buildKittyModel();
    case 'jester':
      return buildJesterModel();
    case 'window':
      return buildWindowModel();
    default:
      return buildHoundOrganicModel();
  }
}

function buildSmilerFaceModel() {
  const g = new THREE.Group();
  const face = new THREE.Group();
  const tooth = getBasic(0xfff8e4);
  const eyeMat = getBasic(0xfff6dc);
  const mawMat = organicMat(0x07090b, { roughness: 0.7 });
  const shadowDark = new THREE.MeshBasicMaterial({ color: 0x030506, transparent: true, opacity: 0.3, depthWrite: false });
  // A dark oval behind the grin gives the floating teeth a readable void.
  addEllipsoid(face, 0, -0.08, -0.02, 0.52, 0.23, 0.04, mawMat);
  for (const sx of [-1, 1]) {
    addEllipsoid(face, sx * 0.19, 0.25, 0.035, 0.145, 0.07, 0.03, eyeMat, { z: sx * -0.24 });
    addEllipsoid(face, sx * 0.3, 0.21, 0.03, 0.058, 0.042, 0.025, eyeMat, { z: sx * -0.24 });
  }
  // Crescent grin: two rows of cone teeth on an upward-curving arc.
  for (let i = 0; i < 21; i += 1) {
    const t = i / 20 - 0.5;
    const ang = t * 2.2;
    const x = 0.43 * Math.sin(ang);
    const arch = 0.12 - 0.35 * Math.cos(ang);
    const upperH = 0.08 + ((i * 5) % 4) * 0.019 + (i === 3 || i === 17 ? 0.06 : 0);
    addOrganic(face, new THREE.ConeGeometry(0.028, upperH, 5), tooth, x, arch + 0.075 - upperH / 2, 0.055, { x: Math.PI });
    const lowerH = 0.065 + ((i * 7) % 3) * 0.022;
    addOrganic(face, new THREE.ConeGeometry(0.025, lowerH, 5), tooth, x, arch - 0.095 + lowerH / 2, 0.057);
  }
  // Hard smile-line teeth at both corners, like hooks of light in the dark.
  for (const sx of [-1, 1]) {
    addOrganic(face, new THREE.ConeGeometry(0.033, 0.2, 5), tooth, sx * 0.39, -0.035, 0.055, { x: Math.PI, z: sx * 0.48 });
  }
  // Shadow “body”: a soft billow of darkness behind and below the face.
  const puffs = [];
  for (const [x, y, z, rx, ry, rz] of [
    [0, 0, -0.28, 0.62, 0.5, 0.08],
    [-0.28, 0.1, -0.34, 0.36, 0.44, 0.08],
    [0.3, 0.02, -0.36, 0.33, 0.4, 0.08],
    [0, -0.42, -0.3, 0.46, 0.29, 0.08],
    [-0.1, 0.36, -0.33, 0.3, 0.25, 0.07],
  ]) {
    puffs.push(addEllipsoid(face, x, y, z, rx, ry, rz, shadowDark));
  }
  for (const sx of [-1, 1]) {
    addOrganic(face, new THREE.ConeGeometry(0.09, 0.66, 5), shadowDark, sx * 0.24, -0.62, -0.27, { x: Math.PI, z: sx * 0.22 });
  }
  const glow = addSprite(face, 0xfff2ce, 1.7, 0.25);
  glow.position.set(0, 0.02, 0.1);
  face.scale.setScalar(1.5);
  face.position.set(0, 1.78, 0);
  g.add(face);
  g.userData = { family: 'smiler', shadowPuffs: puffs, face };
  return finishModel(g, 2.15);
}

function buildFacelingModel() {
  const g = new THREE.Group();
  const suit = organicMat(0x343c45, { roughness: 0.92 });
  const suitDark = organicMat(0x242b33, { roughness: 0.93 });
  const shirt = organicMat(0xe0dbcc, { roughness: 0.8 });
  const tie = organicMat(0x8b3038, { roughness: 0.72 });
  const skin = organicMat(0xd7c7b7, { roughness: 0.7, emissive: 0x0e0d0c, emissiveIntensity: 0.25, flatShading: false });
  addEllipsoid(g, 0, 1.37, 0, 0.3, 0.43, 0.19, suit);
  addEllipsoid(g, 0, 0.98, 0, 0.24, 0.2, 0.18, suitDark);
  addEllipsoid(g, 0, 1.52, 0.15, 0.13, 0.3, 0.05, shirt);
  addOrganic(g, new THREE.ConeGeometry(0.05, 0.32, 4), tie, 0, 1.48, 0.2, { x: Math.PI });
  addOrganic(g, new THREE.CylinderGeometry(0.07, 0.075, 0.14, 6), skin, 0, 1.79, 0);
  // Completely smooth, featureless head.
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.185, 0.245, 0.185, skin);
  addEllipsoid(head, 0, -0.09, 0.03, 0.15, 0.12, 0.15, skin);
  head.position.set(0, 2.01, 0.015);
  head.userData.baseX = -0.05;
  g.add(head);
  const arms = [];
  const legs = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    addOrganic(arm, new THREE.CylinderGeometry(0.085, 0.07, 0.58, 6), suit, 0, -0.29, 0);
    addEllipsoid(arm, 0, -0.6, 0.01, 0.07, 0.065, 0.075, suit);
    addOrganic(arm, new THREE.CylinderGeometry(0.066, 0.05, 0.52, 6), suitDark, 0, -0.88, 0.02);
    addEllipsoid(arm, 0, -1.16, 0.04, 0.06, 0.095, 0.065, skin);
    arm.position.set(sx * 0.355, 1.62, 0);
    arm.userData.baseX = 0.04;
    arm.userData.baseZ = sx * 0.07;
    g.add(arm);
    arms.push(arm);
    const leg = new THREE.Group();
    addOrganic(leg, new THREE.CylinderGeometry(0.085, 0.065, 0.52, 6), suit, 0, -0.26, 0);
    addOrganic(leg, new THREE.CylinderGeometry(0.06, 0.05, 0.36, 6), suitDark, 0, -0.7, 0.015);
    addEllipsoid(leg, 0, -0.88, 0.075, 0.08, 0.055, 0.155, organicMat(0x141619, { roughness: 0.6 }));
    leg.position.set(sx * 0.135, 0.94, 0);
    g.add(leg);
    legs.push(leg);
  }
  g.userData = { family: 'humanoid', arms, legs, head };
  return finishModel(g, 2.15);
}

function buildPartygoerModel() {
  const g = new THREE.Group();
  const yellow = organicMat(0xffd53f, { roughness: 0.6, emissive: 0x5c4300, emissiveIntensity: 0.22, flatShading: false });
  const yellowDark = organicMat(0xe6b52f, { roughness: 0.58, emissive: 0x3d2d00, emissiveIntensity: 0.18, flatShading: false });
  const ink = getBasic(0x1e1410);
  const tooth = getBasic(0xfff6d8);
  addEllipsoid(g, 0, 1.37, 0, 0.29, 0.45, 0.19, yellow);
  addEllipsoid(g, 0, 0.98, 0, 0.22, 0.2, 0.17, yellowDark);
  addOrganic(g, new THREE.CylinderGeometry(0.08, 0.09, 0.15, 6), yellowDark, 0, 1.8, 0);
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.2, 0.245, 0.19, yellow);
  for (const sx of [-1, 1]) addEllipsoid(head, sx * 0.085, 0.075, 0.17, 0.036, 0.055, 0.03, ink, { z: sx * -0.18 });
  // An unnaturally wide carved grin, ink-dark with little square teeth.
  for (let i = 0; i < 9; i += 1) {
    const t = i / 8 - 0.5;
    const arch = -0.075 - 0.06 * Math.cos(t * 2.6);
    addEllipsoid(head, t * 0.31, arch, 0.172, 0.035, 0.038, 0.03, ink, { z: t * -0.55 });
    addBox(head, 0.034, 0.032, 0.025, 0xfff8e0, t * 0.27, arch + 0.018, 0.195, true);
  }
  const hat = new THREE.Group();
  addOrganic(hat, new THREE.ConeGeometry(0.17, 0.45, 8), organicMat(0xff70a8, { roughness: 0.6 }), 0, 0.2, 0);
  addOrganic(hat, new THREE.TorusGeometry(0.135, 0.03, 5, 12), organicMat(0x7ce6e0, { roughness: 0.5 }), 0, 0.06, 0, { x: Math.PI / 2 });
  addEllipsoid(hat, 0, 0.44, 0, 0.06, 0.06, 0.06, organicMat(0x7ce6e0, { roughness: 0.5 }));
  hat.position.set(0.03, 0.2, 0);
  hat.rotation.z = -0.16;
  head.add(hat);
  head.position.set(0, 2.02, 0.01);
  g.add(head);
  const arms = [];
  const legs = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    addOrganic(arm, new THREE.CylinderGeometry(0.07, 0.057, 0.54, 6), yellow, 0, -0.27, 0);
    addEllipsoid(arm, 0, -0.57, 0, 0.066, 0.065, 0.07, yellowDark);
    addOrganic(arm, new THREE.CylinderGeometry(0.055, 0.046, 0.5, 6), yellow, 0, -0.84, 0.01);
    addEllipsoid(arm, 0, -1.11, 0.02, 0.07, 0.085, 0.07, yellowDark);
    // A pair of party balloons tied to the right hand (left in the model's local space).
    if (sx === -1) {
      for (const [bx, by, bz, color] of [[-0.16, -1.48, 0.06, 0xff7fae], [0.1, -1.6, -0.05, 0x7ce6e0]]) {
        addOrganic(arm, new THREE.CylinderGeometry(0.008, 0.008, 0.7, 4), getMat(0xc3c8c0), bx, by + 0.3, bz);
        const balloon = addEllipsoid(arm, bx, by, bz, 0.19, 0.24, 0.19, organicMat(color, { roughness: 0.3, flatShading: false }));
        balloon.material.emissive = new THREE.Color(color);
        balloon.material.emissiveIntensity = 0.1;
      }
    }
    arm.position.set(sx * 0.34, 1.62, 0);
    arm.userData.baseX = 0.05;
    arm.userData.baseZ = sx * 0.13;
    g.add(arm);
    arms.push(arm);
    const leg = new THREE.Group();
    addOrganic(leg, new THREE.CylinderGeometry(0.083, 0.063, 0.5, 6), yellow, 0, -0.25, 0);
    addOrganic(leg, new THREE.CylinderGeometry(0.055, 0.047, 0.36, 6), yellowDark, 0, -0.67, 0);
    addEllipsoid(leg, 0, -0.86, 0.075, 0.077, 0.05, 0.155, organicMat(0x632a56, { roughness: 0.6 }));
    leg.position.set(sx * 0.135, 0.92, 0);
    g.add(leg);
    legs.push(leg);
  }
  g.userData = { family: 'humanoid', arms, legs, head };
  return finishModel(g, 2.68);
}

function buildSkinStealerModel() {
  const g = new THREE.Group();
  const skin = organicMat(0xb7ada2, { roughness: 0.78, emissive: 0x11100f, emissiveIntensity: 0.2, flatShading: false });
  const skinDark = organicMat(0x8e8178, { roughness: 0.85, flatShading: false });
  const mawMat = organicMat(0x240b0e, { roughness: 0.58, emissive: 0x0f0507, emissiveIntensity: 0.6 });
  const tooth = getBasic(0xfff1d7);
  addEllipsoid(g, 0, 1.42, 0, 0.28, 0.46, 0.17, skinDark);
  addEllipsoid(g, 0, 0.98, 0, 0.21, 0.19, 0.16, skin);
  addOrganic(g, new THREE.CylinderGeometry(0.07, 0.08, 0.14, 6), skinDark, 0, 1.85, 0);
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.18, 0.24, 0.17, skin);
  // The long vertical mouth runs from the chin all the way down the front.
  addEllipsoid(g, 0, 1.58, 0.16, 0.115, 0.52, 0.065, mawMat);
  addEllipsoid(head, 0, -0.12, 0.145, 0.095, 0.15, 0.065, mawMat);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 14; i += 1) {
      const y = 1.06 + i * 0.075;
      const h = 0.058 + ((i * 3) % 3) * 0.018;
      addOrganic(g, new THREE.ConeGeometry(0.025, h, 5), tooth, sx * 0.108, y, 0.19, { z: sx * (Math.PI / 2) });
    }
    addEllipsoid(head, sx * 0.068, 0.14, 0.139, 0.02, 0.028, 0.02, organicMat(0x6d5d54, { roughness: 0.9 }));
  }
  head.position.set(0, 2.0, 0.01);
  head.userData.baseX = 0.08;
  g.add(head);
  const arms = [];
  const legs = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    addOrganic(arm, new THREE.CylinderGeometry(0.068, 0.05, 0.6, 6), skinDark, 0, -0.3, 0);
    addEllipsoid(arm, 0, -0.62, 0, 0.06, 0.06, 0.065, skin);
    addOrganic(arm, new THREE.CylinderGeometry(0.05, 0.035, 0.6, 6), skin, 0, -0.94, 0.015);
    addEllipsoid(arm, 0, -1.28, 0.03, 0.065, 0.095, 0.07, skinDark);
    for (let i = 0; i < 4; i += 1) {
      addOrganic(arm, new THREE.ConeGeometry(0.02, 0.2 + (i % 2) * 0.06, 5), organicMat(0x7e756d, { roughness: 0.86 }), -0.05 + i * 0.034, -1.46 - (i % 2) * 0.03, 0.06, { x: 1.5 });
    }
    arm.position.set(sx * 0.34, 1.63, 0);
    arm.userData.baseX = 0.03;
    arm.userData.baseZ = sx * 0.09;
    g.add(arm);
    arms.push(arm);
    const leg = new THREE.Group();
    addOrganic(leg, new THREE.CylinderGeometry(0.078, 0.06, 0.52, 6), skinDark, 0, -0.26, 0);
    addOrganic(leg, new THREE.CylinderGeometry(0.052, 0.042, 0.36, 6), skin, 0, -0.7, 0);
    addEllipsoid(leg, 0, -0.89, 0.07, 0.075, 0.052, 0.15, skinDark);
    leg.position.set(sx * 0.13, 0.94, 0);
    g.add(leg);
    legs.push(leg);
  }
  g.userData = { family: 'humanoid', arms, legs, head };
  return finishModel(g, 2.28);
}

function buildBacteriaModel() {
  const g = new THREE.Group();
  const steel = organicMat(0x718081, { roughness: 0.68, emissive: 0x121a1b, emissiveIntensity: 0.3, flatShading: true });
  const steelDark = organicMat(0x3e5052, { roughness: 0.52, flatShading: true });
  const wire = organicMat(0x2d3c3f, { roughness: 0.42 });
  const mawMat = organicMat(0x0e1314, { roughness: 0.5 });
  const tooth = getBasic(0xe9f2de);
  addEllipsoid(g, 0, 1.45, 0, 0.28, 0.47, 0.18, steelDark);
  addEllipsoid(g, 0, 1.02, 0, 0.21, 0.21, 0.16, steel);
  addOrganic(g, new THREE.CylinderGeometry(0.075, 0.1, 0.3, 6), steelDark, 0, 1.94, 0);
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.165, 0.225, 0.15, steel);
  for (const sx of [-1, 1]) addEllipsoid(head, sx * 0.2, -0.1, 0, 0.06, 0.14, 0.07, steelDark);
  head.position.set(0, 2.15, 0.02);
  g.add(head);
  addEllipsoid(g, 0, 1.57, 0.17, 0.125, 0.29, 0.06, mawMat);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 8; i += 1) {
      const y = 1.32 + i * 0.068;
      addOrganic(g, new THREE.ConeGeometry(0.024, 0.06 + (i % 3) * 0.02, 5), tooth, sx * 0.107, y, 0.195, { z: sx * (Math.PI / 2) });
    }
  }
  const arms = [];
  const legs = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    addOrganic(arm, new THREE.CylinderGeometry(0.062, 0.045, 0.58, 6), steelDark, 0, -0.29, 0);
    addEllipsoid(arm, 0, -0.6, 0, 0.066, 0.06, 0.07, steel);
    addOrganic(arm, new THREE.CylinderGeometry(0.045, 0.032, 0.5, 6), steel, 0, -0.88, 0.01);
    // A hand of long cable-like tendrils instead of fingers.
    for (let i = 0; i < 5; i += 1) {
      const angle = -0.7 + i * 0.34;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.04 + i * 0.02, -1.11, 0.02),
        new THREE.Vector3(angle * 0.13, -1.34, 0.07 + i * 0.008),
        new THREE.Vector3(angle * 0.3, -1.54, 0.12 + (i % 2) * 0.06),
      ]);
      addOrganic(arm, new THREE.TubeGeometry(curve, 6, 0.014, 4, false), wire);
      addOrganic(arm, new THREE.ConeGeometry(0.026, 0.13, 4), steel, angle * 0.35, -1.61, 0.14 + (i % 2) * 0.06, { x: 0.35 });
    }
    arm.position.set(sx * 0.35, 1.72, 0);
    arm.userData.baseX = 0.02;
    arm.userData.baseZ = sx * 0.17;
    g.add(arm);
    arms.push(arm);
    const leg = new THREE.Group();
    addOrganic(leg, new THREE.CylinderGeometry(0.075, 0.056, 0.53, 6), steelDark, 0, -0.265, 0);
    addOrganic(leg, new THREE.CylinderGeometry(0.05, 0.038, 0.36, 6), steel, 0, -0.7, 0);
    addEllipsoid(leg, 0, -0.895, 0.075, 0.07, 0.05, 0.145, steelDark);
    leg.position.set(sx * 0.135, 0.95, 0);
    g.add(leg);
    legs.push(leg);
  }
  g.userData = { family: 'humanoid', arms, legs, head };
  return finishModel(g, 2.45);
}

function buildClumpModel() {
  const g = new THREE.Group();
  const flesh = organicMat(0x7d4b50, { roughness: 0.88, emissive: 0x160b0c, emissiveIntensity: 0.35 });
  const fleshDark = organicMat(0x54323a, { roughness: 0.9 });
  const bone = organicMat(0xb5ad9c, { roughness: 0.78 });
  const mawMat = organicMat(0x260a0d, { roughness: 0.52 });
  const tooth = getBasic(0xfff3d5);
  const ink = getBasic(0x16100f);
  const body = new THREE.Group();
  g.add(body);
  addEllipsoid(body, 0, 0.92, 0, 0.64, 0.54, 0.6, flesh);
  addEllipsoid(body, -0.45, 0.82, -0.15, 0.38, 0.33, 0.36, fleshDark);
  addEllipsoid(body, 0.42, 0.96, -0.2, 0.35, 0.38, 0.34, flesh);
  addEllipsoid(body, 0.05, 1.34, -0.12, 0.46, 0.3, 0.38, fleshDark);
  // Three little skulls fused into the mass.
  for (const [x, y, z, size] of [[-0.28, 1.35, 0.25, 0.2], [0.36, 1.28, 0.28, 0.17], [0.02, 1.55, 0.02, 0.19]]) {
    addEllipsoid(body, x, y, z, size, size * 1.08, size, bone);
    for (const sx of [-1, 1]) addEllipsoid(body, x + sx * size * 0.35, y + size * 0.05, z + size * 0.78, size * 0.2, size * 0.24, size * 0.2, ink);
  }
  // A huge vertical maw in the centre, with over-sized upper and lower teeth.
  addEllipsoid(body, 0, 0.98, 0.47, 0.36, 0.3, 0.17, mawMat);
  const jaw = new THREE.Group();
  addEllipsoid(jaw, 0, -0.1, 0.36, 0.31, 0.13, 0.21, fleshDark);
  for (let i = 0; i < 10; i += 1) {
    const t = i / 9 - 0.5;
    const x = t * 0.58;
    const arch = 0.98 + 0.2 - 0.12 * Math.cos(t * 2.5);
    const h = 0.17 + ((i * 3) % 3) * 0.04;
    addOrganic(body, new THREE.ConeGeometry(0.045, h, 5), tooth, x, arch - h / 2, 0.62, { x: Math.PI });
    addOrganic(jaw, new THREE.ConeGeometry(0.04, 0.14 + (i % 2) * 0.04, 5), tooth, x * 0.86, 0.02, 0.2);
  }
  jaw.position.set(0, 0.74, 0.18);
  jaw.userData.baseX = 0.04;
  body.add(jaw);
  // Mismatched arms and legs jutting out of the clump.
  const limbs = [];
  const limbSpecs = [
    [-0.58, 1.05, -0.05, -0.9, 0.3], [0.6, 1.08, -0.15, -0.8, -0.35], [-0.5, 0.65, 0.18, 0.45, 0.7],
    [0.52, 0.62, 0.2, 0.5, -0.72], [-0.2, 0.55, 0.28, 0.25, 0.25], [0.18, 0.62, -0.42, -0.35, -0.25],
  ];
  for (const [x, y, z, restX, restZ] of limbSpecs) {
    const limb = new THREE.Group();
    addOrganic(limb, new THREE.CylinderGeometry(0.09, 0.065, 0.52, 6), fleshDark, 0, -0.26, 0);
    addEllipsoid(limb, 0, -0.54, 0, 0.075, 0.07, 0.075, bone);
    addOrganic(limb, new THREE.CylinderGeometry(0.06, 0.045, 0.42, 6), flesh, 0, -0.77, 0.015);
    addEllipsoid(limb, 0, -0.99, 0.04, 0.075, 0.06, 0.11, bone);
    limb.position.set(x, y, z);
    limb.rotation.x = restX;
    limb.rotation.z = restZ;
    limb.userData.baseX = restX;
    limb.userData.baseZ = restZ;
    body.add(limb);
    limbs.push(limb);
  }
  g.userData = { family: 'clump', body, limbs, jaw };
  return finishModel(g, 1.95);
}

// ---------------------------------------------------------------------------
// v1.16 entities built for the kill-cam roster: Window Watcher, Scratcher,
// Deathmoth and Wretch. These are original procedural designs based on the
// silhouette notes from the reference compilation, not ripped game assets.
// ---------------------------------------------------------------------------
function buildWatcherModel() {
  const g = new THREE.Group();
  const voidMat = organicMat(0x05070b, { roughness: 0.98, emissive: 0x020305, emissiveIntensity: 0.5 });
  const dark = organicMat(0x0b1118, { roughness: 0.95, emissive: 0x05080c, emissiveIntensity: 0.4 });
  const edge = organicMat(0x1b2531, { roughness: 0.9 });
  const redEye = getBasic(0xff3424);
  const redCore = getBasic(0xffc2a8);
  addEllipsoid(g, 0, 1.45, 0, 0.27, 0.56, 0.19, dark);
  addEllipsoid(g, 0, 1.55, 0.08, 0.2, 0.34, 0.12, edge);
  addEllipsoid(g, 0, 2.02, -0.01, 0.36, 0.15, 0.17, dark);
  addOrganic(g, new THREE.CylinderGeometry(0.07, 0.085, 0.24, 6), voidMat, 0, 2.25, 0);
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.21, 0.3, 0.2, voidMat);
  addEllipsoid(head, 0, -0.16, 0.02, 0.15, 0.15, 0.16, dark);
  for (const sx of [-1, 1]) {
    addEllipsoid(head, sx * 0.085, 0.06, 0.185, 0.055, 0.075, 0.035, redEye);
    addEllipsoid(head, sx * 0.085, 0.06, 0.215, 0.022, 0.036, 0.014, redCore);
    const eyeGlow = addSprite(head, 0xff2c1d, 0.75, 0.4);
    eyeGlow.position.set(sx * 0.085, 0.06, 0.22);
    addOrganic(head, new THREE.ConeGeometry(0.07, 0.34, 5), dark, sx * 0.19, 0.2, -0.08, { z: sx * 0.5, x: -0.2 });
    // The thin slit mouth.
    for (let i = 0; i < 5; i += 1) {
      addOrganic(head, new THREE.ConeGeometry(0.012, 0.035 + ((i * 3) % 2) * 0.012, 4), getBasic(0xd9c9b2), -0.04 + i * 0.02, -0.19, 0.2, { x: Math.PI });
    }
  }
  addEllipsoid(head, 0, -0.184, 0.163, 0.055, 0.015, 0.025, organicMat(0x210609, { roughness: 0.5 }));
  head.position.set(0, 2.5, 0.02);
  g.add(head);
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    addOrganic(arm, new THREE.CylinderGeometry(0.07, 0.045, 0.64, 6), dark, 0, -0.32, 0);
    addEllipsoid(arm, 0, -0.66, 0, 0.065, 0.06, 0.07, edge);
    addOrganic(arm, new THREE.CylinderGeometry(0.043, 0.028, 0.64, 6), edge, 0, -0.99, 0.02);
    addEllipsoid(arm, 0, -1.33, 0.04, 0.06, 0.09, 0.05, dark);
    for (let i = 0; i < 4; i += 1) {
      const finger = addBox(arm, 0.025, 0.27 + (i % 2) * 0.06, 0.03, 0xb9c3c9, -0.054 + i * 0.036, -1.55 - (i % 2) * 0.03, 0.06);
      finger.rotation.x = 0.18;
      finger.rotation.z = (i - 1.5) * -0.08;
    }
    arm.position.set(sx * 0.38, 2.04, 0);
    arm.userData.baseX = 0.04;
    arm.userData.baseZ = sx * 0.1;
    g.add(arm);
    arms.push(arm);
  }
  const legs = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    addOrganic(leg, new THREE.CylinderGeometry(0.075, 0.05, 0.66, 6), dark, 0, -0.33, 0);
    addOrganic(leg, new THREE.CylinderGeometry(0.042, 0.03, 0.62, 6), voidMat, 0, -0.93, 0.01);
    addBox(leg, 0.15, 0.06, 0.28, 0x07090d, 0, -1.25, 0.07);
    leg.position.set(sx * 0.14, 1.26, 0);
    g.add(leg);
    legs.push(leg);
  }
  g.userData = { family: 'humanoid', arms, legs, head };
  return finishModel(g, 2.9);
}

function buildScratcherModel() {
  const g = new THREE.Group();
  const hide = organicMat(0x2a211c, { roughness: 0.93, emissive: 0x0b0705, emissiveIntensity: 0.4 });
  const hideLight = organicMat(0x45372d, { roughness: 0.9 });
  const bone = organicMat(0xb8a783, { roughness: 0.75 });
  const mawMat = organicMat(0x1a0a0b, { roughness: 0.6 });
  const tooth = getBasic(0xfff1d4);
  const eyeMat = getBasic(0xff5e3a);
  addEllipsoid(g, 0, 0.95, -0.42, 0.37, 0.3, 0.62, hide);
  addEllipsoid(g, 0, 0.96, -0.1, 0.3, 0.29, 0.45, hideLight);
  addEllipsoid(g, 0, 1.02, 0.2, 0.25, 0.24, 0.3, hide);
  for (let i = 0; i < 5; i += 1) {
    addOrganic(g, new THREE.ConeGeometry(0.055, 0.26 + (i % 3) * 0.04, 4), bone, i % 2 ? 0.08 : -0.08, 1.25 - i * 0.02, -0.55 + i * 0.2, { x: -0.35 });
  }
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.26, 0.21, 0.3, hide);
  addEllipsoid(head, 0, -0.07, 0.2, 0.2, 0.13, 0.22, hideLight);
  for (const sx of [-1, 1]) {
    addEllipsoid(head, sx * 0.1, 0.1, 0.225, 0.045, 0.05, 0.035, eyeMat);
    addEllipsoid(head, sx * 0.19, -0.01, 0.18, 0.028, 0.03, 0.025, eyeMat);
    const eyeGlow = addSprite(head, 0xff5a36, 0.65, 0.35);
    eyeGlow.position.set(sx * 0.1, 0.1, 0.28);
  }
  const jaw = new THREE.Group();
  addEllipsoid(jaw, 0, -0.08, 0.14, 0.17, 0.07, 0.18, mawMat);
  for (let i = 0; i < 7; i += 1) {
    const x = -0.12 + i * 0.04;
    addOrganic(jaw, new THREE.ConeGeometry(0.022, 0.08 + ((i * 3) % 3) * 0.02, 4), tooth, x, 0.02, 0.28, { x: Math.PI });
    addOrganic(jaw, new THREE.ConeGeometry(0.02, 0.06 + ((i * 2) % 2) * 0.02, 4), tooth, x, -0.04, 0.26);
  }
  for (const sx of [-1, 1]) {
    addOrganic(jaw, new THREE.ConeGeometry(0.035, 0.22, 5), bone, sx * 0.17, -0.02, 0.22, { x: 1.2, z: sx * 0.4 });
  }
  jaw.position.set(0, -0.02, 0.24);
  head.add(jaw);
  head.position.set(0, 1.12, 0.46);
  head.rotation.x = -0.08;
  g.add(head);
  const limbs = [];
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) {
      const leg = new THREE.Group();
      addOrganic(leg, new THREE.CylinderGeometry(0.052, 0.036, 0.48, 5), hide, 0, -0.24, 0);
      addEllipsoid(leg, 0, -0.49, 0, 0.07, 0.06, 0.07, hideLight);
      addOrganic(leg, new THREE.CylinderGeometry(0.03, 0.016, 0.6, 5), hideLight, sx * 0.04, -0.79, 0, { z: sx * -0.18 });
      addOrganic(leg, new THREE.ConeGeometry(0.028, 0.18, 4), bone, sx * 0.08, -1.16, 0, { z: sx * -0.35 });
      leg.position.set(sx * 0.2, 0.95, -0.38 + i * 0.26);
      leg.rotation.z = sx * (0.65 - i * 0.035);
      leg.rotation.x = (i - 1.5) * 0.12;
      leg.userData.baseX = leg.rotation.x;
      leg.userData.baseZ = leg.rotation.z;
      g.add(leg);
      limbs.push(leg);
    }
  }
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    addOrganic(arm, new THREE.CylinderGeometry(0.045, 0.03, 0.5, 5), hide, 0, -0.25, 0);
    addOrganic(arm, new THREE.CylinderGeometry(0.03, 0.016, 0.72, 5), hideLight, sx * 0.02, -0.78, 0.18, { x: 0.5 });
    for (let i = 0; i < 3; i += 1) {
      addOrganic(arm, new THREE.ConeGeometry(0.02, 0.24 + i * 0.03, 4), bone, sx * (0.05 + i * 0.03), -1.14, 0.44 + i * 0.02, { x: 1.25, z: sx * 0.2 });
    }
    arm.position.set(sx * 0.22, 1.22, 0.25);
    arm.rotation.z = sx * -0.55;
    arm.rotation.x = -0.9;
    arm.userData.baseX = -0.9;
    arm.userData.baseZ = sx * -0.55;
    g.add(arm);
    arms.push(arm);
  }
  g.userData = { family: 'crawler', limbs, arms, head, jaw };
  return finishModel(g, 2.0);
}

function buildSpiderModel() {
  const g = new THREE.Group();
  const shell = organicMat(0x17120f, { roughness: 0.86, emissive: 0x070403, emissiveIntensity: 0.35 });
  const shellLight = organicMat(0x3e2d20, { roughness: 0.82 });
  const mawMat = organicMat(0x160606, { roughness: 0.6 });
  const eyeGlow = getBasic(0xff4e32);
  const fang = getBasic(0xd6bd8e);
  // Fat abdomen behind a smaller cephalothorax.
  addEllipsoid(g, 0, 1.0, -0.55, 0.62, 0.5, 0.82, shell);
  addEllipsoid(g, 0, 0.98, -0.52, 0.42, 0.34, 0.56, shellLight);
  addEllipsoid(g, 0, 0.96, 0.28, 0.4, 0.33, 0.45, shell);
  for (const [x, y, z, r] of [[-0.2, 1.08, 0.66, 0.055], [0.2, 1.08, 0.66, 0.055], [-0.1, 1.16, 0.69, 0.035], [0.1, 1.16, 0.69, 0.035], [-0.3, 0.98, 0.61, 0.035], [0.3, 0.98, 0.61, 0.035]]) {
    addEllipsoid(g, x, y, z, r, r, r * 0.7, eyeGlow);
    const glow = addSprite(g, 0xff5a34, 0.32, 0.36);
    glow.position.set(x, y, z + 0.04);
  }
  for (const sx of [-1, 1]) {
    addOrganic(g, new THREE.ConeGeometry(0.05, 0.28, 5), fang, sx * 0.11, 0.68, 0.64, { x: Math.PI });
    addOrganic(g, new THREE.ConeGeometry(0.035, 0.24, 5), fang, sx * 0.2, 0.8, 0.6, { x: 2.5 });
  }
  addEllipsoid(g, 0, 0.84, 0.62, 0.13, 0.08, 0.1, mawMat);
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.3, 0.2, 0.24, shell);
  for (const sx of [-1, 1]) addEllipsoid(head, sx * 0.13, 0.04, 0.2, 0.045, 0.045, 0.03, eyeGlow);
  head.position.set(0, 0.96, 0.46);
  g.add(head);
  const limbs = [];
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) {
      const leg = new THREE.Group();
      addOrganic(leg, new THREE.CylinderGeometry(0.075, 0.045, 0.72, 5), shell, 0, -0.3, 0, { z: sx * 0.55 });
      addOrganic(leg, new THREE.CylinderGeometry(0.045, 0.022, 0.9, 5), shellLight, sx * 0.58, -0.7, 0, { z: sx * -0.25 });
      addOrganic(leg, new THREE.ConeGeometry(0.03, 0.24, 4), fang, sx * 0.96, -1.04, 0, { z: sx * -0.12 });
      leg.position.set(sx * 0.28, 0.92, -0.42 + i * 0.23);
      leg.rotation.z = sx * (0.78 - i * 0.04);
      leg.rotation.x = (i - 1.5) * 0.12;
      leg.userData.baseX = leg.rotation.x;
      leg.userData.baseZ = leg.rotation.z;
      g.add(leg);
      limbs.push(leg);
    }
  }
  g.userData = { family: 'crawler', limbs, head };
  return finishModel(g, 1.9);
}

function buildDeathmothModel() {
  const g = new THREE.Group();
  const fur = organicMat(0x8f7658, { roughness: 0.95, emissive: 0x2a1c0e, emissiveIntensity: 0.35 });
  const furLight = organicMat(0xcbb58e, { roughness: 0.9, flatShading: false });
  const furDark = organicMat(0x5e4a36, { roughness: 0.92 });
  const wingMat = organicMat(0xd8c49c, { roughness: 0.82, flatShading: false, emissive: 0x2f2414, emissiveIntensity: 0.25 });
  const wingDark = organicMat(0x8b6f4c, { roughness: 0.86 });
  const wingSpot = organicMat(0x3d2b1d, { roughness: 0.9 });
  const eyeMat = getBasic(0xfff4c8);
  const antennaMat = organicMat(0x6a543c, { roughness: 0.8 });
  addEllipsoid(g, 0, 2.0, -0.05, 0.24, 0.38, 0.34, fur);
  addEllipsoid(g, 0, 1.75, -0.38, 0.2, 0.26, 0.5, furDark);
  for (let i = 0; i < 10; i += 1) {
    const a = i * 2.399;
    addEllipsoid(g, Math.cos(a) * 0.16, 2.02 + Math.sin(i * 1.7) * 0.2, -0.08 + Math.sin(a) * 0.18, 0.055, 0.08, 0.055, i % 2 ? furLight : furDark);
  }
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.19, 0.17, 0.19, furLight);
  for (const sx of [-1, 1]) {
    addEllipsoid(head, sx * 0.09, 0.04, 0.16, 0.06, 0.075, 0.045, eyeMat);
    addEllipsoid(head, sx * 0.09, 0.03, 0.19, 0.022, 0.035, 0.02, getBasic(0x2a160e));
    const eyeGlow = addSprite(head, 0xffe7ad, 0.65, 0.32);
    eyeGlow.position.set(sx * 0.09, 0.04, 0.23);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.07, 0.14, 0.05),
      new THREE.Vector3(sx * 0.18, 0.4, 0.1),
      new THREE.Vector3(sx * 0.33, 0.48, 0.05),
      new THREE.Vector3(sx * 0.44, 0.34, -0.02),
    ]);
    addOrganic(head, new THREE.TubeGeometry(curve, 8, 0.012, 4, false), antennaMat);
    for (let i = 0; i < 5; i += 1) {
      const p = curve.getPoint(0.25 + i * 0.14);
      addOrganic(head, new THREE.ConeGeometry(0.02, 0.13, 4), antennaMat, sx * (Math.abs(p.x) + 0.035), p.y + 0.015, p.z, { z: sx * -1.1 });
    }
  }
  head.position.set(0, 2.05, 0.28);
  g.add(head);
  const wingsL = new THREE.Group();
  const wingsR = new THREE.Group();
  for (const [sx, wingGroup] of [[-1, wingsL], [1, wingsR]]) {
    wingGroup.position.set(sx * 0.14, 2.05, 0);
    addEllipsoid(wingGroup, sx * 0.62, 0.14, 0, 0.64, 0.5, 0.045, wingMat, { z: sx * 0.12 });
    addEllipsoid(wingGroup, sx * 0.42, -0.33, -0.05, 0.42, 0.32, 0.04, wingDark, { z: sx * -0.18 });
    addEllipsoid(wingGroup, sx * 0.66, 0.2, 0.052, 0.19, 0.16, 0.02, wingSpot);
    addEllipsoid(wingGroup, sx * 0.68, 0.22, 0.065, 0.085, 0.075, 0.018, wingMat);
    addEllipsoid(wingGroup, sx * 0.42, -0.38, 0, 0.11, 0.09, 0.02, wingSpot);
    for (let i = 0; i < 3; i += 1) {
      addOrganic(wingGroup, new THREE.CylinderGeometry(0.012, 0.008, 0.72, 4), wingDark, sx * (0.45 + i * 0.12), 0.13 - i * 0.18, 0.055, { z: sx * (0.6 - i * 0.15) });
    }
    g.add(wingGroup);
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 2; i += 1) {
      addOrganic(g, new THREE.CylinderGeometry(0.018, 0.012, 0.36, 4), furDark, sx * 0.1, 1.66, 0.1 - i * 0.15, { x: 0.4, z: sx * 0.3 });
    }
  }
  g.userData = { family: 'moth', wingsL, wingsR, head };
  return finishModel(g, 3.0);
}

function buildWretchModel() {
  const g = new THREE.Group();
  const flesh = organicMat(0xb23a34, { roughness: 0.55, flatShading: false, emissive: 0x3d0a08, emissiveIntensity: 0.45 });
  const fleshDark = organicMat(0x7a2422, { roughness: 0.65, flatShading: false });
  const fleshLight = organicMat(0xd46658, { roughness: 0.5, flatShading: false, emissive: 0x4a100d, emissiveIntensity: 0.3 });
  const mawMat = organicMat(0x24090b, { roughness: 0.5 });
  const tooth = getBasic(0xfff2df);
  const eyeMat = getBasic(0xf6f0df);
  addEllipsoid(g, 0, 1.34, 0, 0.34, 0.5, 0.23, flesh);
  addEllipsoid(g, 0, 0.94, 0.02, 0.3, 0.3, 0.22, fleshDark);
  addEllipsoid(g, 0, 1.55, 0.05, 0.28, 0.28, 0.2, fleshLight);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      addEllipsoid(g, sx * (0.24 - i * 0.02), 1.42 - i * 0.16, 0.13, 0.1, 0.075, 0.06, fleshLight);
    }
  }
  addEllipsoid(g, 0, 1.78, 0, 0.4, 0.17, 0.19, fleshDark);
  addOrganic(g, new THREE.CylinderGeometry(0.1, 0.12, 0.16, 6), fleshDark, 0, 1.92, 0.02);
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.24, 0.29, 0.24, flesh);
  addEllipsoid(head, 0.06, 0.15, -0.03, 0.2, 0.17, 0.2, fleshLight);
  addEllipsoid(head, -0.06, -0.12, 0.02, 0.17, 0.15, 0.17, fleshDark);
  for (const sx of [-1, 1]) {
    addEllipsoid(head, sx * 0.085, 0.08, 0.2, 0.045, 0.036, 0.034, eyeMat);
    addEllipsoid(head, sx * 0.085, 0.08, 0.224, 0.016, 0.018, 0.012, mawMat);
    addEllipsoid(head, sx * 0.12, -0.04, 0.16, 0.08, 0.05, 0.06, fleshLight);
  }
  const jaw = new THREE.Group();
  addEllipsoid(jaw, 0, -0.13, 0.18, 0.16, 0.15, 0.11, mawMat);
  for (let i = 0; i < 9; i += 1) {
    const t = i / 8 - 0.5;
    const x = t * 0.26;
    addOrganic(jaw, new THREE.ConeGeometry(0.022, 0.06 + ((i * 3) % 3) * 0.02, 4), tooth, x, 0.04 + Math.abs(t) * 0.02, 0.27, { x: Math.PI });
    addOrganic(jaw, new THREE.ConeGeometry(0.02, 0.05 + ((i * 2) % 2) * 0.02, 4), tooth, x * 0.85, -0.12, 0.24);
  }
  jaw.position.set(0, -0.1, 0.22);
  head.add(jaw);
  head.position.set(0, 2.17, 0.04);
  head.rotation.x = -0.05;
  g.add(head);
  const arms = [];
  const legs = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    addOrganic(arm, new THREE.CylinderGeometry(0.08, 0.065, 0.62, 6), fleshDark, 0, -0.31, 0);
    addEllipsoid(arm, 0, -0.63, 0, 0.08, 0.075, 0.08, fleshLight);
    addOrganic(arm, new THREE.CylinderGeometry(0.065, 0.05, 0.58, 6), flesh, 0, -0.94, 0.02);
    addEllipsoid(arm, 0, -1.26, 0.05, 0.09, 0.12, 0.07, fleshDark);
    for (let i = 0; i < 4; i += 1) {
      addOrganic(arm, new THREE.ConeGeometry(0.022, 0.16 + (i % 2) * 0.05, 4), tooth, -0.055 + i * 0.036, -1.38 - (i % 2) * 0.02, 0.08, { x: 0.35 });
    }
    arm.position.set(sx * 0.4, 1.78, 0);
    arm.userData.baseX = 0.08;
    arm.userData.baseZ = sx * 0.12;
    g.add(arm);
    arms.push(arm);
    const leg = new THREE.Group();
    addOrganic(leg, new THREE.CylinderGeometry(0.095, 0.07, 0.56, 6), fleshDark, 0, -0.28, 0);
    addEllipsoid(leg, 0, -0.58, 0.02, 0.085, 0.07, 0.085, fleshLight);
    addOrganic(leg, new THREE.CylinderGeometry(0.07, 0.055, 0.52, 6), flesh, 0, -0.84, 0.02);
    addEllipsoid(leg, 0, -1.1, 0.07, 0.09, 0.06, 0.18, fleshDark);
    leg.position.set(sx * 0.16, 1.12, 0);
    g.add(leg);
    legs.push(leg);
  }
  g.userData = { family: 'humanoid', arms, legs, head, jaw, jawBaseX: 0.05 };
  return finishModel(g, 2.75);
}

function animateMonster(group, type, time, phase, chasing, lit, mode = 'patrol') {
  const data = group.userData;
  const family = data.family ?? (type === 'hound' ? 'hound' : type === 'smiler' ? 'smiler' : 'humanoid');
  if (family === 'hound') {
    const walk = chasing ? 11 : 3.2;
    const swing = chasing ? 0.52 : 0.09;
    data.legs.forEach((leg, i) => {
      leg.rotation.x = Math.sin(time * walk + (i === 0 || i === 3 ? Math.PI : 0) + phase) * swing;
    });
    group.position.y = Math.abs(Math.sin(time * walk + phase)) * (chasing ? 0.045 : 0.02);
    if (data.head) {
      data.head.rotation.x = -0.08 + Math.sin(time * walk * 0.5 + phase) * 0.035;
      data.head.rotation.y = Math.sin(time * 0.8 + phase) * 0.055;
    }
    if (data.jaw) {
      data.jaw.rotation.x = 0.29 + (chasing ? 0.13 : 0.025) + Math.sin(time * (chasing ? 9 : 2.1) + phase) * 0.04;
    }
  } else if (family === 'smiler') {
    // The Smiler is a floating face: darkness itself is its body.
    const bob = Math.sin(time * (chasing ? 2.6 : 1.2) + phase);
    group.position.y = 0.16 + bob * (chasing ? 0.1 : 0.065) - (lit ? 0.05 : 0);
    group.rotation.z = Math.sin(time * 0.7 + phase) * 0.045 + (lit ? 0.08 : 0);
    group.scale.setScalar(1 + Math.sin(time * 1.7 + phase) * 0.012);
    if (data.shadowPuffs) {
      data.shadowPuffs.forEach((puff, i) => {
        puff.scale.setScalar(1 + Math.sin(time * (chasing ? 2.2 : 0.9) + i * 1.7 + phase) * 0.09);
        puff.material.opacity = 0.24 + Math.sin(time * 0.9 + i + phase) * 0.05;
      });
    }
    } else if (family === 'kitty') {
      const step = time * (chasing ? 10 : 2.2) + phase;
      group.position.y = Math.abs(Math.sin(step)) * (chasing ? 0.045 : 0.01);
      if (data.tail) {
        data.tail.rotation.y = Math.sin(time * (chasing ? 9 : 2.4) + phase) * (chasing ? 0.7 : 0.35);
        data.tail.rotation.x = (chasing ? -0.3 : -0.15) + Math.sin(step * 0.7) * 0.08;
      }
      if (data.head) data.head.rotation.z = Math.sin(time * 1.4 + phase) * 0.12;
      if (data.ears) {
        data.ears.forEach((ear, i) => {
          ear.rotation.x = (ear.userData.baseX ?? 0) + Math.sin(time * 2.1 + phase + i) * 0.06;
        });
      }
    } else if (family === 'window') {
      // LEVEL 188: the blinds stay mostly shut while it is merely watching;
      // they rattle and peel open as the player's back timer runs out.
      const agitated = mode === 'wake' || mode === 'attack';
      const open = mode === 'attack' ? 1.18 : mode === 'wake' ? 0.78 : 0.34;
      if (data.slats) {
        data.slats.forEach((slat, i) => {
          slat.rotation.x = open * (i % 2 ? 1 : -1) * 0.42 + Math.sin(time * (agitated ? 13 : 1.4) + i * 0.7 + phase) * (agitated ? 0.09 : 0.015);
        });
      }
      if (data.eyes) {
        const glow = mode === 'attack' ? 1.55 : mode === 'wake' ? 1.22 : mode === 'stare' ? 1.06 : 0.9;
        data.eyes.forEach((eye, i) => {
          eye.scale.setScalar(glow + Math.sin(time * (agitated ? 16 : 2.1) + i + phase) * 0.06);
        });
      }
      if (data.aura) data.aura.material.opacity = (mode === 'attack' ? 0.5 : mode === 'wake' ? 0.35 : mode === 'stare' ? 0.24 : 0.14) + Math.sin(time * 2.3 + phase) * 0.04;
      if (data.face) data.face.position.z = 0.16 + (mode === 'attack' ? 0.12 : 0) + Math.sin(time * 1.1 + phase) * 0.01;
    } else if (family === 'crawler') {
      const step = time * (chasing ? 16 : 6) + phase;
      group.position.y = Math.abs(Math.sin(step)) * (chasing ? 0.055 : 0.022);
      if (data.limbs) {
        data.limbs.forEach((limb, i) => {
          limb.rotation.y = Math.sin(step * (chasing ? 1.1 : 0.7) + i * Math.PI * 0.5) * (chasing ? 0.4 : 0.12);
          limb.rotation.z = (limb.userData.baseZ ?? 0) + Math.cos(step + i) * (chasing ? 0.07 : 0.025);
        });
      }
      if (data.arms) {
        data.arms.forEach((arm, i) => {
          arm.rotation.x = (arm.userData.baseX ?? 0) + Math.sin(step + i * Math.PI) * (chasing ? 0.38 : 0.08);
          arm.rotation.z = (arm.userData.baseZ ?? 0) + Math.sin(step * 0.6 + i) * (chasing ? 0.22 : 0.05);
        });
      }
      if (data.head) {
        data.head.rotation.x = -0.08 + Math.sin(step * 0.5 + phase) * 0.05;
        data.head.rotation.y = Math.sin(time * 1.1 + phase) * 0.09;
      }
      if (data.jaw) data.jaw.rotation.x = 0.02 + (chasing ? 0.25 : 0.03) + Math.sin(step * 0.9 + phase) * 0.07;
    } else if (family === 'moth') {
      const beat = time * (chasing ? 16 : 7) + phase;
      group.position.y = 0.72 + Math.sin(beat * 0.35) * (chasing ? 0.16 : 0.08);
      const flap = Math.sin(beat) * (chasing ? 0.75 : 0.38);
      if (data.wingsL) data.wingsL.rotation.y = -0.35 - flap;
      if (data.wingsR) data.wingsR.rotation.y = 0.35 + flap;
      if (data.head) {
        data.head.rotation.x = Math.sin(beat * 0.2) * 0.08;
        data.head.rotation.z = Math.sin(time * 1.3 + phase) * 0.04;
      }
    } else if (family === 'clump') {
    const step = time * (chasing ? 11 : 4.3) + phase;
    group.position.y = 0.1 + Math.abs(Math.sin(step)) * (chasing ? 0.08 : 0.035);
    if (data.body) data.body.rotation.z = Math.sin(step * 0.5) * 0.06;
    if (data.limbs) {
      data.limbs.forEach((limb, i) => {
        limb.rotation.x = (limb.userData.baseX ?? 0) + Math.sin(step * (i % 2 ? 1 : -1) + i) * (chasing ? 0.52 : 0.16);
        limb.rotation.z = (limb.userData.baseZ ?? 0) + Math.cos(step + i * 1.3) * (chasing ? 0.22 : 0.08);
      });
    }
    if (data.jaw) {
      data.jaw.rotation.x = 0.1 + (chasing ? 0.18 : 0.04) + Math.sin(step * 0.8) * 0.06;
    }
  } else {
    // Bipedal entities: faceless wanderers, partygoers, skin-stealers and wire-fingered Bacteria.
    const walk = chasing ? 8.6 : 2.5;
    const swing = chasing ? 0.52 : 0.17;
    if (data.legs) {
      data.legs.forEach((leg, i) => {
        leg.rotation.x = Math.sin(time * walk + phase + i * Math.PI) * swing;
      });
    }
    if (data.arms) {
      data.arms.forEach((arm, i) => {
        arm.rotation.x = (arm.userData.baseX ?? 0) + Math.sin(time * walk + phase + i * Math.PI) * swing * 0.72 - (chasing ? 0.3 : 0);
        arm.rotation.z = (arm.userData.baseZ ?? 0) + Math.sin(time * walk * 0.5 + phase + i) * (chasing ? 0.22 : 0.06);
      });
    }
    group.position.y = Math.abs(Math.sin(time * walk + phase)) * (chasing ? 0.045 : 0.012);
    if (data.head) {
      data.head.rotation.z = Math.sin(time * 0.67 + phase) * 0.055;
      data.head.rotation.x = (data.head.userData.baseX ?? 0) + (chasing ? 0.08 : 0);
    }
    if (data.jaw) {
      data.jaw.rotation.x = (data.jawBaseX ?? 0) + (chasing ? 0.3 : 0.02) + Math.sin(time * (chasing ? 8 : 2) + phase) * 0.05;
    }
  }
}

// ---------------------------------------------------------------------------
// v1.13.2 Red Room props: damp mushroom clusters, mould colonies, darkroom lamps
// ---------------------------------------------------------------------------
function buildMushroomClusterModel() {
  const g = new THREE.Group();
  const specs = [
    [-0.28, 0.12, 0.2, 0.24, 0x9b2f25],
    [0.02, -0.08, 0.16, 0.34, 0xc23a2b],
    [0.26, 0.16, 0.22, 0.2, 0x7a2921],
    [0.16, -0.3, 0.14, 0.28, 0xab4938],
    [-0.16, -0.28, 0.17, 0.17, 0x8e3b2d],
    [0.35, -0.14, 0.12, 0.14, 0xc9906d],
  ];
  for (const [x, z, h, r, color] of specs) {
    addBox(g, 0.06 + h * 0.08, h, 0.06 + h * 0.08, 0x9a8a70, x, h / 2, z, true);
    addBox(g, r * 2, 0.075, r * 2, color, x, h + 0.02, z, true);
    addBox(g, r * 1.45, 0.06, r * 1.45, color, x, h + 0.075, z, true);
    addBox(g, r * 0.5, 0.035, r * 0.5, 0xf1dfc1, x + r * 0.22, h + 0.1, z - r * 0.18, true);
  }
  const haze = addSprite(g, 0xad6044, 1.15, 0.28);
  haze.position.set(0, 0.32, 0);
  g.userData.height = 0.62;
  return g;
}

function buildMoldColonyModel() {
  const g = new THREE.Group();
  const colors = [0x1a2418, 0x283522, 0x31402b, 0x3d3524, 0x20291c];
  for (let index = 0; index < 12; index += 1) {
    const angle = index * 2.39996;
    const radius = 0.12 + (index % 5) * 0.085;
    const lump = new THREE.Mesh(new THREE.SphereGeometry(0.12 + (index % 4) * 0.05, 7, 5), getBasic(colors[index % colors.length]));
    lump.position.set(Math.cos(angle) * radius, 0.09 + (index % 3) * 0.035, Math.sin(angle) * radius * 0.8);
    lump.scale.y = 0.45 + (index % 3) * 0.12;
    g.add(lump);
  }
  g.userData.height = 0.3;
  return g;
}

function buildDarkroomLampModel() {
  const g = new THREE.Group();
  addBox(g, 0.54, 0.08, 0.54, 0x121314, 0, 0.05, 0);
  addBox(g, 0.085, 1.45, 0.085, 0x242425, 0, 0.78, 0);
  addBox(g, 0.46, 0.1, 0.46, 0x19191a, 0, 1.53, 0);
  addBox(g, 0.32, 0.17, 0.32, 0xff3a2c, 0, 1.62, 0, true);
  addBox(g, 0.38, 0.07, 0.38, 0x0c0c0c, 0, 1.75, 0, true);
  addBox(g, 0.06, 0.6, 0.06, 0x3b1310, 0.01, 1.1, 0.02);
  const glow = addSprite(g, 0xff382b, 1.9, 0.55);
  glow.position.set(0, 1.62, 0);
  g.userData.height = 1.7;
  return g;
}

// ---------------------------------------------------------------------------
// v1.21 · theme props for the Violet Cathedral and the four late chapters.
// ---------------------------------------------------------------------------
function buildPewModel() {
  const g = new THREE.Group();
  const dark = organicMat(0x2c1c12, { roughness: 0.9 });
  const wood = organicMat(0x5c3d28, { roughness: 0.82 });
  const cloth = organicMat(0x7a3a6b, { roughness: 0.95, emissive: 0x1b0a1a, emissiveIntensity: 0.4 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.62), wood);
  seat.position.set(0, 0.52, 0);
  g.add(seat);
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.07, 0.5), cloth);
  cushion.position.set(0, 0.63, 0);
  g.add(cushion);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.86, 0.12), wood);
  back.position.set(0, 0.98, -0.28);
  g.add(back);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.09, 0.16), dark);
  rail.position.set(0, 1.43, -0.28);
  g.add(rail);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.12), dark);
      leg.position.set(sx * 0.92, 0.26, sz * 0.24);
      g.add(leg);
    }
  }
  return finishModel(g, 1.5);
}

function buildCrystalClusterModel() {
  const g = new THREE.Group();
  const crystal = organicMat(0x8a6cff, { roughness: 0.24, emissive: 0x4528c4, emissiveIntensity: 1.4, flatShading: true });
  const crystalDark = organicMat(0x4d3aa0, { roughness: 0.3, emissive: 0x24135e, emissiveIntensity: 1.1, flatShading: true });
  const specs = [
    [0, 0, 1.25, 0.22, 0, 0],
    [-0.28, 0.1, 0.8, 0.16, 0.18, 0.16],
    [0.3, -0.08, 0.95, 0.17, -0.15, -0.2],
    [0.08, 0.32, 0.6, 0.13, 0.28, 0.05],
    [-0.12, -0.3, 0.55, 0.12, -0.3, -0.08],
  ];
  for (const [x, z, h, r, rx, rz] of specs) {
    const shard = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), r > 0.14 ? crystal : crystalDark);
    shard.position.set(x, h / 2, z);
    shard.rotation.x = rx;
    shard.rotation.z = rz;
    g.add(shard);
  }
  const glow = addSprite(g, 0x9d7bff, 2.3, 0.32);
  glow.position.set(0, 0.7, 0);
  return finishModel(g, 1.5);
}

function buildCandelabraModel() {
  const g = new THREE.Group();
  const iron = organicMat(0x3d2a18, { roughness: 0.45 });
  const gold = organicMat(0xc9a35c, { roughness: 0.35, emissive: 0x3a2a0c, emissiveIntensity: 0.5 });
  const wax = organicMat(0xf5e7c4, { roughness: 0.6, emissive: 0x4a3a1a, emissiveIntensity: 0.4 });
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 1.45, 7), iron);
  stand.position.set(0, 0.76, 0);
  g.add(stand);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 10), gold);
  base.position.set(0, 0.05, 0);
  g.add(base);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.07), gold);
  arm.position.set(0, 1.38, 0);
  g.add(arm);
  for (const x of [-0.42, 0, 0.42]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.07, 8), gold);
    cup.position.set(x, 1.44, 0);
    g.add(cup);
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.34, 7), wax);
    candle.position.set(x, 1.64, 0);
    g.add(candle);
    const flame = addSprite(g, 0xffe08a, 0.75, 0.7);
    flame.position.set(x, 1.87, 0);
  }
  const halo = addSprite(g, 0xffd27a, 3.0, 0.22);
  halo.position.set(0, 1.7, 0);
  return finishModel(g, 2.0);
}

function buildBonePileModel() {
  const g = new THREE.Group();
  const bone = organicMat(0xd8c9a8, { roughness: 0.8 });
  const boneDark = organicMat(0x9c8c6c, { roughness: 0.85 });
  const cloth = organicMat(0x3a2f24, { roughness: 0.95 });
  addEllipsoid(g, 0, 0.14, 0, 0.55, 0.16, 0.4, cloth);
  for (let i = 0; i < 8; i += 1) {
    const angle = i * 1.9;
    const x = Math.cos(angle) * 0.34 * (0.4 + (i % 3) * 0.2);
    const z = Math.sin(angle) * 0.26;
    const y = 0.18 + (i % 3) * 0.11;
    const boneMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.42 + (i % 2) * 0.2, 5), i % 2 ? bone : boneDark);
    boneMesh.position.set(x, y, z);
    boneMesh.rotation.set(Math.sin(angle) * 1.1, angle, Math.cos(angle) * 0.9);
    g.add(boneMesh);
  }
  for (const [x, y, z] of [[-0.16, 0.36, 0.1], [0.2, 0.3, -0.05]]) {
    addEllipsoid(g, x, y, z, 0.14, 0.15, 0.13, bone);
    for (const sx of [-1, 1]) addEllipsoid(g, x + sx * 0.05, y + 0.02, z + 0.11, 0.025, 0.03, 0.02, getBasic(0x1a1410));
  }
  return finishModel(g, 0.75);
}

function buildSkullStackModel() {
  const g = new THREE.Group();
  const bone = organicMat(0xd8c9a8, { roughness: 0.8 });
  const boneDark = organicMat(0x9c8c6c, { roughness: 0.85 });
  const sockets = getBasic(0x17120d);
  const rows = [[0, 0.2], [-0.2, 0.48], [0.2, 0.48], [0, 0.76], [-0.16, 1.02]];
  rows.forEach(([x, y], index) => {
    const z = (index % 2) * 0.06 - 0.03;
    addEllipsoid(g, x, y, z, 0.18, 0.19, 0.17, index % 2 ? boneDark : bone);
    for (const sx of [-1, 1]) addEllipsoid(g, x + sx * 0.065, y + 0.025, z + 0.15, 0.035, 0.045, 0.025, sockets);
    addBox(g, 0.11, 0.035, 0.03, 0x2a2018, x, y - 0.1, z + 0.16);
  });
  return finishModel(g, 1.25);
}

function buildToyBlocksModel() {
  const g = new THREE.Group();
  const colors = [0xf07a8e, 0x6fa8e8, 0xffd75e, 0x84d6a0, 0xc79bff];
  const positions = [
    [0, 0.18, 0, 0.46],
    [0.44, 0.16, 0.08, 0.4],
    [-0.16, 0.52, 0.02, 0.38],
    [0.26, 0.5, -0.06, 0.34],
    [-0.05, 0.84, 0.04, 0.3],
  ];
  positions.forEach(([x, y, z, s], index) => {
    const block = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), organicMat(colors[index % colors.length], { roughness: 0.55 }));
    block.position.set(x, y, z);
    block.rotation.y = index * 0.37;
    g.add(block);
    const carve = new THREE.Mesh(new THREE.BoxGeometry(s * 0.5, s * 0.12, 0.02), getBasic(index % 2 ? 0x2a2030 : 0xfff4dc));
    carve.position.set(x, y + 0.02, z + s * 0.51);
    carve.rotation.y = index * 0.37;
    g.add(carve);
  });
  return finishModel(g, 1.15);
}

function buildMirrorStandModel() {
  const g = new THREE.Group();
  const frame = organicMat(0xc99b4e, { roughness: 0.35, emissive: 0x2a1c08, emissiveIntensity: 0.4 });
  const backing = organicMat(0x2a2438, { roughness: 0.6 });
  const glass = new THREE.MeshBasicMaterial({ color: 0x9fb8ff, transparent: true, opacity: 0.65, side: THREE.DoubleSide, toneMapped: false });
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.85, 0.16), backing);
  back.position.set(0, 1.28, 0);
  g.add(back);
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.6), glass);
  mirror.position.set(0, 1.28, 0.09);
  g.add(mirror);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.95, 0.22), frame);
    side.position.set(sx * 0.56, 1.28, 0);
    g.add(side);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.3), frame);
    leg.position.set(sx * 0.5, 0.18, 0);
    g.add(leg);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.26), frame);
  top.position.set(0, 2.26, 0);
  g.add(top);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.35, 4), frame);
  crown.position.set(0, 2.5, 0);
  g.add(crown);
  const shine = addSprite(g, 0xb7ccff, 2.4, 0.28);
  shine.position.set(0, 1.35, 0.2);
  return finishModel(g, 2.4);
}

function buildCircusHoopModel() {
  const g = new THREE.Group();
  const red = organicMat(0xe24a5c, { roughness: 0.45, emissive: 0x3a0c10, emissiveIntensity: 0.4 });
  const cream = organicMat(0xfff0d0, { roughness: 0.4 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.11, 8, 28), red);
  ring.position.set(0, 1.25, 0);
  g.add(ring);
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 5), cream);
    dot.position.set(Math.cos(angle) * 1.05, 1.25 + Math.sin(angle) * 1.05, 0.02);
    g.add(dot);
  }
  for (const sx of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.22, 7), red);
    foot.position.set(sx * 0.78, 0.11, 0);
    g.add(foot);
  }
  const bell = addSprite(g, 0xffd75e, 0.9, 0.55);
  bell.position.set(0, 2.35, 0);
  return finishModel(g, 2.3);
}

// ---------------------------------------------------------------------------
// v1.21 · five entities adapted from the user's reference compilation, built
// entirely from original low-poly shapes: Bone Thief, Party Host, Killjoy,
// Kitty and the Jester.
// ---------------------------------------------------------------------------
function buildBoneThiefModel() {
  const g = new THREE.Group();
  const bone = organicMat(0xd8c9a8, { roughness: 0.7 });
  const boneDark = organicMat(0x9c8c6c, { roughness: 0.78 });
  const cloth = organicMat(0x241c15, { roughness: 0.95 });
  addEllipsoid(g, 0, 1.22, 0, 0.28, 0.34, 0.2, cloth);
  for (let i = 0; i < 4; i += 1) {
    addEllipsoid(g, 0, 1.02 + i * 0.1, 0.1, 0.26 - i * 0.025, 0.035, 0.16, bone);
  }
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.56, 5), boneDark);
  spine.position.set(0, 1.2, -0.06);
  g.add(spine);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.5, 10), cloth);
  hood.position.set(0, 1.95, -0.1);
  hood.rotation.x = -0.25;
  g.add(hood);
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.18, 0.2, 0.18, bone);
  for (const sx of [-1, 1]) addEllipsoid(head, sx * 0.07, 0.03, 0.155, 0.037, 0.045, 0.03, getBasic(0x17120d));
  addBox(head, 0.12, 0.035, 0.03, 0x2a2018, 0, -0.09, 0.16);
  head.position.set(0, 1.78, 0.07);
  g.add(head);
  const arms = [];
  const legs = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.038, 0.5, 5), boneDark);
    upper.position.set(0, -0.25, 0);
    arm.add(upper);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.44, 5), bone);
    fore.position.set(0, -0.7, 0.03);
    arm.add(fore);
    addEllipsoid(arm, 0, -0.94, 0.06, 0.075, 0.06, 0.09, bone);
    if (sx > 0) {
      const bottle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.16), organicMat(0xb33a32, { roughness: 0.4, emissive: 0x2a0808, emissiveIntensity: 0.4 }));
      bottle.position.set(0, -1.08, 0.13);
      arm.add(bottle);
    }
    arm.position.set(sx * 0.33, 1.48, 0);
    arm.userData.baseX = 0.03;
    arm.userData.baseZ = sx * 0.14;
    g.add(arm);
    arms.push(arm);
    const leg = new THREE.Group();
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.55, 5), boneDark);
    thigh.position.set(0, -0.275, 0);
    leg.add(thigh);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.034, 0.42, 5), bone);
    shin.position.set(0, -0.73, 0.01);
    leg.add(shin);
    addEllipsoid(leg, 0, -0.97, 0.06, 0.085, 0.05, 0.15, boneDark);
    leg.position.set(sx * 0.14, 0.98, 0);
    g.add(leg);
    legs.push(leg);
  }
  const gleam = addSprite(g, 0xf0e4c8, 1.6, 0.16);
  gleam.position.set(0, 1.5, 0.1);
  g.userData = { family: 'humanoid', arms, legs, head };
  return finishModel(g, 2.05);
}

function buildPartyHostModel() {
  const g = new THREE.Group();
  const yellow = organicMat(0xffd540, { roughness: 0.55, emissive: 0x3a2a08, emissiveIntensity: 0.35 });
  const yellowDark = organicMat(0xd6a228, { roughness: 0.62 });
  const purple = organicMat(0x8f5be0, { roughness: 0.45, emissive: 0x241046, emissiveIntensity: 0.5 });
  const ink = getBasic(0x1d120a);
  const rose = organicMat(0xe8456e, { roughness: 0.4, emissive: 0x3a0a16, emissiveIntensity: 0.4 });
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.26, 0.62, 10), purple);
  hat.position.set(0.05, 2.78, 0);
  hat.rotation.z = 0.14;
  g.add(hat);
  addBox(g, 0.72, 0.08, 0.44, 0, 0.08, 2.48, 0);
  const headGroup = new THREE.Group();
  addEllipsoid(headGroup, 0, 0, 0, 0.24, 0.27, 0.22, yellow);
  for (const sx of [-1, 1]) addEllipsoid(headGroup, sx * 0.09, 0.06, 0.2, 0.045, 0.055, 0.04, ink);
  addBox(headGroup, 0.28, 0.075, 0.05, 0x2a160c, 0, -0.12, 0.21);
  for (const x of [-0.07, 0, 0.07]) addBox(headGroup, 0.045, 0.06, 0.05, 0xfff6dd, x, -0.12, 0.235, true);
  headGroup.position.set(0, 2.04, 0);
  g.add(headGroup);
  addEllipsoid(g, 0, 1.45, 0, 0.36, 0.5, 0.27, yellow);
  addEllipsoid(g, 0, 1.3, 0.08, 0.28, 0.4, 0.22, yellowDark);
  addBox(g, 0.36, 0.13, 0.07, 0, 0, 1.72, 0.26, rose);
  addBox(g, 0.11, 0.11, 0.08, 0xfff6dd, -0.08, 1.72, 0.27, true);
  addBox(g, 0.11, 0.11, 0.08, 0xfff6dd, 0.08, 1.72, 0.27, true);
  const arms = [];
  const legs = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.62, 8), yellow);
    upper.position.set(0, -0.3, 0);
    arm.add(upper);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.52, 8), yellowDark);
    fore.position.set(0, -0.82, 0.02);
    arm.add(fore);
    addEllipsoid(arm, 0, -1.1, 0.04, 0.1, 0.09, 0.12, yellow);
    arm.position.set(sx * 0.45, 1.62, 0);
    arm.userData.baseX = 0.02;
    arm.userData.baseZ = sx * 0.18;
    g.add(arm);
    arms.push(arm);
    const leg = new THREE.Group();
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.62, 8), yellowDark);
    thigh.position.set(0, -0.31, 0);
    leg.add(thigh);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.48, 8), yellow);
    shin.position.set(0, -0.82, 0);
    leg.add(shin);
    addEllipsoid(leg, 0, -1.08, 0.12, 0.14, 0.08, 0.24, rose);
    leg.position.set(sx * 0.19, 1.06, 0);
    g.add(leg);
    legs.push(leg);
  }
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.6, 4), getBasic(0xfff6dd));
  string.position.set(0.62, 2.0, -0.18);
  string.rotation.z = -0.14;
  g.add(string);
  const balloon = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), rose);
  balloon.position.set(0.82, 2.94, -0.18);
  balloon.scale.y = 1.2;
  g.add(balloon);
  const glow = addSprite(g, 0xffc24a, 3.4, 0.24);
  glow.position.set(0, 1.5, 0.02);
  g.userData = { family: 'humanoid', arms, legs, head: headGroup };
  return finishModel(g, 3.05);
}

function buildKilljoyModel() {
  const g = new THREE.Group();
  const grey = organicMat(0x8fa7c4, { roughness: 0.72 });
  const greyDark = organicMat(0x5f748f, { roughness: 0.8 });
  const ink = getBasic(0x141922);
  const white = organicMat(0xdfe9f5, { roughness: 0.7 });
  const flower = organicMat(0xa8546b, { roughness: 0.75 });
  const leaf = organicMat(0x6f8f98, { roughness: 0.8 });
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 8), greyDark);
  hat.position.set(-0.13, 2.12, 0);
  hat.rotation.z = 0.55;
  g.add(hat);
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.18, 0.24, 0.16, grey);
  for (const sx of [-1, 1]) addEllipsoid(head, sx * 0.06, 0.03, 0.145, 0.035, 0.055, 0.025, ink);
  addBox(head, 0.1, 0.025, 0.03, 0x1b2028, 0, -0.12, 0.145);
  head.position.set(0, 1.94, 0.02);
  g.add(head);
  addEllipsoid(g, 0, 1.35, 0, 0.27, 0.48, 0.18, grey);
  addEllipsoid(g, 0, 0.95, 0, 0.22, 0.22, 0.16, greyDark);
  for (let i = 0; i < 3; i += 1) addBox(g, 0.34 - i * 0.03, 0.018, 0.04, 0x4f637c, 0, 1.15 + i * 0.16, 0.16);
  addBox(g, 0.16, 0.07, 0.05, 0, 0.13, 1.63, 0.16, flower);
  addEllipsoid(g, 0.12, 1.54, 0.17, 0.06, 0.09, 0.03, leaf);
  const arms = [];
  const legs = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.56, 6), greyDark);
    upper.position.set(0, -0.28, 0);
    arm.add(upper);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.5, 6), grey);
    fore.position.set(0, -0.78, 0.02);
    arm.add(fore);
    addEllipsoid(arm, 0, -1.05, 0.04, 0.065, 0.08, 0.075, white);
    arm.position.set(sx * 0.31, 1.62, 0);
    arm.userData.baseX = 0.02;
    arm.userData.baseZ = sx * 0.14;
    g.add(arm);
    arms.push(arm);
    const leg = new THREE.Group();
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.55, 6), greyDark);
    thigh.position.set(0, -0.275, 0);
    leg.add(thigh);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.44, 6), grey);
    shin.position.set(0, -0.76, 0.01);
    leg.add(shin);
    addEllipsoid(leg, 0, -0.99, 0.06, 0.075, 0.05, 0.14, greyDark);
    leg.position.set(sx * 0.14, 0.96, 0);
    g.add(leg);
    legs.push(leg);
  }
  const cold = addSprite(g, 0x6f86c9, 2.2, 0.16);
  cold.position.set(0, 1.4, 0);
  g.userData = { family: 'humanoid', arms, legs, head };
  return finishModel(g, 2.25);
}

function buildKittyModel() {
  const g = new THREE.Group();
  const fur = organicMat(0xfff5fa, { roughness: 0.86 });
  const pink = organicMat(0xffa8c6, { roughness: 0.8 });
  const eye = getBasic(0xfff0a8);
  const dark = getBasic(0x2a1c2e);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.33, 10, 8), fur);
  body.position.set(0, 0.48, -0.05);
  body.scale.set(0.9, 0.72, 1.3);
  g.add(body);
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.25, 0.23, 0.23, fur);
  const ears = [];
  for (const sx of [-1, 1]) {
    const ear = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 4), fur);
    outer.position.set(0, 0.1, 0);
    ear.add(outer);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.15, 4), pink);
    inner.position.set(0, 0.085, 0.03);
    ear.add(inner);
    ear.position.set(sx * 0.15, 0.18, 0);
    ear.rotation.z = sx * -0.18;
    ear.userData.baseX = -0.1;
    head.add(ear);
    ears.push(ear);
  }
  for (const sx of [-1, 1]) {
    addEllipsoid(head, sx * 0.09, 0.02, 0.2, 0.055, 0.07, 0.03, eye);
    addEllipsoid(head, sx * 0.09, 0.02, 0.228, 0.02, 0.055, 0.012, dark);
  }
  addEllipsoid(head, 0, -0.06, 0.235, 0.035, 0.028, 0.025, pink);
  addEllipsoid(head, 0, -0.22, 0.13, 0.05, 0.055, 0.05, getBasic(0xfff0a8));
  head.position.set(0, 0.74, 0.3);
  g.add(head);
  for (const [x, z] of [[-0.22, 0.25], [0.22, 0.25], [-0.22, -0.35], [0.22, -0.35]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.34, 7), fur);
    leg.position.set(x, 0.17, z);
    g.add(leg);
  }
  const tail = new THREE.Group();
  for (let i = 0; i < 4; i += 1) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.045 - i * 0.006, 0.05, 0.26, 6), fur);
    seg.position.set(0, 0.52 + i * 0.19, -0.58 - i * 0.06);
    seg.rotation.x = 0.3 + i * 0.12;
    tail.add(seg);
  }
  g.add(tail);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 14), pink);
  collar.position.set(0, 0.58, 0.3);
  collar.rotation.x = Math.PI / 2 - 0.2;
  g.add(collar);
  const halo = addSprite(g, 0xffd6e6, 1.8, 0.2);
  halo.position.set(0, 0.7, 0);
  g.userData = { family: 'kitty', head, tail, ears };
  return finishModel(g, 1.0);
}

function buildJesterModel() {
  const g = new THREE.Group();
  const red = organicMat(0xe24a5c, { roughness: 0.52, emissive: 0x3a0a10, emissiveIntensity: 0.38 });
  const blue = organicMat(0x4d8fe6, { roughness: 0.52, emissive: 0x0a1a3a, emissiveIntensity: 0.38 });
  const white = organicMat(0xfff4dc, { roughness: 0.6 });
  const ink = getBasic(0x2a1017);
  const gold = getBasic(0xffd75e);
  addEllipsoid(g, 0, 1.32, 0, 0.3, 0.44, 0.24, red);
  addEllipsoid(g, 0.12, 1.36, 0.05, 0.2, 0.36, 0.2, blue);
  for (let i = 0; i < 3; i += 1) {
    const diamond = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.2, 0.06), i % 2 ? gold : ink);
    diamond.position.set((i % 2) * 0.12 - 0.06, 1.7 - i * 0.28, 0.22);
    diamond.rotation.z = Math.PI / 4;
    g.add(diamond);
  }
  const head = new THREE.Group();
  addEllipsoid(head, 0, 0, 0, 0.22, 0.24, 0.2, white);
  for (const sx of [-1, 1]) addEllipsoid(head, sx * 0.08, 0.03, 0.17, 0.04, 0.055, 0.03, ink);
  addEllipsoid(head, 0, 0.0, 0.22, 0.06, 0.06, 0.055, getBasic(0xd9304b));
  for (const x of [-0.1, -0.04, 0.02, 0.08, 0.13]) addBox(head, 0.035, 0.06, 0.03, 0x2a1017, x, -0.11, 0.18);
  head.position.set(0, 1.95, 0);
  g.add(head);
  for (const sx of [-1, 1]) {
    const horn = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.5, 8), sx < 0 ? red : blue);
    cone.position.set(sx * 0.17, 0.25, 0);
    cone.rotation.z = sx * 0.62;
    horn.add(cone);
    addEllipsoid(horn, sx * 0.37, 0.1, 0.02, 0.07, 0.07, 0.07, gold);
    horn.position.set(0, 2.18, 0);
    g.add(horn);
  }
  for (let i = 0; i < 9; i += 1) {
    const angle = -1.2 + i * 0.3;
    addEllipsoid(g, Math.sin(angle) * 0.28, 1.74, Math.cos(angle) * 0.2, 0.055, 0.055, 0.055, i % 2 ? gold : white);
  }
  const arms = [];
  const legs = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.56, 6), sx < 0 ? blue : red);
    upper.position.set(0, -0.28, 0);
    arm.add(upper);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.5, 6), sx < 0 ? red : blue);
    fore.position.set(0, -0.78, 0.02);
    arm.add(fore);
    addEllipsoid(arm, 0, -1.06, 0.04, 0.075, 0.075, 0.08, white);
    arm.position.set(sx * 0.34, 1.62, 0);
    arm.userData.baseX = 0.03;
    arm.userData.baseZ = sx * 0.24;
    g.add(arm);
    arms.push(arm);
    const leg = new THREE.Group();
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.55, 6), sx < 0 ? red : blue);
    thigh.position.set(0, -0.275, 0);
    leg.add(thigh);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.45, 6), sx < 0 ? blue : red);
    shin.position.set(0, -0.77, 0.01);
    leg.add(shin);
    addEllipsoid(leg, 0, -1.02, 0.1, 0.1, 0.06, 0.2, gold);
    leg.position.set(sx * 0.15, 0.97, 0);
    g.add(leg);
    legs.push(leg);
  }
  const glow = addSprite(g, 0xff8a7a, 2.1, 0.14);
  glow.position.set(0, 1.4, 0);
  g.userData = { family: 'humanoid', arms, legs, head };
  return finishModel(g, 2.4);
}

// v1.22 · LEVEL 188 窗户: a wall-mounted sash window with venetian blinds and
// a pale face pressed against the glass. It never walks; mapgen mounts it on
// the inner face of a room wall and chooses the yaw toward the room.
function buildWindowModel() {
  const g = new THREE.Group();
  const frame = organicMat(0x3a2a1a, { roughness: 0.72 });
  const frameLight = organicMat(0x5a4128, { roughness: 0.66 });
  const slat = organicMat(0xcdb687, { roughness: 0.5, emissive: 0x1a1206, emissiveIntensity: 0.5 });
  const slatLight = organicMat(0xf0dfb7, { roughness: 0.45, emissive: 0x221a0c, emissiveIntensity: 0.5 });
  const voidMat = getBasic(0x070605);
  const pale = organicMat(0xe2d6ba, { roughness: 0.62, emissive: 0x2a2418, emissiveIntensity: 0.45 });
  const whiteEye = getBasic(0xfff3cc);
  const redEye = getBasic(0xff5e4d);
  // Outer window frame and sill.
  const outer = new THREE.Mesh(new THREE.BoxGeometry(2.16, 2.56, 0.24), frame);
  outer.position.set(0, 1.65, 0);
  g.add(outer);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.84, 2.24, 0.06), voidMat);
  glass.position.set(0, 1.65, 0.14);
  g.add(glass);
  for (const sx of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.5, 0.3), frameLight);
    jamb.position.set(sx * 0.96, 1.65, 0.16);
    g.add(jamb);
  }
  const sill = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.15, 0.38), frame);
  sill.position.set(0, 0.43, 0.1);
  g.add(sill);
  // Face behind the glass.
  const face = new THREE.Group();
  addEllipsoid(face, 0, 1.72, 0, 0.52, 0.7, 0.13, pale);
  addEllipsoid(face, 0, 2.16, 0.03, 0.58, 0.25, 0.12, frame);
  for (const sx of [-1, 1]) {
    addEllipsoid(face, sx * 0.2, 1.84, 0.12, 0.11, 0.15, 0.04, getBasic(0x1a130e));
  }
  addBox(face, 0.38, 0.09, 0.05, 0x22100f, 0, 1.4, 0.14);
  for (const x of [-0.13, -0.04, 0.05, 0.13]) addBox(face, 0.045, 0.07, 0.04, 0xf7ecd0, x, 1.4, 0.17, true);
  face.position.set(0, 0, 0.16);
  g.add(face);
  const eyes = [];
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), sx < 0 ? whiteEye : redEye);
    eye.position.set(sx * 0.2, 1.85, 0.15);
    eye.scale.set(1, 2.1, 0.55);
    face.add(eye);
    eyes.push(eye);
  }
  // Venetian blinds. A vertical mullion runs through them.
  const slats = [];
  for (let i = 0; i < 15; i += 1) {
    const y = 0.62 + i * 0.155;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.075, 0.115), i % 2 ? slat : slatLight);
    bar.position.set(0, y, 0.265);
    bar.userData.baseX = 0;
    g.add(bar);
    slats.push(bar);
  }
  const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.24, 0.15), frameLight);
  mullion.position.set(0, 1.65, 0.31);
  g.add(mullion);
  const aura = addSprite(g, 0xa89a74, 3.2, 0.14);
  aura.position.set(0, 1.65, 0.08);
  g.userData = { family: 'window', slats, eyes, aura, face };
  return finishModel(g, 2.95);
}
