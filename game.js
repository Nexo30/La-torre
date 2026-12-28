// Turn-based rules. Every player action that succeeds costs one turn, then enemies act.
import {
  COLS, ROWS, MAX_FLOOR, VISION, POTION_HEAL, MAX_POTIONS,
  FLOOR, WALL, STAIRS, FRAGILE, PIT, SPIKES, TELEPORT, CARPET, DOOR, WATER, GRATE, SHRINE, BARREL, CLASSES, GENDERS, ENEMY_TYPES,
} from './data.js?v=20261228k';

const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const cheb = (x1, y1, x2, y2) => Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2));
const inB = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const center = r => ({ x: r.x + (r.w >> 1), y: r.y + (r.h >> 1) });
const grid2d = v => Array.from({ length: ROWS }, () => Array(COLS).fill(v));

export function createRun(classId, gender) {
  const c = CLASSES[classId];
  const g = GENDERS[gender];
  const maxHp = c.hp + g.hpBonus;
  const maxMp = c.mp + g.mpBonus;
  const run = {
    classId, gender, floor: 0, floorStyle: 0, turn: 0, over: false, won: false, boss: false,
    hero: { x: 0, y: 0, facing: 'right', hp: maxHp, maxHp, mp: maxMp, maxMp, atk: c.atk, def: c.def, potions: 2, flash: 0, stealthTurns: 0, stealthCooldown: 0 },
    grid: [], explored: [], visible: [], torches: new Set(), windows: new Set(), doors: new Set(), woodFloors: new Set(), rooms: [],
    floorCache: [], floorStart: null, enemies: [], chests: [], npcs: [], portals: [], mutation: null, dialog: null, battle: null, visualEffects: [], log: [], fx: [],
  };
  addLog(run, 'Subes a la torre. Cada acción cuesta un turno.');
  nextFloor(run);
  return run;
}

function addLog(run, msg) {
  run.log.push(msg);
  if (run.log.length > 30) run.log.shift();
}

function ready(run) { return !run.over && !run.won; }

function faceDirection(entity, dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) entity.facing = dx > 0 ? 'right' : 'left';
  else if (dy) entity.facing = dy > 0 ? 'down' : 'up';
}

function beginBattle(run, enemy) {
  if (run.battle || !run.enemies.includes(enemy)) return false;
  const dx = enemy.x - run.hero.x, dy = enemy.y - run.hero.y;
  faceDirection(run.hero, dx, dy);
  faceDirection(enemy, -dx, -dy);
  enemy.aware = true;
  run.battle = { enemy, defending: false, animation: 'intro', animationUntil: Date.now() + 520 };
  addLog(run, `${enemy.name} te corta el paso. ¡Empieza el combate!`);
  return true;
}

// ---------- floor generation ----------

function carve(grid, a, b) {
  const carveCell = (x, y) => {
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      if (inB(x + dx, y + dy)) grid[y + dy][x + dx] = FLOOR;
    }
  };
  for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) carveCell(x, a.y);
  for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) carveCell(b.x, y);
}

function addCarpetAreas(run, room, maxAreas = 2) {
  if (!room || room.w < 6 || room.h < 6) return 0;
  const placed = [];
  const shapes = [[4, 4], [4, 2], [2, 4]];
  const choose = list => list[rand(0, list.length - 1)];
  const place = (w, h) => {
    if (room.w < w + 2 || room.h < h + 2) return false;
    const candidates = [];
    for (let y = room.y + 1; y <= room.y + room.h - h - 1; y++) {
      for (let x = room.x + 1; x <= room.x + room.w - w - 1; x++) {
        const overlaps = run.carpetAreas.concat(placed).some(a =>
          x < a.x + a.w + 1 && x + w + 1 > a.x && y < a.y + a.h + 1 && y + h + 1 > a.y);
        if (!overlaps) candidates.push({ x, y, w, h });
      }
    }
    if (!candidates.length) return false;
    placed.push(choose(candidates));
    return true;
  };
  const [firstW, firstH] = choose(shapes);
  if (!place(firstW, firstH)) return 0;
  if (maxAreas > 1 && Math.random() < 0.55) {
    const secondShapes = [[2, 4], [4, 2]];
    for (const [w, h] of secondShapes.sort(() => Math.random() - 0.5)) {
      if (place(w, h)) break;
    }
  }
  run.carpetAreas.push(...placed);
  return placed.length;
}

