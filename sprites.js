// HD character artwork comes from the supplied transparent atlases.
const SIZE = 32;
const cache = Object.create(null);
const heroDisplayCache = Object.create(null);
const HERO_FRAME_W = 160;
const HERO_FRAME_H = 240;
const HERO_VARIANTS = {
  guerrero: { hombre: 0, mujer: 1 },
  arquero: { hombre: 2, mujer: 3 },
  maga: { hombre: 4, mujer: 5 },
  asesino: { hombre: 6, mujer: 7 },
};
const HERO_ATLAS = new Image();
HERO_ATLAS.decoding = 'async';
HERO_ATLAS.addEventListener('load', () => {
  for (const key of Object.keys(heroDisplayCache)) delete heroDisplayCache[key];
  window.dispatchEvent(new Event('tower-hero-art-ready'));
});
HERO_ATLAS.src = new URL('./assets/hero-sprites.png?v=20261227d', import.meta.url).href;

const ENEMY_FRAME_W = 320;
const ENEMY_FRAME_H = 360;
const ENEMY_VARIANTS = { goblin: 0, lobo: 1, esqueleto: 2, mago: 3, caballero: 4, guardian: 5 };
const ENEMY_ATLAS = new Image();
ENEMY_ATLAS.decoding = 'async';
ENEMY_ATLAS.src = new URL('./assets/enemy-sprites.png?v=20261227d', import.meta.url).href;

function make(key, draw) {
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas');
  c.width = SIZE;
  c.height = SIZE;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  draw((x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }, g);
  cache[key] = c;
  return c;
}

function paint(R, x, y, rows, colors, scale = 1) {
  for (let row = 0; row < rows.length; row++) {
    const line = rows[row];
    for (let col = 0; col < line.length; col++) {
      const color = colors[line[col]];
      if (color) R(x + col * scale, y + row * scale, scale, scale, color);
    }
  }
}

function lighten(hex, amount = 30) {
  const value = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((value >> 16) & 255) + amount);
  const g = Math.min(255, ((value >> 8) & 255) + amount);
  const b = Math.min(255, (value & 255) + amount);
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

function darken(hex, amount = 36) {
  const value = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((value >> 16) & 255) - amount);
  const g = Math.max(0, ((value >> 8) & 255) - amount);
  const b = Math.max(0, (value & 255) - amount);
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

function drawAtlasFrame(ctx, image, sx, sy, sw, sh, x, y, w, h, facing = 'right') {
  if (!image.complete || image.naturalWidth < sx + sw || image.naturalHeight < sy + sh) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  if (facing === 'left' || facing === 'up') {
    ctx.translate(x + w, y);
    ctx.scale(-1, 1);
    ctx.drawImage(image, sx, sy, sw, sh, 0, 0, w, h);
  } else {
    ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
  }
  ctx.restore();
  return true;
}

export function heroArtReady() {
  return HERO_ATLAS.complete && HERO_ATLAS.naturalWidth >= HERO_FRAME_W * 8 &&
    HERO_ATLAS.naturalHeight >= HERO_FRAME_H * 3;
}

export function drawHeroArt(ctx, classId, gender, state, x, y, w, h, mutation = null, facing = 'right') {
  const variant = HERO_VARIANTS[classId]?.[gender];
  if (variant === undefined || !heroArtReady()) return false;
  const row = state === 'skill' ? 2 : state === 'attack' ? 1 : 0;
  return drawAtlasFrame(ctx, HERO_ATLAS, variant * HERO_FRAME_W, row * HERO_FRAME_H,
    HERO_FRAME_W, HERO_FRAME_H, x, y, w, h, facing);
}

export function heroCanvas(classId, gender) {
  const key = classId + ':' + gender;
  if (heroDisplayCache[key]) return heroDisplayCache[key];
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const variant = HERO_VARIANTS[classId]?.[gender];
  if (variant !== undefined && heroArtReady()) {
    drawAtlasFrame(ctx, HERO_ATLAS, variant * HERO_FRAME_W, 0,
      HERO_FRAME_W, HERO_FRAME_H, 0, 0, 64, 96);
  }
  heroDisplayCache[key] = canvas;
  return canvas;
}

