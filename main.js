// Entry point: class select, board rendering, touch input and HUD.
import { createRun, tapTile, heroMutationSkill, battleAction, waitTurn } from './game.js?v=20261228l';
import { CLASSES, GENDERS, COLS, ROWS, MAX_FLOOR, WALL, STAIRS, FRAGILE, PIT, SPIKES, TELEPORT, CARPET, DOOR, WATER, GRATE, SHRINE, BARREL } from './data.js?v=20261228l';
import { heroCanvas, drawHeroArt, heroArtReady, drawEnemyArt, tileCanvas, rotatedTileCanvas, carpetAreaCanvas, chestFrameCanvas, chestGlowCanvas, wallMountCanvas, floorPropCanvas, wallWindowCanvas } from './sprites.js?v=20261228l';

const $ = id => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');
const battleCanvas = $('battle-scene');
const battleCtx = battleCanvas.getContext('2d');
const view = { W: 0, H: 0, T: 32, ox: 0, oy: 0, cols: COLS, rows: ROWS, camX: 0, camY: 0 };
const sel = { classId: 'guerrero', gender: 'hombre' };
let run = null;
let floats = [];

// ---------- layout ----------

function resize() {
  const r = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.W = r.width;
  view.H = r.height;
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;

  const desktop = window.matchMedia('(min-width: 760px)').matches;
  const landscape = window.matchMedia('(max-width: 759px) and (orientation: landscape)').matches;
  view.cols = desktop ? 24 : landscape ? Math.min(COLS, 10) : Math.min(COLS, 8);
  view.rows = desktop ? 9 : landscape ? Math.min(ROWS, 7) : Math.min(ROWS, 11);
  view.T = Math.max(12, Math.floor(Math.min(r.width / view.cols, r.height / view.rows)));
  view.ox = Math.floor((r.width - view.T * view.cols) / 2);
  view.oy = Math.floor((r.height - view.T * view.rows) / 2);
  updateCamera();
}

function updateCamera() {
  if (!run) { view.camX = 0; view.camY = 0; return; }
  // Keep the hero centered even near a floor edge; blank space outside the map acts as camera padding.
  view.camX = run.hero.x - Math.floor(view.cols / 2);
  view.camY = run.hero.y - Math.floor(view.rows / 2);
}

// ---------- drawing ----------

