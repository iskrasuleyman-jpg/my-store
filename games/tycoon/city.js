/* 3D street renderer. window.City = {init, sync, pop, setTime} or null when WebGL is missing.
   Units: a building footprint is 8x8, x runs along the street, z towards the viewer, y up. */
(function () {
'use strict';
window.City = null;
const T = window.THREE;
if (!T) return;
const FW = 8, FH = 3.2, GAP = 17, WALL = 2.86;
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
const PAL = ['#ff5c86', '#4a78f0', '#27a596', '#f0a63a', '#f4f1ec', '#2a3142', '#e4633f', '#8fb7d8'];
const HAIR = ['#2b1d18', '#5a3524', '#1c1c22', '#a8693a', '#d9b26a', '#7b2f22'];
const SKIN = ['#f3c9a8', '#e2a983', '#b97f5a', '#8a5a3e'];

/* ---------- materials ---------- */
const U = { inn: { value: .1 }, win: { value: 0 } };
const MAT = {};
function canvasTex(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); draw(g, rng(77));
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
const speck = (n, lo, hi, sz) => (g, r) => { for (let i = 0; i < n; i++) { g.fillStyle = grey(Math.round(mix(lo, hi, r())), .5); g.fillRect(r() * 256, r() * 256, 1 + r() * sz, 1 + r() * sz); } };
function mat(name, o, scale, glow) {
  const m = new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .8, metalness: 0 }, o));
  m.userData = { scale: scale || 1 };
  if (glow) glowing(m, glow);
  MAT[name] = m;
}
function glowing(m, glow) {
  m.onBeforeCompile = s => {
    s.uniforms.uGlow = U[glow];
    s.fragmentShader = 'uniform float uGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += ' + (glow === 'win' ? 'vec3(1.,.5,.13)' : 'diffuseColor.rgb*vec3(1.,.83,.62)') + '*uGlow;' + (glow === 'win' ? '\n diffuseColor.rgb *= 1.-uGlow*.85;' : ''));
  };
  m.customProgramCacheKey = () => 'glow-' + glow;
  return m;
}
function makeMaterials() {
  const wood = canvasTex((g, r) => { for (let y = 0; y < 8; y++) for (let x = -1; x < 2; x++) { const o = (y % 2) * 64; g.fillStyle = grey(Math.round(mix(214, 252, r()))); g.fillRect(x * 128 + o, y * 32, 128, 32); g.fillStyle = grey(120, .35); g.fillRect(x * 128 + o, y * 32, 1.5, 32); g.fillRect(0, y * 32, 256, 1.2); for (let k = 0; k < 5; k++) { g.fillStyle = grey(150, .13); g.fillRect(x * 128 + o + r() * 60, y * 32 + r() * 30, 60, 1); } } });
  const brick = canvasTex((g, r) => { g.fillStyle = grey(236); g.fillRect(0, 0, 256, 256); for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { g.fillStyle = grey(Math.round(mix(168, 226, r()))); g.fillRect(x * 32 + (y % 2) * 16 + 1.2, y * 16 + 1.2, 29.6, 13.6); } });
  const tile = canvasTex((g, r) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = grey(Math.round(mix(232, 255, r()))); g.fillRect(x * 64, y * 64, 64, 64); } g.fillStyle = grey(165, .8); for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 1.6, 256); g.fillRect(0, i * 64, 256, 1.6); } });
  const noise = canvasTex(speck(5200, 150, 255, 2.4)), soft = canvasTex(speck(2600, 205, 255, 7));
  const corr = canvasTex(g => { for (let i = 0; i < 16; i++) { const l = g.createLinearGradient(i * 16, 0, i * 16 + 16, 0); l.addColorStop(0, grey(165)); l.addColorStop(.5, grey(255)); l.addColorStop(1, grey(165)); g.fillStyle = l; g.fillRect(i * 16, 0, 16, 256); } });
  mat('clay', { roughness: .72 });
  mat('in', { roughness: .7 }, 1, 'inn');
  mat('wood', { map: wood, roughness: .55 }, 4, 'inn');
  mat('tile', { map: tile, roughness: .4 }, 4, 'inn');
  mat('carpet', { map: noise, roughness: 1 }, 3, 'inn');
  mat('brickin', { map: brick, roughness: .9 }, 2.6, 'inn');
  mat('brick', { map: brick, roughness: .9 }, 2.6);
  mat('pave', { map: tile, roughness: .85 }, 4);
  mat('asphalt', { map: noise, roughness: .95 }, 5);
  mat('grass', { map: soft, roughness: 1 }, 5);
  mat('leaf', { map: soft, roughness: .95 }, 1.6);
  mat('corr', { map: corr, roughness: .5, metalness: .25 }, 3);
  mat('metal', { roughness: .32, metalness: .65 });
  mat('car', { roughness: .22, metalness: .15 });
  mat('win', { roughness: .08, metalness: .55 }, 1, 'win');
  mat('dim', { roughness: .08, metalness: .55 });
  mat('glass', { roughness: .04, metalness: .3, transparent: true, opacity: .17, depthWrite: false, side: T.DoubleSide });
  MAT.scr = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  MAT.lamp = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  MAT.scr.userData = MAT.lamp.userData = { scale: 1 };
}

/* ---------- geometry builder: everything of one material becomes one mesh ---------- */
const UNIT = {};
const unit = (k, f) => UNIT[k] || (UNIT[k] = f().toNonIndexed());
const V = new T.Vector3(), N = new T.Vector3(), COL = new T.Color(), M4 = new T.Matrix4(), M3 = new T.Matrix3(), Q = new T.Quaternion(), E = new T.Euler(), S3 = new T.Vector3();
class Builder {
  constructor() { this.p = {}; }
  slot(m) { return this.p[m] || (this.p[m] = { pos: [], nor: [], uv: [], col: [] }); }
  push(m, c, px, py, pz, nx, ny, nz, k) {
    const s = this.cur, u = 1 / MAT[m].userData.scale, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    s.pos.push(px, py, pz); s.nor.push(nx, ny, nz); s.col.push(c.r * k, c.g * k, c.b * k);
    if (ay >= ax && ay >= az) s.uv.push(px * u, pz * u); else if (ax >= az) s.uv.push(pz * u, py * u); else s.uv.push(px * u, py * u);
  }
  /* min corner x,z and base y; r rounds the edges */
  box(m, col, x, z, y, w, d, h, r = 0) {
    this.cur = this.slot(m); COL.set(col);
    const g = unit(r ? 'rb' : 'b', () => r ? new T.BoxGeometry(1, 1, 1, 3, 3, 3) : new T.BoxGeometry(1, 1, 1)), a = g.attributes.position.array, n = g.attributes.normal.array;
    r = Math.min(r, w / 2, d / 2, h / 2);
    for (let i = 0; i < a.length; i += 3) {
      let nx = n[i], ny = n[i + 1], nz = n[i + 2], px = a[i] * w, py = a[i + 1] * h, pz = a[i + 2] * d;
      if (r) {
        const f = (v, s) => { const o = Math.abs(v) > .4; return [Math.sign(v) * (s / 2 - r), o ? Math.sign(v) : 0]; };
        const X = f(a[i], w), Y = f(a[i + 1], h), Z = f(a[i + 2], d), l = Math.hypot(X[1], Y[1], Z[1]) || 1;
        nx = X[1] / l; ny = Y[1] / l; nz = Z[1] / l; px = X[0] + nx * r; py = Y[0] + ny * r; pz = Z[0] + nz * r;
      }
      this.push(m, COL, x + w / 2 + px, y + h / 2 + py, z + d / 2 + pz, nx, ny, nz, mix(.8, 1, clamp((py + h / 2) / Math.max(h, .5), 0, 1)));
    }
    return this;
  }
  geo(m, col, g, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    this.cur = this.slot(m); COL.set(col);
    M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S3.set(sx, sy, sz)); M3.getNormalMatrix(M4);
    const a = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < a.count; i++) {
      V.fromBufferAttribute(a, i).applyMatrix4(M4); N.fromBufferAttribute(n, i).applyMatrix3(M3).normalize();
      this.push(m, COL, V.x, V.y, V.z, N.x, N.y, N.z, .9 + .1 * N.y);
    }
    return this;
  }
  cyl(m, c, x, z, y, r, h, r2 = r, seg = 14) { return this.geo(m, c, unit('c' + seg + (r2 / r).toFixed(2), () => new T.CylinderGeometry(r2 / r, 1, 1, seg)), x, y + h / 2, z, r, h, r); }
  sph(m, c, x, z, y, r, sy = 1) { const f = m === 'leaf'; return this.geo(m, c, unit(f ? 'sl' : 's', () => new T.SphereGeometry(1, f ? 9 : 14, f ? 7 : 10)), x, y, z, r, r * sy, r); }
  mesh() {
    const g = new T.Group();
    for (const k in this.p) {
      const s = this.p[k], b = new T.BufferGeometry();
      b.setAttribute('position', new T.Float32BufferAttribute(s.pos, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(s.nor, 3));
      b.setAttribute('uv', new T.Float32BufferAttribute(s.uv, 2)); b.setAttribute('color', new T.Float32BufferAttribute(s.col, 3));
      const m = new T.Mesh(b, MAT[k]); m.castShadow = !['glass', 'scr', 'lamp'].includes(k); m.receiveShadow = m.castShadow; if (k === 'glass') m.renderOrder = 2; g.add(m);
    }
    return g;
  }
}
const drop = g => { if (!g) return; g.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); if (g.parent) g.parent.remove(g); };

