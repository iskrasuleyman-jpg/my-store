/* Логика игры без графики: бесконечный мир, игрок, монстр, бот.
   Работает и в браузере, и в Node (см. test/balance.js). */
(function (root) {
'use strict';

/* ---------- Настройки баланса: крутить здесь ---------- */
const CFG = {
  speed: 4.0,            // клеток в секунду на первом уровне
  speedPerLevel: 0.13,
  speedMax: 5.5,
  monsterBase: 0.85,     // доля от скорости игрока
  monsterPerLevel: 0.025,
  monsterMax: 1.0,
  rageAfter: 62,         // секунд на уровне, после которых монстр начинает ускоряться
  ragePerSec: 0.003,
  rageMax: 0.15,
  waterPlayer: 0.55, waterMonster: 0.3,
  gooPlayer: 0.6,
  holeMonster: 0.3,
  stunTime: 0.8, stunSpeed: 0.35,
  boostTime: 3, boostSpeed: 1.45,
  slowTime: 5, slowScale: 0.35,
  gateHold: 3.2,         // сколько секунд монстр ломает дверь
  holeTime: 7,
  spikePeriod: 2.4, spikeUp: 0.8, spikeWarn: 0.45,
  shardsPerFlash: 8, flashMax: 3, flashRange: 10,
  icePlayer: 1.3, iceMonster: 0.75,
  beltWith: 1.7, beltAgainst: 0.5, beltSide: 0.9,
  pistonPeriod: 4.2, pistonUp: 1.9, pistonWarn: 0.5,
  flyTime: 0.62,         // полёт с батута
  trainPeriod: 4, trainWarn: 1.1, trainSpeed: 11, trainLen: 5, trainStun: 1.4, trainBanish: 3,
  grassPlayer: 0.85, hideTime: 7, seeRange: 1.9, sniff: 0.9, // сколько секунд можно прятаться и с какого расстояния монстр всё равно видит
  echoDelay: 5,          // на сколько секунд отстаёт двойник
  firstEmerge: 2.4,
  loops: 0.34, roomChance: 0.52
};

const S = 9; // размер блока мира в клетках
// 0 вверх-вправо, 1 вниз-вправо, 2 вниз-влево, 3 вверх-влево (как видно на экране)
const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];
const T = { SOLID: 0, FLOOR: 1, WATER: 2, SPIKE: 3, CRUMBLE: 4, GOO: 5, GATE: 6, PORTAL: 7, EXIT: 8, ICE: 9, BELT: 10, PISTON: 11, JUMP: 12, RAIL: 13, GRASS: 14 };
// порядок уровней; после последнего круг повторяется, но быстрее и со всеми комнатами вперемешку
const BIOMES = ['yellow', 'garden', 'ice', 'temple', 'factory', 'hotel', 'sky', 'office', 'dark', 'mirror', 'metro', 'field'];
const SPECIAL = { ice: 'ice', factory: 'belts', hotel: 'pistons', sky: 'jump', office: 'cubicles', metro: 'rails', field: 'grass' };
const key = (x, z) => (x + 50000) * 100000 + (z + 50000);
const unkey = k => [Math.floor(k / 100000) - 50000, (k % 100000) - 50000];

/* ---------- Мир ---------- */
class World {
  constructor(seed, level) {
    this.seed = seed | 0; this.level = level; this.biome = BIOMES[level % BIOMES.length]; this.chunks = new Map();
    this.exit = this.pickExit();
    const c = this.chunk(this.exit.i, this.exit.j);
    this.exitCell = [this.exit.i * S + c.hx, this.exit.j * S + c.hz];
    const s = this.chunk(0, 0);
    this.startCell = [s.hx, s.hz];
  }
  h(i, j, k) {
    let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k + 1, 1274126177) ^ Math.imul(this.seed, 1597334677);
    n = Math.imul(n ^ (n >>> 15), 2246822519); n = Math.imul(n ^ (n >>> 13), 3266489917);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  // У каждого узла всегда открыт проход на восток или на юг, поэтому лабиринт связный; петли добавляются сверху
  east(i, j) { return this.h(i, j, 1) < 0.5 || this.h(i, j, 2) < CFG.loops; }
  south(i, j) { return this.h(i, j, 1) >= 0.5 || this.h(i, j, 3) < CFG.loops; }
  open(i, j, d) {
    return d === 1 ? this.east(i, j) : d === 3 ? this.east(i - 1, j) : d === 2 ? this.south(i, j) : this.south(i, j - 1);
  }
  offset(i, j, d) { // место прохода на грани блока
    if (d === 3) return this.offset(i - 1, j, 1);
    if (d === 0) return this.offset(i, j - 1, 2);
    return 2 + Math.floor(this.h(i, j, d === 1 ? 4 : 5) * 5);
  }
  pickExit() {
    const want = Math.min(6 + this.level, 14), seen = new Map([['0,0', 0]]), q = [[0, 0]];
    const best = [];
    for (let n = 0; n < q.length; n++) {
      const [i, j] = q[n], d = seen.get(i + ',' + j);
      if (d >= want) { best.push([i, j]); continue; }
      for (let k = 0; k < 4; k++) if (this.open(i, j, k)) {
        const a = i + DX[k], b = j + DZ[k], s = a + ',' + b;
        if (!seen.has(s)) { seen.set(s, d + 1); q.push([a, b]); }
      }
    }
    const far = best.filter(([i, j]) => Math.abs(i) + Math.abs(j) >= want * 0.6);
    const list = far.length ? far : best.length ? best : [q[q.length - 1]];
    const [i, j] = list[Math.floor(this.h(7, 7, 99) * list.length)];
    return { i, j };
  }
  chunk(i, j) {
    const k = i + ',' + j; let c = this.chunks.get(k);
    if (!c) { c = this.gen(i, j); this.chunks.set(k, c); }
    return c;
  }
  gen(i, j) {
    const t = new Uint8Array(S * S), H = n => this.h(i, j, n), L = this.level;
    const set = (x, z, v) => { t[z * S + x] = v; }, get = (x, z) => t[z * S + x];
    const ports = [0, 1, 2, 3].filter(d => this.open(i, j, d));
    const start = i === 0 && j === 0, exit = this.exit.i === i && this.exit.j === j;
    let type = 'hall';
    if (start) type = 'start';
    else if (exit) type = 'exit';
    else if (ports.length > 1 && H(10) < CFG.roomChance) {
      const w = { pool: this.biome === 'temple' ? 4 : 1.6, spikes: 1.3 + Math.min(L, 10) * 0.08, pillars: 1, crumble: this.biome === 'sky' ? 2.4 : 1.1, goo: this.biome === 'dark' ? 2 : 0.9 };
      for (const b in SPECIAL) { const v = this.biome === b ? 5 : L >= BIOMES.length || this.biome === 'mirror' ? 0.9 : 0; if (v) w[SPECIAL[b]] = v; }
      let sum = 0; for (const n in w) sum += w[n];
      let r = H(11) * sum; for (const n in w) { r -= w[n]; if (r <= 0) { type = n; break; } }
    }
    const room = type !== 'hall';
    let hx = room ? 4 : 3 + Math.floor(H(12) * 3), hz = room ? 4 : 3 + Math.floor(H(13) * 3); const pads = [], rails = [];
    const items = [], portals = [], gates = [];
    const pattern = Math.floor(H(14) * 3);

    if (room) for (let z = 1; z < 8; z++) for (let x = 1; x < 8; x++) set(x, z, T.FLOOR);
    for (const d of ports) {
      const o = this.offset(i, j, d);
      let x = d === 1 ? 8 : d === 3 ? 0 : o, z = d === 2 ? 8 : d === 0 ? 0 : o;
      set(x, z, T.FLOOR);
      if (room) continue;
      if (d & 1) { while (x !== hx) { x += Math.sign(hx - x); set(x, z, T.FLOOR); } while (z !== hz) { z += Math.sign(hz - z); set(x, z, T.FLOOR); } }
      else { while (z !== hz) { z += Math.sign(hz - z); set(x, z, T.FLOOR); } while (x !== hx) { x += Math.sign(hx - x); set(x, z, T.FLOOR); } }
    }
    const inner = f => { for (let z = 1; z < 8; z++) for (let x = 1; x < 8; x++) f(x, z, this.h(i * S + x, j * S + z, 20)); };
    if (type === 'pool') {
      inner((x, z) => { if (x > 1 && x < 7 && z > 1 && z < 7) set(x, z, T.WATER); });
      items.push({ x: 4, z: 4, k: 'shard' }, { x: 4, z: 3, k: 'shard' }, { x: 4, z: 5, k: 'shard' });
    } else if (type === 'spikes') {
      inner((x, z) => { if (x > 1 && x < 7 && z > 1 && z < 7) set(x, z, T.SPIKE); });
      items.push({ x: 4, z: 4, k: 'shard' }, { x: 3, z: 4, k: 'shard' }, { x: 5, z: 4, k: 'shard' });
    } else if (type === 'pillars') {
      inner((x, z, r) => { if (x % 2 === 0 && z % 2 === 0 && !(x === 4 && z === 4) && r < 0.85) set(x, z, T.SOLID); });
      if (H(15) < 0.5) items.push({ x: 4, z: 4, k: H(16) < 0.5 ? 'clock' : 'water' });
    } else if (type === 'crumble') {
      inner((x, z) => set(x, z, T.CRUMBLE));
      items.push({ x: 4, z: 4, k: 'shard' }, { x: 2, z: 6, k: 'shard' }, { x: 6, z: 2, k: 'shard' });
    } else if (type === 'goo') {
      inner((x, z, r) => { if (r < 0.3 || (Math.abs(x - 4) < 2 && Math.abs(z - 4) < 2)) set(x, z, T.GOO); });
      items.push({ x: 4, z: 4, k: 'shard' }, { x: 5, z: 4, k: 'shard' });
    } else if (type === 'ice') { // по льду нельзя повернуть, пока лёд не кончится
      inner((x, z, r) => { if (x > 1 && x < 7 && z > 1 && z < 7) set(x, z, r < 0.12 && !(x === 4 && z === 4) ? T.SOLID : T.ICE); });
      items.push({ x: 4, z: 4, k: 'shard' }); for (const [x, z] of [[3, 3], [5, 5]]) if (get(x, z)) items.push({ x, z, k: 'shard' });
    } else if (type === 'belts') {
      inner((x, z) => { if (x > 1 && x < 7 && z > 1 && z < 7) set(x, z, T.BELT); });
      items.push({ x: 4, z: 4, k: 'shard' }, { x: 2, z: 2, k: 'shard' }, { x: 6, z: 6, k: 'shard' });
    } else if (type === 'pistons') { // два ряда плит, в каждом всегда есть открытый проход
      inner((x, z) => { const v = pattern & 1 ? x : z; if (v === 3 || v === 5) set(x, z, T.PISTON); });
      items.push({ x: 4, z: 4, k: 'shard' }, pattern & 1 ? { x: 4, z: 2, k: 'shard' } : { x: 2, z: 4, k: 'shard' });
    } else if (type === 'jump') { // пропасть с батутами на четырёх сторонах
      inner((x, z) => { if (x > 1 && x < 7 && z > 1 && z < 7) set(x, z, T.SOLID); });
      pads.push({ x: 4, z: 1, d: 2 }, { x: 4, z: 7, d: 0 }, { x: 1, z: 4, d: 1 }, { x: 7, z: 4, d: 3 }); for (const a of pads) set(a.x, a.z, T.JUMP);
      items.push({ x: 4, z: 4, k: 'shard', up: 1 }, { x: 4, z: 3, k: 'shard', up: 1 }, { x: 4, z: 5, k: 'shard', up: 1 }, { x: 3, z: 4, k: 'shard', up: 1 }, { x: 5, z: 4, k: 'shard', up: 1 }); hx = 1; hz = 1;
    } else if (type === 'rails') { // два пути, поезда идут навстречу друг другу
      inner((x, z) => { const v = pattern & 1 ? x : z; if (v === 3 || v === 5) set(x, z, T.RAIL); });
      for (const v of [3, 5]) rails.push({ v: v + (pattern & 1 ? i : j) * S, o: (pattern & 1 ? j : i) * S, axis: pattern & 1 ? 'z' : 'x', dir: v === 3 ? 1 : -1, phase: H(17) + (v === 3 ? 0 : 0.45) });
      items.push({ x: 4, z: 4, k: 'shard' }, pattern & 1 ? { x: 3, z: 4, k: 'shard' } : { x: 4, z: 3, k: 'shard' }, pattern & 1 ? { x: 5, z: 4, k: 'shard' } : { x: 4, z: 5, k: 'shard' });
    } else if (type === 'grass') {
      inner((x, z) => set(x, z, T.GRASS)); items.push({ x: 4, z: 4, k: 'shard' }, { x: 2, z: 5, k: 'shard' });
    } else if (type === 'cubicles') {
      inner((x, z, r) => { if (x % 2 === 0 && z !== 4 && z > 1 && z < 7 && r < 0.86) set(x, z, T.SOLID); });
      items.push({ x: 3, z: 2, k: 'shard' }, { x: 5, z: 6, k: 'shard' }); if (H(15) < 0.35) items.push({ x: 4, z: 4, k: H(16) < 0.5 ? 'clock' : 'water' });
    } else if (type === 'exit') {
      set(4, 4, T.EXIT);
    } else if (type === 'hall') {
      const portal = (x, z, n) => { set(x, z, T.PORTAL); portals.push({ x, z, to: this.portalTo(i, j, n) }); };
      if (ports.length === 1) {
        if (H(30) < 0.5) portal(hx, hz, 31);
        else items.push({ x: hx, z: hz, k: H(32) < 0.5 ? 'clock' : 'water' });
      } else {
        for (let d = 0; d < 4; d++) { // короткие тупики-обманки
          if (ports.includes(d) || H(40 + d) > 0.42) continue;
          let x = hx, z = hz, n = 0;
          while (true) {
            const a = x + DX[d], b = z + DZ[d];
            if (a < 1 || a > 7 || b < 1 || b > 7 || get(a, b)) break;
            x = a; z = b; n++; set(x, z, T.FLOOR);
          }
          let nb = 0; for (let e = 0; e < 4; e++) { const a = x + DX[e], b = z + DZ[e]; if (a >= 0 && b >= 0 && a < S && b < S && get(a, b)) nb++; }
          if (n < 2 || nb !== 1) continue;
          const r = H(50 + d);
          if (r < 0.28) portal(x, z, 55 + d);
          else if (r < 0.65) { items.push({ x, z, k: 'shard' }); items.push({ x: x - DX[d], z: z - DZ[d], k: 'shard' }); }
          else if (r < 0.8) items.push({ x, z, k: 'clock' });
        }
        if (get(hx, hz) === T.FLOOR && H(33) < 0.2) items.push({ x: hx, z: hz, k: H(34) < 0.45 ? 'clock' : 'water' });
      }
    }
    if (type === 'hall' && this.biome === 'field' && H(70) < 0.5) inner((x, z) => { if (get(x, z) === T.FLOOR) set(x, z, T.GRASS); });
    // дверь или шипы в проходах на восток и юг
    if (!start) for (const d of [1, 2]) if (ports.includes(d)) {
      const o = this.offset(i, j, d), x = d === 1 ? 8 : o, z = d === 2 ? 8 : o, r = H(60 + d);
      if (r < 0.15) { set(x, z, T.GATE); gates.push({ x, z, axis: d === 1 ? 'x' : 'z' }); }
      else if (this.biome === 'hotel' && r < 0.34) set(x, z, T.PISTON);
      else if (r < 0.2 + Math.min(L, 6) * 0.02) set(x, z, T.SPIKE);
    }
    const abs = o => Object.assign(o, { x: o.x + i * S, z: o.z + j * S });
    items.forEach(abs); portals.forEach(abs); gates.forEach(abs); pads.forEach(abs);
    return { i, j, t, type, hx, hz, items, portals, gates, pads, rails, pattern };
  }
  portalTo(i, j, n) { // портал выбрасывает ближе к выходу
    let dx = this.exit.i - i, dz = this.exit.j - j; const l = Math.hypot(dx, dz) || 1, r = Math.min(2.6, Math.max(1.5, l - 1));
    let a = i + Math.round(dx / l * r + (this.h(i, j, n) - 0.5) * 2), b = j + Math.round(dz / l * r + (this.h(i, j, n + 100) - 0.5) * 2);
    if ((a === i && b === j) || (a === this.exit.i && b === this.exit.j)) a += a === i ? 2 : 1;
    if (a === this.exit.i && b === this.exit.j) b += 1;
    return [a, b];
  }
  hub(i, j) { const c = this.chunk(i, j); return [i * S + c.hx, j * S + c.hz]; }
  tile(x, z) {
    const i = Math.floor(x / S), j = Math.floor(z / S);
    return this.chunk(i, j).t[(z - j * S) * S + (x - i * S)];
  }
  belt(x, z) { // направление ленты: дорожки по две клетки навстречу друг другу
    const c = this.chunk(Math.floor(x / S), Math.floor(z / S)), v = (c.pattern & 1 ? x - c.i * S : z - c.j * S) >> 1;
    return c.pattern & 1 ? (v & 1 ? 0 : 2) : (v & 1 ? 1 : 3);
  }
  phase(x, z) {
    const p = this.chunk(Math.floor(x / S), Math.floor(z / S)).pattern;
    const v = p === 0 ? x : p === 1 ? z : x + z;
    return ((v % 3) + 3) % 3;
  }
}

function spikeAt(phase, time) { // 0..1 высота и опасность
  const P = CFG.spikePeriod, t = (((time + phase * P / 3) % P) + P) % P;
  if (t < CFG.spikeUp) return { h: t < 0.08 ? 0.3 + t / 0.08 * 0.7 : 1, hot: true };
  if (t < CFG.spikeUp + 0.25) return { h: 1 - (t - CFG.spikeUp) / 0.25, hot: false };
  if (t > P - CFG.spikeWarn) return { h: 0.3, hot: false };
  return { h: 0, hot: false };
}

function pistonAt(phase, time) { // высота плиты 0..1 и перекрыт ли проход
  const P = CFG.pistonPeriod, t = (((time + phase * P / 3) % P) + P) % P;
  if (t < CFG.pistonUp) return { h: Math.min(1, 0.2 + t / 0.15), up: true };
  if (t < CFG.pistonUp + 0.2) return { h: 1 - (t - CFG.pistonUp) / 0.2, up: false };
  return { h: t > P - CFG.pistonWarn ? 0.14 : 0, up: false };
}

function trainAt(r, time) { // место поезда на пути (в клетках от начала комнаты) или null; warn: скоро поедет
  const P = CFG.trainPeriod, t = (((time + r.phase * P) % P) + P) % P, half = CFG.trainLen / 2, run = (7 + CFG.trainLen) / CFG.trainSpeed;
  if (t > run) return { pos: null, warn: t > P - CFG.trainWarn };
  const a = 0.5 - half + t * CFG.trainSpeed; return { pos: r.dir > 0 ? a : 8 - a, warn: true };
}

/* ---------- Симуляция ---------- */
class Sim {
  constructor(seed, start) {
    this.seed = seed | 0; this.total = 0; this.runTime = 0; this.shards = 0; this.flashes = 1; this.events = [];
    this.dead = false; this.startLevel(start || 0);
  }
  startLevel(n) {
    this.level = n; this.world = new World(this.seed + n * 7919, n);
    this.time = 0; this.levelTime = 0; this.slow = 0; this.visited = new Map();
    this.taken = new Set(); this.holes = new Map(); this.crumbling = new Map(); this.gates = new Map();
    const [x, z] = this.world.startCell;
    this.p = { x, z, cx: x, cz: z, tx: x, tz: z, dir: 1, moving: false, want: -1, wantT: 0, stun: 0, boost: 0, inv: 0, swim: false, speed: 0, y: 0, fly: null, wait: -1, hidden: false, hideT: 0 }; this.seen = [x, z];
    this.echo = this.world.biome === 'mirror' ? { t: -CFG.echoDelay, trail: [], x: 0, z: 0, dir: 0, on: false } : null;
    this.m = { x, z, cx: x, cz: z, tx: x, tz: z, state: 'away', timer: CFG.firstEmerge, at: [x, z], dist: 99, dir: 1, breaking: 0 };
    this.flowT = 0; this.visit(x, z); this.flow = this.costs(x, z, 40, true);
    this.emit('level', { n });
  }
  emit(type, data) { this.events.push(Object.assign({ type }, data)); }
  visit(x, z) {
    const k = key(x, z), n = this.visited.get(k) || 0; this.visited.set(k, n + 1);
    if (!n) this.total++;
  }
  get baseSpeed() { return Math.min(CFG.speedMax, CFG.speed + CFG.speedPerLevel * this.level); }
  pass(x, z) { return this.world.tile(x, z) !== T.SOLID && !this.holes.has(key(x, z)) && !this.blocked(x, z); }
  blocked(x, z) { // поднятая плита; под героем она не поднимается
    const p = this.p; if (this.world.tile(x, z) !== T.PISTON || (x === p.cx && z === p.cz) || (p.moving && x === p.tx && z === p.tz)) return false;
    return pistonAt(this.world.phase(x, z), this.time).up;
  }
  exits(x, z) { return [0, 1, 2, 3].filter(d => this.pass(x + DX[d], z + DZ[d])); }
  steer(d) { this.p.want = d; this.p.wantT = 0.9; }

  update(dt) {
    if (this.dead) return;
    const wdt = this.slow > 0 ? dt * CFG.slowScale : dt; // время мира, без игрока
    this.runTime += dt; this.levelTime += dt; this.time += wdt; this.slow = Math.max(0, this.slow - dt);
    const lvl = this.level;
    this.movePlayer(dt);
    if (this.level !== lvl) return;
    this.updateTiles(); if (this.echo) this.moveEcho(dt, wdt);
    this.updateHiding(dt); this.flowT -= dt;
    if (this.flowT <= 0) { this.flow = this.costs(this.seen[0], this.seen[1], 45, true); this.flowT = 0.25; }
    this.moveMonster(wdt);
  }

  updateHiding(dt) { // в траве монстр идёт туда, где видел тебя в последний раз
    const p = this.p, m = this.m, grass = !p.fly && this.world.tile(Math.round(p.x), Math.round(p.z)) === T.GRASS;
    p.hideT = grass ? p.hideT + dt : Math.max(0, p.hideT - dt * 3);
    const h = grass && m.state === 'chase' && p.hideT < CFG.hideTime && Math.hypot(m.x - p.x, m.z - p.z) > CFG.seeRange;
    if (h !== p.hidden) { p.hidden = h; this.flowT = 0; this.emit(h ? 'hide' : 'found', {}); }
    if (!h) this.seen = [p.tx, p.tz];
  }
  train(x, z) { // стоит ли в этой точке поезд
    const cx = Math.round(x), cz = Math.round(z); if (this.world.tile(cx, cz) !== T.RAIL) return false;
    const r = this.chunkOf(cx, cz).rails.find(o => o.v === (o.axis === 'x' ? cz : cx)); if (!r) return false;
    const t = trainAt(r, this.time); return t.pos !== null && Math.abs((r.axis === 'x' ? x : z) - r.o - t.pos) < CFG.trainLen / 2 + 0.2;
  }
  /* игрок */
  movePlayer(dt) {
    const p = this.p; p.wantT -= dt; if (p.wantT <= 0) p.want = -1;
    p.stun = Math.max(0, p.stun - dt); p.boost = Math.max(0, p.boost - dt); p.inv = Math.max(0, p.inv - dt);
    if (p.fly) { // в полёте управлять нельзя, осколки собираем на лету
      const f = p.fly; f.t += dt / CFG.flyTime; const k = Math.min(1, f.t); p.x = f.x + (p.tx - f.x) * k; p.z = f.z + (p.tz - f.z) * k; p.y = Math.sin(k * Math.PI) * 1.7;
      this.pick(Math.round(p.x), Math.round(p.z)); if (k >= 1) { p.fly = null; p.y = 0; this.emit('land', { x: p.tx, z: p.tz }); this.arrive(); }
      return;
    }
    const nx = Math.round(p.x), nz = Math.round(p.z), under = this.world.tile(nx, nz);
    p.swim = under === T.WATER;
    let v = this.baseSpeed;
    if (p.boost > 0) v *= CFG.boostSpeed;
    if (p.swim) v *= CFG.waterPlayer; else if (under === T.GOO) v *= CFG.gooPlayer;
    else if (under === T.ICE) v *= CFG.icePlayer;
    else if (under === T.BELT) { const b = this.world.belt(nx, nz); v *= b === p.dir ? CFG.beltWith : b === (p.dir + 2) % 4 ? CFG.beltAgainst : CFG.beltSide; }
    else if (under === T.GRASS) v *= CFG.grassPlayer;
    if (p.stun > 0) v *= CFG.stunSpeed;
    if (p.inv <= 0 && this.train(p.x, p.z)) { p.stun = CFG.trainStun; p.inv = 2.2; this.emit('train', {}); }
    if (under === T.SPIKE && p.inv <= 0 && spikeAt(this.world.phase(nx, nz), this.time).hot) {
      p.stun = CFG.stunTime; p.inv = 1.6; this.emit('hurt', {});
    }
    const here = this.world.tile(p.cx, p.cz), slide = here === T.ICE && p.moving;
    if (!p.moving && here === T.JUMP && this.leap()) return;
    if (slide) { /* скользим */ } else if (p.moving && p.want >= 0) {
      if (p.want === (p.dir + 2) % 4) { // разворот на месте
        if (this.pass(p.cx, p.cz)) { const a = p.cx, b = p.cz; p.cx = p.tx; p.cz = p.tz; p.tx = a; p.tz = b; p.dir = p.want; p.want = -1; }
      } else if (p.want !== p.dir && Math.hypot(p.x - p.cx, p.z - p.cz) < 0.38 && this.pass(p.cx + DX[p.want], p.cz + DZ[p.want]) && this.pass(p.cx, p.cz)) {
        this.go(p.want); // чуть опоздал с поворотом: прощаем
      }
    } else if (!p.moving && p.want >= 0 && this.pass(p.cx + DX[p.want], p.cz + DZ[p.want])) this.go(p.want);
    else if (!p.moving && p.wait >= 0 && this.pass(p.cx + DX[p.wait], p.cz + DZ[p.wait])) this.go(p.wait);
    else if (!p.moving && here === T.BELT) { const b = this.world.belt(p.cx, p.cz); if (this.pass(p.cx + DX[b], p.cz + DZ[b])) this.go(b); }
    let left = v * dt; p.speed = p.moving ? v : 0;
    while (left > 0 && p.moving) {
      const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
      if (d > left) { p.x += dx / d * left; p.z += dz / d * left; break; }
      left -= d; p.x = p.tx; p.z = p.tz;
      if (this.arrive()) return;
    }
  }
  go(d) { const p = this.p; p.dir = d; p.tx = p.cx + DX[d]; p.tz = p.cz + DZ[d]; p.moving = true; p.wait = -1; if (p.want === d) p.want = -1; }
  leap() { // батут срабатывает, если бежишь или жмёшь в сторону пропасти
    const p = this.p, a = this.chunkOf(p.cx, p.cz).pads.find(o => o.x === p.cx && o.z === p.cz);
    if (!a || (p.want >= 0 ? p.want !== a.d : p.dir !== a.d)) return false;
    p.fly = { x: p.cx, z: p.cz, t: 0 }; p.dir = a.d; p.want = -1; p.wait = -1; p.tx = p.cx + DX[a.d] * 6; p.tz = p.cz + DZ[a.d] * 6; p.moving = true; this.flowT = 0; this.emit('jump', { x: p.cx, z: p.cz }); return true;
  }
  pick(x, z) {
    const p = this.p, k = key(x, z); if (this.taken.has(k)) return;
    const it = this.itemAt(x, z); if (!it) return;
    this.taken.add(k); this.emit('item', { k: it.k, x, z });
    if (it.k === 'clock') this.slow = CFG.slowTime;
    else if (it.k === 'water') p.boost = CFG.boostTime;
    else if (++this.shards % CFG.shardsPerFlash === 0 && this.flashes < CFG.flashMax) { this.flashes++; this.emit('charge', {}); }
  }
  moveEcho(dt, wdt) { // двойник повторяет твой путь с опозданием
    const e = this.echo, p = this.p; e.t += wdt; e.trail.push([this.levelTime, p.x, p.z, p.dir, p.y]);
    while (e.trail.length > 2 && e.trail[1][0] <= e.t) e.trail.shift();
    const q = e.trail[0]; e.on = e.t > 0 && q[0] <= e.t + 0.1; if (!e.on) return;
    e.moving = Math.hypot(q[1] - e.x, q[2] - e.z) > 0.001; e.x = q[1]; e.z = q[2]; e.dir = q[3]; e.y = q[4];
    if (p.inv <= 0 && !p.fly && Math.hypot(e.x - p.x, e.z - p.z) < 0.55) { p.stun = CFG.stunTime * 1.4; p.inv = 2; this.emit('echo', { x: e.x, z: e.z }); this.resetEcho(); }
  }
  resetEcho() { if (this.echo) { this.echo.trail = []; this.echo.t = this.levelTime - CFG.echoDelay; this.echo.on = false; } }
  arrive() {
    const p = this.p, ox = p.cx, oz = p.cz; p.cx = p.tx; p.cz = p.tz; p.moving = false;
    const x = p.cx, z = p.cz, t = this.world.tile(x, z), k = key(x, z);
    this.visit(x, z); this.emit('step', { t });
    if (this.world.tile(ox, oz) === T.GATE && !(this.gates.get(key(ox, oz)) > 0)) { this.gates.set(key(ox, oz), CFG.gateHold); this.emit('gate', { x: ox, z: oz }); }
    if (t === T.CRUMBLE && !this.crumbling.has(k)) { this.crumbling.set(k, this.time + 0.35); this.emit('crack', { x, z }); }
    this.pick(x, z);
    if (t === T.EXIT) { this.emit('exit', {}); this.startLevel(this.level + 1); return true; }
    if (t === T.PORTAL) {
      const pt = this.chunkOf(x, z).portals.find(o => o.x === x && o.z === z), [a, b] = this.world.hub(pt.to[0], pt.to[1]);
      this.holes.delete(key(a, b));
      Object.assign(p, { x: a, z: b, cx: a, cz: b, tx: a, tz: b, moving: false, want: -1, inv: 1.2 });
      this.visit(a, b); this.resetEcho(); this.emit('portal', { from: [x, z], to: [a, b] });
      Object.assign(this.m, { state: 'away', timer: 2.6, at: [a, b] }); this.flowT = 0;
      const e = this.exits(a, b); if (e.length) this.go(e.includes(p.dir) ? p.dir : e[0]);
      return true;
    }
    const can = d => this.pass(x + DX[d], z + DZ[d]);
    if (t === T.JUMP && this.leap()) return true;
    if (t === T.ICE && can(p.dir)) this.go(p.dir);
    else if (p.want >= 0 && can(p.want)) this.go(p.want);
    else if (can(p.dir)) this.go(p.dir);
    else if (this.world.tile(x + DX[p.dir], z + DZ[p.dir]) === T.PISTON) p.wait = p.dir; // ждём, пока плита опустится
    else { // коридор повернул: бежим дальше сами; на развилке ждём решения
      const side = [(p.dir + 1) % 4, (p.dir + 3) % 4].filter(can);
      if (side.length === 1) this.go(side[0]); else this.emit('stop', { deadEnd: !side.length });
    }
    return false;
  }
  chunkOf(x, z) { return this.world.chunk(Math.floor(x / S), Math.floor(z / S)); }
  itemAt(x, z) { return this.chunkOf(x, z).items.find(o => o.x === x && o.z === z); }

  updateTiles() {
    const p = this.p;
    for (const [k, t] of this.crumbling) {
      if (t > this.time || k === key(p.cx, p.cz) || k === key(p.tx, p.tz)) continue;
      this.crumbling.delete(k); this.holes.set(k, this.time + CFG.holeTime); const [x, z] = unkey(k); this.emit('fall', { x, z });
    }
    for (const [k, t] of this.holes) if (t < this.time) { this.holes.delete(k); const [x, z] = unkey(k); this.emit('restore', { x, z }); }
  }

  /* поиск пути: стоимость от точки во все стороны */
  costs(sx, sz, limit, forMonster, block) {
    const dist = new Map([[key(sx, sz), 0]]), buckets = [[[sx, sz]]];
    for (let c = 0; c <= limit && c < buckets.length; c++) {
      const b = buckets[c]; if (!b) continue;
      for (let n = 0; n < b.length; n++) {
        const [x, z] = b[n]; if (dist.get(key(x, z)) < c) continue;
        for (let d = 0; d < 4; d++) {
          const a = x + DX[d], e = z + DZ[d], t = this.world.tile(a, e); if (t === T.SOLID) continue;
          const k = key(a, e); if (block && block(a, e)) continue;
          let w = 1;
          if (forMonster) { if (t === T.WATER || this.holes.has(k)) w = 3; else if (t === T.GATE && this.gates.get(k) > 0) w = 9; else if (t === T.PISTON) w = 2; }
          else { if (this.holes.has(k)) continue; if (t === T.WATER || t === T.GOO || t === T.SPIKE || t === T.ICE || t === T.PISTON || t === T.RAIL) w = 2; }
          const nc = c + w; if (nc > limit || (dist.has(k) && dist.get(k) <= nc)) continue;
          dist.set(k, nc); (buckets[nc] || (buckets[nc] = [])).push([a, e]);
        }
      }
    }
    return dist;
  }

  /* монстр */
  monsterSpeed() {
    const rage = Math.min(CFG.rageMax, Math.max(0, this.levelTime - CFG.rageAfter) * CFG.ragePerSec);
    let k = Math.min(CFG.monsterMax, CFG.monsterBase + CFG.monsterPerLevel * this.level) + rage;
    if (this.m.dist > 20) k *= 1.3; // не даём ему потеряться
    return this.baseSpeed * k;
  }
  moveMonster(dt) {
    const m = this.m, p = this.p;
    if (m.state === 'away') {
      m.timer -= dt; m.dist = 99;
      if (m.timer <= 0) {
        const at = m.at || this.ambush(); m.at = null;
        Object.assign(m, { x: at[0], z: at[1], cx: at[0], cz: at[1], tx: at[0], tz: at[1], state: 'emerge', timer: 0.8 }); this.emit('emerge', { x: m.x, z: m.z });
      }
      return;
    }
    if (m.state === 'emerge') { m.timer -= dt; if (m.timer <= 0) m.state = 'chase'; return; }
    const f = this.flow, here = f.get(key(m.cx, m.cz)); m.dist = here === undefined ? 99 : p.hidden ? Math.max(here, Math.hypot(m.x - p.x, m.z - p.z)) : here;
    if (this.train(m.x, m.z)) { this.emit('squash', { x: m.x, z: m.z }); this.banish(CFG.trainBanish); return; }
    if (here === undefined) { this.banish(1.2); return; }
    if (m.wait > 0) { m.wait -= dt; if (p.hidden) return; m.wait = 0; } // принюхивается
    let left = this.monsterSpeed() * dt;
    const nk = key(Math.round(m.x), Math.round(m.z)), nt = this.world.tile(Math.round(m.x), Math.round(m.z));
    if (nt === T.WATER) left *= CFG.waterMonster; else if (this.holes.has(nk)) left *= CFG.holeMonster; else if (nt === T.ICE) left *= CFG.iceMonster;
    else if (nt === T.BELT) { const b = this.world.belt(Math.round(m.x), Math.round(m.z)); left *= b === m.dir ? 1.35 : b === (m.dir + 2) % 4 ? 0.55 : 0.9; }
    m.breaking = 0;
    for (let guard = 0; left > 0 && guard < 6; guard++) {
      const dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz);
      if (d > left) { m.x += dx / d * left; m.z += dz / d * left; break; }
      left -= d; m.x = m.tx; m.z = m.tz; m.cx = m.tx; m.cz = m.tz;
      let best = f.get(key(m.cx, m.cz)), dir = -1; if (best === undefined) best = 1e9;
      for (let e = 0; e < 4; e++) { const c = f.get(key(m.cx + DX[e], m.cz + DZ[e])); if (c !== undefined && c < best) { best = c; dir = e; } }
      if (dir < 0 && p.hidden) { // потерял след: рыщет вокруг
        const near = [...this.costs(m.cx, m.cz, 6, true)].filter(e => e[1] > 2); if (near.length) this.seen = unkey(near[Math.floor(Math.random() * near.length)][0]); this.flowT = 0; m.wait = CFG.sniff; break;
      }
      if (dir < 0) { // добрался до клетки игрока: добиваем по прямой
        const ax = p.x - m.x, az = p.z - m.z, l = Math.hypot(ax, az) || 1; m.x += ax / l * Math.min(l, left); m.z += az / l * Math.min(l, left); break;
      }
      const gk = key(m.cx + DX[dir], m.cz + DZ[dir]), g = this.gates.get(gk);
      if (g > 0) { this.gates.set(gk, g - dt); m.breaking = 1; if (g - dt <= 0) this.emit('smash', { x: m.cx + DX[dir], z: m.cz + DZ[dir] }); break; }
      if (this.blocked(m.cx + DX[dir], m.cz + DZ[dir])) { m.breaking = 1; break; }
      m.dir = dir; m.tx = m.cx + DX[dir]; m.tz = m.cz + DZ[dir];
    }
    if (!p.fly && Math.hypot(m.x - p.x, m.z - p.z) < 0.72) { this.dead = true; this.emit('dead', {}); }
  }
  banish(t) { Object.assign(this.m, { state: 'away', timer: t, at: null }); }
  ambush() { // вылезает из стены позади игрока
    const p = this.p; let best = null, bs = 1e9;
    for (const [k, c] of this.costs(p.tx, p.tz, 15, true)) {
      if (c < 12) continue; const [x, z] = unkey(k); if (this.world.tile(x, z) === T.WATER) continue;
      const s = (x - p.x) * DX[p.dir] + (z - p.z) * DZ[p.dir] + this.world.h(x, z, 77) * 2; if (s < bs) { bs = s; best = [x, z]; }
    }
    return best || [p.cx, p.cz];
  }
  flash() {
    const m = this.m, p = this.p;
    if (this.dead || this.flashes < 1 || m.state !== 'chase') return false;
    if (Math.hypot(m.x - p.x, m.z - p.z) > CFG.flashRange) { this.emit('tooFar', {}); return false; }
    this.flashes--; this.emit('flash', { x: m.x, z: m.z }); this.banish(1.6); return true;
  }
}