function drawBoard(t) {
  updateCamera();
  const { T, ox, oy, camX, camY, cols, rows } = view;
  ctx.fillStyle = '#0d0a18';
  ctx.fillRect(0, 0, view.W, view.H);
  ctx.imageSmoothingEnabled = true;
  const hero = run.hero;

  const startX = Math.max(0, camX), startY = Math.max(0, camY);
  const endX = Math.min(COLS, camX + cols), endY = Math.min(ROWS, camY + rows);
  for (let y = startY; y < endY; y++) for (let x = startX; x < endX; x++) {
    const px = ox + (x - camX) * T, py = oy + (y - camY) * T;
    if (!run.explored[y][x]) { ctx.fillStyle = '#07050e'; ctx.fillRect(px, py, T, T); continue; }
    const tile = run.grid[y][x];
    const key = x + ',' + y;
    const variant = (x * 7 + y * 13) % 8;
    const floorVariant = run.floorStyle ?? 0;
    let img;
    let mountedTorch = false, mountedWindow = false;
    if (tile === WALL) {
      const wallAt = (wx, wy) => wx >= 0 && wy >= 0 && wx < COLS && wy < ROWS && run.grid[wy][wx] === WALL;
      const north = wallAt(x, y - 1), east = wallAt(x + 1, y), south = wallAt(x, y + 1), west = wallAt(x - 1, y);
      const horizontal = east || west, vertical = north || south;
      const horizontalRun = east && west;
      const verticalRun = north && south;
      const realTurn = horizontal && vertical && !horizontalRun && !verticalRun;
      const cornerTurn = north && east ? 0 : east && south ? 1 : south && west ? 2 : 3;
      const fixture = run.doors.has(key) ? 'door' : null;
      mountedTorch = run.torches.has(key);
      mountedWindow = run.windows.has(key);
      if (fixture) img = tileCanvas(fixture, variant);
      else if (realTurn) img = rotatedTileCanvas('wall', variant, cornerTurn);
      else if (horizontalRun || horizontal) img = tileCanvas('wallTop', variant);
      else if (verticalRun || vertical) img = rotatedTileCanvas('wallTop', variant, 1);
      else img = tileCanvas('wall', variant);
    } else if (tile === STAIRS) img = tileCanvas('stairs');
    else if (tile === FRAGILE) img = tileCanvas('fragile');
    else if (tile === PIT) img = tileCanvas('pit');
    else if (tile === SPIKES) img = tileCanvas('spikes');
    else if (tile === TELEPORT) img = tileCanvas('portal');
    else if (tile === CARPET) img = tileCanvas('carpet');
    else if (tile === WATER) img = tileCanvas('water');
    else if (tile === GRATE) img = tileCanvas('grate');
    else if (tile === SHRINE || tile === BARREL) img = tileCanvas(run.woodFloors.has(key) ? 'woodFloor' : 'floor', floorVariant);
    else if (tile === DOOR) img = tileCanvas('door');
    else img = tileCanvas(run.woodFloors.has(key) ? 'woodFloor' : 'floor', floorVariant);
    const carpet = (run.carpetAreas || []).find(area => x >= area.x && y >= area.y && x < area.x + area.w && y < area.y + area.h);
    if (carpet) {
      const rug = carpetAreaCanvas(carpet.w, carpet.h);
      ctx.drawImage(rug, (x - carpet.x) * 128, (y - carpet.y) * 128, 128, 128, px, py, T, T);
    } else {
      ctx.drawImage(img, px, py, T, T);
    }
    if (mountedTorch) {
      ctx.drawImage(wallMountCanvas('torch'), px, py, T, T);
    }
    if (mountedWindow) {
      // Keep the window artwork upright; the underlying wall tile carries the wall direction.
      ctx.drawImage(wallWindowCanvas(), px, py, T, T);
    }
    if (tile === SHRINE || tile === BARREL) {
      const prop = tile === SHRINE ? 'shrine' : 'barrel';
      ctx.drawImage(floorPropCanvas(prop), px, py, T, T);
    }
    const chest = run.chests.find(c => c.x === x && c.y === y);
    if (chest) {
      // Chest art is transparent; repaint its floor underlay so it never floats on the canvas background.
      ctx.drawImage(tileCanvas(run.woodFloors.has(key) ? 'woodFloor' : 'floor', floorVariant), px, py, T, T);
      const elapsed = chest.open ? Math.max(0, Date.now() - (chest.openAt || Date.now())) : -1;
      const frame = chest.open ? Math.min(3, 1 + Math.floor(elapsed / 180)) : 0;
      const chestArt = chestFrameCanvas(frame);
      ctx.imageSmoothingEnabled = true;
      const chestScale = chestArt ? 1.25 : 1;
      const chestSize = T * chestScale;
      ctx.drawImage(chestArt || tileCanvas(chest.open ? 'chestOpen' : 'chest'),
        px + (T - chestSize) / 2, py + (T - chestSize) / 2, chestSize, chestSize);
      if (chest.open && elapsed < 1350) {
        const glow = chestGlowCanvas();
        if (glow) {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = 0.14 + Math.sin(Date.now() / 90) * 0.035;
          ctx.drawImage(glow, px, py, T, T);
          ctx.restore();
        }
      }
    }
    const vis = run.visible[y][x];
    if (!vis) { ctx.fillStyle = 'rgba(8, 6, 16, 0.55)'; ctx.fillRect(px, py, T, T); continue; }

    const npc = run.npcs.find(n => n.x === x && n.y === y && !n.used);
    if (npc) ctx.drawImage(tileCanvas('injector'), px, py, T, T);
  }

  // torch flames (animated)
  for (const key of run.torches) {
    const [x, y] = key.split(',').map(Number);
    if (!run.explored[y][x] || x < camX || y < camY || x >= endX || y >= endY) continue;
    const cx = ox + (x - camX) * T + T / 2, cy = oy + (y - camY) * T + T * 0.45;
    const f = Math.sin(t / 120 + x * 1.3 + y * 0.7);
    ctx.fillStyle = 'rgba(255, 170, 60, ' + (0.09 + 0.04 * f) + ')';
    ctx.beginPath(); ctx.arc(cx, cy, T * (0.48 + 0.05 * f), 0, Math.PI * 2); ctx.fill();
  }

  // HD enemies render over the tiles and turn toward the hero.
  for (const enemy of run.enemies) {
    if (!run.visible[enemy.y][enemy.x] || enemy.x < camX || enemy.y < camY || enemy.x >= endX || enemy.y >= endY) continue;
    const ex = ox + (enemy.x - camX) * T;
    const ey = oy + (enemy.y - camY) * T + Math.sin(t / 350 + enemy.x) * T * 0.04;
    drawEnemy(enemy, ex, ey, T);
  }

  // Hero artwork is larger than its movement tile so the full-body illustrations stay readable.
  const hx = ox + (hero.x - camX) * T;
  const hy = oy + (hero.y - camY) * T;
  const spriteW = T * 1.62, spriteH = T * 2.28;
  const heroX = hx + (T - spriteW) / 2;
  const heroY = hy + T - spriteH + Math.sin(t / 260) * T * 0.025;
  const footX = hx + T / 2, footY = hy + T * 0.82;
  ctx.save();
  const glow = ctx.createRadialGradient(footX, footY, 1, footX, footY, T * 0.72);
  glow.addColorStop(0, 'rgba(122, 201, 255, .36)');
  glow.addColorStop(1, 'rgba(122, 201, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.ellipse(footX, footY, T * 0.64, T * 0.28, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(4, 7, 15, .55)';
  ctx.beginPath(); ctx.ellipse(footX, hy + T * 0.87, T * 0.31, T * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawHeroArt(ctx, run.classId, run.gender, 'idle', heroX, heroY, spriteW, spriteH, run.mutation, hero.facing || 'right');
  if (run.hero.stealthTurns > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(t / 115);
    ctx.save();
    ctx.globalAlpha = 0.16 + pulse * 0.12;
    drawHeroArt(ctx, run.classId, run.gender, 'idle', heroX - T * 0.18, heroY, spriteW, spriteH, run.mutation, hero.facing || 'right');
    drawHeroArt(ctx, run.classId, run.gender, 'idle', heroX + T * 0.18, heroY - T * 0.05, spriteW, spriteH, run.mutation, hero.facing || 'right');
    ctx.globalAlpha = 0.4 + pulse * 0.35;
    ctx.strokeStyle = pulse > 0.5 ? '#8cf5d2' : '#b4a2ff';
    ctx.lineWidth = Math.max(1, T * 0.06);
    ctx.beginPath(); ctx.ellipse(hx + T / 2, hy + T * 0.72, T * (0.38 + pulse * 0.13), T * (0.18 + pulse * 0.05), 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  if (hero.flash > 0) { ctx.fillStyle = 'rgba(255, 60, 60, 0.24)'; ctx.fillRect(heroX, heroY, spriteW, spriteH); }
  ctx.strokeStyle = `rgba(127, 224, 255, ${0.5 + 0.35 * Math.sin(t / 200)})`;
  ctx.lineWidth = Math.max(2, T * 0.045);
  ctx.strokeRect(hx + 1, hy + 1, T - 2, T - 2);

  drawFloats(t);
}


function drawBattleScene(now) {
  if (!run?.battle) return;
  const rect = battleCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(rect.width * dpr), height = Math.round(rect.height * dpr);
  if (battleCanvas.width !== width || battleCanvas.height !== height) {
    battleCanvas.width = width;
    battleCanvas.height = height;
  }
  battleCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  battleCtx.imageSmoothingEnabled = true;
  const w = rect.width, h = rect.height, battle = run.battle;
  const bg = battleCtx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#34224f'); bg.addColorStop(.58, '#171126'); bg.addColorStop(1, '#090711');
  battleCtx.fillStyle = bg; battleCtx.fillRect(0, 0, w, h);
  const glow = battleCtx.createRadialGradient(w * .5, h * .58, 8, w * .5, h * .58, w * .55);
  glow.addColorStop(0, 'rgba(171, 112, 235, .24)'); glow.addColorStop(1, 'rgba(20, 13, 31, 0)');
  battleCtx.fillStyle = glow; battleCtx.fillRect(0, 0, w, h);
  for (let i = 0; i < 18; i++) {
    const sx = (i * 97 + 23) % Math.max(1, Math.floor(w));
    const sy = (i * 53 + 19) % Math.max(1, Math.floor(h * .65));
    battleCtx.fillStyle = i % 3 ? 'rgba(221,190,255,.38)' : 'rgba(255,218,133,.48)';
    battleCtx.fillRect(sx, sy, 2, 2);
  }
  const floorY = h * .83;
  const floorGlow = battleCtx.createRadialGradient(w * .5, floorY, 5, w * .5, floorY, w * .47);
  floorGlow.addColorStop(0, 'rgba(174,126,221,.24)'); floorGlow.addColorStop(1, 'rgba(28,18,42,0)');
  battleCtx.fillStyle = floorGlow; battleCtx.fillRect(0, floorY - 34, w, h - floorY + 34);
  battleCtx.strokeStyle = 'rgba(195,151,242,.34)';
  battleCtx.lineWidth = 2;
  battleCtx.beginPath(); battleCtx.ellipse(w * .5, floorY, w * .39, 19, 0, 0, Math.PI * 2); battleCtx.stroke();

  const active = battle.animationUntil > Date.now() ? battle.animation : 'idle';
  const progress = battle.animation === 'intro' && battle.animationUntil > Date.now()
    ? 1 - (battle.animationUntil - Date.now()) / 520 : 1;
  const attackPulse = active === 'attack' || active === 'skill'
    ? Math.sin(Math.max(0, Math.min(1, 1 - (battle.animationUntil - Date.now()) / 620)) * Math.PI) : 0;
  const heroH = Math.min(h * .90, 240), heroW = heroH * (2 / 3);
  const heroX = w * .08 + (1 - progress) * w * .035 + attackPulse * w * .07;
  const heroY = floorY - heroH + 8;
  drawHeroArt(battleCtx, run.classId, run.gender, active, heroX, heroY, heroW, heroH, run.mutation, 'right');

  const enemy = battle.enemy;
  const enemyH = enemy.boss ? Math.min(h * .94, 250) : Math.min(h * .88, 228);
  const enemyW = enemyH * (8 / 9);
  const enemyX = w - enemyW - w * .08 - (1 - progress) * w * .04 - attackPulse * w * .035;
  const enemyY = floorY - enemyH + 6;
  drawEnemyArt(battleCtx, enemy.type, 'left', enemyX, enemyY, enemyW, enemyH);
  if (enemy.flash > 0) {
    battleCtx.fillStyle = 'rgba(255,255,255,.22)';
    battleCtx.fillRect(enemyX, enemyY, enemyW, enemyH);
  }
  if (active === 'skill') {
    battleCtx.globalAlpha = .6;
    battleCtx.strokeStyle = '#e9c9ff';
    battleCtx.lineWidth = 4;
    battleCtx.beginPath(); battleCtx.arc(w * .51, floorY - enemyH * .5, 32 + attackPulse * 26, 0, Math.PI * 2); battleCtx.stroke();
    battleCtx.globalAlpha = 1;
  }
}

function refreshBattle() {
  const battle = run?.battle;
  $('battle-screen').classList.toggle('hidden', !battle);
  if (!battle) return;
  const h = run.hero, enemy = battle.enemy, c = CLASSES[run.classId];
  $('battle-turn-label').textContent = `Turno ${run.turn + 1} · Tu turno`;
  $('battle-hero-name').textContent = c.name + ' · ' + GENDERS[run.gender].label;
  $('battle-enemy-name').textContent = enemy.name + (enemy.boss ? ' · JEFE' : '');
  $('battle-hero-hp-fill').style.width = `${Math.max(0, h.hp / h.maxHp) * 100}%`;
  $('battle-hero-hp').textContent = `${Math.max(0, h.hp)}/${h.maxHp} HP`;
  $('battle-enemy-hp-fill').style.width = `${Math.max(0, enemy.hp / enemy.maxHp) * 100}%`;
  $('battle-enemy-hp').textContent = `${Math.max(0, enemy.hp)}/${enemy.maxHp} HP`;
  $('battle-skill-btn').innerHTML = `<span class="battle-choice-icon">✦</span><span><strong>${c.skill.name}</strong><small>${c.skill.desc} · ${c.skill.cost} MP</small></span><kbd>2 / Q</kbd>`;
  $('battle-skill-btn').disabled = h.mp < c.skill.cost;
  $('battle-potion-btn').innerHTML = `<span class="battle-choice-icon">✚</span><span><strong>Poción</strong><small>Recupera vida · quedan ${h.potions}</small></span><kbd>3 / E</kbd>`;
  $('battle-potion-btn').disabled = h.potions <= 0 || h.hp >= h.maxHp;
  const mutation = run.mutation;
  $('battle-mutation-btn').classList.toggle('hidden', !mutation);
  if (mutation === 'goblin') {
    $('battle-mutation-btn').innerHTML = '<span class="battle-choice-icon">◈</span><span><strong>Sigilo</strong><small>Esquiva parte del próximo golpe</small></span><kbd>5 / R</kbd>';
    $('battle-mutation-btn').disabled = h.stealthCooldown > 0;
  } else if (mutation) {
    const mutationName = mutation === 'dragon' ? 'Aliento de fuego' : 'Aullido bestial';
    $('battle-mutation-btn').innerHTML = `<span class="battle-choice-icon">✧</span><span><strong>${mutationName}</strong><small>3 MP · ataque especial</small></span><kbd>5 / R</kbd>`;
    $('battle-mutation-btn').disabled = h.mp < 3;
  }
  $('battle-message').textContent = run.log.at(-1) || 'Elige una acción.';
}

function drawMutationEffects(now) {
  if (!run || !run.visualEffects || !run.visualEffects.length) return;
  const T = view.T;
  const cxFor = x => view.ox + (x - view.camX + 0.5) * T;
  const cyFor = y => view.oy + (y - view.camY + 0.5) * T;
  run.visualEffects = run.visualEffects.filter(fx => now - fx.started < fx.duration);
  for (const fx of run.visualEffects) {
    const p = Math.max(0, Math.min(1, (now - fx.started) / fx.duration));
    const cx = cxFor(fx.x), cy = cyFor(fx.y);
    ctx.save();
    if (fx.type === 'stealth') {
      ctx.globalAlpha = 1 - p * 0.45;
      for (let i = 0; i < 3; i++) {
        const radius = T * (0.35 + p * 1.05 + i * 0.22);
        ctx.strokeStyle = i % 2 ? '#8cf5d2' : '#b4a2ff';
        ctx.lineWidth = Math.max(1, T * 0.055);
        ctx.beginPath(); ctx.ellipse(cx, cy, radius, radius * 0.72, p * 2 + i, p * 1.6, p * 1.6 + Math.PI * 1.5); ctx.stroke();
      }
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + p * 8, radius = T * (0.35 + p * 0.7);
        ctx.fillStyle = i % 2 ? '#9ef5db' : '#c8baff';
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, Math.max(1.5, T * 0.06 * (1 - p)), 0, Math.PI * 2); ctx.fill();
      }
    } else if (fx.type === 'fire') {
      const tx = cxFor(fx.targetX), ty = cyFor(fx.targetY);
      const x = cx + (tx - cx) * p, y = cy + (ty - cy) * p;
      const radius = T * (0.12 + 0.16 * Math.sin(p * Math.PI));
      ctx.globalAlpha = 1 - p * 0.2; ctx.strokeStyle = '#ff7a22'; ctx.lineWidth = T * 0.22;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = ['#ff3b1f', '#ff8b27', '#ffd45c', '#fff0b0'][i];
        ctx.beginPath(); ctx.arc(x + Math.sin(now / 38 + i * 2) * radius, y + Math.cos(now / 43 + i) * radius, radius * (1.1 - i * 0.12), 0, Math.PI * 2); ctx.fill();
      }
      if (p > 0.68) {
        ctx.globalAlpha = (p - 0.68) / 0.32; ctx.strokeStyle = '#ffd45c'; ctx.lineWidth = Math.max(1, T * 0.07);
        ctx.beginPath(); ctx.arc(tx, ty, T * (0.2 + (p - 0.68) * 2.5), 0, Math.PI * 2); ctx.stroke();
      }
    } else if (fx.type === 'howl') {
      ctx.globalAlpha = 1 - p;
      for (let i = 0; i < 3; i++) {
        const radius = T * (0.3 + p * 2.5 + i * 0.24);
        ctx.strokeStyle = i === 1 ? '#d5e6ff' : '#8f9aff'; ctx.lineWidth = Math.max(1, T * (0.09 - p * 0.04));
        ctx.beginPath(); ctx.ellipse(cx, cy, radius, radius * 0.76, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(190,205,255,0.15)'; ctx.beginPath(); ctx.arc(cx, cy, T * (0.45 + p * 1.9), 0, Math.PI * 2); ctx.fill();
    } else if (fx.type === 'injection') {
      ctx.globalAlpha = 1 - p; ctx.strokeStyle = '#a4f0d1'; ctx.lineWidth = Math.max(1, T * 0.07);
      for (let i = 0; i < 5; i++) {
        const radius = T * (0.2 + p * 1.1 + i * 0.13);
        ctx.beginPath(); ctx.arc(cx, cy, radius, now / 280 + i, now / 280 + i + Math.PI * 1.3); ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawEnemy(e, px, py, T) {
  const dx = run.hero.x - e.x, dy = run.hero.y - e.y;
  const facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  const spriteW = T * 2;
  const spriteH = T * 2.25;
  const spriteX = px + (T - spriteW) / 2;
  const spriteY = py + T - spriteH;
  drawEnemyArt(ctx, e.type, facing, spriteX, spriteY, spriteW, spriteH);
  if (e.flash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,.24)';
    ctx.fillRect(spriteX, spriteY, spriteW, spriteH);
  }
  const frac = Math.max(0, e.hp / e.maxHp);
  const barW = T * 0.94;
  const barX = px + (T - barW) / 2;
  ctx.fillStyle = '#2a0c0c';
  ctx.fillRect(barX, py + 1, barW, Math.max(2, T * 0.12));
  ctx.fillStyle = '#ff4d4d';
  ctx.fillRect(barX, py + 1, barW * frac, Math.max(2, T * 0.12));
}

function drawFloats(t) {
  const T = view.T;
  floats = floats.filter(f => t - f.born < 700);
  ctx.textAlign = 'center';
  ctx.font = `bold ${Math.round(T * 0.42)}px ui-monospace, monospace`;
  for (const f of floats) {
    const age = (t - f.born) / 700;
    ctx.globalAlpha = 1 - age;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, view.ox + (f.x - view.camX) * T + T / 2, view.oy + (f.y - view.camY) * T + T * 0.3 - age * T * 0.8);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function frame(t) {
  if (run) {
    for (const f of run.fx) floats.push({ ...f, born: t });
    run.fx.length = 0;
    for (const e of run.enemies) if (e.flash > 0) e.flash--;
    if (run.hero.flash > 0) run.hero.flash--;
    drawBoard(t);
    drawMutationEffects(Date.now());
    if (run.battle) drawBattleScene(Date.now());
  }
  requestAnimationFrame(frame);
}

// ---------- HUD ----------

function refresh() {
  const h = run.hero, c = CLASSES[run.classId];
  $('floor-label').textContent = `Piso ${run.floor}/${MAX_FLOOR}`;
  $('class-label').textContent = `${c.name} · ${GENDERS[run.gender].label}`;
  $('hp-fill').style.width = `${Math.max(0, h.hp / h.maxHp) * 100}%`;
  $('mp-fill').style.width = `${Math.max(0, h.mp / h.maxMp) * 100}%`;
  $('hp-text').textContent = `${Math.max(0, h.hp)}/${h.maxHp}`;
  $('mp-text').textContent = `${h.mp}/${h.maxMp}`;
  $('stat-label').textContent = `ATK ${h.atk} · DEF ${h.def}`;
  const powerNames={goblin:'Sigilo',dragon:'Aliento de fuego',beast:'Aullido bestial'};
  if (run.mutation === 'goblin') {
    const status = h.stealthTurns > 0 ? `Activo: ${h.stealthTurns} · Recarga: ${h.stealthCooldown}` :
      h.stealthCooldown > 0 ? `Recarga: ${h.stealthCooldown} turnos` : 'Listo';
    $('btn-mutation').innerHTML = `Sigilo<small>${status}</small>`;
  } else {
    $('btn-mutation').innerHTML = run.mutation ? `${powerNames[run.mutation]}<small>3 MP</small>` : 'Poder';
  }
  $('actions').classList.toggle('has-mutation', !!run.mutation);
  $('btn-mutation').classList.toggle('hidden',!run.mutation);
  $('btn-mutation').disabled=!run.mutation||(run.mutation==='goblin'?h.stealthCooldown>0:h.mp<3);
  const log = $('log');
  log.innerHTML = '';
  for (const line of run.log.slice(-2)) {
    const p = document.createElement('div');
    p.textContent = line;
    log.appendChild(p);
  }
  refreshBattle();
}

function act(fn) {
  if (!run || run.over || run.won) return;
  fn();
  refresh();
  if (run.dialog) showDialog();
  if (run.won) showEnd(true);
  else if (run.over) showEnd(false);
}

function showDialog(){if(!run.dialog)return;$('dialog-title').textContent=run.dialog.title;$('dialog-text').textContent=run.dialog.text;$('dialog-screen').classList.remove('hidden');}
function closeDialog(){run.dialog=null;$('dialog-screen').classList.add('hidden');if(run.mutation)run.visualEffects.push({type:'injection',x:run.hero.x,y:run.hero.y,started:Date.now(),duration:1050});refresh();if(run.won)showEnd(true);else if(run.over)showEnd(false);}

function showEnd(won) {
  $('end-title').textContent = won ? '¡Conquistaste la torre!' : 'Caíste';
  $('end-text').textContent = won
    ? `Llegaste a la cima de los 10 pisos como ${CLASSES[run.classId].name}.`
    : `Tu aventura terminó en el piso ${run.floor} de 10.`;
  $('retry-btn').textContent = won ? 'Jugar otra vez' : 'Reintentar';
  $('end-screen').classList.remove('hidden');
}

// ---------- class select ----------

function renderClassList() {
  const list = $('class-list');
  list.innerHTML = '';
  for (const [id, c] of Object.entries(CLASSES)) {
    const card = document.createElement('button');
    card.className = 'class-card' + (sel.classId === id ? ' on' : '');
    card.innerHTML = `<div class="name">${c.name}</div>` +
      `<div class="tag">${c.tag}</div>` +
      `<div class="skill">${c.skill.name}: ${c.skill.desc}</div>` +
      `<div class="stats">HP ${c.hp} · MP ${c.mp} · ATK ${c.atk} · DEF ${c.def}</div>` +
      `<div class="portraits"></div>`;
    const wrap = card.querySelector('.portraits');
    for (const g of Object.keys(GENDERS)) {
      const cv = document.createElement('canvas');
      cv.width = 64; cv.height = 96;
      cv.getContext('2d').drawImage(heroCanvas(id, g), 0, 0, 64, 96);
      if (sel.gender !== g) cv.className = 'dim';
      wrap.appendChild(cv);
    }
    card.addEventListener('click', () => { sel.classId = id; renderClassList(); });
    list.appendChild(card);
  }
  for (const g of Object.keys(GENDERS)) {
    $(`g-${g}`).classList.toggle('on', sel.gender === g);
  }
}

function showStart() {
  renderClassList();
  $('start-screen').classList.remove('hidden');
  $('end-screen').classList.add('hidden');
}

function startRun() {
  run = createRun(sel.classId, sel.gender);
  floats = [];
  $('start-screen').classList.add('hidden'); $('end-screen').classList.add('hidden'); $('dialog-screen').classList.add('hidden');
  resize();
  refresh();
}

// ---------- wiring ----------

canvas.addEventListener('pointerdown', e => {
  if (!run || run.over || run.won || (run.dialog && !$('dialog-screen').classList.contains('hidden'))) return;
  const r = canvas.getBoundingClientRect();
  const tx = view.camX + Math.floor((e.clientX - r.left - view.ox) / view.T);
  const ty = view.camY + Math.floor((e.clientY - r.top - view.oy) / view.T);
  if (tx < view.camX || ty < view.camY || tx >= view.camX + view.cols || ty >= view.camY + view.rows) return;
  act(() => tapTile(run, tx, ty));
});

$('battle-attack-btn').addEventListener('click', () => act(() => battleAction(run, 'attack')));
$('battle-skill-btn').addEventListener('click', () => act(() => battleAction(run, 'skill')));
$('battle-potion-btn').addEventListener('click', () => act(() => battleAction(run, 'potion')));
$('battle-guard-btn').addEventListener('click', () => act(() => battleAction(run, 'guard')));
$('battle-mutation-btn').addEventListener('click', () => act(() => battleAction(run, 'mutation')));
$('btn-mutation').addEventListener('click', () => act(() => heroMutationSkill(run)));
$('dialog-close').addEventListener('click', closeDialog);
$('btn-wait').addEventListener('click', () => act(() => waitTurn(run)));
$('start-btn').addEventListener('click', startRun);
$('retry-btn').addEventListener('click', startRun);
$('menu-end-btn').addEventListener('click', showStart);
$('g-hombre').addEventListener('click', () => { sel.gender = 'hombre'; renderClassList(); });
$('g-mujer').addEventListener('click', () => { sel.gender = 'mujer'; renderClassList(); });
// The board shrinks/grows when the log text wraps, so recompute the grid layout on every size change.
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(canvas.parentElement);
window.addEventListener('tower-hero-art-ready', () => {
  if (heroArtReady() && !$('start-screen').classList.contains('hidden')) renderClassList();
});
window.addEventListener('resize', resize);

// Keyboard support mirrors the touch actions for desktop play.
window.addEventListener('keydown', e => {
  if (e.isComposing || e.repeat) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const key = e.key.toLowerCase();

  if (key === 'enter' && !$('dialog-screen').classList.contains('hidden')) {
    e.preventDefault(); closeDialog(); return;
  }
  if (key === 'enter' && !$('start-screen').classList.contains('hidden')) {
    e.preventDefault(); startRun(); return;
  }
  if (key === 'enter' && !$('end-screen').classList.contains('hidden')) {
    e.preventDefault(); startRun(); return;
  }
  if (!run || run.over || run.won || (run.dialog && !$('dialog-screen').classList.contains('hidden'))) return;

  if (run.battle) {
    const battleKeys = { ' ': 'attack', f: 'attack', '1': 'attack', q: 'skill', '2': 'skill', e: 'potion', '3': 'potion', g: 'guard', '4': 'guard', r: 'mutation', '5': 'mutation' };
    const action = battleKeys[key];
    if (action) { e.preventDefault(); act(() => battleAction(run, action)); }
    return;
  }
  const moves = {
    arrowup: [0, -1], w: [0, -1],
    arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0],
    arrowright: [1, 0], d: [1, 0],
  };
  if (moves[key]) {
    const [dx, dy] = moves[key];
    e.preventDefault();
    act(() => tapTile(run, run.hero.x + dx, run.hero.y + dy));
    return;
  }
  const actions = {
    q: () => heroMutationSkill(run),
    '.': () => waitTurn(run),
    t: () => waitTurn(run),
  };
  if (actions[key]) {
    e.preventDefault();
    act(actions[key]);
  }
});

resize();
showStart();
requestAnimationFrame(frame);