/* ---------- props ---------- */
function plant(b, x, z, y, s = 1) { b.cyl('in', '#f7f4ef', x, z, y, .2 * s, .42 * s, .27 * s); for (let k = 0; k < 6; k++) { const a = k * 1.05; b.geo('leaf', k % 2 ? '#4f9a5c' : '#6bb872', unit('s', () => new T.SphereGeometry(1, 14, 10)), x + Math.cos(a) * .2 * s, y + (.78 + (k % 3) * .16) * s, z + Math.sin(a) * .2 * s, .11 * s, .36 * s, .2 * s, Math.sin(a) * .5, 0, -Math.cos(a) * .5); } }
function tree(b, x, z, y, s, r) { b.cyl('clay', '#7a5842', x, z, y, .2 * s, 1.7 * s, .13 * s, 8); const c = ['#5fa565', '#74b974', '#4f9259', '#88c77f']; [[0, 2.5, 0, 1.15], [.65, 2.1, .3, .8], [-.6, 2.2, .35, .85], [.1, 3.2, -.1, .8], [-.1, 2.1, -.7, .75]].forEach((p, i) => b.sph('leaf', c[(i + Math.floor(r() * 4)) % 4], x + p[0] * s, z + p[2] * s, y + p[1] * s, p[3] * s, .9)); }
function chair(b, x, z, dir, c) { b.cyl('metal', '#3a4050', x, z, 0, .2, .06); b.cyl('metal', '#5a6070', x, z, .05, .04, .32); b.box('in', c, x - .24, z - .24, .36, .48, .48, .1, .05); b.box('in', c, x - .22, z + (dir > 0 ? -.3 : .22), .5, .44, .08, .46, .04); }
/* dir -1: the person looks away from the camera, the screen faces it */
function desk(b, x, z, dir, eq, on, r, col) {
  const top = eq > 3 ? '#ffffff' : eq > 1 ? '#f2e9dc' : '#d9b78c';
  b.box('in', top, x, z, .62, 1.45, .62, .07, .03);
  [[.06, .06], [1.33, .06], [.06, .5], [1.33, .5]].forEach(p => b.box('metal', '#4a5162', x + p[0], z + p[1], 0, .06, .06, .62));
  const mon = (mx, w) => { const mz = dir < 0 ? z + .13 : z + .44; b.box('clay', '#262b36', mx + w / 2 - .05, mz, .69, .1, .05, .14); b.box('clay', '#262b36', mx, mz, .8, w, .06, .42, .02); if (on) b.box('scr', ['#9fdcff', '#c9f1e2', '#ffd9e4', '#dfe6ff'][Math.floor(r() * 4)], mx + .04, dir < 0 ? mz + .06 : mz - .012, .84, w - .08, .012, .34); };
  mon(x + .3, eq > 2 ? .8 : .6); if (eq > 3) mon(x + 1.14, .28);
  b.box('in', '#fdfdfd', x + .42, z + (dir < 0 ? .36 : .08), .69, .42, .15, .025);
  if (r() < .6) b.cyl('in', col, x + .16, z + .32, .69, .06, .13);
  if (r() < .4) b.box('in', PAL[Math.floor(r() * 4)], x + 1.02, z + .3, .69, .26, .2, .06);
  chair(b, x + .72, z + (dir < 0 ? 1 : -.38), dir, eq > 2 ? '#39415a' : '#7b8496');
}
function poster(b, x, y, w, h, c1, c2) { b.box('in', '#2a3040', x, .22, y, w, .05, h); b.box('in', c1, x + .05, .27, y + .05, w - .1, .015, h - .1); b.box('in', c2, x + w * .25, .283, y + h * .2, w * .5, .012, h * .42); }
function shelf(b, x, z, len, h, r) { b.box('in', '#9a6b47', x, z, 0, .5, len, h, .02); for (let y = .2; y < h - .4; y += .55) { b.box('in', '#5c3d29', x + .5, z + .06, y, .012, len - .12, .46); for (let k = .1; k < len - .2;) { const w = .07 + r() * .08; b.box('in', PAL[Math.floor(r() * 8)], x + .42, z + k, y, .16, w, .28 + r() * .14); k += w + .012; } } }
function sofa(b, x, z, len, c, ry) { if (ry) { b.box('in', c, x, z, .12, .95, len, .32, .1); b.box('in', c, x, z, .12, .28, len, .8, .12); b.box('in', c, x, z, .12, .95, .26, .58, .1); b.box('in', c, x, z + len - .26, .12, .95, .26, .58, .1); } else { b.box('in', c, x, z, .12, len, .95, .32, .1); b.box('in', c, x, z, .12, len, .28, .8, .12); b.box('in', c, x, z, .12, .26, .95, .58, .1); b.box('in', c, x + len - .26, z, .12, .26, .95, .58, .1); b.box('in', '#ffe0a8', x + .4, z + .3, .44, .4, .16, .34, .07); } }