export function drawEnemyArt(ctx, type, facing, x, y, w, h) {
  const variant = ENEMY_VARIANTS[type];
  if (variant === undefined || !ENEMY_ATLAS.complete ||
      ENEMY_ATLAS.naturalWidth < ENEMY_FRAME_W * 3 || ENEMY_ATLAS.naturalHeight < ENEMY_FRAME_H * 2) return false;
  const col = variant % 3;
  const row = Math.floor(variant / 3);
  return drawAtlasFrame(ctx, ENEMY_ATLAS, col * ENEMY_FRAME_W, row * ENEMY_FRAME_H,
    ENEMY_FRAME_W, ENEMY_FRAME_H, x, y, w, h, facing);
}

function drawBrickWall(R) {
  R(0, 0, 32, 32, '#211a31');
  R(0, 0, 32, 2, '#665475');
  R(0, 30, 32, 2, '#130f20');
  R(0, 9, 32, 1, '#100d1d');
  R(0, 20, 32, 1, '#100d1d');
  R(7, 2, 1, 7, '#171326'); R(23, 2, 1, 7, '#171326');
  R(15, 10, 1, 10, '#171326'); R(5, 21, 1, 9, '#171326'); R(26, 21, 1, 9, '#171326');
  R(2, 3, 4, 1, '#44364f'); R(18, 4, 4, 1, '#3b3049'); R(11, 13, 3, 1, '#4b3a57');
  R(21, 24, 6, 1, '#32283e'); R(2, 25, 2, 1, '#574660');
  R(12, 5, 1, 1, '#806d82'); R(28, 14, 1, 1, '#73617a');
}

function drawInjector(R) {
  // A robed tower alchemist NPC with a mask and glowing vial.
  paint(R, 8, 5, ['...000000...', '..01222210..', '.01233333210.', '0122222222210', '.01222222210.', '..01111110..'], {
    0: '#171326', 1: '#34464c', 2: '#879fa1', 3: '#d5e3dd',
  });
  R(12, 11, 3, 2, '#173335'); R(18, 11, 3, 2, '#173335');
  R(13, 12, 1, 1, '#8cf2c8'); R(19, 12, 1, 1, '#8cf2c8');
  paint(R, 6, 17, ['....000000....', '..0122222210..', '.012333333210.', '01222222222210', '01222444422210', '.012222222210.', '..0111111110..'], {
    0: '#171326', 1: '#28323c', 2: '#536879', 3: '#9dabb3', 4: '#70dbb4',
  });
  R(10, 22, 3, 6, '#313c4a'); R(19, 22, 3, 6, '#313c4a');
  R(15, 19, 3, 5, '#7de7bd'); R(16, 20, 1, 3, '#d4ffe9');
  R(26, 10, 2, 13, '#5c3b2b'); R(24, 8, 6, 3, '#c2d5d0'); R(25, 9, 3, 1, '#80eac0');
}

const TILE_CELL = 128;
const rotatedTileCache = Object.create(null);
const carpetAreaCache = Object.create(null);
const mountedObjectCache = Object.create(null);
const TILE_CELLS = {
  floor: (variant) => [variant % 8, 0],
  woodFloor: (variant) => [variant % 8, 1],
  wallTop: (variant) => [variant % 8, 2],
  wall: (variant) => [variant % 8, 3],
  door: () => [0, 4],
  stairs: () => [1, 4],
  pit: () => [2, 4],
  spikes: () => [3, 4],
  carpet: () => [4, 4],
  portal: () => [5, 4],
  chest: () => [6, 4],
  chestOpen: () => [6, 4],
  barrel: () => [7, 4],
  torch: () => [0, 5],
  window: () => [1, 5],
  shrine: () => [2, 5],
  fragile: () => [3, 5],
  water: () => [4, 5],
  grate: () => [5, 5],
  floorDark: () => [6, 5],
  floorLight: () => [7, 5],
};

