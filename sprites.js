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
HERO_ATLAS.src = new URL('./assets/hero-sprites.png?v=20261227c', import.meta.url).href;

const ENEMY_FRAME_W = 320;
const ENEMY_FRAME_H = 360;
const ENEMY_VARIANTS = { goblin: 0, lobo: 1, esqueleto: 2, mago: 3, caballero: 4, guardian: 5 };
const ENEMY_ATLAS = new Image();
ENEMY_ATLAS.decoding = 'async';
ENEMY_ATLAS.src = new URL('./assets/enemy-sprites.png?v=20261227c', import.meta.url).href;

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
  if (facing === 'left') {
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
    0: outline, 1: '#34464c', 2: '#879fa1', 3: '#d5e3dd',
  });
  R(12, 11, 3, 2, '#173335'); R(18, 11, 3, 2, '#173335');
  R(13, 12, 1, 1, '#8cf2c8'); R(19, 12, 1, 1, '#8cf2c8');
  paint(R, 6, 17, ['....000000....', '..0122222210..', '.012333333210.', '01222222222210', '01222444422210', '.012222222210.', '..0111111110..'], {
    0: outline, 1: '#28323c', 2: '#536879', 3: '#9dabb3', 4: '#70dbb4',
  });
  R(10, 22, 3, 6, '#313c4a'); R(19, 22, 3, 6, '#313c4a');
  R(15, 19, 3, 5, '#7de7bd'); R(16, 20, 1, 3, '#d4ffe9');
  R(26, 10, 2, 13, '#5c3b2b'); R(24, 8, 6, 3, '#c2d5d0'); R(25, 9, 3, 1, '#80eac0');
}

export function tileCanvas(name, variant = 0) {
  return make('tile:' + name + ':' + variant, R => {
    if (name === 'floor') {
      const base = variant === 1 ? '#393348' : variant === 2 ? '#352f47' : '#3b344e';
      R(0, 0, 32, 32, base);
      R(0, 0, 32, 1, '#514766'); R(0, 0, 1, 32, '#514766');
      R(0, 31, 32, 1, '#241e34'); R(31, 0, 1, 32, '#241e34');
      R(4 + variant * 5, 7, 2, 1, '#524760');
      R(18 - variant * 3, 22, 3, 1, '#51445c');
      if (variant === 1) {
        R(8, 12, 1, 1, '#28243a'); R(9, 13, 3, 1, '#28243a'); R(12, 14, 1, 1, '#28243a');
      } else if (variant === 2) {
        R(23, 9, 3, 1, '#49604c'); R(24, 10, 1, 2, '#49604c'); R(8, 26, 2, 1, '#514760');
      } else {
        R(5, 20, 1, 2, '#302a41'); R(6, 21, 3, 1, '#302a41');
      }
      for (let i = 0; i < 7; i++) {
        const x = (i * 11 + variant * 7 + 3) % 29 + 1;
        const y = (i * 13 + variant * 5 + 4) % 29 + 1;
        R(x, y, 1, 1, i % 2 ? '#5b506b' : '#29243a');
      }
    } else if (name === 'wall' || name === 'torch') {
      drawBrickWall(R);
      if (name === 'torch') {
        R(4, 11, 5, 4, '#14101c');
        R(5, 12, 3, 1, '#9b6337');
        R(6, 13, 2, 7, '#765033');
        R(5, 19, 4, 2, '#402b28');
        R(6, 7, 2, 4, '#df722e');
        R(5, 8, 4, 3, '#ffae45');
        R(6, 8, 2, 2, '#fff0ab');
      }
    } else if (name === 'stairs') {
      R(0, 0, 32, 32, '#393348');
      R(2, 27, 28, 3, '#20182c');
      R(4, 23, 24, 4, '#604532'); R(5, 23, 22, 1, '#d0a46b');
      R(6, 19, 20, 4, '#75533c'); R(7, 19, 18, 1, '#e1bd7e');
      R(8, 15, 16, 4, '#896947'); R(9, 15, 14, 1, '#edd599');
      R(10, 11, 12, 4, '#a48258'); R(11, 11, 10, 1, '#f5dfaa');
      R(12, 7, 8, 4, '#b89b70'); R(13, 7, 6, 1, '#fff0c0');
      R(15, 3, 2, 4, '#e6d8ae');
      R(3, 28, 26, 1, '#100d1b');
      R(25, 18, 2, 1, '#f5dfaa'); R(21, 22, 2, 1, '#f5dfaa');
      R(14, 5, 4, 1, '#f1d88a');
    } else if (name === 'injector') {
      R(0, 0, 32, 32, '#3b344e');
      drawInjector(R);
    } else if (name === 'chest' || name === 'chestOpen') {
      R(0, 0, 32, 32, '#3b344e');
      if (name === 'chest') {
        R(5, 17, 22, 10, '#6b3f28');
        R(5, 15, 22, 4, '#a46a3b');
        R(6, 16, 20, 2, '#c38a4b');
        R(6, 20, 20, 1, '#2d1c1a');
        R(14, 18, 5, 5, '#ebca69');
        R(15, 19, 3, 3, '#6d4a2e');
        R(7, 26, 2, 2, '#37221b'); R(23, 26, 2, 2, '#37221b');
        R(8, 21, 1, 2, '#d49955'); R(24, 21, 1, 2, '#d49955');
      } else {
        R(5, 19, 22, 9, '#6b3f28');
        R(6, 18, 20, 2, '#a46a3b');
        R(6, 13, 20, 5, '#291b22');
        R(6, 11, 20, 3, '#c38a4b');
        R(7, 12, 18, 1, '#e0ad61');
        R(10, 15, 4, 2, '#ffdc79'); R(18, 15, 3, 2, '#ffdc79');
        R(15, 21, 3, 4, '#ebca69');
      }
    }
  });
}