function buildFloor() {
  const grid = grid2d(WALL);
  const rooms = [];
  for (let tries = 0; tries < 1200 && rooms.length < 8; tries++) {
    const w = rand(8, 12), h = rand(7, 10);
    const x = rand(1, COLS - w - 1), y = rand(1, ROWS - h - 1);
    if (rooms.some(r => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
    const room = { x, y, w, h };
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) grid[j][i] = FLOOR;
    if (rooms.length) carve(grid, center(rooms[rooms.length - 1]), center(room));
    rooms.push(room);
  }
  const torches = new Set();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (grid[y][x] !== WALL || Math.random() > 0.12) continue;
    const nearFloor = DIRS4.some(([dx, dy]) => inB(x + dx, y + dy) && grid[y + dy][x + dx] === FLOOR);
    if (nearFloor) torches.add(`${x},${y}`);
  }
  return { grid, rooms, torches };
}

function freeCell(run, room, taken) {
  for (let i = 0; i < 20; i++) {
    const x = rand(room.x, room.x + room.w - 1), y = rand(room.y, room.y + room.h - 1);
    if (run.grid[y][x] !== FLOOR || taken(x, y)) continue;
    return { x, y };
  }
  return null;
}

function makeEnemy(key, x, y, floor) {
  const t = ENEMY_TYPES[key];
  const scale = t.boss ? 1 : 1 + (floor - 1) * 0.1;
  const hp = Math.round(t.hp * scale);
  return {
    type: key, name: t.name, x, y, hp, maxHp: hp,
    atk: t.boss ? t.atk : t.atk + Math.floor((floor - 1) / 3), def: t.def,
    speed: t.speed || 1, range: t.range || 0, boss: !!t.boss, flash: 0, aware: false, facing: 'left',
  };
}

function pickEnemyType(floor) {
  const pool = Object.keys(ENEMY_TYPES).filter(k => !ENEMY_TYPES[k].boss && ENEMY_TYPES[k].minFloor <= floor);
  const total = pool.reduce((s, k) => s + ENEMY_TYPES[k].weight, 0);
  let r = Math.random() * total;
  for (const k of pool) { r -= ENEMY_TYPES[k].weight; if (r <= 0) return k; }
  return pool[0];
}

function cacheCurrentFloor(run) {
  if (!run.floor) return;
  run.floorCache[run.floor] = {
    grid: run.grid.map(row => [...row]),
    floorStyle: run.floorStyle,
    carpetAreas: run.carpetAreas.map(area => ({ ...area })),
    rooms: run.rooms.map(room => ({ ...room })),
    torches: [...run.torches], windows: [...run.windows], doors: [...run.doors], woodFloors: [...run.woodFloors],
    explored: run.explored.map(row => [...row]), chests: run.chests.map(item => ({ ...item })),
    npcs: run.npcs.map(item => ({ ...item })), enemies: run.enemies.map(item => ({ ...item })),
    portals: run.portals.map(item => ({ ...item })),
    start: run.floorStart ? { ...run.floorStart } : null,
    hero: { x: run.hero.x, y: run.hero.y },
  };
}

function restoreFloor(run, floor) {
  const saved = run.floorCache[floor];
  if (!saved) return false;
  run.floor = floor;
  run.boss = floor === MAX_FLOOR;
  run.grid = saved.grid.map(row => [...row]);
  run.floorStyle = saved.floorStyle ?? 0;
  run.carpetAreas = (saved.carpetAreas || []).map(area => ({ ...area }));
  run.rooms = saved.rooms.map(room => ({ ...room }));
  run.torches = new Set(saved.torches);
  run.windows = new Set(saved.windows);
  run.doors = new Set(saved.doors);
  run.woodFloors = new Set(saved.woodFloors);
  run.explored = saved.explored.map(row => [...row]);
  run.visible = grid2d(false);
  run.chests = saved.chests.map(item => ({ ...item }));
  run.npcs = saved.npcs.map(item => ({ ...item }));
  run.enemies = saved.enemies.map(item => ({ ...item }));
  run.portals = saved.portals.map(item => ({ ...item }));
  run.floorStart = saved.start ? { ...saved.start } : null;
  run.hero.x = saved.hero.x;
  run.hero.y = saved.hero.y;
  run.battle = null;
  updateVision(run);
  return true;
}

