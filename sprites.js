// High-detail anime pixel-art sprites built from hand-authored pixel clusters.
// 32x32 source canvases keep the art crisp on high-DPI screens and class portraits.
import { CLASSES } from './data.js';

const SIZE = 32;
const cache = Object.create(null);
const heroDisplayCache = Object.create(null);
const outline = '#11101c';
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
HERO_ATLAS.src = new URL('./assets/hero-sprites.png?v=20261227b', import.meta.url).href;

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

function drawHero(R, classId, gender, mutation = null) {
  const look = CLASSES[classId].look;
  const female = gender === 'mujer';
  const skin = mutation === 'goblin' ? '#67bd61' : mutation === 'beast' ? '#b3b7cb' : '#efb994';
  const skinShade = mutation === 'goblin' ? '#31734c' : mutation === 'beast' ? '#6c7591' : '#b66f68';
  const skinLight = mutation === 'goblin' ? '#b3f08b' : mutation === 'beast' ? '#eef0ff' : '#ffe0be';
  const hair = female ? look.hairF : look.hairM;
  const hairDeep = darken(hair, 42);
  const hairLight = lighten(hair, 52);
  const trim = look.accent;
  const outfit = {
    0: outline,
    1: look.dark,
    2: look.armor,
    3: lighten(look.armor, 48),
    4: trim,
    5: '#fff2c4',
  };

  // Hair mass and long back locks frame the head before the face is painted.
  paint(R, 6, 2, [
    '.......0000000.......',
    '.....0011111100......',
    '....012222222210.....',
    '...01222222222210....',
    '..0122222222222210...',
    '.012222222222222210..',
    '0122222222222222210..',
    '0122222222222222210..',
    '.01222222222222210...',
    '..012222222222210....',
    '...0122222222210.....',
    '....01222222210......',
    '.....012222210.......',
    '......0111110........',
  ], { 0: outline, 1: hairDeep, 2: hair, 3: hairLight });

  if (female) {
    paint(R, 6, 12, [
      '...0010........0010...',
      '..01210........01210..',
      '.012210........012210.',
      '.012210........012210.',
      '..01210........01210..',
      '...0110........0110...',
      '....10..........10....',
    ], { 0: outline, 1: hairDeep, 2: hair, 3: hairLight });
  }

  // Cape / mantle is a silhouette with a pixel-highlighted hem.
  paint(R, 7, 15, [
    '.....0000000000.....',
    '....012222222210....',
    '...01222222222210...',
    '..0122222222222210..',
    '..0122222222222210..',
    '...01222222222210...',
    '....012222222210....',
    '.....0111111110.....',
    '......00000000......',
  ], {
    0: outline,
    1: classId === 'guerrero' ? '#4b1f38' : look.dark,
    2: classId === 'guerrero' ? '#a52e4b' : look.armor,
    3: classId === 'guerrero' ? '#e45d65' : lighten(look.armor, 28),
  });

  // Boots and legs.
  paint(R, 10, 24, [
    '...0000....0000...',
    '..012210..012210..',
    '..012210..012210..',
    '..012210..012210..',
    '...0110....0110...',
  ], { 0: outline, 1: '#282435', 2: look.dark, 3: lighten(look.dark, 30) });
  R(11, 29, 5, 2, '#241b24');
  R(17, 29, 5, 2, '#241b24');
  R(12, 29, 2, 1, '#89787a');
  R(18, 29, 2, 1, '#89787a');

  // Hands and sleeves peek past the armor instead of ending as blocky arms.
  paint(R, 6, 16, [
    '...0000...',
    '..012210..',
    '.0122210..',
    '0122210...',
    '.01210....',
    '..010.....',
  ], { 0: outline, 1: look.dark, 2: look.armor, 3: skin });
  paint(R, 17, 16, [
    '...0000...',
    '..012210..',
    '..0122210.',
    '...0122210',
    '....01210.',
    '.....010..',
  ], { 0: outline, 1: look.dark, 2: look.armor, 3: skin });

  // Class silhouettes: plate cuirass, long mage robe, archer coat, or assassin jacket.
  const torso = {
    guerrero: [
      '....00000000....',
      '...0122222210...',
      '..012244442210..',
      '.01223344332210.',
      '0122233443322210',
      '0122223443222210',
      '.01222222222210.',
      '..012244442210..',
      '...0111111110...',
    ],
    maga: [
      '....00000000....',
      '...0122222210...',
      '..012233332210..',
      '.01224444444210.',
      '0122244444442210',
      '0122223443222210',
      '.01222333332210.',
      '..012233332210..',
      '.01222222222210.',
    ],
    arquero: [
      '....00000000....',
      '...0122222210...',
      '..012244442210..',
      '.01222333332210.',
      '0122223443222210',
      '0122244444422210',
      '.01222222222210.',
      '..012244442210..',
      '...0111111110...',
    ],
    asesino: [
      '....00000000....',
      '...0122222210...',
      '..012222222210..',
      '.01222334432210.',
      '0122224444222210',
      '0122223443222210',
      '.01222222222210.',
      '..012244442210..',
      '...0111111110...',
    ],
  }[classId];
  paint(R, 8, 15, torso, outfit);

  // Shoulder plates, folds, seams, and a bright class crest.
  if (classId === 'guerrero') {
    paint(R, 7, 15, ['.0000.', '012210', '.0110.'], { 0: outline, 1: '#697b9b', 2: '#dce8ff' });
    paint(R, 20, 15, ['.0000.', '012210', '.0110.'], { 0: outline, 1: '#697b9b', 2: '#dce8ff' });
    R(15, 18, 3, 3, '#d94b54');
    R(16, 18, 1, 3, '#fff0ac');
  } else if (classId === 'maga') {
    R(13, 20, 1, 4, '#5a37a1');
    R(18, 19, 1, 5, '#5a37a1');
    R(15, 18, 3, 3, '#7eeaff');
    R(16, 19, 1, 1, '#fff3d2');
    R(10, 24, 3, 1, '#a88fff');
    R(20, 24, 2, 1, '#a88fff');
  } else if (classId === 'arquero') {
    R(10, 17, 1, 5, '#d6b267');
    R(21, 17, 1, 5, '#d6b267');
    R(15, 18, 2, 1, '#f4dc8a');
    R(14, 22, 4, 1, '#293c2a');
  } else {
    R(15, 17, 2, 1, '#f36bdd');
    R(13, 19, 1, 3, '#181827');
    R(19, 19, 1, 3, '#181827');
    R(15, 23, 2, 1, '#a64be3');
  }

  // Face with cheek shadow, anime eyes, and a clean fringe.
  paint(R, 10, 7, [
    '...000000...',
    '..01222210..',
    '.0123333210.',
    '012233332210',
    '012233332210',
    '012222222210',
    '.0122222210.',
    '..01111110..',
  ], { 0: outline, 1: skinShade, 2: skin, 3: skinLight });
  R(12, 11, 3, 1, '#171426');
  R(18, 11, 3, 1, '#171426');
  R(13, 11, 1, 1, classId === 'maga' ? '#72eeff' : '#8dd7ff');
  R(19, 11, 1, 1, classId === 'asesino' ? '#fa72d0' : '#8dd7ff');
  R(13, 10, 2, 1, outline);
  R(18, 10, 2, 1, outline);
  R(15, 13, 2, 1, skinShade);
  R(14, 14, 4, 1, '#8e4552');
  R(12, 13, 1, 1, '#ec8d89');
  R(20, 13, 1, 1, '#ec8d89');

  // Fringe and side bangs. Female hair falls to the shoulders; male hair stays shorter.
  paint(R, 8, 4, [
    '....00000000....',
    '...0122222210...',
    '..012333322210..',
    '.01222222222210.',
    '0122212222222210',
    '0122100122222210',
    '.0110..01222210.',
  ], { 0: outline, 1: hairDeep, 2: hair, 3: hairLight });
  if (female) {
    R(9, 10, 2, 7, hair);
    R(9, 12, 1, 5, hairLight);
    R(21, 10, 2, 7, hair);
    R(22, 12, 1, 5, hairLight);
  } else {
    R(10, 8, 2, 2, hairLight);
    R(20, 8, 2, 2, hair);
  }

  // Class equipment is pixel-painted with a distinct silhouette and highlight palette.
  if (classId === 'guerrero') {
    // Broad shield, blue steel blade, guard, and a glint on its edge.
    paint(R, 2, 17, ['..0000..', '.012210.', '01233210', '01244210', '01233210', '.012210.', '..0110..'], {
      0: outline, 1: '#3c4e71', 2: '#89a4d1', 3: '#dbeaff', 4: '#d64b58',
    });
    R(3, 19, 4, 1, '#f3d371');
    paint(R, 27, 8, ['..0.', '.010', '01210', '.010', '.010', '.010', '.010', '.010', '01210', '.010', '..0.'], {
      0: outline, 1: '#bfccda', 2: '#f6fcff',
    });
    R(26, 19, 4, 2, '#b77b3d');
    R(27, 21, 2, 5, '#67452f');
  } else if (classId === 'maga') {
    // Orb staff with a layered crystal and a few controlled sparks.
    R(26, 10, 2, 17, '#55356d');
    R(27, 12, 1, 14, '#b588e5');
    paint(R, 24, 4, ['..0110..', '.012210.', '01233210', '01244210', '.012210.', '..0110..'], {
      0: outline, 1: '#593aa4', 2: '#a47cff', 3: '#ddc5ff', 4: '#79edff',
    });
    R(25, 6, 2, 1, '#fff6d8');
    R(23, 11, 1, 1, '#74e9ff');
    R(29, 14, 1, 1, '#d9a7ff');
  } else if (classId === 'arquero') {
    // Curved yew bow, taut string, and a quiver of fletched arrows.
    paint(R, 3, 8, ['.0..', '01..', '012.', '012.', '012.', '012.', '012.', '01..', '.0..'], {
      0: outline, 1: '#6d422d', 2: '#d2a45c',
    });
    R(6, 9, 1, 8, '#e8e2d8');
    R(4, 11, 2, 1, '#f0d57a');
    R(23, 13, 4, 1, '#62432d');
    R(24, 12, 1, 3, '#d1a55e');
    R(25, 10, 1, 5, '#d8e1e6');
  } else {
    // Twin daggers with violet steel highlights.
    paint(R, 2, 13, ['..0.', '.010', '0120', '.210', '.210', '.210', '.010', '..0.'], {
      0: outline, 1: '#c9d1de', 2: '#fbfbff',
    });
    paint(R, 27, 13, ['.0..', '010.', '0210', '012.', '012.', '012.', '010.', '.0..'], {
      0: outline, 1: '#c9d1de', 2: '#fbfbff',
    });
    R(4, 21, 3, 2, '#7d44ad');
    R(25, 21, 3, 2, '#7d44ad');
    R(5, 21, 1, 1, '#f17ad9');
    R(26, 21, 1, 1, '#f17ad9');
  }

  // Small mutation details stay readable without replacing the class costume.
  if (mutation === 'goblin') {
    paint(R, 7, 9, ['.00.', '0120', '.10.'], { 0: outline, 1: '#337847', 2: '#79d566' });
    paint(R, 21, 9, ['.00.', '0120', '.10.'], { 0: outline, 1: '#337847', 2: '#79d566' });
  } else if (mutation === 'beast') {
    R(10, 5, 2, 3, '#e8ecff');
    R(20, 5, 2, 3, '#e8ecff');
    R(13, 12, 1, 1, '#d2dcff');
    R(19, 12, 1, 1, '#d2dcff');
  }
}