const TILE_ATLAS = new Image();
TILE_ATLAS.decoding = 'async';
TILE_ATLAS.addEventListener('load', () => {
  for (const key of Object.keys(cache)) if (key.startsWith('tile:')) delete cache[key];
  for (const key of Object.keys(mountedObjectCache)) delete mountedObjectCache[key];
  window.dispatchEvent(new Event('tower-tiles-ready'));
});
TILE_ATLAS.src = new URL('./assets/dungeon-tiles.jpg?v=20261228n', import.meta.url).href;

const CHEST_FRAME_SIZE = 256;
const CHEST_SHEET = new Image();
const CHEST_STONE_SHEET = new Image();
const CHEST_FRAMES = [];
let CHEST_GLOW = null;
CHEST_SHEET.decoding = 'async';
CHEST_STONE_SHEET.decoding = 'async';

function processChestPanel(sheet, frame, mode) {
  if (!sheet.complete || sheet.naturalWidth < CHEST_FRAME_SIZE * 4 || sheet.naturalHeight < CHEST_FRAME_SIZE) return null;
  const canvas = document.createElement('canvas');
  canvas.width = CHEST_FRAME_SIZE;
  canvas.height = CHEST_FRAME_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sheet, frame * CHEST_FRAME_SIZE, 0, CHEST_FRAME_SIZE, CHEST_FRAME_SIZE, 0, 0, CHEST_FRAME_SIZE, CHEST_FRAME_SIZE);
  const image = ctx.getImageData(0, 0, CHEST_FRAME_SIZE, CHEST_FRAME_SIZE);
  const pixels = image.data;
  if (mode === 'sprite') {
    // The source sheet may contain a white/gray preview checker behind the chest.
    // Remove only background-colored pixels connected to the panel edges so pale chest highlights remain.
    const total = CHEST_FRAME_SIZE * CHEST_FRAME_SIZE;
    const seen = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0, tail = 0;
    const backgroundAt = index => {
      const i = index * 4, r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const neutralPreview = max - min <= 26 && max >= 88;
      const gridLine = r > 220 && g < 110 && b > 220;
      return neutralPreview || gridLine;
    };
    const seed = index => {
      if (!seen[index] && backgroundAt(index)) { seen[index] = 1; queue[tail++] = index; }
    };
    for (let x = 0; x < CHEST_FRAME_SIZE; x++) {
      seed(x);
      seed((CHEST_FRAME_SIZE - 1) * CHEST_FRAME_SIZE + x);
    }
    for (let y = 0; y < CHEST_FRAME_SIZE; y++) {
      seed(y * CHEST_FRAME_SIZE);
      seed(y * CHEST_FRAME_SIZE + CHEST_FRAME_SIZE - 1);
    }
    while (head < tail) {
      const index = queue[head++];
      pixels[index * 4 + 3] = 0;
      const x = index % CHEST_FRAME_SIZE, y = Math.floor(index / CHEST_FRAME_SIZE);
      if (x > 0) seed(index - 1);
      if (x + 1 < CHEST_FRAME_SIZE) seed(index + 1);
      if (y > 0) seed(index - CHEST_FRAME_SIZE);
      if (y + 1 < CHEST_FRAME_SIZE) seed(index + CHEST_FRAME_SIZE);
    }
    // Remove the pale antialias fringe left just inside the transparent edge.
    for (let p = 0; p < total; p++) alpha[p] = pixels[p * 4 + 3];
    for (let y = 1; y < CHEST_FRAME_SIZE - 1; y++) for (let x = 1; x < CHEST_FRAME_SIZE - 1; x++) {
      const index = y * CHEST_FRAME_SIZE + x, i = index * 4;
      if (!alpha[index]) continue;
      const edge = !alpha[index - 1] || !alpha[index + 1] ||
        !alpha[index - CHEST_FRAME_SIZE] || !alpha[index + CHEST_FRAME_SIZE];
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      if (edge && Math.max(r, g, b) - Math.min(r, g, b) <= 38 && Math.max(r, g, b) > 132) pixels[i + 3] = 0;
    }
  } else {
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const gold = r > 185 && g > 85 && b < 175 && r - g > 18 && g - b > 14;
      if (!gold) pixels[i + 3] = 0;
      else pixels[i + 3] = Math.min(pixels[i + 3], Math.round(Math.max(0, r - 135) * 1.05));
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function rebuildChestFrames() {
  if (CHEST_SHEET.complete && CHEST_SHEET.naturalWidth >= CHEST_FRAME_SIZE * 4) {
    for (let i = 0; i < 4; i++) CHEST_FRAMES[i] = processChestPanel(CHEST_SHEET, i, 'sprite');
  }
  if (CHEST_STONE_SHEET.complete && CHEST_STONE_SHEET.naturalWidth >= CHEST_FRAME_SIZE * 4) {
    CHEST_GLOW = processChestPanel(CHEST_STONE_SHEET, 3, 'glow');
  }
  window.dispatchEvent(new Event('tower-chests-ready'));
}

CHEST_SHEET.addEventListener('load', rebuildChestFrames);
CHEST_STONE_SHEET.addEventListener('load', rebuildChestFrames);
CHEST_SHEET.src = new URL('./assets/chest-opening-clean.png?v=20261228n', import.meta.url).href;
CHEST_STONE_SHEET.src = new URL('./assets/chest-opening-stone.png?v=20261228n', import.meta.url).href;

export function chestFrameCanvas(frame = 0) {
  return CHEST_FRAMES[Math.max(0, Math.min(3, frame))] || null;
}

export function chestGlowCanvas() {
  return CHEST_GLOW;
}

export function rotatedTileCanvas(name, variant = 0, quarterTurns = 1) {
  const turns = ((quarterTurns % 4) + 4) % 4;
  if (!turns) return tileCanvas(name, variant);
  const key = name + ':' + variant + ':' + turns;
  if (rotatedTileCache[key]) return rotatedTileCache[key];
  const canvas = document.createElement('canvas');
  canvas.width = TILE_CELL;
  canvas.height = TILE_CELL;
  const ctx = canvas.getContext('2d');
  ctx.translate(TILE_CELL / 2, TILE_CELL / 2);
  ctx.rotate(turns * Math.PI / 2);
  ctx.drawImage(tileCanvas(name, variant), -TILE_CELL / 2, -TILE_CELL / 2, TILE_CELL, TILE_CELL);
  rotatedTileCache[key] = canvas;
  return canvas;
}

export function carpetAreaCanvas(width, height) {
  const key = Math.max(1, width) + 'x' + Math.max(1, height);
  if (carpetAreaCache[key]) return carpetAreaCache[key];
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width) * TILE_CELL;
  canvas.height = Math.max(1, height) * TILE_CELL;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(tileCanvas('carpet'), 0, 0, canvas.width, canvas.height);
  carpetAreaCache[key] = canvas;
  return canvas;
}