function generateFloor(run, floor) {
  run.floor = floor;
  run.boss = floor === MAX_FLOOR;
  run.floorStyle = rand(0, 7);
  const built = buildFloor();
  run.grid = built.grid;
  run.rooms = built.rooms;
  run.carpetAreas = [];
  run.torches = built.torches;
  run.windows = new Set();
  run.doors = new Set();
  run.woodFloors = new Set();
  run.explored = grid2d(false);
  run.visible = grid2d(false);
  const start = center(run.rooms[0]);
  const exit = center(run.rooms[run.rooms.length - 1]);
  run.floorStart = { ...start };
  run.hero.x = start.x;
  run.hero.y = start.y;
  if (!run.boss) run.grid[exit.y][exit.x] = STAIRS;

  // Wood boards mark the entrance room; the rest of the tower uses stone.
  const entrance = run.rooms[0];
  for (let y = entrance.y; y < entrance.y + entrance.h; y++) {
    for (let x = entrance.x; x < entrance.x + entrance.w; x++) run.woodFloors.add(x + ',' + y);
  }

  // Place windows only on straight, uninterrupted wall runs that face a room.
  const placeInRun = (axis, line, start, end) => {
    const length = end - start + 1;
    if (length < 6) return;
    const targets = length >= 11
      ? [start + Math.floor(length / 3), start + Math.floor((2 * length) / 3)]
      : [start + Math.floor(length / 2)];
    for (const target of targets) {
      const lo = start + 2, hi = end - 2;
      const choices = [];
      for (let offset = 0; offset <= Math.max(target - lo, hi - target); offset++) {
        for (const sign of offset ? [1, -1] : [1]) {
          const pos = target + offset * sign;
          if (pos < lo || pos > hi) continue;
          const x = axis === 'horizontal' ? pos : line;
          const y = axis === 'horizontal' ? line : pos;
          const key = x + ',' + y;
          if (run.grid[y][x] !== WALL || run.torches.has(key) || run.windows.has(key) || run.doors.has(key)) continue;
          choices.push({ x, y, distance: Math.abs(pos - target) });
        }
        if (choices.length) break;
      }
      choices.sort((a, b) => a.distance - b.distance);
      if (choices.length) run.windows.add(choices[0].x + ',' + choices[0].y);
    }
  };
  for (let y = 1; y < ROWS - 1; y++) {
    let start = -1, side = null;
    const flush = end => { if (start >= 0) placeInRun('horizontal', y, start, end); start = -1; side = null; };
    for (let x = 1; x < COLS - 1; x++) {
      const northFloor = run.grid[y - 1][x] === FLOOR, southFloor = run.grid[y + 1][x] === FLOOR;
      const nextSide = northFloor ? 'north' : southFloor ? 'south' : null;
      const eligible = run.grid[y][x] === WALL && northFloor !== southFloor;
      if (!eligible || (side && side !== nextSide)) { flush(x - 1); }
      if (eligible) { if (start < 0) start = x; side = nextSide; }
    }
    flush(COLS - 2);
  }
  for (let x = 1; x < COLS - 1; x++) {
    let start = -1, side = null;
    const flush = end => { if (start >= 0) placeInRun('vertical', x, start, end); start = -1; side = null; };
    for (let y = 1; y < ROWS - 1; y++) {
      const westFloor = run.grid[y][x - 1] === FLOOR, eastFloor = run.grid[y][x + 1] === FLOOR;
      const nextSide = westFloor ? 'west' : eastFloor ? 'east' : null;
      const eligible = run.grid[y][x] === WALL && westFloor !== eastFloor;
      if (!eligible || (side && side !== nextSide)) { flush(y - 1); }
      if (eligible) { if (start < 0) start = y; side = nextSide; }
    }
    flush(ROWS - 2);
  }
  // Keep the occasional decorative door, clear of torches and windows.
  for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
    const key = x + ',' + y;
    if (run.grid[y][x] !== WALL || run.torches.has(key) || run.windows.has(key) || Math.random() > 0.012) continue;
    run.doors.add(key);
  }

  run.chests = [];
  run.npcs = [];
  run.portals = [];
  run.enemies = [];
  if (!run.mutation && run.rooms.length > 2) {
    const npcRoom = run.rooms[rand(1, run.rooms.length - 2)];
    const npcPos = freeCell(run, npcRoom, (x, y) => (x === start.x && y === start.y) || (x === exit.x && y === exit.y));
    if (npcPos) run.npcs.push({ ...npcPos, used: false });
  }

  const occupied = (x, y) => (x === start.x && y === start.y) || (x === exit.x && y === exit.y) ||
    run.enemies.some(e => e.x === x && e.y === y) || run.chests.some(c => c.x === x && c.y === y) ||
    run.npcs.some(n => n.x === x && n.y === y) || (run.carpetAreas || []).some(area => x >= area.x && y >= area.y && x < area.x + area.w && y < area.y + area.h);
  const placeTile = (type, rooms = run.rooms.slice(1, -1)) => {
    if (!rooms.length) return null;
    for (let i = 0; i < 18; i++) {
      const room = rooms[rand(0, rooms.length - 1)];
      const p = freeCell(run, room, occupied);
      if (p) { run.grid[p.y][p.x] = type; return p; }
    }
    return null;
  };

  // Compact rugs vary by room and floor while keeping clear space for movement.
  const rugRooms = run.rooms.slice(1, -1).sort(() => Math.random() - 0.5);
  for (const room of rugRooms) {
    if (run.carpetAreas.length >= 4) break;
    addCarpetAreas(run, room, Math.min(2, 4 - run.carpetAreas.length));
  }

  // Every floor has a restorative altar, a puddle, and one trapped tile.
  placeTile(SHRINE);
  placeTile(WATER);
  placeTile(SPIKES);
  if (floor > 1) placeTile(FRAGILE);
  if (floor >= 3) placeTile(PIT);
  if (floor >= 4) placeTile(GRATE);
  if (floor >= 2 && run.rooms.length > 3) {
    const firstPad = placeTile(TELEPORT, [run.rooms[1]]);
    const secondPad = placeTile(TELEPORT, [run.rooms[run.rooms.length - 2]]);
    if (firstPad && secondPad) run.portals = [firstPad, secondPad];
    else {
      if (firstPad) run.grid[firstPad.y][firstPad.x] = FLOOR;
      if (secondPad) run.grid[secondPad.y][secondPad.x] = FLOOR;
    }
  }
  placeTile(BARREL);

  for (let i = 1; i < run.rooms.length - 1; i++) {
    if (Math.random() < 0.45) {
      const p = freeCell(run, run.rooms[i], occupied);
      if (p) run.chests.push({ ...p, open: false });
    }
  }

  run.enemies = [];
  if (run.boss) run.enemies.push(makeEnemy('guardian', exit.x, exit.y, run.floor));
  const count = run.boss ? 2 : 1 + Math.floor(run.floor * 0.35);
  for (let i = 0; i < count; i++) {
    const room = run.rooms[rand(1, run.rooms.length - 1)];
    const p = freeCell(run, room, (x, y) => occupied(x, y) || cheb(x, y, start.x, start.y) <= 4);
    if (p) run.enemies.push(makeEnemy(pickEnemyType(run.floor), p.x, p.y, run.floor));
  }
  updateVision(run);
  addLog(run, run.boss ? 'Piso 10: el Guardián de la torre te espera.' : 'Piso ' + run.floor + '. Explora con cuidado.');
}

