// Процедурные материалы: камень, кирпич, изразцы, мрамор. Картинок в игре нет, всё считается при запуске.
import * as THREE from 'three';

const S = 512, M = S - 1;
let seed = 7;
export const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const reseed = n => { seed = n; };

// бесшовный фрактальный шум
export const NOISE = (() => {
  const out = new Float32Array(S * S); let amp = .5, total = 0;
  for (let o = 0, p = 4; o < 7; o++, p *= 2, amp *= .55) {
    const g = Float32Array.from({ length: p * p }, rand), step = S / p; total += amp;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const gx = x / step, gy = y / step, ix = gx | 0, iy = gy | 0;
      let fx = gx - ix, fy = gy - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const jx = (ix + 1) % p, jy = (iy + 1) % p;
      out[y * S + x] += amp * ((g[iy * p + ix] * (1 - fx) + g[iy * p + jx] * fx) * (1 - fy) + (g[jy * p + ix] * (1 - fx) + g[jy * p + jx] * fx) * fy);
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(0, (out[i] / total - .5) * 1.9 + .5));
  return out;
})();
const N = (x, y) => NOISE[((y & M) << 9) | (x & M)];
export function vnoise(x, y) { // плавная выборка в мировых координатах
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  return (N(ix, iy) * (1 - fx) + N(ix + 1, iy) * fx) * (1 - fy) + (N(ix, iy + 1) * (1 - fx) + N(ix + 1, iy + 1) * fx) * fy;
}
const cellHash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const hex = h => { const c = parseInt(h.slice(1), 16); return [(c >> 16) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]; };
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (o, a, b, t) => { o.r = mix(a[0], b[0], t); o.g = mix(a[1], b[1], t); o.b = mix(a[2], b[2], t); };
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const step01 = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export let ANISO = 8;
function dataTex(data, srgb) {
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = ANISO; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
function bake(fn, bump = 3) {
  const col = new Uint8Array(S * S * 4), nor = new Uint8Array(S * S * 4), rgh = new Uint8Array(S * S * 4), h = new Float32Array(S * S);
  const o = { r: 0, g: 0, b: 0, h: 0, q: .8 };
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    fn(x, y, o); h[i] = o.h;
    col[i * 4] = clamp(o.r) * 255; col[i * 4 + 1] = clamp(o.g) * 255; col[i * 4 + 2] = clamp(o.b) * 255; col[i * 4 + 3] = 255;
    rgh[i * 4 + 1] = clamp(o.q) * 255; rgh[i * 4 + 3] = 255;
  }
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    const dx = (h[y * S + ((x + 1) & M)] - h[y * S + ((x - 1) & M)]) * bump, dy = (h[((y + 1) & M) * S + x] - h[((y - 1) & M) * S + x]) * bump;
    const l = 1 / Math.hypot(dx, dy, 1);
    nor[i * 4] = (-dx * l * .5 + .5) * 255; nor[i * 4 + 1] = (-dy * l * .5 + .5) * 255; nor[i * 4 + 2] = (l * .5 + .5) * 255; nor[i * 4 + 3] = 255;
  }
  return { map: dataTex(col, true), normalMap: dataTex(nor), roughnessMap: dataTex(rgh) };
}

/* кладка: ряды блоков со швами, сколами и разным тоном */
const masonry = (cols, rows, a, b, mortar, vary = .16) => bake((x, y, o) => {
  const rh = S / rows, r = y / rh | 0, cw = S / cols, xx = (x + (r % 2) * cw * .5) % S, c = xx / cw | 0;
  const wob = (N(x * 2, y * 2) - .5) * 5, ex = Math.min(xx % cw, cw - xx % cw) + wob, ey = Math.min(y % rh, rh - y % rh) + wob;
  const e = step01(1, 6, Math.min(ex, ey)), n = N(x, y), f = N(x * 5 + 90, y * 5), tone = cellHash(c, r);
  mix3(o, hex(a), hex(b), clamp(tone * .75 + n * .5 - .12));
  const k = 1 - vary + vary * 2 * cellHash(r, c + 9) + (f - .5) * .22; o.r *= k; o.g *= k; o.b *= k;
  const m = hex(mortar); o.r = mix(m[0], o.r, e); o.g = mix(m[1], o.g, e); o.b = mix(m[2], o.b, e);
  o.h = e * (.7 + tone * .3) * 3 + f * 1.1 * e + n * .6; o.q = .93 - tone * .12;
}, 1.1);