export function heroArtReady() {
  return HERO_ATLAS.complete && HERO_ATLAS.naturalWidth >= HERO_FRAME_W * 8;
}

export function drawHeroArt(ctx, classId, gender, state, x, y, w, h, mutation = null) {
  const variant = HERO_VARIANTS[classId]?.[gender];
  if (!mutation && variant !== undefined && heroArtReady()) {
    const row = state === 'skill' ? 2 : state === 'attack' ? 1 : 0;
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(HERO_ATLAS, variant * HERO_FRAME_W, row * HERO_FRAME_H, HERO_FRAME_W, HERO_FRAME_H, x, y, w, h);
    ctx.imageSmoothingEnabled = smooth;
    return true;
  }
  ctx.drawImage(heroCanvas(classId, gender, mutation), x, y, w, h);
  return false;
}

export function heroCanvas(classId, gender, mutation = null) {
  const key = classId + ':' + gender + ':' + (mutation || 'normal');
  if (heroDisplayCache[key]) return heroDisplayCache[key];
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  const variant = HERO_VARIANTS[classId]?.[gender];
  if (!mutation && variant !== undefined && heroArtReady()) {
    ctx.drawImage(HERO_ATLAS, variant * HERO_FRAME_W, 0, HERO_FRAME_W, HERO_FRAME_H, 0, 0, 64, 96);
  } else {
    ctx.drawImage(make('hero:' + classId + ':' + gender + ':' + (mutation || 'normal'), R => drawHero(R, classId, gender, mutation)), 0, 0, 64, 96);
  }
  heroDisplayCache[key] = canvas;
  return canvas;
}

