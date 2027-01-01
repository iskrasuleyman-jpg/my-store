// Модели зданий. Builder складывает детали по материалам и склеивает их в несколько сеток.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEFS, rand } from './materials.js';

const UP = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), p = new THREE.Vector3();
function projectUV(g, rep) { // развёртка по направлению грани, чтобы кладка была одного масштаба
  const P = g.attributes.position, Nn = g.attributes.normal, uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) {
    n.fromBufferAttribute(Nn, i); p.fromBufferAttribute(P, i);
    if (Math.abs(n.y) > .98) { uv[i * 2] = p.x * rep; uv[i * 2 + 1] = p.z * rep; }
    else { u.crossVectors(UP, n).normalize(); v.crossVectors(n, u); uv[i * 2] = p.dot(u) * rep; uv[i * 2 + 1] = p.dot(v) * rep; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
const archPath = (o, S, first) => { // контур проёма слева направо
  const x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, y = o.y || 0; S[first ? 'moveTo' : 'lineTo'](x0, y);
  if (o.kind === 'round') { const s = y + o.h - o.w / 2; S.lineTo(x0, s); S.absarc(o.x, s, o.w / 2, Math.PI, 0, true); }
  else if (o.kind === 'flat') { S.lineTo(x0, y + o.h); S.lineTo(x1, y + o.h); }
  else { const s = y + o.h - o.w * .72; S.lineTo(x0, s); S.bezierCurveTo(x0, s + o.w * .42, o.x - o.w * .2, y + o.h - o.w * .1, o.x, y + o.h); S.bezierCurveTo(o.x + o.w * .2, y + o.h - o.w * .1, x1, s + o.w * .42, x1, s); }
  S.lineTo(x1, y);
};
const spline = (pts, k = 34) => new THREE.SplineCurve(pts.map(a => new THREE.Vector2(...a))).getPoints(k);
const PROFILE = {
  onion: spline([[.86, 0], [.98, .14], [1.05, .34], [1.05, .55], [.94, .82], [.72, 1.08], [.45, 1.32], [.2, 1.53], [.06, 1.7], [0, 1.84]]),
  round: Array.from({ length: 26 }, (_, i) => new THREE.Vector2(Math.cos(i / 25 * Math.PI / 2), Math.sin(i / 25 * Math.PI / 2) * .92)),
  low: Array.from({ length: 26 }, (_, i) => new THREE.Vector2(Math.cos(i / 25 * Math.PI / 2), Math.sin(i / 25 * Math.PI / 2) * .62)),
};

export class Builder {
  constructor() { this.parts = {}; this.m = new THREE.Matrix4(); this.stack = []; this.height = 0; }
  at(x, y, z, ry, fn, s = 1) { this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(s, s, s))); fn(); this.m = this.stack.pop(); return this; }
  add(mat, g, x = 0, y = 0, z = 0, ry = 0, keepUV = false, rx = 0) {
    if (g.index) g = g.toNonIndexed(); if (!keepUV && DEFS[mat].rep) projectUV(g, DEFS[mat].rep);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ'));
    g.applyMatrix4(this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1))));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.computeBoundingBox(); this.height = Math.max(this.height, g.boundingBox.max.y); (this.parts[mat] ||= []).push(g); return this;
  }
  box(m, w, h, d, x = 0, y = 0, z = 0, ry = 0) { return this.add(m, new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, ry); }
  cyl(m, r1, r2, h, x = 0, y = 0, z = 0, seg = 28) { // r1 сверху, r2 снизу
    const g = new THREE.CylinderGeometry(r1, r2, h, seg, 1), a = g.attributes.uv, rep = DEFS[m].rep || 1, round = Math.max(1, Math.round(6.283 * r2 * rep));
    const side = (seg + 1) * 2; for (let i = 0; i < a.count; i++) i < side ? a.setXY(i, a.getX(i) * round, a.getY(i) * h * rep) : a.setXY(i, a.getX(i) * r1 * 2 * rep, a.getY(i) * r1 * 2 * rep);
    let q = g; if (seg <= 8) { q = g.toNonIndexed(); q.computeVertexNormals(); } return this.add(m, q, x, y + h / 2, z, seg === 4 ? Math.PI / 4 : seg === 8 ? Math.PI / 8 : 0, true);
  }
  lathe(m, pts, x, y, z, { r = 1, ribs = 0, amp = .045, seg = 56, ur = 0 } = {}) {
    const g = new THREE.LatheGeometry(pts, seg, Math.PI), P = g.attributes.position, a = g.attributes.uv, rep = DEFS[m].rep || 1, top = pts[pts.length - 1].y;
    for (let i = 0; i < P.count; i++) { const X = P.getX(i), Z = P.getZ(i), th = Math.atan2(X, Z), k = ribs ? 1 - amp + amp * 1.6 * Math.abs(Math.cos(th * ribs / 2)) : 1; P.setXYZ(i, X * k * r, P.getY(i) * r, Z * k * r); a.setXY(i, a.getX(i) * (ur || Math.max(2, Math.round(6.28 * r * rep * .5))), a.getY(i) * Math.max(1, Math.round(top * r * rep * .7))); }
    g.computeVertexNormals(); // шов
    const Nn = g.attributes.normal, row = pts.length; for (let j = 0; j < row; j++) { const b = seg * row + j; n.fromBufferAttribute(Nn, j).add(u.fromBufferAttribute(Nn, b)).normalize(); Nn.setXYZ(j, n.x, n.y, n.z); Nn.setXYZ(b, n.x, n.y, n.z); }
    return this.add(m, g, x, y, z, 0, true);
  }
  dome(m, kind, r, x, y, z, ribs = 0) { this.lathe(m, PROFILE[kind], x, y, z, { r, ribs }); return this.finial(x, y + r * (kind === 'onion' ? 1.8 : kind === 'low' ? .6 : .9), z, r * .32 + .12, kind !== 'onion' && m !== 'plaster2'); }
  finial(x, y, z, s, plain) { this.cyl('gold', .06 * s, .16 * s, 1.5 * s, x, y, z, 8); for (const [a, b] of [[.5, .3], [.95, .2], [1.35, .11]]) this.add('gold', new THREE.SphereGeometry(b * s, 14, 10), x, y + a * s, z); return this; }
  wall(m, { W, H, d = .4, ops = [], trim = 'marble', t = .14, back = 'win', out = .1 }, x = 0, y = 0, z = 0, ry = 0) { // стена с арочными проёмами
    return this.at(x, y, z, ry, () => {
      const S = new THREE.Shape(); S.moveTo(-W / 2, 0); ops.filter(o => !o.y).forEach(o => archPath(o, S)); S.lineTo(W / 2, 0); S.lineTo(W / 2, H); S.lineTo(-W / 2, H); S.closePath();
      ops.filter(o => o.y).forEach(o => { const q = new THREE.Path(); archPath(o, q, true); q.closePath(); S.holes.push(q); });
      const g = new THREE.ExtrudeGeometry(S, { depth: d, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -d / 2); this.add(m, g);
      for (const o of ops) {
        if (back && !o.open) this.add(o.back || back, new THREE.PlaneGeometry(o.w, o.h), o.x, (o.y || 0) + o.h / 2, -d / 2 + .04, 0, true);
        if (trim) { const f = new THREE.Shape(), big = { ...o, w: o.w + t * 2, h: o.h + t * (o.kind === 'round' || o.kind === 'flat' ? 1 : 1.5) }; archPath(big, f, true); const inner = new THREE.Path(); archPath(o, inner, true); const back2 = inner.getPoints(10).reverse(); back2.forEach(q => f.lineTo(q.x, q.y)); f.closePath(); const e = new THREE.ExtrudeGeometry(f, { depth: d * .5 + out, bevelEnabled: false, curveSegments: 10 }); this.add(trim, e); }
      }
    });
  }
  arcade(m, k, W, H, o, x, y, z, ry = 0, extra = {}) { const s = W / k; return this.wall(m, { W, H, ops: Array.from({ length: k }, (_, i) => ({ ...o, x: -W / 2 + s * (i + .5) })), ...extra }, x, y, z, ry); }
  cornice(m, w, d, x, y, z, h = .22, o = .18) { this.box(m, w + o, h * .5, d + o, x, y, z); return this.box(m, w + o * 2, h * .5, d + o * 2, x, y + h * .5, z); }
  crenels(m, w, d, x, y, z, s = .32) { const f = (len, fx) => { const k = Math.max(2, Math.round(len / (s * 2))); for (let i = 0; i < k; i++) fx(-len / 2 + (i + .5) * len / k); }; f(w, a => { this.box(m, s, s * 1.4, s * .7, x + a, y, z + d / 2 - s * .35); this.box(m, s, s * 1.4, s * .7, x + a, y, z - d / 2 + s * .35); }); f(d, a => { this.box(m, s * .7, s * 1.4, s, x + w / 2 - s * .35, y, z + a); this.box(m, s * .7, s * 1.4, s, x - w / 2 + s * .35, y, z + a); }); return this; }
  column(m, r, h, x, y, z) {
    const seg = 32, g = new THREE.CylinderGeometry(r * .84, r, h - r * 2.4, seg, 1, true), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = (i % (seg + 1)) % 2 ? .9 : 1; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } const q = g.toNonIndexed(); q.computeVertexNormals(); this.add(m, q, x, y + h / 2 - r * .1, z, 0, true);
    this.box(m, r * 2.7, r * .5, r * 2.7, x, y, z); this.cyl(m, r * 1.05, r * 1.28, r * .6, x, y + r * .5, z, 20); this.cyl(m, r * 1.35, r * .86, r * .8, x, y + h - r * 1.35, z, 20); return this.box(m, r * 2.8, r * .55, r * 2.8, x, y + h - r * .55, z);
  }
  gable(w, d, h, x, y, z, ry = 0, end = 'plaster2', over = .22) { // конёк вдоль x
    return this.at(x, y, z, ry, () => {
      const L = Math.hypot(d / 2, h), a = Math.atan2(h, d / 2), len = L + over;
      for (const s of [1, -1]) this.at(0, 0, 0, s > 0 ? 0 : Math.PI, () => { const g = new THREE.BoxGeometry(w + over * 2, .12, len); g.translate(0, .06, len / 2); this.add('roof', g.applyMatrix4(new THREE.Matrix4().makeRotationX(a)), 0, h, 0); });
      this.cyl('roof', .11, .11, .01, 0, 0, 0, 8); const S = new THREE.Shape(); S.moveTo(-d / 2, 0); S.lineTo(d / 2, 0); S.lineTo(0, h); const g = new THREE.ExtrudeGeometry(S, { depth: w - .02, bevelEnabled: false }); g.translate(0, 0, -w / 2 + .01); this.add(end, g, 0, 0, 0, Math.PI / 2);
    });
  }
  hip(w, d, h, x, y, z, m = 'roof') { const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).toNonIndexed(); g.rotateY(Math.PI / 4); g.scale(w, h, d); g.computeVertexNormals(); return this.add(m, g, x, y + h / 2, z); }
  steps(m, w, d, k, h, x, y, z) { for (let i = 0; i < k; i++) this.box(m, w - i * .1, h, d * (1 - i / k), x, y + i * h, z - d * i / k / 2); return this; }
  cypressSpots(...a) { (this.trees ||= []).push(...a.map(([x, z, s = 1, type = 'cypress']) => ({ x, z, s, type }))); return this; }
  build() { return Object.entries(this.parts).map(([mat, list]) => ({ mat, geometry: mergeGeometries(list) })); }
}