export function tileCanvas(name, variant = 0) {
  const key = 'tile:' + name + ':' + variant;
  if (cache[key]) return cache[key];
  const canvas = document.createElement('canvas');
  canvas.width = TILE_CELL;
  canvas.height = TILE_CELL;
  const ctx = canvas.getContext('2d');
  if (name === 'injector') {
    ctx.fillStyle = '#3b344e';
    ctx.fillRect(0, 0, TILE_CELL, TILE_CELL);
    const R = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x * 4, y * 4, w * 4, h * 4); };
    drawInjector(R);
    cache[key] = canvas;
    return canvas;
  }
  const cell = TILE_CELLS[name] ? TILE_CELLS[name](variant) : TILE_CELLS.floor(variant);
  if (TILE_ATLAS.complete && TILE_ATLAS.naturalWidth >= TILE_CELL * 8 && TILE_ATLAS.naturalHeight >= TILE_CELL * 6) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(TILE_ATLAS, cell[0] * TILE_CELL, cell[1] * TILE_CELL, TILE_CELL, TILE_CELL, 0, 0, TILE_CELL, TILE_CELL);
    if (name === 'chestOpen') {
      ctx.fillStyle = 'rgba(255, 211, 96, .34)';
      ctx.fillRect(44, 32, 40, 18);
    }
  } else {
    ctx.fillStyle = '#151a24';
    ctx.fillRect(0, 0, TILE_CELL, TILE_CELL);
  }
  cache[key] = canvas;
  return canvas;
}