/* ---------- one floor ---------- */
function buildFloor(c, f, i) {
  const r = rng(c.id * 977 + i * 131 + 7), b = new Builder(), style = c.style, ppl = [], stand = (x, z, ry, walk) => ppl.push({ x, z, ry, walk: walk || 0 }), sit = (x, z, ry) => ppl.push({ x, z, ry, sit: 1 });
  const FLOOR = { prod: ['wood', style === 'garage' ? '#b9b2a8' : '#e2bd8d'], mkt: ['tile', '#f3e7e6'], rd: ['tile', '#dfe8f4'], lounge: ['wood', '#cf9f6e'] }[f.t], fin = c.broke ? ['carpet', '#a4a7ab'] : FLOOR;
  b.box('clay', style === 'glass' ? '#f5f6f7' : '#5b5350', -.08, -.08, -.34, FW + .16, FW + .16, .32, .05);
  b.box(style === 'garage' ? 'carpet' : fin[0], fin[1], .02, .02, -.03, FW - .04, FW - .04, .03);
  const wm = style === 'garage' ? 'brickin' : 'in', w1 = c.broke ? '#c9cbce' : style === 'garage' ? '#c98a66' : '#fbf6ee', w2 = c.broke ? '#bfc2c6' : style === 'garage' ? '#c08060' : f.t === 'prod' ? c.tint : { mkt: '#ffd3df', rd: '#d5e3f5', lounge: '#f6dfb8' }[f.t];
  b.box(wm, w1, 0, 0, 0, .22, FW, WALL); b.box(wm, w2, .22, 0, 0, FW - .22, .22, WALL);
  b.box('in', '#ffffff', .22, .22, 0, .05, FW - .22, .14); b.box('in', '#ffffff', .22, .22, 0, FW - .22, .05, .14);
  if (style === 'garage') {
    b.box('corr', '#d5dade', 1.6, .2, 0, 4.4, .1, 2.35); b.box('metal', '#8b929b', 1.45, .2, 2.35, 4.7, .16, .14);
    b.box('in', '#8a5f3f', .22, 1, 1.5, .5, 3, .08); for (let k = 0; k < 5; k++) b.box('in', PAL[k], .28, 1.15 + k * .55, 1.58, .3, .34, .3 + r() * .2, .03);
    b.box('in', '#e8edf0', .23, 5, 1.1, .04, 1.8, 1.1); b.box('win', '#a9d4ec', .265, 5.08, 1.17, .02, 1.64, .96);
  } else {
    const n = style === 'glass' ? 4 : 3, step = (FW - .6) / n; for (let k = 0; k < n; k++) { const z = .45 + k * step, h = style === 'glass' ? 2.3 : 1.45, y = style === 'glass' ? .3 : .85; b.box('in', '#ffffff', .2, z, y, .08, step - .35, h); b.box('win', '#a9d4ec', .27, z + .07, y + .07, .02, step - .49, h - .14); }
    if (!c.broke && f.t !== 'mkt') { poster(b, 5.4, 1.15, .95, 1.25, c.col, '#ffffff'); poster(b, 6.6, 1.15, .95, 1.25, '#ffffff', c.col); }
  }
  const glassy = style === 'glass';
  if (c.broke) { for (let k = 0; k < 6; k++) b.box('in', '#b98f5e', 1 + r() * 5.5, 1 + r() * 5.5, 0, .7 + r() * .4, .6 + r() * .4, .5 + r() * .4, .03); }
  else if (f.t === 'prod' && c.prod === 'cafe') {
    b.box('in', '#6f4631', .9, 1.35, 0, 6.2, .8, .95, .04); b.box('in', '#fff8ee', .8, 1.25, .95, 6.4, 1, .08, .03);
    for (let k = 0; k < Math.min(3, f.eq); k++) { b.box('metal', '#d6dade', 1.3 + k * 1.5, 1.45, 1.03, .85, .55, .55, .05); b.box('clay', '#2c313c', 1.4 + k * 1.5, 1.9, 1.1, .65, .12, .22); }
    b.box('glass', '#dff2ff', 5.8, 1.35, 1.03, 1.2, .7, .55); for (let k = 0; k < 4; k++) b.cyl('in', ['#f3b36b', '#ff8fab', '#8a5a3c', '#f7dc9a'][k], 6 + k * .27, 1.7, 1.05, .11, .14);
    b.box('in', '#8a5a3c', 2, .24, 1.55, 3.2, .3, .07); for (let k = 0; k < 9; k++) b.cyl('in', PAL[k % 5], 2.2 + k * .34, .4, 1.62, .08, .24);
    [0, 1, 2, 3].forEach(k => stand(1.5 + k * 1.5, .85, 0));
    for (let k = 0; k < 9; k++) { const x = 1.5 + (k % 3) * 2.4, z = 3.5 + Math.floor(k / 3) * 1.65; b.cyl('metal', '#3b4150', x, z, 0, .07, .6); b.cyl('in', '#fffaf2', x, z, .6, .48, .07, .48, 20); b.cyl('in', '#ffffff', x + .1, z, .67, .07, .1); chair(b, x + .75, z, 1, c.col); chair(b, x - .72, z, -1, c.col); }
    for (let k = 0; k < 16; k++) { const q = (k * 4) % 9, x = 1.5 + (q % 3) * 2.4, z = 3.5 + Math.floor(q / 3) * 1.65; if (k < 9) sit(x + .75, z, -Math.PI / 2); else if (k < 14) sit(x - .72, z, Math.PI / 2); else stand(4 + k - 14, 2.6, Math.PI); }
  } else if (f.t === 'prod' && c.prod === 'shelf') {
    for (let k = 0; k < 3; k++) shelf(b, .28, .5 + k * 2.45, 2.2, 2.3, r);
    for (let k = 0; k < 3; k++) { const x = 2.5 + k * 1.85; b.box('in', '#b07c53', x, 1.4, 0, .85, 4.4, .85, .04); for (let j = 0; j < 7; j++) for (let q = 0; q < 2; q++) b.box('in', PAL[Math.floor(r() * 8)], x + .08 + q * .38, 1.5 + j * .6, .85, .32, .44, .06 + r() * .3); }
    b.box('in', c.col, 4.6, 6.6, 0, 2.6, .7, .95, .06); b.box('in', '#ffffff', 4.5, 6.5, .95, 2.8, .9, .07, .03); b.box('clay', '#262b36', 5.2, 6.8, 1.02, .5, .1, .4, .03);
    stand(5.4, 6.2, 0); for (let k = 0; k < 19; k++) stand(1.75 + (k % 4) * 1.88, 1.6 + Math.floor(k / 4) * 1.05, k % 2 ? 1.57 : -1.57, k % 3 === 0 ? 1 : 0);
  } else if (f.t === 'prod') {
    const cols = c.cap <= 3 ? 3 : 4, rows = Math.ceil(c.cap / cols), Z = c.cap <= 3 ? [[2.6, -1]] : [[.98, 1], [1.62, -1], [3.7, 1], [4.34, -1], [6.42, 1]].slice(0, rows), sx = cols === 3 ? 2.1 : 1.85, zo = rows <= 2 && c.cap > 3 ? 1.5 : 0;
    for (let k = 0; k < c.cap; k++) { const [z, dir] = Z[Math.floor(k / cols)], x = .65 + (k % cols) * sx, on = k < f.st; desk(b, x, z + zo, dir, f.eq, on, r, c.col); if (on && k % 7 === 6) stand(x + .5, z + zo + (dir < 0 ? 1.1 : -.5), 1.2, 1); else sit(x + .72, z + zo + (dir < 0 ? .93 : -.31), dir < 0 ? Math.PI : 0); }
    for (let k = 0; k < f.eq - 2; k++) { b.box('in', '#262c3a', .3, 7.1 - k * .8, 0, .7, .7, 1.9, .04); for (let y = 0; y < 6; y++) b.box('scr', y % 3 ? '#5cf0c0' : '#6ab8ff', 1.001, 7.2 - k * .8, .25 + y * .26, .012, .1 + r() * .35, .07); }
    if (style !== 'garage') { plant(b, 7.5, .6, 0, 1.15); if (rows < 5) { plant(b, 7.5, 7.4, 0); b.box('carpet', c.tint, 2.2, 5.9, 0, 3.6, 1.7, .03); b.cyl('in', '#ffffff', 4, 6.8, 0, .55, .55, .5, 20); } }
  } else if (f.t === 'mkt') {
    b.box('in', '#ff9dbb', .22, .22, .02, 4.4, 4.2, .02); b.box('in', '#ff9dbb', .22, .22, 0, .06, 4.2, 2.6); b.box('in', '#ff8db0', .28, .22, 0, 4.3, .06, 2.6);
    b.box('in', '#ffffff', 1.6, 1.5, .03, 1.2, 1.2, .35, .06); b.sph('in', '#ff5c86', 2.2, 2.1, .72, .34);
    [[5.2, .9], [5.4, 3.6], [1, 5.2], [3.9, 5.3]].slice(0, Math.min(4, f.eq + 1)).forEach(p => { b.cyl('metal', '#2e3442', p[0], p[1], 0, .04, 1.9); b.cyl('metal', '#2e3442', p[0], p[1], 0, .32, .05); b.geo('clay', '#2e3442', unit('b', () => new T.BoxGeometry(1, 1, 1)), p[0], 2, p[1], .7, .7, .3, .35, Math.atan2(2 - p[0], 2 - p[1])); b.geo('lamp', '#fff3d6', unit('b', () => new T.BoxGeometry(1, 1, 1)), p[0] + Math.sin(Math.atan2(2 - p[0], 2 - p[1])) * .17, 1.95, p[1] + Math.cos(Math.atan2(2 - p[0], 2 - p[1])) * .17, .6, .6, .03, .35, Math.atan2(2 - p[0], 2 - p[1])); });
    b.cyl('metal', '#2e3442', 4.3, 3.9, 0, .05, 1.05); b.box('clay', '#20242e', 4.05, 3.7, 1.05, .5, .38, .34, .05); b.box('metal', '#4a5162', 3.85, 3.8, 1.12, .22, .2, .2, .04);
    b.box('in', '#fffaf4', 5.6, 5.4, .55, 1.9, 1.1, .08, .03); b.box('in', '#c9ad8a', 5.8, 5.6, 0, 1.5, .7, .55); for (let k = 0; k < 5; k++) b.box('in', PAL[k], 5.75 + k * .33, 5.6 + (k % 2) * .4, .63, .28, .36, .02);
    for (let k = 0; k < 20; k++) { const p = [[2.2, 2.9, 0], [4.8, 4.3, -2.4], [6.4, 5, 0], [6.8, 6.9, 3.1], [3, 6.4, 2.5], [5.2, 2.4, -1.7], [6.6, 2, -1.7], [1.2, 6.6, 2.4], [5.4, 6.9, 3.1], [4.2, 6.4, -2]][k % 10]; stand(p[0] + Math.floor(k / 10) * .5, p[1] + Math.floor(k / 10) * .45, p[2], k % 4 === 3 ? 1 : 0); }
  } else if (f.t === 'rd') {
    b.box('in', '#ffffff', 1, .22, .95, 3.8, .06, 1.6); for (let k = 0; k < 9; k++) b.box('in', PAL[k % 4], 1.25 + r() * 3, .28, 1.15 + r() * 1.1, .3, .012, .2);
    for (let q = 0; q < 3; q++) { const z = 1.3 + q * 2.25; b.box('in', '#ffffff', 1, z, .72, 5.9, .85, .08, .03); b.box('in', '#c5d2e2', 1.1, z + .1, 0, 5.7, .65, .72, .03); for (let k = 0; k < Math.min(4, f.eq + 1); k++) { const x = 1.35 + k * 1.45; if ((k + q) % 3 === 0) { b.cyl('glass', '#bfeaff', x + .2, z + .4, .8, .17, .5); b.cyl('scr', '#7be0c8', x + .2, z + .4, .81, .14, .2); } else if ((k + q) % 3 === 1) { b.box('clay', '#2b3140', x, z + .2, .8, .7, .1, .5, .03); b.box('scr', '#9fdcff', x + .05, z + .301, .85, .6, .012, .4); } else { b.box('metal', '#e9edf2', x, z + .15, .8, .6, .5, .55, .05); b.box('scr', '#ffcf7d', x + .1, z + .651, 1, .4, .012, .16); } } }
    plant(b, 7.45, .7, 0, 1.2); for (let k = 0; k < 20; k++) stand(1.6 + (k % 5) * 1.25, 2.5 + Math.floor(k / 5) * 2.25 > 7.6 ? 7.5 - (k % 5) * .02 : 2.5 + Math.floor(k / 5) * 2.25, Math.PI, k % 4 === 2 ? 1 : 0);
  } else {
    b.box('carpet', '#f0b7a0', 1.5, 1.6, 0, 4.4, 3.6, .04); sofa(b, .6, .5, 3.8, c.col, 0); sofa(b, .5, 1.8, 2.9, c.col, 1);
    b.cyl('in', '#8a5f3f', 3.2, 3.1, 0, .7, .4, .7, 22); b.box('in', '#ffffff', 2.95, 2.9, .4, .4, .3, .05);
    b.box('in', '#ffffff', 5.4, .5, 0, 2.2, .7, .95, .04); b.box('metal', '#c9ced6', 5.7, .6, .95, .6, .5, .6, .05); for (let k = 0; k < 3; k++) b.cyl('in', PAL[k], 6.6 + k * .22, .85, .95, .07, .14);
    b.box('in', '#2f7d62', 4.6, 5.4, .6, 2.6, 1.5, .1, .02); b.box('in', '#ffffff', 5.88, 5.4, .7, .04, 1.5, .16); [[4.7, 5.5], [7, 5.5], [4.7, 6.7], [7, 6.7]].forEach(p => b.box('metal', '#4a5162', p[0], p[1], 0, .08, .08, .6));
    b.cyl('metal', '#3b4150', .7, 5.4, 0, .04, 1.7); b.cyl('lamp', '#ffe2a6', .7, 5.4, 1.65, .32, .36, .2);
    plant(b, 7.5, 3, 0, 1.3); plant(b, .8, 7.3, 0, 1.3); plant(b, 4.9, .7, 0, 1);
    [[1.5, 1.25, 0], [2.6, 1.25, 0], [1.2, 2.6, 1.57], [1.2, 3.6, 1.57]].forEach(p => sit(...p)); [[4.2, 6.1, 1.57], [7.6, 6.2, -1.57], [6, 1.7, Math.PI], [3.6, 4.4, 3]].forEach(p => stand(...p)); for (let k = 0; k < 12; k++) stand(1.6 + (k % 4) * 1.6, 4.6 + Math.floor(k / 4) * 1.1, k, k % 2);
  }
  if (style === 'garage') {
    b.box('in', '#b0533f', .7, 5.9, .1, 2.6, 1, .35, .1); b.box('in', '#b0533f', .7, 6.75, .1, 2.6, .25, .85, .1); b.box('carpet', '#7d93b5', .5, 4.5, 0, 3.4, 1.7, .03);
    [[5.4, 5.4, 0, 1.1], [6.4, 6.2, 0, 1], [5.6, 5.5, 1.02, .8], [6.7, 5.1, 0, .8]].forEach((p, k) => { b.box('in', k % 2 ? '#d6ab74' : '#c79a62', p[0], p[1], p[2], p[3], p[3], p[3] * .85, .03); b.box('in', '#efdcb8', p[0] + p[3] * .42, p[1] - .004, p[2] + .01, p[3] * .16, p[3] + .008, p[3] * .85); });
    for (let k = 0; k < 2; k++) b.geo('clay', '#262b36', unit('tor', () => new T.TorusGeometry(1, .28, 8, 20)), 7.3, .24 + k * .26, 1.2, .34, .34, .4, Math.PI / 2);
  }
  /* facade: the sill stays, the upper part folds away when the building is opened */
  const up = new Builder(), H = WALL + .02;
  if (glassy) {
    b.box('glass', '#d8efff', FW - .05, 0, 0, .05, FW, H); b.box('glass', '#d8efff', 0, FW - .05, 0, FW, .05, H);
    [[0, FW - .12], [FW - .12, FW - .12], [FW - .12, 0]].forEach(p => b.box('metal', '#2c3240', p[0], p[1], 0, .14, .14, H));
    for (let k = 1; k < 5; k++) { up.box('metal', '#2c3240', FW - .06, k * 1.6 - .04, 0, .09, .08, H); up.box('metal', '#2c3240', k * 1.6 - .04, FW - .06, 0, .08, .09, H); }
    up.box('metal', '#2c3240', FW - .06, 0, .85, .08, FW, .06); up.box('metal', '#2c3240', 0, FW - .06, .85, FW, .08, .06);
  } else {
    const bc = style === 'garage' ? '#b8704c' : c.stage > 1 ? '#c98063' : '#d59a74', sill = .72;
    b.box('brick', bc, FW - .26, 0, 0, .28, FW, sill); b.box('brick', bc, 0, FW - .26, 0, FW, .28, sill); b.box('clay', '#f3ece2', FW - .3, 0, sill, .36, FW + .06, .08, .02); b.box('clay', '#f3ece2', 0, FW - .3, sill, FW + .06, .36, .08, .02);
    const y = sill + .08, h = H - y; [0, 2.5, 5, FW - .5].forEach(p => { up.box('brick', bc, FW - .26, p, y, .28, .5, h); up.box('brick', bc, p, FW - .26, y, .5, .28, h); });
    up.box('brick', bc, FW - .26, 0, y + h - .42, .28, FW, .42); up.box('brick', bc, 0, FW - .26, y + h - .42, FW, .28, .42);
    [.5, 3, 5.5].forEach(p => { up.box('win', '#9ec9e2', FW - .14, p, y, .05, 2, h - .42); up.box('win', '#9ec9e2', p, FW - .14, y, 2, .05, h - .42); up.box('clay', '#ffffff', FW - .1, p + .96, y, .07, .08, h - .42); up.box('clay', '#ffffff', p + .96, FW - .1, y, .08, .07, h - .42); });
    if (i === 0 && style === 'brick') for (let k = 0; k < 8; k++) up.geo('clay', k % 2 ? '#ffffff' : c.col, unit('b', () => new T.BoxGeometry(1, 1, 1)), .5 + k * 1, 2.35, FW + .5, 1, .06, 1.15, .42);
  }
  if (c.broke) [.4, -.4].forEach(a => { b.geo('clay', '#a77f55', unit('b', () => new T.BoxGeometry(1, 1, 1)), 4, 1.5, FW + .12, 7.4, .4, .1, 0, 0, a); b.geo('clay', '#94704a', unit('b', () => new T.BoxGeometry(1, 1, 1)), FW + .12, 1.5, 4, .1, .4, 7.4, a); });
  const g = b.mesh(); g.userData.up = up.mesh(); g.add(g.userData.up);
  /* cafes and shops also show a few guests */
  return { g, ppl: ppl.slice(0, f.st + (f.t === 'prod' && c.prod !== 'desk' && !c.broke ? Math.min(8, f.st * 2) : 0)) };
}