const pick = a => a[rand() * a.length | 0];
/* рядовые дома: растут вместе с соседним памятником */
export function house(b, style, x, y, z, ry) {
  const w = 2 + rand() * .9, d = 1.9 + rand() * .7, h = 1.6 + rand() * 1.3, win = (W, H, zz) => ({ W, H, d: .12, trim: 'wood', t: .06, out: .03, ops: [{ x: -W * .27, y: H * .42, w: .34, h: .56, kind: style ? 'round' : 'point' }, { x: W * .06, w: .5, h: .95, kind: style ? 'round' : 'point' }, { x: W * .34, y: H * .42, w: .34, h: .56, kind: style ? 'round' : 'point' }] });
  b.at(x, y, z, ry, () => {
    if (!style) {
      const m = pick(['plaster', 'plaster2', 'plaster3', 'brick']); b.box(m, w, h + .5, d, 0, -.5, 0); b.wall(m, win(w, h), 0, 0, d / 2 + .04).wall(m, win(w, h), 0, 0, -d / 2 - .04, Math.PI); for (const s of [-1, 1]) b.wall(m, { W: d, H: h, d: .1, trim: 'wood', t: .05, out: .02, ops: [{ x: 0, y: h * .42, w: .36, h: .58, kind: style ? 'round' : 'point' }] }, s * (w / 2 + .03), 0, 0, s * Math.PI / 2); const t = .13;
      b.box(m, w + .1, .26, t, 0, h, d / 2); b.box(m, w + .1, .26, t, 0, h, -d / 2); b.box(m, t, .26, d, w / 2, h, 0); b.box(m, t, .26, d, -w / 2, h, 0);
      for (let i = 0; i < 5; i++) b.box('wood', .08, .08, .4, -w / 2 + (i + .5) * w / 5, h - .22, d / 2 + .15);
      const r = rand(); if (r < .3) b.dome(pick(['plaster2', 'glaze']), 'onion', .62, 0, h, 0); else if (r < .7) { const w2 = w * .55, h2 = 1.1 + rand() * .4; b.box(m, w2, h2, d * .7, -w * .18, h, -d * .1); b.box(m, w2 + .14, .12, d * .7 + .14, -w * .18, h + h2, -d * .1); b.wall(m, { W: w2, H: h2, d: .08, trim: null, ops: [{ x: 0, y: .3, w: .4, h: .55 }] }, -w * .18, h, d * .25 + .02); } else { b.box(pick(['cloth', 'cloth2']), w * .7, .05, d * .55, 0, h + .75, 0); for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl('wood', .03, .03, .75, s * w * .32, h, q * d * .24, 6); }
    } else {
      const m = pick(style === 1 ? ['plaster2', 'mixed', 'plaster4', 'plaster2'] : ['plaster2', 'plaster4', 'plaster3', 'plaster']); b.box(m, w, h + .5, d, 0, -.5, 0); b.wall(m, win(w, h), 0, 0, d / 2 + .04).wall(m, win(w, h), 0, 0, -d / 2 - .04, Math.PI); for (const s of [-1, 1]) b.wall(m, { W: d, H: h, d: .1, trim: 'wood', t: .05, out: .02, ops: [{ x: 0, y: h * .42, w: .36, h: .58, kind: style ? 'round' : 'point' }] }, s * (w / 2 + .03), 0, 0, s * Math.PI / 2); b.box('marble', w + .16, .12, d + .16, 0, h - .04, 0);
      rand() < .35 ? b.hip(w + .5, d + .5, .85, 0, h, 0) : b.gable(w, d, .75, 0, h, 0, 0, m); if (rand() < .4) { b.box(m, w * .6, h * .7 + .4, d * .8, w * .7, -.4, -.1); b.gable(w * .6, d * .8, .5, w * .7, h * .7, -.1, 0, m); } if (rand() < .4) b.box('mixed', .28, .7, .28, -w * .28, h + .35, -d * .15);
    }
  });
}