export function nextFloor(run) {
  cacheCurrentFloor(run);
  const destination = run.floor + 1;
  if (!restoreFloor(run, destination)) generateFloor(run, destination);
}

// ---------- queries ----------

export function enemyAt(run, x, y) {
  return run.enemies.find(e => e.x === x && e.y === y) || null;
}

function chestAt(run, x, y) {
  return run.chests.find(c => c.x === x && c.y === y) || null;
}

export function lineClear(run, x0, y0, x1, y1) {
  let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (let guard = 0; guard < 100; guard++) {
    if (x === x1 && y === y1) return true;
    if (!(x === x0 && y === y0) && run.grid[y][x] === WALL) return false;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
  return false;
}

export function updateVision(run) {
  const hx = run.hero.x, hy = run.hero.y;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) run.visible[y][x] = false;
  for (let dy = -VISION; dy <= VISION; dy++) for (let dx = -VISION; dx <= VISION; dx++) {
    const x = hx + dx, y = hy + dy;
    if (!inB(x, y) || Math.max(Math.abs(dx), Math.abs(dy)) > VISION) continue;
    if (lineClear(run, hx, hy, x, y)) {
      run.visible[y][x] = true;
      run.explored[y][x] = true;
    }
  }
}

function nearestVisibleWithin(run, r, needLine) {
  const h = run.hero;
  const list = run.enemies.filter(e => run.visible[e.y][e.x] && cheb(e.x, e.y, h.x, h.y) <= r &&
    (!needLine || lineClear(run, h.x, h.y, e.x, e.y)));
  list.sort((a, b) => cheb(a.x, a.y, h.x, h.y) - cheb(b.x, b.y, h.x, h.y));
  return list[0] || null;
}

// BFS over 4-neighbours. canEnter(x, y) decides intermediate tiles; the goal is always allowed.
function findPath(run, sx, sy, tx, ty, canEnter) {
  const key = (x, y) => y * COLS + x;
  const prev = new Map([[key(sx, sy), -1]]);
  const q = [[sx, sy]];
  let found = false;
  for (let qi = 0; qi < q.length && !found; qi++) {
    const [x, y] = q[qi];
    for (const [dx, dy] of DIRS4) {
      const nx = x + dx, ny = y + dy;
      if (!inB(nx, ny) || prev.has(key(nx, ny)) || run.grid[ny][nx] === WALL) continue;
      const isGoal = nx === tx && ny === ty;
      if (run.grid[ny][nx] === BARREL && !isGoal) continue;
      if (!isGoal && !canEnter(nx, ny)) continue;
      prev.set(key(nx, ny), key(x, y));
      if (isGoal) { found = true; break; }
      q.push([nx, ny]);
    }
  }
  if (!found) return null;
  const path = [];
  let k = key(tx, ty);
  while (k !== key(sx, sy)) { path.push([k % COLS, Math.floor(k / COLS)]); k = prev.get(k); }
  return path.reverse();
}