function drawGoblin(R) {
  paint(R, 7, 8, ['.000000000.', '01222222210', '01223332210', '01222222210', '.012222210.', '..0111110..'], {
    0: outline, 1: '#286043', 2: '#63b95b', 3: '#a6eb78',
  });
  paint(R, 2, 9, ['000.', '1220', '.110'], { 0: outline, 1: '#39864d', 2: '#a8ec76' });
  paint(R, 25, 9, ['.000', '0211', '.011'], { 0: outline, 1: '#39864d', 2: '#a8ec76' });
  R(10, 13, 3, 2, '#fff0a0'); R(19, 13, 3, 2, '#fff0a0');
  R(11, 13, 1, 2, '#d13e42'); R(20, 13, 1, 2, '#d13e42');
  R(14, 17, 5, 1, '#27472f');
  paint(R, 7, 18, ['..000000..', '.01222210.', '0123333210', '0122222210', '.01222210.', '..011110..'], {
    0: outline, 1: '#5e3426', 2: '#8a5234', 3: '#d38a4f',
  });
  R(10, 25, 4, 4, '#426d35'); R(18, 25, 4, 4, '#426d35');
  R(9, 29, 5, 2, '#263d2a'); R(18, 29, 5, 2, '#263d2a');
  R(21, 19, 2, 6, '#67482d'); R(22, 18, 2, 2, '#9d7139');
}