/* ---------- roofs and rooftop objects ---------- */
function rooftop(b, dir, x, z, y) {
  if (dir === 'it') { b.box('metal', '#dfe4ea', x, z, y, 3, 2, .14, .06); b.box('clay', '#3a4254', x + .25, z + .35, y + .14, 2.5, .95, .02); b.geo('metal', '#dfe4ea', unit('b', () => new T.BoxGeometry(1, 1, 1)), x + 1.5, y + 1.05, z - .3, 3, 2, .1, -.28); b.geo('scr', '#6fb4ff', unit('b', () => new T.BoxGeometry(1, 1, 1)), x + 1.5, y + 1.06, z - .24, 2.75, 1.75, .03, -.28); b.geo('scr', '#ffffff', unit('b', () => new T.BoxGeometry(1, 1, 1)), x + 1.1, y + 1.3, z - .28, 1.4, .16, .04, -.28); b.geo('scr', '#ffd36e', unit('b', () => new T.BoxGeometry(1, 1, 1)), x + .95, y + .95, z - .18, 1.1, .16, .04, -.28); }
  else if (dir === 'cafe') { b.cyl('clay', '#ffffff', x + 1.3, z + 1, y, 1.5, .12, 1.6, 26); b.cyl('clay', '#ffffff', x + 1.3, z + 1, y + .12, .75, 1.35, 1.05, 26); b.cyl('clay', '#6b3f2a', x + 1.3, z + 1, y + 1.4, .95, .08, .95, 26); b.geo('clay', '#ffffff', unit('tor2', () => new T.TorusGeometry(1, .22, 8, 20)), x + 2.35, y + .85, z + 1, .42, .42, .5); }
  else if (dir === 'shop') { [['#4a78f0', 0, 0], ['#f0a63a', .25, .12], ['#ff5c86', .05, -.08], ['#27a596', .3, .05]].forEach((p, k) => { b.box('clay', p[0], x + p[1], z + p[2], y + k * .48, 2.6, 1.8, .46, .05); b.box('clay', '#fffaf0', x + p[1] + .1, z + p[2] + .06, y + k * .48 + .07, 2.54, 1.78, .32); }); }
  else if (dir === 'media') { b.cyl('metal', '#e0b75a', x + .5, z + .6, y, .42, 1, .42, 20); b.cyl('clay', '#e2335f', x + .5, z + .6, y + 1, .32, .75, .22, 20); b.box('clay', '#2a2f3b', x + 1.4, z + .3, y, 2, 1, 1.25, .12); b.box('clay', '#2a2f3b', x + 2, z + .4, y + 1.2, .8, .7, .35, .08); b.geo('metal', '#5a6274', unit('c20', () => new T.CylinderGeometry(1, 1, 1, 20)), x + 2.4, y + .62, z + 1.5, .5, .6, .5, Math.PI / 2); b.geo('dim', '#5f86c4', unit('c20', () => new T.CylinderGeometry(1, 1, 1, 20)), x + 2.4, y + .62, z + 1.82, .38, .04, .38, Math.PI / 2); }
  else if (dir === 'fin') { [[.5, .6, 7], [1.6, .5, 4], [1.1, 1.6, 2], [2.4, 1.4, 5]].forEach(p => { for (let k = 0; k < p[2]; k++) b.cyl('metal', k % 2 ? '#f5c851' : '#e6b23c', x + p[0] + (k % 3) * .03, z + p[1], y + k * .2, .5, .18, .5, 22); }); }
  else { b.box('clay', '#f2b233', x + .6, z + .6, y, .4, .4, 4.4); b.box('clay', '#f2b233', x - 1, z + .65, y + 4.2, 5, .3, .3); b.box('clay', '#5b6270', x - 1, z + .5, y + 3.9, .8, .6, .6, .04); b.box('dim', '#9ec9e2', x + .95, z + .55, y + 3.6, .5, .5, .6); b.cyl('metal', '#2e3442', x + 3.4, z + .8, y + 2.4, .025, 1.8); b.box('clay', '#ff5c86', x + 3, z + .4, y + 1.7, .8, .8, .7, .03); }
}
function buildRoof(c) {
  const b = new Builder(), g0 = c.style === 'garage', o = {};
  if (g0) {
    const s = new T.Shape(); s.moveTo(-.4, 0); s.lineTo(4, 1.7); s.lineTo(8.4, 0); s.lineTo(8.4, .2); s.lineTo(4, 1.92); s.lineTo(-.4, .2);
    const eg = new T.ExtrudeGeometry(s, { depth: 8.8, bevelEnabled: false }); b.geo('corr', '#71857f', eg, 0, 0, -.4); eg.dispose();
    const t = new T.Shape(); t.moveTo(0, .1); t.lineTo(4, 1.68); t.lineTo(8, .1); const tg = new T.ExtrudeGeometry(t, { depth: .2, bevelEnabled: false }); b.geo('clay', '#f1e4d3', tg, 0, 0, FW - .25); tg.dispose();
    b.box('brick', '#b8704c', 5.6, 1.4, .8, .8, .8, 1.9); b.box('clay', '#e8ddd0', 5.5, 1.3, 2.7, 1, 1, .14, .03);
  } else {
    const gl = c.style === 'glass', rc = gl ? '#ffffff' : '#e9e2d8';
    b.box('clay', rc, -.15, -.15, 0, FW + .3, FW + .3, .5, .05); b.box('pave', gl ? '#d9dee4' : '#b9b3ac', .15, .15, .5, FW - .3, FW - .3, .02);
    [[-.15, -.15, FW + .3, .28], [-.15, FW - .13, FW + .3, .28], [-.15, -.15, .28, FW + .3], [FW - .13, -.15, .28, FW + .3]].forEach(p => b.box('clay', rc, p[0], p[1], .45, p[2], p[3], gl ? .55 : .42, .04));
    [[5.5, .7], [5.5, 2.7]].forEach(p => { b.box('clay', '#eef1f4', p[0], p[1], .52, 1.8, 1.5, .95, .08); b.cyl('metal', '#596172', p[0] + .9, p[1] + .75, 1.47, .55, .04, .55, 20); });
    o.fans = [[6.4, 1.45], [6.4, 3.45]];
    b.box('clay', '#c79a62', .6, 5.7, .52, 3, 1.4, .45, .04); b.box('leaf', '#6bb872', .7, 5.8, .9, 2.8, 1.2, .3, .12); const r = rng(c.id * 31 + 5); for (let k = 0; k < 7; k++) b.sph('leaf', k % 2 ? '#4f9a5c' : '#85c57e', .95 + r() * 2.3, 6 + r() * .8, 1.2 + r() * .15, .24 + r() * .16);
    b.cyl('metal', '#9aa3b0', 7.2, 6.9, .5, .05, 2); b.sph('lamp', '#ff5c6c', 7.2, 6.9, 2.55, .09);
    if (c.stage >= 2) { rooftop(b, c.dir, 1.1, 2.1, .52); if (c.dir === 'cafe') o.steam = [2.4, 2.2, 3.1]; }
  }
  const g = b.mesh(); g.userData = o; return g;
}