// ---------- hero actions (each returns true if a turn was spent) ----------

export function tapTile(run, tx, ty) {
  if (!ready(run) || !inB(tx, ty)) return false;
  const h = run.hero;
  if (tx === h.x && ty === h.y) return false;
  if (run.grid[ty][tx] === WALL) { addLog(run, 'Es un muro.'); return false; }
  const path = findPath(run, h.x, h.y, tx, ty, (x, y) => !enemyAt(run, x, y) && run.grid[y][x] !== BARREL);
  if (!path || !path.length) { addLog(run, 'No hay camino hasta ahí.'); return false; }
  const [nx, ny] = path[0];
  return moveHero(run, nx - h.x, ny - h.y);
}

function fallThroughFloor(run, cause, damage) {
  const h = run.hero;
  h.hp -= damage;
  run.turn++;
  run.battle = null;
  addLog(run, cause + ' te hace caer al piso inferior.');
  if (h.hp <= 0) { run.over = true; addLog(run, 'La caída termina tu aventura.'); return true; }
  if (run.floor > 1) {
    const target = run.floor - 1;
    cacheCurrentFloor(run);
    if (!restoreFloor(run, target)) generateFloor(run, target);
    addLog(run, 'Caes junto a la escalera del piso ' + target + '.');
  } else {
    h.x = run.floorStart.x;
    h.y = run.floorStart.y;
    updateVision(run);
    addLog(run, 'La fosa del primer piso te devuelve a la entrada.');
  }
  return true;
}

function moveHero(run, dx, dy) {
  const h = run.hero, nx = h.x + dx, ny = h.y + dy;
  faceDirection(h, dx, dy);
  if (!inB(nx, ny) || run.grid[ny][nx] === WALL) { addLog(run, 'Hay un muro.'); return false; }
  const e = enemyAt(run, nx, ny);
  if (e) return beginBattle(run, e);

  const tile = run.grid[ny][nx];
  if (tile === BARREL) {
    run.grid[ny][nx] = FLOOR;
    if (Math.random() < 0.55 && h.potions < MAX_POTIONS) { h.potions++; addLog(run, 'Rompes el barril y encuentras una poción.'); }
    else { h.mp = Math.min(h.maxMp, h.mp + 3); addLog(run, 'Rompes el barril y recuperas 3 MP.'); }
    endTurn(run);
    return true;
  }

  h.x = nx; h.y = ny;
  if (tile === PIT || tile === FRAGILE || tile === GRATE) {
    if (tile === FRAGILE || tile === GRATE) run.grid[ny][nx] = FLOOR;
    return fallThroughFloor(run, tile === FRAGILE ? 'El piso frágil' : tile === GRATE ? 'La rejilla rota' : 'La fosa', tile === FRAGILE ? 2 : 4);
  }
  if (tile === SPIKES) {
    run.grid[ny][nx] = FLOOR;
    h.hp -= 5;
    addLog(run, 'Las púas saltan: pierdes 5 de vida.');
    if (h.hp <= 0) { run.over = true; addLog(run, 'Tu aventura termina aquí...'); return true; }
  }
  if (tile === WATER) {
    run.grid[ny][nx] = FLOOR;
    const mana = Math.min(3, h.maxMp - h.mp);
    h.mp += mana;
    addLog(run, mana ? 'El agua azul te devuelve ' + mana + ' MP.' : 'Cruzas el charco mágico; tu maná ya está completo.');
  }
  if (tile === SHRINE) {
    run.grid[ny][nx] = FLOOR;
    const heal = Math.min(6, h.maxHp - h.hp);
    const mana = Math.min(4, h.maxMp - h.mp);
    h.hp += heal; h.mp += mana;
    addLog(run, 'El altar restaura ' + heal + ' HP y ' + mana + ' MP.');
  }
  if (tile === TELEPORT && run.portals.length === 2) {
    const target = run.portals.find(p => p.x !== nx || p.y !== ny);
    if (target && !enemyAt(run, target.x, target.y)) {
      h.x = target.x; h.y = target.y;
      addLog(run, 'El círculo mágico te transporta al otro extremo del piso.');
    }
  }

  const chest = chestAt(run, h.x, h.y);
  if (chest && !chest.open) openChest(run, chest);
  const npc = run.npcs.find(n => n.x === h.x && n.y === h.y && !n.used);
  if (npc) { meetInjector(run, npc); return true; }
  if (run.grid[h.y][h.x] === STAIRS) return descend(run);
  endTurn(run);
  return true;
}