/* ---------- Бот: видит только ближайшие клетки и стрелку на выход, как человек ---------- */
class Bot {
  constructor(sim, skill) { this.s = sim; this.skill = skill === undefined ? 1 : skill; this.path = []; this.last = ''; this.level = -1; }
  think() {
    const s = this.s, p = s.p, m = s.m, here = p.tx + ',' + p.tz;
    if (this.last === here && p.moving) return;
    this.last = here;
    const near = m.state === 'chase' ? (x, z) => Math.abs(x - m.x) + Math.abs(z - m.z) < 3 : null;
    if (m.state === 'chase' && m.dist < 4 && s.flashes > 0 && Math.random() < this.skill * 0.5) s.flash();
    const d = s.costs(p.tx, p.tz, 17, false, near), [ex, ez] = s.world.exitCell;
    let best = null, bs = 1e9;
    for (const [k, c] of d) {
      const [x, z] = unkey(k), t = s.world.tile(x, z), goal = t === T.EXIT;
      if (!(c >= 14 || goal || (t === T.PORTAL && c > 0))) continue;
      const v = (goal ? -99 : 0) + Math.hypot(x - ex, z - ez) - (t === T.PORTAL ? 8 : 0) + (s.visited.get(k) || 0) * 6 + (m.state === 'chase' ? Math.max(0, 9 - Math.hypot(x - m.x, z - m.z)) * 3 : 0) + (this.goal === k ? -2 : 0);
      if (v < bs) { bs = v; best = k; }
    }
    if (best === null) { const e = s.exits(p.tx, p.tz); if (e.length) s.steer(e[Math.floor(Math.random() * e.length)]); return; }
    this.goal = best;
    let k = best, dir = -1; // обратно по стоимости до игрока
    for (let n = 0; n < 40 && d.get(k) > 0; n++) {
      const [x, z] = unkey(k); let bc = d.get(k), bk = k;
      for (let e = 0; e < 4; e++) { const q = key(x + DX[e], z + DZ[e]), c = d.get(q); if (c !== undefined && c < bc) { bc = c; bk = q; dir = (e + 2) % 4; } }
      if (bk === k) break; k = bk;
    }
    if (dir >= 0) s.steer(dir);
  }
}

root.Iznanka = { CFG, S, DX, DZ, T, key, unkey, World, Sim, Bot, spikeAt, pistonAt, trainAt, BIOMES };
if (typeof module !== 'undefined') module.exports = root.Iznanka;
})(typeof globalThis !== 'undefined' ? globalThis : this);