/* ---------- street furniture ---------- */
function carMesh(col, van) {
  const b = new Builder(), L = van ? 3.4 : 3; b.box('car', col, -L / 2, -.68, .22, L, 1.36, .56, .16);
  if (van) { b.box('car', col, -L / 2, -.66, .6, 2.5, 1.32, 1, .14); b.box('dim', '#2f3d50', .62, -.6, .74, .5, 1.2, .55, .08); b.box('clay', '#ffffff', -1.4, -.672, .9, 1.6, 1.344, .4); }
  else { b.box('dim', '#33425a', -.95, -.58, .7, 1.75, 1.16, .5, .16); b.box('car', col, -.72, -.55, 1.14, 1.25, 1.1, .1, .04); b.box('car', col, -.12, -.6, .72, .1, 1.2, .46); }
  [-L / 2 + .6, L / 2 - .62].forEach(x => [-.68, .68].forEach(z => { b.geo('clay', '#20242c', unit('c20', () => new T.CylinderGeometry(1, 1, 1, 20)), x, .28, z, .29, .16, .29, Math.PI / 2); b.geo('metal', '#cfd5dc', unit('c20', () => new T.CylinderGeometry(1, 1, 1, 20)), x, .28, z, .15, .18, .15, Math.PI / 2); }));
  [-.5, .28].forEach(z => { b.box('lamp', '#fff0c4', L / 2 - .03, z, .45, .05, .24, .14); b.box('lamp', '#ff5548', -L / 2 - .02, z, .45, .05, .24, .12); });
  return b.mesh();
}
function buildPad(c, price, li) {
  const b = new Builder(), r = rng(li * 91 + 13);
  if (!c) {
    b.box('grass', '#9cc97f', -1.2, -1.2, 0, 10.4, 10.4, .1, .04); b.box('grass', '#c7a679', 1.4, 1.6, .1, 4.6, 4, .03);
    for (let k = 0; k < 6; k++) { b.box('clay', '#d9b789', -1 + k * 2, -1.1, .1, .12, .12, .9); b.box('clay', '#d9b789', -1.1, -1 + k * 2, .1, .12, .12, .9); } b.box('clay', '#e9cda4', -1, -1.08, .6, 10, .07, .14); b.box('clay', '#e9cda4', -1.08, -1, .6, .07, 10, .14);
    tree(b, .6, .8, .1, 1, r); tree(b, 7.6, .4, .1, .8, r); for (let k = 0; k < 9; k++) b.sph('leaf', k % 2 ? '#7dbb6f' : '#5f9f5b', r() * 8, 6 + r() * 2.4, .2, .16 + r() * .2);
    b.cyl('clay', '#8a5f3f', 3, 7.2, .1, .08, 2.3); b.cyl('clay', '#8a5f3f', 5.4, 7.2, .1, .08, 2.3); b.box('clay', '#ff5c86', 2.5, 7.15, 1.25, 3.4, .16, 1.35, .05); b.box('clay', '#ffffff', 2.85, 7.3, 1.95, 2.7, .03, .22); b.box('clay', '#ffffff', 3.35, 7.3, 1.55, 1.7, .03, .18);
  } else {
    b.box('pave', '#ddd2c2', -1.2, -1.2, 0, 10.4, 10.4, .1, .04);
    b.box('clay', '#f7f4ee', 8.45, .4, .1, .6, 5.6, .42, .05); b.box('leaf', '#5fa565', 8.5, .5, .45, .5, 5.4, .4, .12);
    if (c.style === 'garage') { b.box('asphalt', '#8c9097', .8, 8.1, .1, 5, 1.2, .02); [[6.6, 8.5, '#3f8f6b'], [7.4, 8.5, '#4a78f0']].forEach(p => { b.box('clay', p[2], p[0], p[1], .1, .6, .55, .85, .06); b.box('clay', '#2c3240', p[0] - .04, p[1] - .04, .95, .68, .63, .1, .04); }); }
    else [[.2, 8.5], [7.6, 8.5]].forEach(p => { b.box('clay', '#ffffff', p[0] - .4, p[1] - .35, .1, .8, .7, .55, .06); b.sph('leaf', '#5fa565', p[0], p[1], .95, .45); });
  }
  return b.mesh();
}
function buildWorld(n) {
  const ch = {}, at = x => { const k = Math.floor(x / 25); return ch[k] || (ch[k] = new Builder()); }, r = rng(4242), X0 = -60, X1 = n * GAP + 60, W = X1 - X0; let b = new Builder(); const base = b;
  b.box('pave', '#c9c2b6', X0, -62, -.6, W, 71.6, .6); b.box('clay', '#f2efe9', X0, 9.6, -.5, W, .35, .54); b.box('asphalt', '#6c727d', X0, 9.95, -.6, W, 7.1, .5); b.box('clay', '#f2efe9', X0, 17.05, -.5, W, .35, .54); b.box('pave', '#c9c2b6', X0, 17.4, -.6, W, 3, .6); b.box('grass', '#93c47d', X0, 20.4, -.6, W, 40, .64);
  for (let x = X0; x < X1; x += 3) b.box('clay', '#ffffff', x, 13.42, -.1, 1.6, .16, .012);
  b.box('clay', '#ffd56b', X0, 10.3, -.1, W, .1, .012); b.box('clay', '#ffd56b', X0, 16.6, -.1, W, .1, .012);
  const lampSpots = [];
  for (let i = -3; i < n + 3; i++) {
    const g = i * GAP + 14.5; b = at(g); for (let j = 0; j < 7; j++) b.box('clay', '#ffffff', g - 1.1, 10.45 + j * .95, -.1, 2.2, .52, .016);
    [[g - .4, 5.6], [g + .3, .6]].forEach(p => { b.box('clay', '#6b5a4c', p[0] - .6, p[1] - .6, 0, 1.2, 1.2, .06); tree(b, p[0], p[1], 0, .95 + r() * .3, r); });
    [[g, 9.1, 1], [g - 8, 18, -1]].forEach(p => { b.cyl('metal', '#39414f', p[0], p[1], 0, .09, 4.2, .06); b.box('metal', '#39414f', p[0] - .05, p[2] > 0 ? p[1] : p[1] - 1.3, 4.15, .1, 1.3, .08); b.box('lamp', '#ffe9bd', p[0] - .16, p[2] > 0 ? p[1] + .85 : p[1] - 1.35, 4.05, .32, .5, .1); lampSpots.push([p[0], p[1] + p[2] * 1.1]); });
    b.box('clay', '#b98a5b', g - 6.5, 18.6, .42, 2.4, .7, .1, .03); b.box('clay', '#b98a5b', g - 6.5, 19.25, .55, 2.4, .1, .55, .03); b.box('metal', '#39414f', g - 6.3, 18.7, 0, .1, .6, .42); b.box('metal', '#39414f', g - 4.4, 18.7, 0, .1, .6, .42);
    b.cyl('clay', '#e8505b', g + 1.2, 9.2, 0, .17, .6); b.sph('clay', '#e8505b', g + 1.2, 9.2, .62, .17);
    for (let k = 0; k < 4; k++) tree(b, g - 10 + k * 4.4 + r() * 2, 23 + r() * 9, 0, .9 + r() * .5, r);
  }
  /* quieter city blocks behind the street and at both ends */
  const TONE = ['#ead8bf', '#b9cbd8', '#e0ac8c', '#cdbfae', '#f0dfc6', '#a9bfd1', '#d99a7e'];
  const block = (x, z, w, d, fl) => { b = at(x); const c = TONE[Math.floor(r() * 7)], h = fl * 2.7 + .8; b.box('clay', c, x, z, 0, w, d, h, .06); b.box('clay', '#ffffff', x - .15, z - .15, h, w + .3, d + .3, .35, .05); b.box('clay', '#dfe4e8', x + w * .55, z + d * .2, h + .35, w * .25, d * .3, 1, .06); if (r() < .5) { b.box('leaf', '#6bb06b', x + .7, z + d * .55, h + .3, w * .4, d * .3, .4, .1); }
    for (let f = 0; f < fl; f++) { const y = .9 + f * 2.7; for (let k = .8; k < w - 1.2; k += 1.9) b.box(r() < .55 ? 'win' : 'dim', '#86aecb', x + k, z + d - .02, y, 1.15, .06, 1.45); for (let k = .8; k < d - 1.2; k += 1.9) b.box(r() < .55 ? 'win' : 'dim', '#86aecb', x + w - .02, z + k, y, .06, 1.15, 1.45); } };
  for (let x = X0 + 4; x < X1 - 8; x += 12.5) { block(x + r() * 1.5, -17 + r(), 9 + r() * 1.5, 8, 2 + Math.floor(r() * 2)); block(x + 5 + r() * 2, -34, 9, 9, 3 + Math.floor(r() * 3)); block(x + r() * 2, -52, 9, 10, 4 + Math.floor(r() * 5)); }
  for (let k = 0, x; k < 26; k++) tree(at(x = X0 + r() * W), x, -5.5 - r() * 1.4, 0, .9 + r() * .4, r);
  for (let k = 0; k < 3; k++) { block(-17 - k * 15, -2, 10, 9.5, 3 + k); block(n * GAP + 3 + k * 15, -2, 10, 9.5, 3 + k); }
  const g = new T.Group(); g.add(base.mesh()); for (const k in ch) g.add(ch[k].mesh()); g.userData.lamps = lampSpots; return g;
}