/* хатам: восьмиконечные звёзды и кресты */
const girih = (star, cross, inner, edge) => bake((x, y, o) => {
  const c = S / 4, u = Math.abs((x % c) / c * 2 - 1), v = Math.abs((y % c) / c * 2 - 1);
  const d = Math.min(Math.max(u, v), (u + v) / 1.4142) - .69, q = Math.min(Math.max(1 - u, 1 - v), (2 - u - v) / 1.4142);
  const k = .86 + cellHash(x / c | 0, y / c | 0) * .2 + (N(x * 3, y * 3) - .5) * .2; let col = d < 0 ? star : cross, h = 1;
  if (d < -.4) col = inner; else if (d < -.33) { col = edge; h = .75; }
  if (d > 0 && q < .2) col = inner; else if (d > 0 && q < .26) { col = edge; h = .75; }
  if (Math.abs(d) < .045) { col = edge; h = .6; }
  const p = hex(col); o.r = p[0] * k; o.g = p[1] * k; o.b = p[2] * k; o.h = h * 2.2 + N(x, y) * .5; o.q = .2 + N(x * 2, y * 2) * .22;
}, .9);

const glazeTex = (a, b, accent) => bake((x, y, o) => {
  const cw = 32, ch = 32, cx = x / cw | 0, cy = y / ch | 0, ex = Math.min(x % cw, cw - x % cw), ey = Math.min(y % ch, ch - y % ch), e = step01(0, 3, Math.min(ex, ey));
  mix3(o, hex(a), hex(b), cellHash(cx, cy) * .8 + N(x, y) * .25);
  const z = Math.abs(((x / 64) % 2) - 1), yy = (y / 64) % 4; if (Math.abs(yy - 1 - z) < .16 || Math.abs(yy - 3 + z) < .16) { const p = hex(accent); o.r = p[0]; o.g = p[1]; o.b = p[2]; }
  const k = .62 + .38 * e; o.r *= k; o.g *= k; o.b *= k; o.h = e * 1.6 + cellHash(cy, cx) * .5; o.q = .16 + cellHash(cx + 5, cy) * .2;
}, .8);

const speckle = (a, b, bump, q = .92, sc = 1) => bake((x, y, o) => {
  const n = N(x * sc, y * sc), f = N(x * 6 + 40, y * 6); mix3(o, hex(a), hex(b), clamp(n * .8 + f * .35 - .08)); o.h = n * 1.5 + f; o.q = q - f * .08;
}, bump);

const marbleTex = () => bake((x, y, o) => {
  const w = N(x + N(y, x) * 110, y + N(x, y + 200) * 110), vein = Math.pow(1 - Math.min(1, Math.abs(w - .5) * 9), 3), block = Math.min(y % 128, 128 - y % 128), e = step01(0, 2.5, block);
  mix3(o, hex('#fbf4e6'), hex('#e6d8bf'), N(x * 2, y * 2)); const k = (1 - vein * .2) * (.8 + .2 * e); o.r *= k; o.g *= k; o.b *= k * .985; o.h = e; o.q = .42 + N(x * 3, y * 3) * .2;
}, 1);

const roofTex = () => bake((x, y, o) => { // черепица: желобки и ряды внахлёст
  const c = 42.667, u = (x % c) / c, ridge = Math.pow(Math.sin(u * Math.PI), .6), row = 64, v = (y % row) / row, tone = cellHash(x / c | 0, (y / row | 0) + 3);
  mix3(o, hex('#a8472c'), hex('#d9835a'), tone * .8 + N(x * 2, y * 2) * .3); const k = .5 + .5 * ridge * (.7 + .3 * step01(1, .8, v)); o.r *= k; o.g *= k; o.b *= k;
  o.h = ridge * 7 + (1 - v) * 4; o.q = .82;
}, .9);

const woodTex = () => bake((x, y, o) => { const p = x / 64 | 0, e = step01(0, 3, Math.min(x % 64, 64 - x % 64)), n = N(x * 5, y / 3 + p * 70 | 0); mix3(o, hex('#4a2c18'), hex('#8a5a34'), n * .8 + cellHash(p, 1) * .3); const k = .4 + .6 * e; o.r *= k; o.g *= k; o.b *= k; o.h = e * 2 + n; o.q = .75; }, 1);
const paveTex = (a, b, m) => bake((x, y, o) => { // мостовая: неровная сетка камней
  let d1 = 9, d2 = 9, id = 0; const g = 8, px = x / S * g, py = y / S * g, ix = px | 0, iy = py | 0;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = (ix + i + g) % g, cy = (iy + j + g) % g, dx = ix + i + .2 + .6 * cellHash(cx, cy) - px, dy = iy + j + .2 + .6 * cellHash(cy + 31, cx) - py, d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; id = cellHash(cx + 3, cy + 7); } else if (d < d2) d2 = d; }
  const e = step01(.02, .16, d2 - d1); mix3(o, hex(a), hex(b), id * .8 + N(x * 3, y * 3) * .3); const c = hex(m); o.r = mix(c[0], o.r, e); o.g = mix(c[1], o.g, e); o.b = mix(c[2], o.b, e); o.h = e * 4 + N(x * 4, y * 4); o.q = .85;
}, .9);