function meetInjector(run, npc) {
  npc.used = true;
  const h = run.hero, kind = ['goblin', 'dragon', 'beast'][rand(0, 2)];
  run.mutation = kind;
  if (kind === 'goblin') {
    h.atk = Math.max(1, h.atk - 2); h.stealthTurns = 0;
    addLog(run, 'Una sensación extraña se extiende bajo tu piel. Tus movimientos se sienten distintos. Algo en ti ha cambiado.');
  } else if (kind === 'dragon') {
    h.atk = Math.max(1, h.atk - 2); h.def = Math.max(0, h.def - 1);
    addLog(run, 'Una oleada de calor te recorre el cuerpo. Respiras con dificultad por un instante. Algo en ti ha cambiado.');
  } else {
    h.def += 4;
    addLog(run, 'Sientes que tu cuerpo se vuelve más pesado y resistente. Algo en ti ha cambiado.');
  }
  const mutationInfo = {
    goblin: { title: '¡Poder obtenido: Sigilo!', text: 'El inyector te sujeta con fuerza y te clava la aguja antes de que puedas reaccionar. El suero altera tu cuerpo: tu piel se vuelve verde y notas que puedes desaparecer entre las sombras. Has obtenido el poder Sigilo.' },
    dragon: { title: '¡Poder obtenido: Aliento de fuego!', text: 'El inyector te inmoviliza y te inyecta el suero a la fuerza. Un calor abrasador te atraviesa y sientes fuego ardiendo en tu interior. Has obtenido Aliento de fuego.' },
    beast: { title: '¡Poder obtenido: Aullido bestial!', text: 'El inyector te agarra y te inyecta el suero sin darte oportunidad de apartarte. Tu piel se vuelve gris y tu cuerpo se endurece; una fuerza salvaje despierta en tu pecho. Has obtenido Aullido bestial.' }
  };
  run.dialog = mutationInfo[kind];
  endTurn(run);
}

export function heroMutationSkill(run) {
  if (run && run.battle) return battleAction(run, 'mutation');
  if (!ready(run) || !run.mutation) return false;
  const h = run.hero;
  if (run.mutation === 'goblin') {
    if (h.stealthCooldown > 0) { addLog(run, `Sigilo en recarga: ${h.stealthCooldown} turnos.`); return false; }
    h.stealthTurns = 5;
    h.stealthCooldown = 7;
    run.visualEffects.push({ type: 'stealth', x: h.x, y: h.y, started: Date.now(), duration: 1250 });
    addLog(run, 'Te fundes con las sombras. El sigilo dura 4 turnos y entra en recarga.'); endTurn(run); return true;
  }
  if (h.mp < 3) { addLog(run, 'Necesitas 3 MP para usar el poder de la sangre.'); return false; }
  h.mp -= 3;
  if (run.mutation === 'dragon') {
    const targets = run.enemies.filter(e => run.visible[e.y][e.x] && cheb(e.x,e.y,h.x,h.y) <= 4 && lineClear(run,h.x,h.y,e.x,e.y));
    if (!targets.length) { h.mp += 3; addLog(run, 'No hay enemigos visibles en rango para lanzar fuego.'); return false; }
    targets.sort((a,b)=>cheb(a.x,a.y,h.x,h.y)-cheb(b.x,b.y,h.x,h.y));
    const primary=targets[0], splash=targets.filter(e=>e!==primary && cheb(e.x,e.y,primary.x,primary.y)<=1);
    run.visualEffects.push({ type: 'fire', x: h.x, y: h.y, targetX: primary.x, targetY: primary.y, started: Date.now(), duration: 900 });
    hitEnemy(run,primary,2.2,false); splash.forEach(e=>hitEnemy(run,e,1.2,false)); addLog(run,'Lanzas fuego y abrasas el área.');
  } else {
    const targets=run.enemies.filter(e=>run.visible[e.y][e.x] && cheb(e.x,e.y,h.x,h.y)<=2);
    if (!targets.length) { h.mp += 3; addLog(run,'No hay enemigos lo bastante cerca para oír tu aullido.'); return false; }
    run.visualEffects.push({ type: 'howl', x: h.x, y: h.y, started: Date.now(), duration: 850 });
    targets.forEach(e=>hitEnemy(run,e,1.5,false)); addLog(run,'Tu aullido sacude a todos los enemigos cercanos.');
  }
  endTurn(run); return true;
}