const range = (k, f) => { for (let i = 0; i < k; i++) f(i); };
/* ---------- Восток ---------- */
function mosque(b) {
  b.box('sand', 14, 1.1, 10.6, 0, -.5, 0).steps('marble', 5, 1.5, 4, .15, 0, 0, 5.95); const y = .6;
  b.box('brick', 10.6, 4.6, 7.6, 0, y, 0).cornice('marble', 10.6, 7.6, 0, y + 4.6, 0).box('girih2', 10.75, .6, 7.75, 0, y + 3.95, 0);
  for (const s of [-1, 1]) { b.wall('brick', { W: 3, H: 3.9, d: .5, ops: [{ x: -.75, w: .95, h: 2.7 }, { x: .75, w: .95, h: 2.7 }], trim: 'girih2' }, s * 3.75, y, 4); b.at(0, 0, 0, s * Math.PI / 2, () => b.arcade('brick', 4, 7.2, 3.9, { w: 1, h: 2.7 }, 0, y, 5.45, 0, { trim: 'girih2' }));
    for (const q of [-1, 1]) { b.cyl('brick', .5, .58, 6.4, s * 5.6, y, q * 4.1, 20).cyl('girih', .62, .62, .5, s * 5.6, y + 4.9, q * 4.1, 20).cyl('marble', .7, .5, .3, s * 5.6, y + 6.3, q * 4.1, 20).dome('glaze', 'onion', .56, s * 5.6, y + 6.6, q * 4.1, 12); }
    b.cyl('girih', 1.2, 1.2, .7, s * 3.7, y + 4.8, 1.2).dome('glaze', 'onion', 1.2, s * 3.7, y + 5.5, 1.2, 16); }
  b.box('sand', 4.9, 7.3, 1, 0, y, 3.75).wall('girih', { W: 4.7, H: 7.2, d: 1.2, t: .2, trim: 'gold', out: .06, ops: [{ x: 0, w: 2.9, h: 5.6 }], back: 'girih2' }, 0, y, 4.95).wall('marble', { W: 2.6, H: 3.3, d: .2, ops: [{ x: 0, w: 1.4, h: 2.7 }], trim: 'gold', t: .08 }, 0, y, 4.55).cornice('gold', 4.9, 2.6, 0, y + 7.2, 4.4, .16, .08).crenels('marble', 4.9, 2.6, 0, y + 7.36, 4.4, .26);
  for (const s of [-1, 1]) b.cyl('girih2', .28, .3, 8, s * 2.6, y, 5.5, 16).dome('glaze', 'onion', .36, s * 2.6, y + 8, 5.5);
  b.cyl('sand', 3.7, 4, .5, 0, y + 4.8, -.4, 8).cyl('girih', 3.05, 3.05, 2, 0, y + 5.3, -.4, 48); range(16, i => { const a = i / 16 * 6.283; b.wall('marble', { W: .84, H: 1.6, d: .16, ops: [{ x: 0, y: .15, w: .46, h: 1.2 }], trim: null }, Math.sin(a) * 3.08, y + 5.45, Math.cos(a) * 3.08 - .4, a); });
  b.cyl('gold', 3.3, 3.12, .22, 0, y + 7.3, -.4, 48).dome('glaze', 'onion', 3.3, 0, y + 7.5, -.4, 32);
}
function gate(b) {
  b.box('sand', 9, .7, 5, 0, -.5, 0).wall('girih', { W: 6, H: 8.6, d: 2.6, ops: [{ x: 0, w: 3.1, h: 6, open: true }], trim: 'gold', t: .2 }, 0, .2, 0).box('sand', 6.3, .5, 2.9, 0, 8.8, 0).crenels('marble', 6.3, 2.9, 0, 9.3, 0, .34);
  for (const s of [-1, 1]) { b.box('girih2', .5, 7.6, .1, s * 2.55, .5, 1.36); b.cyl('brick', .85, 1.05, 9.4, s * 3.6, 0, .4, 28); range(4, i => b.cyl('girih2', 1.0 - i * .025, 1.02 - i * .025, .5, s * 3.6, 1.7 + i * 2.1, .4, 28)); b.cyl('marble', 1.2, .88, .5, s * 3.6, 9.4, .4, 28).cyl('sand', .7, .7, 1.1, s * 3.6, 9.9, .4, 20).dome('glaze', 'onion', .85, s * 3.6, 11, .4, 16);
    b.wall('brick', { W: 4, H: 4.2, d: 1.1, ops: [{ x: -.9, w: 1.1, h: 2.8 }, { x: .9, w: 1.1, h: 2.8 }], trim: 'girih2' }, s * 6.4, 0, 0).box('sand', 4, 4.2, .6, s * 6.4, 0, -.8).crenels('sand', 4, 1.7, s * 6.4, 4.2, -.2); }
}
function minaret(b) {
  b.box('sand', 4, 1.6, 4, 0, -.6, 0).cyl('brick', 1.5, 1.65, 2.6, 0, 1, 0, 8).cyl('marble', 1.75, 1.6, .3, 0, 3.6, 0, 8).wall('girih', { W: 1.2, H: 2.4, d: .3, ops: [{ x: 0, w: .7, h: 1.8 }], trim: 'gold', t: .07 }, 0, 1, 1.55);
  b.cyl('brick', .98, 1.3, 10, 0, 3.9, 0, 36); range(5, i => { const r = 1.3 - (i * 2 + .9) * .032; b.cyl(i % 2 ? 'girih2' : 'girih', r + .03, r + .06, i % 2 ? .6 : 1, 0, 4.4 + i * 2, 0, 36); });
  range(4, i => b.cyl(i % 2 ? 'marble' : 'brick', 1.15 + i * .2, 1 + i * .2, .26, 0, 13.8 + i * .26, 0, 24)); range(18, i => { const a = i / 18 * 6.283; b.cyl('marble', .05, .05, .55, Math.sin(a) * 1.62, 14.8, Math.cos(a) * 1.62, 6); }); b.add('gold', new THREE.TorusGeometry(1.62, .05, 6, 40).rotateX(Math.PI / 2), 0, 15.4, 0);
  b.cyl('girih', .78, .85, 1.5, 0, 14.8, 0, 24); range(8, i => { const a = i / 8 * 6.283; b.column('marble', .1, 1.3, Math.sin(a) * .7, 16.3, Math.cos(a) * .7); }); b.cyl('lamp', .2, .2, .7, 0, 16.4, 0, 10).cyl('marble', .98, .86, .2, 0, 17.6, 0, 24).dome('glaze', 'onion', .95, 0, 17.8, 0, 16);
}
function bazaar(b) {
  b.box('sand', 10.6, .8, 5.4, 0, -.6, 0).box('brick', 9.6, 3, 3, 0, .2, -.8).arcade('brick', 6, 9.8, 3.1, { w: 1.12, h: 2.3 }, 0, .2, .85, 0, { d: .5, trim: 'girih2', t: .1 }).cornice('marble', 9.8, 3.4, 0, 3.3, -.7).box('girih', 9.9, .4, .1, 0, 2.85, 1.12);
  range(5, i => { b.cyl('sand', .82, .85, .4, -3.9 + i * 1.95, 3.5, -.7, 20).dome(i % 2 ? 'plaster2' : 'glaze', 'onion', .86, -3.9 + i * 1.95, 3.9, -.7, 14); });
  range(3, i => { const x = -3.4 + i * 3.4; b.add(i % 2 ? 'cloth2' : 'cloth', new THREE.BoxGeometry(2.7, .05, 1.7), x, 2, 2.1, 0, true, .32); for (const s of [-1, 1]) b.cyl('wood', .04, .05, 1.75, x + s * 1.25, .1, 2.85, 6); b.box('wood', 2.3, .65, .8, x, .1, 2.1); range(5, j => b.add(['red', 'saffron', 'violet', 'hedge', 'gold'][(i * 2 + j) % 5], new THREE.ConeGeometry(.2, .28, 12), x - .9 + j * .45, .88, 2.1)); });
  range(5, i => b.cyl('plaster3', .12, .2, .45, -4.7 + (i % 2) * .4 + (i > 2 ? 9 : 0), .2, 1.8 + (i % 3) * .4, 12)); b.box('red', 1.3, .03, 2, 0, .2, 3.5);
}
function garden(b) {
  b.box('sand', 10.4, .7, 9.4, 0, -.5, 0); for (const s of [-1, 1]) for (const q of [-1, 1]) { b.box('hedge', 3.5, .3, 3, s * 2.8, .15, q * 2.7).box('hedge', 3.7, .5, .22, s * 2.8, .2, q * 4.25).box('hedge', .22, .5, 3.1, s * 4.6, .2, q * 2.7); range(12, i => b.add(['red', 'saffron', 'violet', 'plaster2'][i % 4], new THREE.IcosahedronGeometry(.12, 0), s * 2.8 + (i % 4 - 1.5) * .7, .52, q * 2.7 + ((i / 4 | 0) - 1) * .8)); b.cypressSpots([s * 1.6, q * 3.7, .55], [s * 4.1, q * 3.7, .55]); }
  b.box('girih2', 10.4, .1, 1.1, 0, .2, 0).box('girih2', 1.1, .1, 9.4, 0, .2, 0).box('pool', 10.2, .06, .66, 0, .28, 0).box('pool', .66, .06, 9.2, 0, .28, 0);
  b.cyl('girih', 2.1, 2.2, .7, 0, .1, 0, 8).cyl('marble', 2.3, 2.2, .14, 0, .75, 0, 8).cyl('pool', 1.9, 1.9, .05, 0, .87, 0, 8).cyl('marble', .22, .4, 1.3, 0, .8, 0, 16); b.lathe('marble', [[.1, 0], [.5, .06], [.95, .3], [1, .36], [.9, .34]].map(a => new THREE.Vector2(...a)), 0, 1.9, 0).cyl('pool', .88, .88, .04, 0, 2.2, 0, 24).cyl('marble', .12, .2, .8, 0, 2, 0, 12).lathe('marble', [[.05, 0], [.25, .04], [.5, .18], [.45, .18]].map(a => new THREE.Vector2(...a)), 0, 2.75, 0);
  b.at(0, 0, -3.6, 0, () => { b.box('marble', 2.6, .5, 2, 0, .2, 0); for (const s of [-1, 1]) for (const q of [-1, 1]) b.column('marble', .13, 2, s * 1, .7, q * .75); b.box('girih', 2.7, .35, 2.1, 0, 2.7, 0).cornice('marble', 2.7, 2.1, 0, 3.05, 0, .14, .1).dome('glaze', 'onion', .95, 0, 3.2, 0, 16); });
  b.fountain = { y: 3 };
}
/* ---------- Византия ---------- */
function tower(b, x, z, w, h, roof) { b.box('mixed', w, h + 1, w, x, -1, z).cornice('marble', w, w, x, h, z, .3, .16); for (const [a, s] of [[0, 1], [Math.PI / 2, 1], [-Math.PI / 2, 1]]) b.at(x, 0, z, a, () => b.wall('mixed', { W: w, H: 1.6, d: .1, ops: [{ x: 0, y: .2, w: .5, h: 1.1, kind: 'round' }] }, 0, h - 2.1, w / 2 + .03)); roof ? b.hip(w + .6, w + .6, 1.8, x, h + .3, z).finial(x, h + 2, z, .4) : b.crenels('marble', w + .2, w + .2, x, h + .3, z, .34); }
function walls(b) {
  for (const s of [-1, 1]) { b.box('mixed', 5, 4.8, 1.3, s * 5, -1, 0).cornice('marble', 5, 1.3, s * 5, 3.8, 0).crenels('mixed', 5, 1.4, s * 5, 4, 0, .34).arcade('mixed', 3, 5, 3, { w: .9, h: 2.1, kind: 'round' }, s * 5, 0, .75, 0, { d: .2, back: 'mixed', trim: null }); tower(b, s * 2.4, .2, 2.4, 7, false); tower(b, s * 8.2, 0, 2.6, 6, true); }
  b.wall('mixed', { W: 2.6, H: 5.6, d: 1.6, ops: [{ x: 0, w: 1.8, h: 3.7, kind: 'round', open: true }], trim: 'marble', t: .2 }).box('mosaic', 1.9, .8, .1, 0, 4.3, .84).crenels('marble', 2.6, 1.6, 0, 5.6, 0, .3); range(2, i => b.box('wood', .85, 3, .12, i ? 1.25 : -1.25, 0, 1.2, i ? 1.1 : -1.1));
}
function lighthouse(b) {
  range(16, i => { const a = i * 2.4, r = 2.3 + (i % 3) * .5; b.add('rock', new THREE.DodecahedronGeometry(.7 + (i % 4) * .22, 0), Math.sin(a) * r, -.35, Math.cos(a) * r, a); });
  b.cyl('sand', 2.6, 2.9, 1.6, 0, -.8, 0, 8).box('mixed', 3.3, 3.2, 3.3, 0, .8, 0).cornice('marble', 3.3, 3.3, 0, 4, 0, .3, .2).wall('marble', { W: 1.7, H: 2.4, d: .2, ops: [{ x: 0, w: .95, h: 1.9, kind: 'round' }], trim: 'mosaic' }, 0, .8, 1.7);
  b.cyl('marble', 1.1, 1.45, 4.6, 0, 4.3, 0, 8).cyl('mixed', 1.32, 1.36, .5, 0, 5.4, 0, 8).cyl('mixed', 1.21, 1.25, .5, 0, 7.2, 0, 8).cyl('marble', 1.6, 1.2, .5, 0, 8.9, 0, 8).cyl('marble', .85, 1, 2.6, 0, 9.4, 0, 24).cyl('marble', 1.3, .95, .35, 0, 12, 0, 24); range(3, i => b.wall('marble', { W: .8, H: 1.1, d: .1, ops: [{ x: 0, y: .1, w: .36, h: .8, kind: 'round' }], trim: null }, 0, 5.9 + i * 2, 1.32 - i * .16));
  range(8, i => { const a = i / 8 * 6.283; b.column('marble', .11, 1.5, Math.sin(a) * .95, 12.3, Math.cos(a) * .95); }); b.cyl('lamp', .42, .42, 1, 0, 12.5, 0, 16).cyl('marble', 1.25, 1.1, .2, 0, 13.8, 0, 24).dome('gold', 'round', 1.12, 0, 14, 0, 16); b.beam = 13;
}
function aqueduct(b, len, mat) {
  const k = len / 2.6 | 0; for (const [H, y, kk, w, h, d] of [[6, -.6, k, 1.75, 5.1, 1.7], [2.8, 5.7, k * 2, .82, 2.1, 1.2]]) b.arcade(mat, kk, len, H, { w, h, kind: 'round', open: true }, 0, y, 0, 0, { d, trim: 'marble', t: .12, out: .05 }).at(0, 0, 0, Math.PI, () => 0).cornice('marble', len, d, 0, y + H, 0, .26, .14);
  b.box('marble', len, .4, .22, 0, 8.7, .4).box('marble', len, .4, .22, 0, 8.7, -.4).box('pool', len, .1, .6, 0, 8.76, 0);
}
function palace(b) {
  b.box('sand', 14.4, 1, 7.4, 0, -.6, 0).box('marbleP', 11, 5.6, 4.6, 0, .4, -.6).arcade('marble', 9, 11.2, 2.9, { w: .84, h: 2.3, kind: 'round' }, 0, .4, 2.5, 0, { d: .4, trim: 'mosaic', t: .08, open: true }).box('marble', 11.2, .2, 1.6, 0, 3.3, 1.9);
  range(10, i => b.column('marble', .13, 2, -5.6 + i * 1.244, .4, 2.85)); b.arcade('marbleP', 9, 11, 2.3, { y: .35, w: .62, h: 1.45, kind: 'round' }, 0, 3.5, 1.75, 0, { d: .3, t: .09 }).box('mosaic', 11.1, .55, .12, 0, 5.5, 1.86).cornice('marble', 11, 4.6, 0, 6, -.6, .3, .2).gable(11, 4.6, 1.3, 0, 6.3, -.6, 0, 'marbleP'); range(12, i => b.cyl('marble', .05, .07, .55, -5.4 + i * .98, 3.5, 2.6, 6)); b.box('marble', 11.2, .1, .14, 0, 4.05, 2.6);
  for (const s of [-1, 1]) { b.box('marbleP', 2.7, 7, 2.9, s * 5.8, .4, .6).cornice('marble', 2.7, 2.9, s * 5.8, 7.4, .6, .3, .16); b.wall('marbleP', { W: 2.6, H: 6.6, d: .3, ops: [{ x: 0, w: 1.2, h: 2.4, kind: 'round' }, { x: -.55, y: 3.6, w: .6, h: 1.7, kind: 'round' }, { x: .55, y: 3.6, w: .6, h: 1.7, kind: 'round' }] }, s * 5.8, .4, 2.15).box('mosaic', 2.75, .5, .1, s * 5.8, 6.7, 2.32).cyl('marble', 1.15, 1.2, .8, s * 5.8, 7.7, .6, 24).dome('gold', 'round', 1.25, s * 5.8, 8.5, .6, 16); }
  b.box('marble', 3.6, 1.6, .3, 0, 6, 1.9).box('mosaic', 3, 1.1, .1, 0, 6.2, 2.06);
}
function cathedral(b) {
  b.box('marble', 16, 1.1, 14, 0, -.6, 0).steps('marble', 7, 1.6, 4, .14, 0, 0, 7.6); const y = .5;
  b.box('rose', 9.6, 6, 11, 0, y, 0).cornice('marble', 9.6, 11, 0, y + 6, 0, .34, .2).box('rose', 7, 2.4, 7, 0, y + 6.2, 0).cornice('marble', 7, 7, 0, y + 8.6, 0, .3, .16);
  b.arcade('marble', 5, 9.8, 3.3, { w: 1.25, h: 2.6, kind: 'round' }, 0, y, 6.3, 0, { d: .5, trim: 'mosaic', t: .12 }); range(6, i => b.column('marble', .2, 2.6, -4.9 + i * 1.96, y, 6.7)); b.box('marble', 10, .3, 1.6, 0, y + 3.3, 6).add('roof', new THREE.BoxGeometry(10.2, .14, 1.6), 0, y + 3.85, 6.05, 0, false, .3);
  b.wall('rose', { W: 6.4, H: 6.2, d: .5, ops: [{ x: 0, w: 4.4, h: 4.9, kind: 'round', back: 'mosaic' }], trim: 'marble', t: .25 }, 0, y + 3.4, 5.6); range(3, i => b.wall('marble', { W: 1.1, H: 2.4, d: .1, ops: [{ x: 0, y: .3, w: .7, h: 1.8, kind: 'round' }], trim: 'gold', t: .06 }, (i - 1) * 1.3, y + 4, 5.5));
  for (const s of [-1, 1]) { b.at(0, 0, 0, s * Math.PI / 2, () => { b.arcade('rose', 6, 10.6, 2.9, { w: .9, h: 2.1, kind: 'round' }, 0, y, 4.95, 0, { d: .3 }).arcade('rose', 6, 10.6, 2.5, { y: .3, w: .75, h: 1.7, kind: 'round' }, 0, y + 3.1, 4.95, 0, { d: .3 }); });
    for (const q of [-1, 1]) { b.box('rose', 3.1, 5, 3.1, s * 5.9, y, q * 3.9).cornice('marble', 3.1, 3.1, s * 5.9, y + 5, q * 3.9, .26, .14).cyl('marble', 1.25, 1.3, 1.3, s * 5.9, y + 5.2, q * 3.9, 24); range(8, i => { const a = i / 8 * 6.283; b.wall('marble', { W: .6, H: 1.1, d: .1, ops: [{ x: 0, y: .1, w: .36, h: .85, kind: 'round' }], trim: null }, s * 5.9 + Math.sin(a) * 1.27, y + 5.3, q * 3.9 + Math.cos(a) * 1.27, a); }); b.dome('gold', 'round', 1.4, s * 5.9, y + 6.5, q * 3.9, 16).wall('rose', { W: 2.9, H: 4.4, d: .3, ops: [{ x: 0, y: .9, w: 1.2, h: 2.7, kind: 'round' }] }, s * 5.9, y, q * 3.9 + 1.6); } }
  for (const q of [-1, 1]) b.lathe('lead', PROFILE.round, 0, y + 5.8, q * 3.4, { r: 2.9, ribs: 16 });
  b.cyl('marble', 3.55, 3.7, 2, 0, y + 8.8, 0, 48); range(20, i => { const a = i / 20 * 6.283; b.wall('rose', { W: .95, H: 1.7, d: .2, ops: [{ x: 0, y: .15, w: .55, h: 1.35, kind: 'round' }], trim: null }, Math.sin(a) * 3.62, y + 8.95, Math.cos(a) * 3.62, a).box('marble', .22, 1.9, .5, Math.sin(a + .157) * 3.75, y + 8.8, Math.cos(a + .157) * 3.75, a + .157); });
  b.cyl('marble', 4.05, 3.8, .3, 0, y + 10.8, 0, 48).dome('gold', 'round', 3.85, 0, y + 11, 0, 40);
}
/* ---------- Рим ---------- */
function thermae(b) {
  b.box('sand', 13.5, .9, 10, 0, -.6, .5).box('plaster4', 5.4, 4.4, 6, -3.4, .3, -.8).arcade('plaster2', 4, 5.4, 4.2, { w: .95, h: 3, kind: 'round' }, -3.4, .3, 2.4, 0, { d: .4 }).cornice('marble', 5.4, 6.6, -3.4, 4.5, -.6, .28, .16).gable(6.4, 5.4, 1.5, -3.4, 4.8, -.6, Math.PI / 2, 'plaster4');
  b.cyl('mixed', 3.1, 3.15, 5.2, 2.6, .3, -.8, 48).cyl('marble', 3.35, 3.2, .3, 2.6, 3.6, -.8, 48).cyl('marble', 3.4, 3.2, .35, 2.6, 5.5, -.8, 48); range(3, i => b.cyl('marble', 3.05 - i * .24, 3.05 - i * .24, .2, 2.6, 5.85 + i * .2, -.8, 48)); b.lathe('lead', PROFILE.low, 2.6, 6.35, -.8, { r: 2.6, ribs: 28, amp: .02 }).cyl('marble', .5, .55, .2, 2.6, 7.9, -.8, 24);
  b.box('marble', 5, .25, 2.4, 2.6, .3, 3.2); range(4, i => b.column('marble', .24, 3.5, .65 + i * 1.3, .5, 4)); b.box('marble', 4.9, .5, 2.6, 2.6, 4, 3).gable(2.6, 4.9, 1.05, 2.6, 4.5, 3, Math.PI / 2, 'marble', .12);
  b.box('marble', 5.2, .4, 2, -3.4, .2, 4.2).box('pool', 4.8, .06, 1.6, -3.4, .58, 4.2);
}
function triumph(b) {
  b.box('marble', 9, .8, 4.2, 0, -.6, 0).wall('marble', { W: 7.8, H: 5.8, d: 2.4, ops: [{ x: -2.7, w: 1.2, h: 3, kind: 'round', open: true }, { x: 0, w: 2.4, h: 4.7, kind: 'round', open: true }, { x: 2.7, w: 1.2, h: 3, kind: 'round', open: true }], trim: 'marbleP', t: .18 }, 0, .2, 0);
  for (const q of [-1, 1]) for (const x of [-3.65, -1.65, 1.65, 3.65]) b.box('marble', .66, 1, .66, x, .2, q * 1.5).column('marble', .22, 4.2, x, 1.2, q * 1.55).box('marble', .6, .5, .9, x, 5.4, q * 1.4); for (const x of [-2.7, 2.7]) b.box('mosaic', 1.1, .8, .08, x, 3.9, 1.22);
  b.cornice('marble', 7.8, 2.6, 0, 6, 0, .4, .3).box('marble', 7.6, 1.8, 2.3, 0, 6.4, 0).box('gold', 4.6, 1, .08, 0, 6.8, 1.17).cornice('marble', 7.6, 2.3, 0, 8.2, 0, .3, .2);
  const horse = (x, z) => b.at(x, 8.5, z, 0, () => { b.add('gold', new THREE.CapsuleGeometry(.2, .55, 4, 10).rotateX(Math.PI / 2), 0, .72, 0).add('gold', new THREE.CapsuleGeometry(.1, .42, 4, 8).rotateX(.5), 0, 1.08, .42).add('gold', new THREE.CapsuleGeometry(.08, .22, 4, 8).rotateX(1.3), 0, 1.3, .62); for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl('gold', .05, .04, .6, s * .12, 0, q * .3, 6); });
  range(4, i => horse(-.9 + i * .6, .5)); b.box('gold', 1.1, .6, .7, 0, 8.7, -.55).cyl('gold', .1, .22, 1.1, 0, 9.1, -.5, 10).add('gold', new THREE.SphereGeometry(.14, 12, 10), 0, 10.35, -.5); for (const x of [-3.4, 3.4]) b.cyl('gold', .1, .24, 1.2, x, 8.5, 0, 10).add('gold', new THREE.SphereGeometry(.15, 12, 10), x, 9.85, 0);
}
function arena(b) {
  const K = 30, A = 6.4, B = 5.3, ring = (a, c, y0, H, w, h, mat, from = 0, to = K) => { for (let i = from; i < to; i++) { const t = i / K * 6.2832, t2 = (i + 1) / K * 6.2832, x = Math.sin(t) * a, z = Math.cos(t) * c, x2 = Math.sin(t2) * a, z2 = Math.cos(t2) * c, W = Math.hypot(x2 - x, z2 - z); b.wall(mat, { W: W * 1.02, H, d: .7, ops: [{ x: 0, w, h, kind: 'round' }], trim: 'marble', t: .07 }, (x + x2) / 2, y0, (z + z2) / 2, Math.atan2(-(z2 - z), x2 - x)).box('marble', W * 1.06, .18, .95, (x + x2) / 2, y0 + H - .06, (z + z2) / 2, Math.atan2(-(z2 - z), x2 - x)).box('marble', .2, H, .2, x * 1.065, y0, z * 1.075, t); } };
  ring(A, B, -.2, 2.5, .8, 1.8, 'sand'); ring(A, B, 2.4, 2.2, .76, 1.6, 'sand'); ring(A, B, 4.7, 2, .7, 1.4, 'sand', 6, 27); ring(A, B, 6.7, 1.2, .3, .6, 'sand', 9, 24);
  range(9, i => { const k = .94 - i * .055, g = new THREE.TorusGeometry(1, .001, 3, 48), y = 4.4 - i * .46; const S = new THREE.Shape(); S.absellipse(0, 0, A * k, B * k, 0, Math.PI * 2); const H = new THREE.Path(); H.absellipse(0, 0, A * (k - .06), B * (k - .06), 0, Math.PI * 2); S.holes.push(H); const e = new THREE.ExtrudeGeometry(S, { depth: .5, bevelEnabled: false, curveSegments: 40 }); e.rotateX(-Math.PI / 2); b.add(i % 3 === 2 ? 'marble' : 'plaster2', e, 0, y - .5, 0); });
  const f = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2); f.scale(A * .5, 1, B * .5); b.add('arenaSand', f, 0, .12, 0);
}
function temple(b) {
  b.box('sand', 11.6, 2, 15, 0, -1.6, -1).steps('marble', 9.6, 3, 8, .22, 0, 0, 7.4).box('marble', 10.4, 1.75, 13, 0, 0, -.7); const y = 1.75, H = 5.6;
  range(6, i => { const x = -4.5 + i * 1.8; b.column('marble', .36, H, x, y, 5.2).column('marble', .36, H, x, y, -6.6); if (i === 0 || i === 5) return; }); range(6, j => { for (const s of [-1, 1]) b.column('marble', .36, H, s * 4.5, y, 3.25 - j * 1.96); });
  b.box('marbleP', 6.6, H, 8.6, 0, y, -1.4).wall('marble', { W: 6.6, H, d: .3, ops: [{ x: 0, w: 1.9, h: 4, kind: 'flat' }], trim: 'gold', t: .16 }, 0, y, 3.05);
  b.box('marble', 10, .55, 12.7, 0, y + H, -.7).box('mosaic', 9.9, .5, 12.6, 0, y + H + .55, -.7).cornice('marble', 10, 12.7, 0, y + H + 1.05, -.7, .34, .26).gable(13, 10.2, 2.3, 0, y + H + 1.4, -.7, Math.PI / 2, 'marble', .3);
  range(7, i => { const s = 1 - Math.abs(i - 3) * .24; b.cyl('gold', .1 * s + .05, .2 * s + .05, 1.25 * s, -2.4 + i * .8, y + H + 1.55, 5.92, 10).add('gold', new THREE.SphereGeometry(.13 * s + .04, 10, 8), -2.4 + i * .8, y + H + 1.7 + 1.25 * s, 5.92); }); for (const [x, yy] of [[0, 3.75], [-5.2, 1.45], [5.2, 1.45]]) b.cyl('gold', .06, .26, 1, x, y + H + yy, 5.7, 8).add('gold', new THREE.SphereGeometry(.18, 12, 8), x, y + H + yy + 1.1, 5.7);
}