/* ---------- runtime ---------- */
const st = { lots: [], view: null, az: 0, azT: 0, zoom: 1, cam: null, mode: 'auto', night: 0, born: performance.now() };
let ren, scene, cam, sun, hemi, box, layer, env, raf = 0, people, cars = [], walkers = [], pools, clouds, fanGeo, steam = [], ring, onPick, clock = 0, last = 0, slow = 0, frames = 0, qual = 0, slow0 = 0, tickN = 0;
const PMAX = 1500;
function makePeople() {
  const body = new T.CapsuleGeometry(.2, .3, 3, 10); body.scale(1, 1, .8);
  const leg = new T.CapsuleGeometry(.085, .28, 2, 6), head = new T.SphereGeometry(.25, 14, 12);
  const hair = new T.SphereGeometry(.275, 14, 10, 0, Math.PI * 2, 0, Math.PI * .56); hair.rotateX(-.5);
  const m = () => glowing(new T.MeshStandardMaterial({ roughness: .75 }), 'inn');
  const mk = (g, n) => { const im = new T.InstancedMesh(g, m(), n); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.count = 0; scene.add(im); im.setColorAt(0, COL.set('#fff')); return im; };
  people = { body: mk(body, PMAX), head: mk(head, PMAX), hair: mk(hair, PMAX), leg: mk(leg, PMAX * 2), dirty: true, list: [] };
}
function put(im, i, x, y, z, ry, s) { const a = im.instanceMatrix.array, o = i * 16, c = Math.cos(ry) * s, n = Math.sin(ry) * s; a[o] = c; a[o + 1] = 0; a[o + 2] = -n; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = s; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = n; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1; }
function listPeople() {
  const l = []; st.lots.forEach((L, li) => L.floors.forEach((f, fi) => f.ppl.forEach((p, k) => l.push(Object.assign(p, { f, L, ox: li * GAP, id: li * 97 + fi * 31 + k * 7 })))));
  walkers.forEach(w => l.push(w)); people.list = l.slice(0, PMAX);
  people.list.forEach((p, i) => { people.body.setColorAt(i, COL.set(PAL[p.id % 8])); people.head.setColorAt(i, COL.set(SKIN[p.id * 3 % 4])); people.hair.setColorAt(i, COL.set(HAIR[p.id * 5 % 6])); COL.set(p.id % 2 ? '#39435c' : '#6a5a55'); people.leg.setColorAt(i * 2, COL); people.leg.setColorAt(i * 2 + 1, COL); });
  ['body', 'head', 'hair', 'leg'].forEach(k => { people[k].count = people.list.length * (k === 'leg' ? 2 : 1); people[k].instanceColor.needsUpdate = true; }); people.dirty = false;
}
function movePeople(t, now) {
  if (people.dirty) listPeople();
  people.list.forEach((p, i) => {
    let x = p.x, z = p.z, y = 0, ry = p.ry || 0, step = 0;
    if (p.road) { const L = p.len; x = p.x0 + ((t * p.v + p.off) % L + L) % L; ry = p.v > 0 ? Math.PI / 2 : -Math.PI / 2; step = 1; }
    else { y = p.f.g.position.y; if (p.walk) { const u = (t * .16 + p.id * .13) % 1, a = u < .35 ? u / .35 : u < .5 ? 1 : u < .85 ? 1 - (u - .5) / .35 : 0, d = p.id % 2 ? 1 : -1; x = clamp(x + a * 1.1 * d, .6, 7.4); if (u < .35) { ry = d * Math.PI / 2; step = 1; } else if (u > .5 && u < .85) { ry = -d * Math.PI / 2; step = 1; } } else if (!p.sit) ry += Math.sin(t * .6 + p.id) * .35; x += p.ox; }
    let s = 1; if (p.born) { const a = clamp((now - p.born) / 450, 0, 1); s = a >= 1 ? 1 : Math.max(.01, 1 + 2.7 * Math.pow(a - 1, 3) + 1.7 * Math.pow(a - 1, 2)); }
    if (p.L && p.L.pop !== 1) y *= p.L.pop;
    const bob = RM.matches ? 0 : step ? Math.abs(Math.sin(t * 7 + p.id)) * .06 : Math.sin(t * 2 + p.id) * .012, by = y + (p.sit ? .28 : .3) * s, c = Math.cos(ry), n = Math.sin(ry);
    put(people.body, i, x, by + (.42 + bob) * s, z, ry, s); put(people.head, i, x, by + (.98 + bob) * s, z, ry + (p.sit ? Math.sin(t + p.id) * .2 : 0), s); put(people.hair, i, x, by + (1.02 + bob) * s, z, ry, s);
    const sw = step ? Math.sin(t * 7 + p.id) * .13 : p.sit ? .2 : 0;
    [-1, 1].forEach((q, k) => { const f = p.sit ? .2 : sw * q; put(people.leg, i * 2 + k, x + c * .1 * q + n * f, y + (p.sit ? .3 : .22) * s, z - n * .1 * q + c * f, ry, s); });
  });
  ['body', 'head', 'hair', 'leg'].forEach(k => { people[k].instanceMatrix.needsUpdate = true; });
}
const gapOf = n => n <= 3 ? 2.5 : Math.max(.75, 7.5 / n);
function floorY(L, i, sel, fl) { return i * FH + .42 + (sel ? i * gapOf(L.floors.length) + (i > fl ? 1.6 : 0) : 0); }
function setLot(L, li, d) {
  const c = d.c, key = c ? [c.id, c.style, c.broke].join() : 'empty', now = performance.now(), first = !L.key;
  if (L.key !== key || L.stage !== (c && c.stage)) {
    const grown = !first; L.key = key; L.stage = c && c.stage; drop(L.pad); L.pad = buildPad(c, d.price, li); L.g.add(L.pad); drop(L.roof); L.roof = null; L.fans.forEach(f => f.parent && f.parent.remove(f)); L.fans = [];
    L.floors.forEach(f => drop(f.g)); L.floors = []; people.dirty = true;
    if (c) { L.roof = buildRoof(c); L.g.add(L.roof); (L.roof.userData.fans || []).forEach(p => { const m = new T.Mesh(fanGeo, MAT.metalFan); m.userData.shared = 1; m.position.set(p[0], 1.54, p[1]); L.roof.add(m); L.fans.push(m); }); L.roof.position.y = floorY(L, c.floors.length, false, 0); }
    L.pop = grown && c && !RM.matches ? 0 : 1; L.popT = now;
  }
  if (!c) return;
  while (L.floors.length > c.floors.length) { drop(L.floors.pop().g); people.dirty = true; }
  c.floors.forEach((f, i) => {
    const old = L.floors[i], k = [f.t, f.st, f.eq, c.cap, c.tint].join(); if (old && old.k === k) return;
    const nu = buildFloor(c, f, i); nu.k = k; nu.st = f.st; nu.eq = f.eq; nu.t = f.t; nu.up = old ? old.up : 1; nu.flash = old && (old.eq < f.eq || old.t !== f.t) ? now : 0;
    nu.g.position.y = old ? old.g.position.y : floorY(L, i, false, 0) + (first || L.pop < 1 || RM.matches ? 0 : 9);
    if (!RM.matches && !first) nu.ppl.forEach((p, q) => { if (q >= (old ? old.st : 0)) p.born = now + (q - (old ? old.st : 0)) * 70; else if (old && old.ppl[q]) p.born = old.ppl[q].born; });
    if (old) drop(old.g); L.g.add(nu.g); L.floors[i] = nu; people.dirty = true;
  });
}
function basis(az) { const el = .56, a = Math.PI / 4 + az; return { f: new T.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)), r: new T.Vector3(Math.cos(a), 0, -Math.sin(a)), u: new T.Vector3(-Math.sin(a) * Math.sin(el), Math.cos(el), -Math.cos(a) * Math.sin(el)) }; }
function frame() {
  const L = st.lots[st.view.sel], n = L.floors.length, H = n ? floorY(L, n, true, st.view.fl) + (L.stage >= 2 ? 4.6 : 2.6) : 5, b = basis(st.az), ox = st.view.sel * GAP, w = box.clientWidth, h = box.clientHeight, asp = w / Math.max(1, h);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const x of [-1.6, 9.6]) for (const z of [-1.2, 11.5]) for (const y of [0, H]) { if (z > 9.5 && y) continue; V.set(ox + x, y, z); const a = V.dot(b.r), c = V.dot(b.u); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, c); y1 = Math.max(y1, c); }
  const top = 62 / h, bot = 58 / h, half = Math.max((y1 - y0) / (2 * (1 - top - bot)), (x1 - x0) / 2 / asp * 1.12) / st.zoom;
  return [(x0 + x1) / 2, (y0 + y1) / 2 + half * (top - bot), half];
}
const DAY = { bg: new T.Color('#8fbfe0'), sun: new T.Color('#fff1da'), sky: new T.Color('#dcecff'), gr: new T.Color('#c9b39a') }, EVE = { bg: new T.Color('#1d2a4a'), sun: new T.Color('#8fa8ff'), sky: new T.Color('#4a5f9e'), gr: new T.Color('#3a3040') }, DUSK = new T.Color('#f0a987');
function light(n) {
  const du = Math.max(0, 1 - Math.abs(n - .45) / .45); scene.background.copy(DAY.bg).lerp(EVE.bg, n).lerp(DUSK, du * .45); scene.fog.color.copy(scene.background);
  sun.color.copy(DAY.sun).lerp(EVE.sun, n).lerp(DUSK, du * .6); sun.intensity = mix(2.75, .5, n); hemi.color.copy(DAY.sky).lerp(EVE.sky, n); hemi.groundColor.copy(DAY.gr).lerp(EVE.gr, n); hemi.intensity = mix(.42, .5, n);
  U.inn.value = mix(.13, .62, n); U.win.value = n; const e = mix(.3, .13, n); for (const k in MAT) if ('envMapIntensity' in MAT[k]) MAT[k].envMapIntensity = k === 'glass' ? mix(.4, .3, n) : ['win', 'dim', 'car', 'metal'].includes(k) ? e * 1.7 : e;
  ['body', 'head', 'hair', 'leg'].forEach(k => { people[k].material.envMapIntensity = e; });
  MAT.lamp.color.setScalar(mix(.92, 1.25, n)); pools.material.opacity = n * .34; box.style.setProperty('--night', n.toFixed(2));
}
const HUGE = 90;
/* 0 full, 1 lighter shadows, 2-3 lower resolution, -1 full and locked: lowering did not help, so the browser itself limits the frame rate */
function quality(q) {
  qual = q; const small = Math.min(innerWidth, innerHeight) < 600, size = q > 0 || small ? 1536 : 3072, full = Math.min(2, devicePixelRatio || 1);
  if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.setScalar(size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  ren.setPixelRatio(q === 2 ? Math.min(1.25, full) : q === 3 ? 1 : full); ren.setSize(box.clientWidth, box.clientHeight, false);
}
function loop(now) {
  raf = requestAnimationFrame(loop); if (!st.view || !box.clientWidth) return;
  const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; if (!RM.matches) clock += dt; const t = clock, k = RM.matches ? 1 : 1 - Math.pow(.002, dt);
  /* drop resolution if the device cannot keep up */
  if (raw < .5 && qual >= 0) { slow = frames ? slow * .95 + raw * .05 : raw; if (++frames > 70) { frames = 0; if (qual && slow > slow0 * .85) quality(-1); else if (slow > .036 && qual < 3) { slow0 = slow; quality(qual + 1); } } }
  const cyc = (t % 150) / 150, auto = cyc < .55 ? 0 : cyc < .67 ? (cyc - .55) / .12 : cyc < .9 ? 1 : 1 - (cyc - .9) / .1, want = st.mode === 'day' ? 0 : st.mode === 'night' ? 1 : RM.matches ? 0 : auto;
  st.night += (want - st.night) * (RM.matches ? 1 : Math.min(1, dt * 2)); light(st.night);
  st.lots.forEach((L, li) => {
    const sel = li === st.view.sel, n = L.floors.length;
    if (L.pop !== 1) { const a = clamp((now - L.popT) / 900, 0, 1); L.pop = a >= 1 ? 1 : Math.max(.02, 1 + 2.7 * Math.pow(a - 1, 3) + 1.7 * Math.pow(a - 1, 2)); } L.g.scale.y = L.pop;
    L.floors.forEach((f, i) => { const y = floorY(L, i, sel, st.view.fl); f.g.position.y += (y - f.g.position.y) * k; const u = sel ? 0 : 1; f.up += (u - f.up) * k; const g = f.g.userData.up; g.visible = f.up > .02; g.scale.y = Math.max(.02, f.up); });
    if (L.roof) { const y = floorY(L, n, sel, -1) - .34 + (sel ? 1.4 : 0); L.roof.position.y += (y - L.roof.position.y) * k; L.fans.forEach(f => { f.rotation.y = t * 5; }); }
  });
  const L = st.lots[st.view.sel], F = L.floors[st.view.fl]; ring.visible = !!(F && st.view.own); if (ring.visible) { ring.position.set(st.view.sel * GAP, F.g.position.y - .2, 0); const fl = F.flash ? clamp(1 - (now - F.flash) / 900, 0, 1) : 0; ring.userData.flash.material.opacity = fl * .75; ring.userData.flash.visible = fl > 0; }
  const X0 = -50, LEN = st.lots.length * GAP + 100; cars.forEach(c => { c.g.position.x = X0 + (((t * c.v + c.off) % LEN) + LEN) % LEN; });
  clouds.forEach((c, i) => { c.position.x = X0 + ((t * (.5 + i * .12) + i * 47) % LEN); });
  movePeople(t, now);
  const sl = L.roof && L.roof.userData.steam; steam.forEach((s, i) => { s.visible = !!sl; if (sl) { const u = (t * .4 + i / 5) % 1; s.position.set(st.view.sel * GAP + sl[0] + Math.sin(u * 5 + i) * .15, L.roof.position.y + 2 + u * 2, sl[2]); s.scale.setScalar(.15 + u * .35); s.material.opacity = (1 - u) * .55; } });
  st.az += (st.azT - st.az) * k; const f = frame(); st.cam = st.cam ? st.cam.map((v, i) => v + (f[i] - v) * (RM.matches ? 1 : 1 - Math.pow(.02, dt))) : f;
  const b = basis(st.az), c = st.cam, asp = box.clientWidth / box.clientHeight;
  cam.position.set(0, 0, 0).addScaledVector(b.r, c[0]).addScaledVector(b.u, c[1]); const foc = cam.position.clone();
  const along = (6 - foc.z) / b.f.z; foc.addScaledVector(b.f, along); cam.position.copy(foc).addScaledVector(b.f, HUGE); cam.up.copy(b.u); cam.lookAt(foc);
  cam.left = -c[2] * asp; cam.right = c[2] * asp; cam.top = c[2]; cam.bottom = -c[2]; cam.updateProjectionMatrix();
  scene.fog.near = HUGE + 16; scene.fog.far = HUGE + 105;
  const cx = st.view.sel * GAP + 4; sun.target.position.set(cx, 4, 4); sun.position.set(cx + 24, 50, 40);
  if (!RM.matches && c && Math.abs(c[2] - st.shadowH) > 3 || !st.shadowH) { st.shadowH = c[2]; const s = clamp(c[2] * Math.max(1, asp) * 1.15, 18, 60), sc = sun.shadow.camera; sc.left = sc.bottom = -s; sc.right = sc.top = s; sc.updateProjectionMatrix(); }
  ren.shadowMap.needsUpdate = ++tickN % (qual > 0 ? 3 : 1) === 0 || tickN < 3; ren.render(scene, cam); labels();
}
function project(x, y, z) { V.set(x, y, z).project(cam); return [(V.x + 1) / 2 * box.clientWidth, (1 - V.y) / 2 * box.clientHeight]; }
function labels() {
  st.lots.forEach((L, li) => { const sel = li === st.view.sel, y = L.roof ? L.roof.position.y + (L.stage >= 2 ? 4.3 : 2.2) : 3.6, p = project(li * GAP + 4, y, L.roof ? 4 : 7), w = L.el.offsetWidth / 2, off = p[0] < -w || p[0] > box.clientWidth + w || p[1] < -20 || p[1] > box.clientHeight + 40; L.el.style.visibility = off ? 'hidden' : 'visible'; const px = sel ? clamp(p[0], w + 6, Math.max(w + 6, box.clientWidth - w - 6)) : p[0]; L.el.style.transform = `translate(${(px - w).toFixed(1)}px,${(Math.max(6, p[1] - L.el.offsetHeight)).toFixed(1)}px)`; });
}
function init(el, lab, pick) {
  box = el; layer = lab; onPick = pick;
  try { ren = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
  ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); ren.shadowMap.enabled = true; ren.shadowMap.autoUpdate = false; ren.shadowMap.type = T.PCFSoftShadowMap; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = .98;
  ren.domElement.className = 'gl'; box.prepend(ren.domElement);
  scene = new T.Scene(); scene.background = new T.Color('#a9cbe2'); scene.fog = new T.Fog('#a9cbe2', 80, 160); cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 260);
  makeMaterials(); MAT.metalFan = new T.MeshStandardMaterial({ color: '#dfe5ec', roughness: .4, metalness: .4 });
  /* a tiny studio with soft boxes gives glass and metal something to reflect */
  const rs = new T.Scene(); rs.background = new T.Color('#b9d2e6'); const em = (c, i, x, y, z, w, h, d) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); rs.add(m); }; em('#ffffff', 5, 0, 9, 0, 9, .2, 9); em('#ffe6c4', 5, 9, 4, 6, .2, 6, 5); em('#cfe4ff', 3, -6, 4, 9, 6, 5, .2); em('#a99c8c', 1, 0, -6, 0, 30, .2, 30);
  const pm = new T.PMREMGenerator(ren); env = pm.fromScene(rs, .03).texture; scene.environment = env; pm.dispose();
  sun = new T.DirectionalLight('#fff', 2.6); sun.castShadow = true; const small = Math.min(innerWidth, innerHeight) < 600; sun.shadow.mapSize.setScalar(small ? 1536 : 3072); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.shadow.radius = 3; sun.shadow.camera.near = 1; sun.shadow.camera.far = 170; scene.add(sun, sun.target);
  hemi = new T.HemisphereLight('#fff', '#ccc', 1); scene.add(hemi); makePeople();
  const fb = []; for (let i = 0; i < 4; i++) { const g = new T.BoxGeometry(.92, .03, .16).toNonIndexed(); g.translate(0, 0, 0); g.rotateY(i * Math.PI / 4); fb.push(g); } fanGeo = new T.BufferGeometry(); ['position', 'normal'].forEach(a => { const all = []; fb.forEach(g => all.push(...g.attributes[a].array)); fanGeo.setAttribute(a, new T.Float32BufferAttribute(all, 3)); });
  ring = new T.Group(); const pink = new T.MeshBasicMaterial({ color: '#ff4f7b', toneMapped: false }); [[4, 8.16, 8.4, .12], [4, -.16, 8.4, .12], [8.16, 4, .12, 8.4], [-.16, 4, .12, 8.4]].forEach(p => { const m = new T.Mesh(new T.BoxGeometry(p[2], .16, p[3]), pink); m.position.set(p[0], 0, p[1]); ring.add(m); });
  const fm = new T.Mesh(new T.BoxGeometry(8, 2.6, 8), new T.MeshBasicMaterial({ color: '#fff2c4', transparent: true, opacity: 0, depthWrite: false })); fm.position.set(4, 1.6, 4); ring.add(fm); ring.userData.flash = fm; scene.add(ring);
  for (let i = 0; i < 5; i++) { const s = new T.Mesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false })); scene.add(s); steam.push(s); }
  /* drag turns the street, wheel zooms, a tap picks */
  let pd = null; const c = ren.domElement;
  c.addEventListener('pointerdown', e => { pd = { x: e.clientX, y: e.clientY, a: st.azT, m: 0 }; });
  addEventListener('pointermove', e => { if (!pd) return; const dx = e.clientX - pd.x; if (Math.abs(dx) > 6) pd.m = 1; if (pd.m) st.azT = clamp(pd.a - dx * .005, -.62, .62); });
  addEventListener('pointercancel', () => { pd = null; });
  addEventListener('pointerup', e => { const p = pd; pd = null; if (!p || p.m || Math.abs(e.clientY - p.y) > 8) return; const h = hit(e); if (h) onPick(h[0], h[1]); });
  c.addEventListener('mousemove', e => { if (!pd) c.style.cursor = hit(e) ? 'pointer' : 'grab'; });
  c.addEventListener('wheel', e => { e.preventDefault(); st.zoom = clamp(st.zoom * Math.exp(-e.deltaY * .001), .45, 3); }, { passive: false });
  new ResizeObserver(() => { ren.setSize(box.clientWidth, box.clientHeight, false); }).observe(box); ren.setSize(box.clientWidth, box.clientHeight, false);
  return true;
}
const ray = new T.Raycaster(), P2 = new T.Vector2(), B3 = new T.Box3();
function hit(e) {
  const r = ren.domElement.getBoundingClientRect(); P2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(P2, cam); let best = null, bd = 1e9;
  const test = (lo, hi, v) => { B3.min.set(...lo); B3.max.set(...hi); if (ray.ray.intersectBox(B3, V)) { const d = V.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = v; } } };
  st.lots.forEach((L, li) => { const x = li * GAP; test([x - 1.2, 0, -1.2], [x + 9.2, .15, 9.2], [li, -1]); L.floors.forEach((f, i) => test([x, f.g.position.y - .3, 0], [x + 8, f.g.position.y + (li === st.view.sel ? 1.1 : 2.9), 8], [li, i])); if (L.roof) test([x, L.roof.position.y, 0], [x + 8, L.roof.position.y + .8, 8], [li, -1]); }); return best;
}
function sync(v) {
  if (!st.lots.length) {
    const n = v.lots.length, w = buildWorld(n); scene.add(w);
    const sp = w.userData.lamps, cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), rg = g.createRadialGradient(64, 64, 2, 64, 64, 64); rg.addColorStop(0, 'rgba(255,176,84,1)'); rg.addColorStop(.4, 'rgba(255,150,60,.4)'); rg.addColorStop(1, 'rgba(255,130,40,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    const pg = new T.PlaneGeometry(9, 9); pg.rotateX(-Math.PI / 2); pools = new T.InstancedMesh(pg, new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false, blending: T.AdditiveBlending }), sp.length); sp.forEach((p, i) => pools.setMatrixAt(i, M4.makeTranslation(p[0], .06, p[1]))); pools.frustumCulled = false; scene.add(pools);
    const LEN = n * GAP + 100; [['#ffd04f', 0], ['#ffffff', 1], ['#ff6d92', 0], ['#4a78f0', 0], ['#3bb3a0', 0], ['#f2f3f5', 0], ['#e4633f', 0], ['#8fb7d8', 1]].forEach((c, i) => { const m = carMesh(c[0], c[1]), d = i % 2 ? -1 : 1; if (d < 0) m.rotation.y = Math.PI; m.position.set(0, -.1, d > 0 ? 15.1 : 11.8); scene.add(m); cars.push({ g: m, v: d * (3.6 + (i % 2) * .5), off: i * LEN / 8 }); });
    for (let i = 0; i < 16; i++) walkers.push({ road: 1, x: 0, x0: -50, len: LEN, z: i % 3 === 2 ? 18.2 : 9.15 - (i % 2) * .5, v: (i % 2 ? 1 : -1) * (.8 + (i % 4) * .12), off: i * LEN / 16, id: i * 13 + 5, L: null });
    clouds = [0, 1, 2, 3].map(i => { const b = new Builder(); [[0, 0, 2.2], [2.2, .3, 1.7], [-2.1, .2, 1.6], [.9, 1.1, 1.7], [3.7, 0, 1]].forEach(p => b.sph('clay', '#ffffff', p[0], 0, p[1], p[2], .75)); const m = b.mesh(); m.children.forEach(o => { o.castShadow = o.receiveShadow = false; }); m.position.set(0, 24 + i * 3, -26 - i * 7); scene.add(m); return m; });
    v.lots.forEach((d, li) => { const g = new T.Group(); g.position.x = li * GAP; scene.add(g); const el = document.createElement('button'); el.className = 'lab'; el.dataset.a = 'lot'; el.dataset.i = li; el.tabIndex = -1; layer.appendChild(el); st.lots.push({ g, el, floors: [], fans: [], pop: 1, roof: null }); });
    st.view = v; v.lots.forEach((d, li) => setLot(st.lots[li], li, d)); last = performance.now(); raf = requestAnimationFrame(loop);
  }
  if (st.view.sel !== v.sel) st.zoom = 1; st.view = v;
  v.lots.forEach((d, li) => { const L = st.lots[li]; setLot(L, li, d); const k = d.label + '|' + d.sub + '|' + d.cls + (li === v.sel); if (L.lk !== k) { L.lk = k; L.el.className = 'lab ' + d.cls + (li === v.sel ? ' sel' : ''); L.el.textContent = ''; const b = document.createElement('b'); b.textContent = d.label; L.el.append(b); if (d.sub) { const s = document.createElement('span'); s.textContent = d.sub; L.el.append(s); } } });
}
function pop(text, bad) { if (!st.view || RM.matches) return; const L = st.lots[st.view.sel], f = L.floors[Math.floor(Math.random() * L.floors.length)]; if (!f) return; const p = project(st.view.sel * GAP + 1 + Math.random() * 3, f.g.position.y + 1.4, 8.6), e = document.createElement('div'); e.className = 'pop' + (bad ? ' bad' : ''); e.textContent = text; e.style.left = p[0] + 'px'; e.style.top = p[1] + 'px'; layer.appendChild(e); setTimeout(() => e.remove(), 1500); }
window.City = { init, sync, pop, setTime: m => { st.mode = m; }, reset: () => { st.lots.forEach(L => { L.key = ''; }); }, stats: () => ({ calls: ren.info.render.calls, tris: ren.info.render.triangles, ms: Math.round(slow * 1000), pr: ren.getPixelRatio(), qual }) };
})();