export function battleAction(run, action) {
  if (!ready(run) || !run.battle) return false;
  const battle = run.battle;
  const enemy = battle.enemy;
  const h = run.hero;
  const c = CLASSES[run.classId];

  if (action === 'potion') return usePotion(run);
  if (action === 'guard') {
    battle.defending = true;
    battle.animation = 'defend';
    battle.animationUntil = Date.now() + 360;
    addLog(run, 'Te preparas y reduces el próximo golpe.');
    endTurn(run);
    return true;
  }
  if (action === 'attack') {
    battle.animation = 'attack';
    battle.animationUntil = Date.now() + 460;
    hitEnemy(run, enemy, 1, false);
    endTurn(run);
    return true;
  }
  if (action === 'skill') {
    if (h.mp < c.skill.cost) { addLog(run, 'No tienes maná suficiente.'); return false; }
    const multipliers = { guerrero: 1.8, maga: 2.2, arquero: 1.9, asesino: 1.25 };
    h.mp -= c.skill.cost;
    battle.animation = 'skill';
    battle.animationUntil = Date.now() + 620;
    addLog(run, `Usas ${c.skill.name}.`);
    hitEnemy(run, enemy, multipliers[run.classId] || 1.8, run.classId === 'asesino');
    endTurn(run);
    return true;
  }
  if (action === 'mutation') {
    if (!run.mutation) return false;
    if (run.mutation === 'goblin') {
      if (h.stealthCooldown > 0) { addLog(run, `Sigilo en recarga: ${h.stealthCooldown} turnos.`); return false; }
      h.stealthTurns = 5;
      h.stealthCooldown = 7;
      battle.defending = true;
      battle.animation = 'skill';
      battle.animationUntil = Date.now() + 520;
      addLog(run, 'Te ocultas entre sombras y esquivas parte del próximo golpe.');
      endTurn(run);
      return true;
    }
    if (h.mp < 3) { addLog(run, 'Necesitas 3 MP para usar el poder de la sangre.'); return false; }
    h.mp -= 3;
    battle.animation = 'skill';
    battle.animationUntil = Date.now() + 680;
    if (run.mutation === 'dragon') {
      addLog(run, 'Desatas un aliento de fuego.');
      hitEnemy(run, enemy, 2.2, false);
    } else {
      battle.defending = true;
      addLog(run, 'Tu aullido golpea al enemigo y refuerza tu guardia.');
      hitEnemy(run, enemy, 1.65, false);
    }
    endTurn(run);
    return true;
  }
  return false;
}

export function heroAttack(run) {
  return run?.battle ? battleAction(run, 'attack') : false;
}

function hitEnemy(run, e, mult, forceCrit) {
  const c = CLASSES[run.classId];
  let dmg = Math.round(Math.max(1, run.hero.atk + rand(0, 2) - e.def) * mult);
  const crit = forceCrit || Math.random() < c.crit;
  if (crit) dmg *= 2;
  e.hp -= dmg;
  e.flash = 4;
  e.aware = true;
  run.fx.push({ x: e.x, y: e.y, text: `-${dmg}${crit ? '!' : ''}`, color: crit ? '#ffd34d' : '#ffffff' });
  addLog(run, `Golpeas a ${e.name} por ${dmg}${crit ? ' (crítico)' : ''}.`);
  if (e.hp <= 0) killEnemy(run, e);
}

function killEnemy(run, e) {
  run.enemies = run.enemies.filter(x => x !== e);
  addLog(run, `${e.name} cae.`);
  if (e.boss) {
    run.grid[e.y][e.x] = STAIRS;
    addLog(run, 'El Guardián se desploma. Las escaleras de la cima se revelan.');
  }
}

export function heroSkill(run) {
  return run?.battle ? battleAction(run, 'skill') : false;
}

export function usePotion(run) {
  if (!ready(run) || !run.battle) return false;
  const h = run.hero;
  if (h.potions <= 0) { addLog(run, 'No te quedan pociones.'); return false; }
  if (h.hp >= h.maxHp) { addLog(run, 'Tu vida ya está completa.'); return false; }
  h.potions--;
  const heal = Math.min(POTION_HEAL, h.maxHp - h.hp);
  h.hp += heal;
  run.fx.push({ x: h.x, y: h.y, text: `+${heal}`, color: '#7CFF9B' });
  addLog(run, `Bebes una poción (+${heal} vida).`);
  endTurn(run);
  return true;
}

export function waitTurn(run) {
  if (!ready(run)) return false;
  addLog(run, 'Esperas y observas.');
  endTurn(run);
  return true;
}

function openChest(run, c) {
  c.open = true;
  c.openAt = Date.now();
  const h = run.hero, r = Math.random();
  if (r < 0.5 && h.potions < MAX_POTIONS) {
    h.potions++;
    addLog(run, 'Cofre: encuentras una poción.');
  } else if (r < 0.8) {
    if (Math.random() < 0.5) { h.atk++; addLog(run, 'Cofre: tu arma mejora (+1 ataque).'); }
    else { h.def++; addLog(run, 'Cofre: tu armadura mejora (+1 defensa).'); }
  } else {
    h.mp = Math.min(h.maxMp, h.mp + 4);
    addLog(run, 'Cofre: recuperas 4 de maná.');
  }
}