/* Порядок зданий совпадает с CITIES в index.html. r: радиус участка, on: длина для протяжённых построек */
export const PLANS = [
  [{ f: bazaar, x: -8, z: 11, ry: .3, r: 6 }, { f: garden, x: 7, z: 9.5, ry: -.15, r: 6.6, cut: .6 }, { f: gate, x: -13.5, z: -1.5, ry: .75, r: 7.4 }, { f: minaret, x: 11, z: -4, ry: -.3, r: 3 }, { f: mosque, x: 0, z: -7, ry: 0, r: 8.4 }],
  [{ f: walls, x: -14, z: 0, ry: .85, r: 8.4 }, { f: lighthouse, x: 17.5, z: 5, ry: -.4, r: 3.6 }, { f: b => aqueduct(b, 26, 'mixed'), x: -2, z: -17.5, ry: .06, r: 4, on: 13 }, { f: palace, x: -4.5, z: 11, ry: .22, r: 7.6 }, { f: cathedral, x: 2, z: -4.5, ry: -.08, r: 9 }],
  [{ f: thermae, x: 13, z: -1.5, ry: -.55, r: 7.2 }, { f: triumph, x: 4.5, z: 11, ry: -.25, r: 5 }, { f: b => aqueduct(b, 31, 'sand'), x: -1, z: -20, ry: -.05, r: 4, on: 16 }, { f: arena, x: -10, z: 7, ry: .3, r: 7.4 }, { f: temple, x: -.5, z: -7, ry: .1, r: 8.6 }],
];