export function wallMountCanvas(name = 'torch') {
  return tileOverlayCanvas(name, ['wallTop', 'wall'], 'wall:' + name);
}

function atlasBackgrounds(names) {
  const backgrounds = [];
  for (const name of names) for (let variant = 0; variant < 8; variant++) {
    backgrounds.push(tileCanvas(name, variant).getContext('2d').getImageData(0, 0, TILE_CELL, TILE_CELL).data);
  }
  return backgrounds;
}

function tileOverlayCanvas(name, backgroundNames, cacheKey) {
  const key = 'object:' + cacheKey;
  if (mountedObjectCache[key]) return mountedObjectCache[key];
  const source = tileCanvas(name);
  const canvas = document.createElement('canvas');
  canvas.width = TILE_CELL;
  canvas.height = TILE_CELL;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0);
  if (TILE_ATLAS.complete && TILE_ATLAS.naturalWidth >= TILE_CELL * 8 && TILE_ATLAS.naturalHeight >= TILE_CELL * 6) {
    const image = ctx.getImageData(0, 0, TILE_CELL, TILE_CELL);
    const pixels = image.data;
    const backgrounds = atlasBackgrounds(backgroundNames);
    const total = TILE_CELL * TILE_CELL;
    const alpha = new Uint8Array(total);
    for (let y = 0; y < TILE_CELL; y++) for (let x = 0; x < TILE_CELL; x++) {
      const p = y * TILE_CELL + x, i = p * 4;
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      let distance = Infinity;
      for (const base of backgrounds) {
        const d = (Math.abs(r - base[i]) + Math.abs(g - base[i + 1]) + Math.abs(b - base[i + 2])) / 3;
        if (d < distance) distance = d;
      }
      const barrelSilhouette = x >= 18 && x <= 111 && y >= 10 && y <= 122;
      const torchSilhouette = x >= 22 && x <= 102 && y >= 14 && y <= 120;
      const windowShape = name === 'window' && y >= 12 && y <= 121 &&
        (y < 40 ? x >= 36 - Math.floor((40 - y) * 0.8) && x <= 92 + Math.floor((40 - y) * 0.8) : x >= 24 && x <= 104);
      const warmObject = (name === 'torch' && torchSilhouette || name === 'barrel' && barrelSilhouette) &&
        r > 62 && r - g > 10 && g - b > 5;
      const darkBarrel = name === 'barrel' && barrelSilhouette && Math.max(r, g, b) < 78;
      const blueGlass = windowShape && b > r + 10 && b > g + 4;
      const darkBars = windowShape && Math.max(r, g, b) < 82;
      const altarSilhouette = name === 'shrine' && y >= 22 && y <= 120 &&
        (y < 42 ? x >= 27 && x <= 101 : y < 103 ? x >= 31 && x <= 97 : x >= 23 && x <= 105);
      if (warmObject || darkBarrel || blueGlass || darkBars) {
        pixels[i + 3] = 255;
      } else if (windowShape) {
        if (distance <= 26) pixels[i + 3] = 0;
        else if (distance < 46) pixels[i + 3] = Math.round(pixels[i + 3] * (distance - 26) / 20);
      } else if (altarSilhouette) {
        if (distance <= 28) pixels[i + 3] = 0;
        else if (distance < 50) pixels[i + 3] = Math.round(pixels[i + 3] * (distance - 28) / 22);
      } else {
        if (distance <= 46) pixels[i + 3] = 0;
        else if (distance < 68) pixels[i + 3] = Math.round(pixels[i + 3] * (distance - 46) / 22);
      }
    }
    // Keep warm/dark prop contours while trimming the pale baked floor/wall fringe.
    ctx.putImageData(image, 0, 0);
  }
  mountedObjectCache[key] = canvas;
  return canvas;
}

export function floorPropCanvas(name) {
  return tileOverlayCanvas(name, ['floor', 'woodFloor', 'floorDark', 'floorLight'], 'floor:' + name);
}

export function wallWindowCanvas() {
  return tileOverlayCanvas('window', ['wallTop', 'wall'], 'wall:window');
}