function descend(run) {
  if (run.floor >= MAX_FLOOR) {
    run.won = true;
    addLog(run, '¡Has conquistado la torre!');
    return true;
  }
  const h = run.hero;
  const heal = Math.ceil(h.maxHp * 0.5);
  h.maxHp += 2;
  h.hp = Math.min(h.maxHp, h.hp + heal + 2);
  addLog(run, `Subes al piso ${run.floor + 1}. Recuperas ${heal + 2} de vida y ganas +2 de vida máxima.`);
  nextFloor(run);
  return true;
}

// ---------- enemy phase ----------

function resolveBattleTurn(run) {
  const battle = run.battle;
  const h = run.hero;
  run.turn++;
  h.mp = Math.min(h.maxMp, h.mp + 1);
  if (h.stealthTurns > 0) h.stealthTurns--;
  if (h.stealthCooldown > 0) h.stealthCooldown--;
  if (!battle || !run.enemies.includes(battle.enemy) || battle.enemy.hp <= 0) {
    run.battle = null;
    addLog(run, 'El combate termina.');
    updateVision(run);
    return;
  }
  const e = battle.enemy;
  const raw = Math.max(1, e.atk + rand(0, 1) - h.def);
  const damage = battle.defending ? Math.max(1, Math.ceil(raw * 0.5)) : raw;
  battle.defending = false;
  const heroAnimationStillPlaying = battle.animationUntil > Date.now() &&
    (battle.animation === 'attack' || battle.animation === 'skill');
  if (!heroAnimationStillPlaying) {
    battle.animation = 'enemy';
    battle.animationUntil = Date.now() + 350;
  }
  h.hp -= damage;
  h.flash = 4;
  run.fx.push({ x: h.x, y: h.y, text: `-${damage}`, color: '#ff6b6b' });
  addLog(run, `${e.name} contraataca por ${damage}.`);
  updateVision(run);
  if (h.hp <= 0) {
    run.battle = null;
    run.over = true;
    addLog(run, 'Tu aventura termina aquí...');
  }
}

function endTurn(run) {
  if (run.battle) { resolveBattleTurn(run); return; }
  run.turn++;
  const h = run.hero;
  h.mp = Math.min(h.maxMp, h.mp + 1);
  updateVision(run);
  if (h.stealthTurns > 0) h.stealthTurns--;
  if (h.stealthCooldown > 0) h.stealthCooldown--;
  for (const e of [...run.enemies]) {
    if (h.hp <= 0 || run.battle) break;
    if (!run.enemies.includes(e)) continue;
    if (h.stealthTurns > 0 && cheb(e.x,e.y,h.x,h.y)>1) continue;
    if (!e.aware) {
      const detectRange = run.mutation === 'goblin' ? 2 : VISION;
      if (cheb(e.x,e.y,h.x,h.y)<=detectRange && run.visible[e.y][e.x]) e.aware = true;
      else { wander(run, e); continue; }
    }
    for (let s = 0; s < e.speed; s++) {
      if (!enemyAct(run, e)) break;
    }
  }
  if (h.hp <= 0) {
    run.over = true;
    addLog(run, 'Tu aventura termina aquí...');
  }
}

function enemyAct(run, e) {
  const h = run.hero;
  const d = cheb(e.x, e.y, h.x, h.y);
  if (e.range && d > 1 && d <= e.range && lineClear(run, e.x, e.y, h.x, h.y) && Math.random() < 0.6) {
    beginBattle(run, e);
    return false;
  }
  if (d <= 1) { beginBattle(run, e); return false; }
  const path = findPath(run, e.x, e.y, h.x, h.y, (x, y) => !enemyAt(run, x, y));
  if (path && path.length > 1) {
    const [nx, ny] = path[0];
    faceDirection(e, nx - e.x, ny - e.y);
    [e.x, e.y] = [nx, ny];
    return true;
  }
  return false;
}

function enemyHit(run, e, verb) {
  const h = run.hero;
  const dmg = Math.max(1, e.atk + rand(0, 1) - h.def);
  h.hp -= dmg;
  h.flash = 4;
  run.fx.push({ x: h.x, y: h.y, text: `-${dmg}`, color: '#ff6b6b' });
  addLog(run, `${verb} por ${dmg}.`);
}

function wander(run, e) {
  if (Math.random() > 0.4) return;
  const [dx, dy] = DIRS4[rand(0, 3)];
  const nx = e.x + dx, ny = e.y + dy;
  if (!inB(nx, ny) || run.grid[ny][nx] === WALL || enemyAt(run, nx, ny)) return;
  if (nx === run.hero.x && ny === run.hero.y) return;
  faceDirection(e, nx - e.x, ny - e.y);
  e.x = nx; e.y = ny;
}