function drawSkeleton(R) {
  paint(R, 9, 5, ['..000000..', '.01222210.', '0123333210', '0122222210', '.01222210.', '..011110..'], {
    0: outline, 1: '#777985', 2: '#e0dfd1', 3: '#fff7dd',
  });
  R(12, 11, 3, 3, '#201f31'); R(18, 11, 3, 3, '#201f31');
  R(13, 12, 1, 1, '#e64b68'); R(19, 12, 1, 1, '#e64b68');
  R(15, 15, 2, 1, '#85858b');
  paint(R, 9, 17, ['...000000...', '..01222210..', '.01224444210.', '0122222222210', '.01224444210.', '..011111110..'], {
    0: outline, 1: '#6b6a72', 2: '#dedacb', 4: '#a9a49a',
  });
  R(11, 20, 10, 1, '#8e8c89');
  R(12, 21, 2, 3, '#e5e0d0'); R(18, 21, 2, 3, '#e5e0d0');
  R(13, 24, 2, 5, '#e7e3d5'); R(18, 24, 2, 5, '#e7e3d5');
  R(11, 29, 5, 2, '#77747a'); R(18, 29, 5, 2, '#77747a');
  R(25, 13, 1, 14, '#6d5135'); R(24, 13, 3, 1, '#e7e3d5');
}

function drawWolf(R) {
  paint(R, 7, 13, ['..0000000000...', '.0122222222210.', '012333222222210', '0122222222222210', '.01222222222210.', '..011122222110...'], {
    0: outline, 1: '#44465b', 2: '#858a9f', 3: '#c9d3e4',
  });
  paint(R, 18, 7, ['...00000...', '..0122210..', '.012332210.', '01222222210', '012222222210', '.0122222210.'], {
    0: outline, 1: '#44465b', 2: '#a5adbf', 3: '#e5ebf4',
  });
  paint(R, 19, 4, ['.00.', '0120', '.110'], { 0: outline, 1: '#505269', 2: '#c3c8d6' });
  R(26, 13, 4, 3, '#5e667b'); R(29, 14, 1, 1, '#ea9caa');
  R(22, 11, 2, 2, '#d8f0ff'); R(23, 11, 1, 1, '#d85370');
  R(1, 12, 6, 2, '#737a91'); R(2, 10, 4, 2, '#9ba5ba');
  R(10, 22, 3, 6, '#595c72'); R(16, 22, 3, 6, '#595c72'); R(23, 21, 3, 7, '#595c72');
  R(9, 27, 5, 3, '#303245'); R(15, 27, 5, 3, '#303245'); R(22, 27, 5, 3, '#303245');
}