function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = ANISO; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
const windowTex = glow => canvasTex(128, 256, (g, w, h) => {
  const l = g.createLinearGradient(0, h, 0, 0); if (glow) { l.addColorStop(0, '#ffc870'); l.addColorStop(.45, '#c0641f'); l.addColorStop(1, '#2a0f06'); } else { l.addColorStop(0, '#6b3c1c'); l.addColorStop(1, '#1b0f0a'); }
  g.fillStyle = l; g.fillRect(0, 0, w, h); g.strokeStyle = glow ? '#120702' : '#2a1509'; g.lineWidth = 7;
  for (let i = 0; i <= 3; i++) { g.beginPath(); g.moveTo(i * w / 3, 0); g.lineTo(i * w / 3, h); g.stroke(); } for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(0, i * h / 6); g.lineTo(w, i * h / 6); g.stroke(); }
});
const stripeTex = c => canvasTex(128, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f7ecd6' : c; g.fillRect(i * 16, 0, 16, h); } });
const leafTex = (cols, slim) => canvasTex(128, 128, g => {
  for (let i = 0; i < (slim ? 90 : 64); i++) { const a = rand() * 6.28, r = Math.sqrt(rand()) * 50; g.save(); g.translate(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); g.rotate(slim ? (rand() - .5) * .9 : rand() * 6.28); g.fillStyle = cols[i % cols.length]; g.beginPath(); g.ellipse(0, 0, slim ? 2.6 : 5, slim ? 12 : 10, 0, 0, 6.3); g.fill(); g.restore(); }
});
const frondTex = () => canvasTex(256, 64, g => {
  g.strokeStyle = '#7d8f3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 32); g.lineTo(250, 32); g.stroke();
  for (let i = 0; i < 62; i++) { const x = 8 + i * 3.9, l = 30 * Math.sin(Math.min(1, (i + 9) / 30) * 1.57) * (1 - Math.pow(i / 64, 4)); g.strokeStyle = ['#4f7a2c', '#6d9636', '#3c6427'][i % 3]; g.lineWidth = 5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 13, 32 + s * l); g.stroke(); } }
});