function drawDarkMage(R) {
  paint(R, 7, 5, ['.....0000.....', '...00111100...', '..0122222210..', '.012222222210.', '01222222222210', '01222222222210'], {
    0: outline, 1: '#211a36', 2: '#4e357a', 3: '#9272c4',
  });
  R(12, 12, 3, 2, '#ff61b8'); R(18, 12, 3, 2, '#ff61b8');
  R(13, 12, 1, 1, '#fff2fa'); R(19, 12, 1, 1, '#fff2fa');
  paint(R, 6, 17, ['....000000....', '..0122222210..', '.012333333210.', '01222222222210', '01224444444210', '.012222222210.', '..0111111110..'], {
    0: outline, 1: '#211a36', 2: '#53347d', 3: '#8751b3', 4: '#db59c5',
  });
  R(9, 20, 2, 5, '#171224'); R(21, 20, 2, 5, '#171224');
  R(14, 23, 4, 1, '#e36ad7');
  R(25, 10, 2, 18, '#69402d'); R(24, 8, 4, 3, '#9a5fea'); R(25, 9, 2, 1, '#fff0fd');
  R(24, 14, 1, 1, '#f48ddb'); R(28, 17, 1, 1, '#b799ff');
}

function drawKnight(R) {
  paint(R, 8, 5, ['...000000...', '..01222210..', '.01233333210.', '0122222222210', '0122222222210', '.01222222210.'], {
    0: outline, 1: '#45566e', 2: '#9caec6', 3: '#f1f5fa',
  });
  R(12, 12, 8, 2, '#1f2b40'); R(14, 12, 2, 1, '#9feaff'); R(18, 12, 2, 1, '#9feaff');
  R(15, 5, 2, 3, '#d9efff');
  paint(R, 7, 17, ['...00000000...', '..0122222210..', '.0123333333210.', '0122224442222210', '0122222222222210', '.01222222222210.', '..011111111110..'], {
    0: outline, 1: '#324a66', 2: '#688caf', 3: '#c9e5f5', 4: '#9bd7e8',
  });
  R(10, 20, 2, 4, '#d7e8f2'); R(20, 20, 2, 4, '#d7e8f2');
  R(13, 23, 4, 2, '#d8e8f2'); R(10, 25, 4, 4, '#526a82'); R(19, 25, 4, 4, '#526a82');
  R(26, 11, 2, 15, '#dceaf2'); R(25, 25, 4, 2, '#c4a46a'); R(26, 26, 2, 4, '#735438');
  R(12, 18, 8, 1, '#e7d08a');
}

function drawGuardian(R) {
  paint(R, 7, 4, ['...000000000...', '..01222222210..', '.01233333333210.', '0122222222222210', '0122222222222210', '.01222222222210.'], {
    0: outline, 1: '#3a194f', 2: '#702c91', 3: '#c756bd',
  });
  paint(R, 4, 2, ['.00........00.', '0120......0210', '.110......0110'], { 0: outline, 1: '#70462f', 2: '#f0ce76' });
  R(11, 12, 4, 2, '#ff6578'); R(18, 12, 4, 2, '#ff6578');
  R(12, 12, 1, 1, '#fff2bd'); R(19, 12, 1, 1, '#fff2bd');
  R(15, 15, 3, 2, '#f6e4a4');
  paint(R, 4, 17, ['..000000000000..', '.01222222222210.', '0123444444432210', '0122222333222210', '0122222222222210', '.01222222222210.', '..0111111111110..'], {
    0: outline, 1: '#291638', 2: '#56226e', 3: '#a4387e', 4: '#edc65c',
  });
  R(2, 17, 4, 8, '#53246d'); R(3, 18, 2, 5, '#b2409a'); R(26, 17, 4, 8, '#53246d'); R(27, 18, 2, 5, '#b2409a');
  R(11, 24, 4, 5, '#301b40'); R(18, 24, 4, 5, '#301b40');
  R(12, 25, 2, 1, '#e7c65a'); R(19, 25, 2, 1, '#e7c65a');
  paint(R, 13, 0, ['..00..', '.01210.', '01233210', '.0110..'], { 0: outline, 1: '#e2c15d', 2: '#fff1a2', 3: '#f2806f' });
}

const ENEMY_DRAW = {
  goblin: drawGoblin,
  esqueleto: drawSkeleton,
  lobo: drawWolf,
  mago: drawDarkMage,
  caballero: drawKnight,
  guardian: drawGuardian,
};

export function enemyCanvas(type) {
  return make('enemy:' + type, R => (ENEMY_DRAW[type] || drawGoblin)(R));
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