/* rep: сколько повторов текстуры на единицу длины. Создаются по первому требованию. */
const std = (t, rep, o = {}) => ({ rep, make: () => new THREE.MeshStandardMaterial({ ...t(), roughness: 1, ...o }) });
const phys = (t, rep, o = {}) => ({ rep, make: () => new THREE.MeshPhysicalMaterial({ ...t(), roughness: 1, clearcoat: .7, clearcoatRoughness: .18, ...o }) });
const once = f => { let v; return () => v ||= f(); };
const T = {
  sand: once(() => masonry(6, 10, '#e2b888', '#c08f5e', '#7d5836')), brick: once(() => masonry(12, 26, '#dcb07c', '#b5814f', '#8a6440', .12)),
  mixed: once(() => bake((x, y, o) => { const band = (y % 128) < 32, rows = band ? 10.667 : 48, cw = band ? 42.667 : 64, r = band ? (y % 128) / rows | 0 : 9, yy = band ? (y % 128) % rows : (y % 128 - 32) % 48, r2 = (y / 128 | 0) * 12 + (band ? r : 5 + ((y % 128 - 32) / 48 | 0)), xx = (x + (r2 % 2) * cw / 2) % S, e = step01(.5, 4, Math.min(xx % cw, cw - xx % cw, yy, rows - yy) + (N(x * 3, y * 3) - .5) * 2), t = cellHash(xx / cw | 0, r2);
    band ? mix3(o, hex('#b8694c'), hex('#d8946c'), t) : mix3(o, hex('#ead8b8'), hex('#cdb48c'), t); const k = (.6 + .4 * e) * (.88 + N(x * 4, y * 4) * .24); o.r *= k; o.g *= k; o.b *= k; o.h = e * 3 + N(x * 4, y * 4); o.q = .9; }, 1)),
  girih: once(() => girih('#16a3ad', '#123f86', '#f3e3b8', '#f7eccd')), girih2: once(() => girih('#1b4d9b', '#0f8c96', '#f0b94a', '#f5e6bf')), mosaic: once(() => girih('#c9922e', '#7d2433', '#f8dc8c', '#f3cf72')),
  glaze: once(() => glazeTex('#0c8f9c', '#27bcc4', '#0e4f8f')), marble: once(marbleTex), roof: once(roofTex), wood: once(woodTex),
  plaster: once(() => speckle('#fff8ea', '#d8c3a0', 1.2)), rock: once(() => speckle('#a08d78', '#5e5145', 3)), lead: once(() => speckle('#93a3a8', '#5d7078', .8, .6)), hammered: once(() => speckle('#ffffff', '#e8d6b0', .5, .42)),
  dune: once(() => bake((x, y, o) => { const w = Math.sin((y + N(x, y) * 90) / S * 6.2832 * 16) * .5 + .5, f = N(x * 5, y * 5); mix3(o, hex('#efc68c'), hex('#d19a5e'), w * .4 + f * .5); o.h = w * 2 + f; o.q = .95; }, .8)),
  grass: once(() => bake((x, y, o) => { const f = N(x * 7, y * 7), n = N(x, y); mix3(o, hex('#4f7030'), hex('#a3ab52'), clamp(n * .7 + f * .6 - .15)); o.h = f * 3; o.q = .97; }, 1.2)),
  soil: once(() => speckle('#cbb283', '#9a8055', 1.6)), paveW: once(() => paveTex('#e6cfa4', '#c2a276', '#8d6b45')), paveG: once(() => paveTex('#ddd2bd', '#b3a58d', '#776a55')),
};
export const TEX = T;
export const DEFS = {
  sand: std(T.sand, .22), brick: std(T.brick, .3), mixed: std(T.mixed, .3), girih: phys(T.girih, .5), girih2: phys(T.girih2, .7), mosaic: phys(T.mosaic, .8, { metalness: .45 }),
  glaze: phys(T.glaze, 1, { clearcoat: 1, clearcoatRoughness: .08 }), marble: std(T.marble, .3), marbleP: std(T.marble, .3, { color: '#f0b79a' }), roof: std(T.roof, .42), wood: std(T.wood, .5),
  rose: std(T.brick, .3, { color: '#ffc6b4' }), plaster: std(T.plaster, .25, { color: '#ecc593' }), plaster2: std(T.plaster, .25, { color: '#f3e2c6' }), plaster3: std(T.plaster, .25, { color: '#dd9c6b' }), plaster4: std(T.plaster, .25, { color: '#e8b58f' }),
  rock: std(T.rock, .3), lead: std(T.lead, .4, { metalness: .5 }), gold: std(T.hammered, .5, { color: '#ffcb52', metalness: 1, emissive: '#5a3a08', emissiveIntensity: .4 }),
  win: { rep: 0, make: () => { const e = windowTex(true); return new THREE.MeshStandardMaterial({ map: windowTex(false), emissiveMap: e, emissive: '#ffffff', emissiveIntensity: 1.15, roughness: .7 }); } },
  lamp: { rep: 0, make: () => new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffb84a', emissiveIntensity: 5 }) },
  pool: { rep: .3, make: () => new THREE.MeshPhysicalMaterial({ color: '#12a7b5', roughness: .06, normalMap: T.dune().normalMap, normalScale: new THREE.Vector2(.25, .25), clearcoat: 1 }) },
  cloth: { rep: 0, make: () => new THREE.MeshStandardMaterial({ map: stripeTex('#b8322c'), roughness: .95 }) }, cloth2: { rep: 0, make: () => new THREE.MeshStandardMaterial({ map: stripeTex('#157f8c'), roughness: .95 }) },
  hedge: std(T.grass, .6, { color: '#8fbf6a' }), red: std(T.plaster, 1, { color: '#c8322d' }), saffron: std(T.plaster, 1, { color: '#f5a21c' }), violet: std(T.plaster, 1, { color: '#7a3fa8' }), arenaSand: std(T.dune, .3),
};
export const FOLIAGE = {
  leaf: once(() => leafTex(['#4c7a2f', '#6f9a3c', '#355c26', '#87ab4b'])), olive: once(() => leafTex(['#7c8f5a', '#99a873', '#5d7044', '#b0ba8a'])), cypress: once(() => leafTex(['#2c5230', '#3c683a', '#1f3f27', '#4b7842'], true)), frond: once(frondTex),
};
export const canvasTexture = canvasTex;
