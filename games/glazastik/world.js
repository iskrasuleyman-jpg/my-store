// Мир: границы картины по уровням, цели, декорации и сценки.
// T(id, масштаб, поворот) рисует искомый предмет там, где он лежит, и запоминает его место для клика (см. game.js).
const LEVELS = [
  { name: 'Кофейный киоск', b: [1080, 760, 1860, 1310], find: ['newspaper'] },
  { name: 'Булочная у дороги', b: [1080, 760, 2200, 1520], find: ['pineapple', 'croissant'] },
  { name: 'Гигантский рожок', b: [620, 700, 2200, 1520], find: ['lollipop', 'icecream', 'key'] },
  { name: 'Рыночный ряд', b: [620, 300, 2200, 1520], find: ['avocado', 'cat', 'sunglasses', 'watermelon'] },
  { name: 'Фургон с хот-догами', b: [620, 300, 2700, 1520], find: ['ketchup', 'bone', 'camera', 'skateboard', 'sock'] },
  { name: 'Парк и пруд', b: [620, 300, 2700, 1990], find: ['fish', 'duck', 'book', 'ball', 'cheese', 'snail'] },
  { name: 'Улица вкусов', b: [130, 300, 2700, 1990], find: ['onigiri', 'teapot', 'crown', 'umbrella', 'cactus', 'envelope', 'gnome'] },
  { name: 'Большой фестиваль', b: [130, -120, 3080, 1990], find: ['heart', 'magnifier', 'clock', 'hedgehog', 'donut', 'rocket', 'star', 'trumpet'] }
];
const ENT = [];
const cyc = (t, T, o = 0) => ((t + o) / T % 1 + 1) % 1;
let seedN = 0;
// lv — уровень появления, (x,y) — точка опоры, w/h — габариты для отсечения
function E(lv, x, y, w, h, draw, o = {}) { const e = { lv, x, y, w, h, draw, seed: ++seedN * .73, ...o }; ENT.push(e); return e; }
function NP(lv, x, y, st, pose, o = {}) {
  return E(lv, x, y, 62, 185, (t, e) => {
    const q = { t: t + e.seed, seed: e.seed, ...(pose ? pose(t + (o.sync ? 0 : e.seed), e) : {}) };
    if (e.dir ? e.dir < 0 : o.flip) flip(0, 0, () => person(st, q)); else person(st, q);
    if (o.bub) { const f = cyc(t, o.bub[1] || 7, e.seed * 3); const k = pulse(f, .08, .42, .05); if (k > .02) bubble((o.flip ? -1 : 1) * 24, -158 * (st.s || 1) + (q.hip != null ? q.hip + 62 : 0), o.bub[0], k, o.flip ? -1 : 1); }
  }, { npc: true, st, ...o });
}
// Ходок по ломаной туда-обратно или по кругу
function route(pts, speed, loop, off = 0) {
  const seg = []; let L = 0; const q = loop ? [...pts, pts[0]] : [...pts, ...pts.slice(0, -1).reverse()];
  for (let i = 1; i < q.length; i++) { const l = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); seg.push([L, l, q[i - 1], q[i]]); L += l; }
  return t => { let d = (t * speed + off * L) % L; for (const [s, l, a, b] of seg) if (d <= s + l) { const k = (d - s) / l; return { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), dir: Math.abs(b[0] - a[0]) < 6 ? 1 : Math.sign(b[0] - a[0]) }; } return { x: pts[0][0], y: pts[0][1], dir: 1 }; };
}
const WALK = (sp, s = 1) => t => t * sp / (13.5 * s);
function WK(lv, st, pts, sp, o = {}) { const r = route(pts, sp, o.loop, o.off || 0), wp = WALK(sp, st.s || 1); return NP(lv, 0, 0, st, (t, e) => ({ legs: 'walk', ph: wp(e.T || 0), ...(o.pose ? o.pose(t, e) : {}) }), { pos: r, ...o }); }
// По дороге через всю открытую картину
const roadPos = (y, sp, off, dir = 1) => (t, b) => { const L = b[2] - b[0] + 320, d = (t * sp + off * L) % L; return { x: dir > 0 ? b[0] - 160 + d : b[2] + 160 - d, y, dir }; };

const ICON = {
  heart: () => p('M0,8 Q-12,0 -8,-6 Q-4,-9 0,-4 Q4,-9 8,-6 Q12,0 0,8Z', C.coral, 1.3), note: () => { p('M-4,6 L-4,-7 L6,-9 L6,4', 0, 2); ell(-6.5, 6, 3, 2.4, C.ink, 0); ell(3.5, 4, 3, 2.4, C.ink, 0); },
  dots: () => { for (const x of [-7, 0, 7]) ell(x, 0, 2.1, 2.1, C.ink, 0); }, wow: () => { ln(0, -8, 0, 2, 3.4); ell(0, 7, 2, 2, C.ink, 0); }, q: () => txt('?', 0, 1, 19), ha: () => txt('ха!', 0, 0, 13),
  cup: () => at(0, 2, F.cup, .95), ice: () => at(0, -2, F.cone, .8), fish: () => at(0, 0, ITEMS.fish[1], .55), star: () => at(0, 0, ITEMS.star[1], .6), burger: () => at(0, 1, F.burger, .85), sun: () => { ell(0, 0, 5, 5, C.yel, 1.3); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ln(Math.cos(a) * 7, Math.sin(a) * 7, Math.cos(a) * 10, Math.sin(a) * 10, 1.4); } }
};
function bubble(x, y, kind, k, d = 1) { const list = Array.isArray(kind) ? kind : [kind]; at(x, y, () => { if (d < 0) g.scale(-1, 1); p('M-4,-2 Q-6,-34 20,-35 Q46,-34 45,-20 Q44,-5 18,-5 Q10,-5 6,-6 L-6,6Z', C.white); if (d < 0) { g.translate(20, -20); g.scale(-1, 1); } else g.translate(20, -20); ICON[list[Math.floor(performance.now() / 7000) % list.length]](); }, k); }

// ---------- Декорации ----------
function tree(lv, x, y, c = C.pink, s = 1, kind = 0) { const n0 = ENT.length;
  E(lv, x, y, 90 * s, 260 * s, (t, e) => {
    g.scale(s, s); const w = Math.sin(t * .8 + e.seed) * 2;
    const tr = kind ? C.lav : C.blue; ell(4, 1, 30, 6, C.bg2, 0);
    p('M-11,2 Q-6,-40 -8,-84 L-34,-120 L-28,-125 L-6,-104 L-4,-140 L4,-140 L5,-98 L30,-130 L36,-125 L9,-78 Q6,-36 13,2 Q4,-3 0,3 Q-5,-3 -11,2Z', tr);
    const q = (cx, cy, rx, ry, n) => { cloud(cx + w, cy, rx, ry, n, c, 1.6, 1.22); p(`M${cx - rx * .5},${cy + ry * .3} q5,7 10,0 q5,7 10,0 M${cx + rx * .05},${cy - ry * .35} q5,7 10,0 M${cx + rx * .25},${cy + ry * .45} q4,6 9,0`, 0, 1.2); };
    q(-38, -135, 30, 23, 9); q(38, -140, 32, 24, 9); q(0, -178, 42, 36, 11);
  }); ENT[n0].still = 1;
}
function bush(lv, x, y, c = C.blue, s = 1) { const n0 = ENT.length; E(lv, x, y, 50 * s, 50 * s, () => { g.scale(s, s); cloud(-18, -13, 17, 13, 8, c); cloud(18, -12, 18, 12, 8, c); cloud(0, -19, 20, 17, 9, c); p('M-8,-20 q4,5 8,0 M6,-12 q4,5 8,0 M-20,-10 q4,5 8,0', 0, 1.1); });  ENT[n0].still = 1; }
function board(lv, x, y, a = 'меню') { const n0 = ENT.length; E(lv, x, y, 30, 80, () => { p('M-16,-4 L-10,-62 M20,0 L13,-62', 0, 2.4); p('M-20,0 L-13,-66 L15,-66 L22,0 L17,0 L16,-9 L-14,-9 L-15,0Z', C.coral); p('M-11,-60 L12,-60 L15,-15 L-14,-15Z', C.white, 1.2); txt(a, .5, -51, 9.5); p('M-8,-42 L9,-42 M-8.6,-36 L6,-36 M-9,-30 L10,-30 M-9.5,-24 L4,-24', 0, 1.2); });  ENT[n0].still = 1; }
function lamp(lv, x, y) { const n0 = ENT.length; E(lv, x, y, 24, 200, () => { ln(0, 0, 0, -150, 4.6); ln(0, 0, 0, -150, 1.8, C.lav); p('M-9,2 L-5,-10 L5,-10 L9,2Z', C.lav); p('M-9,-150 L9,-150 L12,-174 L-12,-174Z', C.yel); p('M-15,-174 L15,-174 L0,-188Z', C.blue); });  ENT[n0].still = 1; }
function pot(lv, x, y, c = C.coral) { const n0 = ENT.length; E(lv, x, y, 24, 50, t => { const s = Math.sin(t * 1.5 + x) * .05; at(0, -20, () => { for (const [a, r, l] of [[-.5, 5, 18], [0, 6, 24], [.5, 5, 17]]) at(0, 0, () => { ln(0, 0, 0, -l, 1.6, C.blue); at(0, -l, () => { cloud(0, 0, r, r, 5, c, 1.2, 1.5); ell(0, 0, 2, 2, C.yel, 1); }); }, 1, a + s); }); p('M-13,-22 L13,-22 L9,0 L-9,0Z', C.lav); rr(-15, -25, 30, 7, 2, C.lav); });  ENT[n0].still = 1; }
function barrel(lv, x, y, c = C.lav) { const n0 = ENT.length; E(lv, x, y, 26, 60, () => { p('M-17,-52 Q-26,-26 -17,0 Q0,5 17,0 Q26,-26 17,-52Z', c); ell(0, -52, 17, 5, C.white); p('M-21,-38 Q0,-32 21,-38 M-21,-14 Q0,-8 21,-14', 0, 2.4); p('M-7,-47 Q-11,-24 -7,1 M7,-47 Q11,-24 7,1', 0, 1); });  ENT[n0].still = 1; }
function crate(lv, x, y, fn, w = 56, c = C.lav, o) { E(lv, x, y, w, 60, t => { box(-w / 2, -26, w, 26, 26, c, C.blue, C.dark); p(`M${-w / 2},-13 L${w / 2},-13`, 0, 1.1); fn && fn(t); }, o); }
function grass(lv, x, y, c = C.coral) { const n0 = ENT.length; E(lv, x, y, 16, 24, t => { const s = Math.sin(t * 1.4 + x) * .08; for (const [a, b, r] of [[-7, 0, 4], [6, 2, 3.4], [0, -5, 4]]) at(a, b, () => { g.rotate(s); g.translate(0, -12); F.flower(c, r); }); });  ENT[n0].still = 1; }
function bench(lv, x, y) { const n0 = ENT.length; E(lv, x, y - 1, 70, 70, () => { p('M-48,1 L-46,-32 M48,1 L46,-32', 0, 3); for (const h of [-62, -51]) rr(-56, h, 112, 8, 3, C.yel); rr(-58, -38, 116, 9, 3, C.yel); p('M-42,-34 L-42,-64 M42,-34 L42,-64', 0, 2); });  ENT[n0].still = 1; }
function bunting(lv, x1, y1, x2, y2, sag = 40, fn) { const x = (x1 + x2) / 2, y = Math.max(y1, y2) + 160; E(lv, x, y, Math.abs(x2 - x1) / 2 + 20, 330, t => { const Q = k => [(1 - k) * (1 - k) * (x1 - x) + 2 * k * (1 - k) * 0 + k * k * (x2 - x), (1 - k) * (1 - k) * (y1 - y) + 2 * k * (1 - k) * ((y1 + y2) / 2 - y + sag * 2) + k * k * (y2 - y)]; g.beginPath(); g.moveTo(x1 - x, y1 - y); g.quadraticCurveTo(0, (y1 + y2) / 2 - y + sag * 2, x2 - x, y2 - y); fs(0, 1.4); const n = Math.round(Math.abs(x2 - x1) / 30); for (let i = 1; i < n; i++) { const [a, b] = Q(i / n); at(a, b, () => { if (fn && fn(i)) return; p('M-8,0 L8,0 L0,17Z', [C.coral, C.yel, C.lav, C.white][i % 4], 1.2); }, 1, Math.sin(t * 2 + i) * .13); } }); }

function awning(w, H, c1, c2, sign, sc) {
  const n = Math.round(w / 26), a = w / 2 + 12, b = w / 2 - 8, h = 44;
  for (let i = 0; i < n; i++) { const k = i / n, k2 = (i + 1) / n, c = i % 2 ? c2 : c1; g.beginPath(); g.moveTo(lerp(-b, b, k), -H - h); g.lineTo(lerp(-b, b, k2), -H - h); g.lineTo(lerp(-a, a, k2), -H); g.arc(lerp(-a, a, (k + k2) / 2), -H, a / n, 0, Math.PI); g.closePath(); fs(c, 1.4); }
  ln(-a, -H, a, -H, 1.2);
  if (sign) { const sw = sc?.w || sign.length * 15 + 30; rr(-sw / 2, -H - h - 26, sw, 36, 9, sc?.bg || C.white, 1.8); txt(sign, 0, -H - h - 8, sc?.s || 23, sc?.c || C.coral, 'Pacifico', 400); }
}
function trim(t, w, H, k) { // подвесные мелочи и ценники
  const n = Math.floor(w / 24), kind = Math.floor(k / 10) % 3;
  for (let i = 1; i < n; i++) { const X = -w / 2 + i * w / n, s = Math.sin(t * 1.6 + i) * .1; at(X, -H + 10, () => { ln(0, 0, 0, 9, 1); if (kind === 0) ell(0, 13, 3.6, 4.4, Math.floor(t * 2 + i) % 3 ? C.yel : C.white, 1.1); else if (kind === 1) { ell(0, 12, 3.8, 3.8, [C.coral, C.lav, C.yel][i % 3], 1.1); ln(0, 16, 0, 22, 1.2, C.coral); } else p('M-5,8 L5,8 L0,17Z', [C.coral, C.white, C.blue][i % 3], 1); }, 1, s); }
  for (let i = 0; i < 3; i++) at(-w / 2 + 34 + i * (w - 68) / 2, -57, () => { p('M-9,0 L9,0 L9,11 L0,14 L-9,11Z', C.white, 1.1); txt(['5', '3', '8'][i], 0, 6, 9); });
  at(-w / 2 - 12, 2, () => { p('M-13,0 Q-17,-20 -9,-26 L11,-26 Q17,-18 13,0 Q0,4 -13,0Z', C.white); ell(1, -26, 11, 4, C.yel); for (let i = 0; i < 4; i++) ell(-6 + i * 5, -28, 3.6, 3.4, [C.coral, C.yel][i % 2], 1); });
}
function stall(lv, x, y, o) {
  const w = o.w || 230, H = o.H || 184;
  E(lv, x, y, w / 2 + 50, 290, t => {
    ell(8, 0, w / 2 + 26, 9, C.bg2, 0);
    for (const s of [-1, 1]) ln(s * (w / 2 - 14), -30, s * (w / 2 - 14), -H - 10, 3);
    if (o.back) o.back(t); o.vendor && o.vendor(t);
    box(-w / 2, -58, w, 58, 24, o.c1 || C.yel, o.c2 || C.lav, o.c3 || C.white);
    if (o.front) o.front(t); else { for (let i = 0; i < w / 24; i += 2) p(`M${-w / 2 + i * 24},-58 h24 v58 h-24Z`, o.c4 || C.coral, 1.2); }
    o.goods && at(0, -62, () => o.goods(t));
    for (const s of [-1, 1]) ln(s * (w / 2 + 2), 0, s * (w / 2 + 2), -H - 2, 3.4);
    g.globalAlpha = .12; g.fillStyle = C.ink; g.fillRect(-w / 2 + 14, -H + 8, w - 28, 15); g.globalAlpha = 1;
    trim(t, w, H, x);
    awning(w, H, o.a1 || C.coral, o.a2 || C.white, o.sign, o.sc);
  });
}
const row = (n, x, dx, fn) => { for (let i = 0; i < n; i++) at(x + i * dx, 0, () => fn(i)); };

// Сценарий «передал — взял — попробовал»
const G1 = f => ({ a: pulse(f, .03, .42, .12), b: pulse(f, .16, .48, .12), eat: pulse(f, .54, .84, .08), g: f > .02 && f < .3, r: f >= .3 && f < .93 });
const giver = (T, off, item, hand = [47, -86], rest = [18, -72]) => t => { const s = G1(cyc(t, T, off)); return { F: mix(rest, hand, s.a), N: [-14, -70], Fi: s.g ? item : 0, talk: cyc(t, T, off) > .6 && cyc(t, T, off) < .8 }; };
const taker = (T, off, item, hand = [47, -104], rest = [22, -76]) => t => { const s = G1(cyc(t, T, off)); return { F: mix(mix(rest, hand, s.b), MOUTH, s.eat), Fi: s.r ? item : 0, fFront: true, talk: cyc(t, T, off) < .15 }; };
const eater = (item, T = 4, off = 0) => t => { const k = pulse(cyc(t, T, off), .25, .6, .13); return { hip: -36, F: mix([30, -78], MOUTH, k), Fi: item, N: [16, -74], tilt: k * .05, fFront: true }; };
const talker = t => { const f = cyc(t, 6), on = f < .55, k = on ? .5 + .5 * Math.sin(t * 5) : 0; return { hip: -36, F: [34, -84 - k * 14], N: [14, -74], talk: on }; };
const chat = (off = 0, item) => t => { const f = cyc(t, 7, off), on = f < .5; return { F: on ? [34 + Math.sin(t * 5) * 4, -86 + Math.sin(t * 5) * 7] : [22, -60], talk: on, tilt: on ? Math.sin(t * 4) * .04 : .03, Ni: item }; };
const wave = t => ({ F: [30 + Math.sin(t * 7) * 6, -136], talk: cyc(t, 5) < .4 });
const phone = t => ({ F: [17, -90], Fi: () => rr(-3.4, -9, 7, 13, 1.6, C.dark), N: [6, -84], tilt: .12, fFront: true });

function cafe(lv, x, y, A, B, goods, o = {}) {
  const st = o.stool || C.coral, seat = () => { ell(0, -34, 14, 4.5, st); p('M-9,-31 L-12,0 M9,-31 L12,0 M-10,-14 L10,-14', 0, 2.2); };
  E(lv, x - 62, y - 3, 20, 40, seat); E(lv, x + 62, y - 3, 20, 40, seat);
  NP(lv, x - 60, y - 2, A[0], A[1], { bub: A[2] }); NP(lv, x + 60, y - 2, B[0], B[1], { bub: B[2], flip: true });
  E(lv, x, y, 90, o.par ? 235 : 90, t => {
    ell(0, 0, 18, 5, o.c || C.lav); ln(0, 0, 0, -54, 4.4); ell(0, -56, 36, 9.5, o.c || C.white); p('M-36,-56 Q-36,-51 0,-46 Q36,-51 36,-56', 0, 1.3); if (o.par) ln(0, -58, 0, -196, 3); at(0, -60, () => goods(t));
    if (o.par) { const w = 82, n = 6; for (let i = 0; i < n; i++) { const a = -w + i * 2 * w / n, b = a + 2 * w / n; g.beginPath(); g.moveTo(0, -216); g.quadraticCurveTo(a * .72, -205, a, -170); g.quadraticCurveTo((a + b) / 2, -162, b, -170); g.quadraticCurveTo(b * .72, -205, 0, -216); fs(o.par[i % 2], 1.4); } ell(0, -217, 3.4, 3.4, o.par[1], 1.3); }
  });
}
const balloon = (c, r = 13) => { ell(0, 0, r, r * 1.18, c); p(`M-2,${r * 1.18} L2,${r * 1.18} L0,${r * 1.18 - 3}Z`, c, 1); p(`M${-r * .5},${-r * .4} Q${-r * .55},${-r * .75} ${-r * .15},${-r * .85}`, 0, 1.8, C.white); };

// ========== 1. Кофейный киоск ==========
stall(1, 1360, 1060, {
  w: 236, sign: 'кофе', a1: C.coral, a2: C.white, c1: C.yel,
  back: () => { rr(-96, -160, 74, 5, 1, C.lav); for (let i = 0; i < 5; i++) at(-88 + i * 15, -167, () => i % 2 ? F.mug() : F.bottle([C.blue, C.coral, C.yel][i % 3]), .72); },
  vendor: t => at(48, -8, () => person({ skin: 'c', hair: 'bun', hc: C.coral, top: C.white, pat: 'stripes', pc: C.pink, apron: C.blue, slv: 'short' }, { t, ...giver(8, 0, () => F.cup())(t) })),
  goods: t => { at(-70, 0, () => { box(-28, -40, 50, 40, 16, C.blue, C.dark, C.lav); rr(-20, -32, 34, 12, 2, C.white, 1.2); ell(-14, -26, 2, 2, C.coral, 0); ell(-6, -26, 2, 2, C.yel, 0); p('M-10,-14 L-10,-8 M4,-14 L4,-8', 0, 2.6); at(-10, -2, F.mug, .7); F.steam(t, -10, -4); }); at(4, -4, () => { F.plate(); at(-4, -6, F.loaf, .6); at(6, -5, F.loaf, .6); }); at(102, -5, F.cup, .8); at(90, -5, F.cup, .8); },
  front: () => { for (let i = 0; i < 9; i += 2) p(`M${-118 + i * 26.2},-58 h26.2 v58 h-26.2Z`, C.coral, 1.2); ell(0, -29, 24, 20, C.white); at(0, -27, F.mug, 1.7); }
});
NP(1, 1522, 1074, { skin: 'a', hair: 'short', hc: C.dark, top: C.coral, slv: 'long', bot: C.blue, shoe: C.white, specs: 1 }, taker(8, 0, () => F.cup()), { flip: true, sync: 1, bub: ['heart', 9] });
cafe(1, 1690, 1210,
  [{ skin: 'd', hair: 'puffs', hc: C.dark, top: C.yel, bot: C.coral, bk: 'pants', shoe: C.white, slv: 'short' }, talker, [['dots', 'ha', 'heart'], 6]],
  [{ skin: 'b', hair: 'side', hc: C.yel, top: C.lav, slv: 'long', bot: C.dark, shoe: C.coral, stache: C.yel }, eater(() => at(2, -2, F.loaf, .6), 4), [['dots', 'note'], 9]],
  t => { at(-24, -3, F.mug, .8); F.steam(t, -24, -3); at(25, -1, F.plate, .7); at(1, 0, () => T('newspaper', .82)); }, { par: [C.blue, C.yel], c: C.white });
tree(1, 1150, 985, C.pink); tree(1, 1800, 960, C.lav, 1.05); bush(1, 1810, 985, C.blue, .8); board(1, 1205, 1108); pot(1, 1500, 1010); pot(1, 1165, 1262, C.yel); grass(1, 1590, 960); grass(1, 1290, 1270, C.yel); grass(1, 1810, 1275); lamp(1, 1580, 1000);
E(1, 1470, 1235, 46, 60, t => dog(t, C.lav, { spots: C.white }), { say: 'heart' });
WK(1, { s: .68, hs: 1.3, skin: 'a', hair: 'pony', hc: C.coral, top: C.yel, bk: 'dress', pat: 'dots', pc: C.coral, shoe: C.blue }, [[1240, 1185], [1410, 1165], [1400, 1290], [1240, 1290]], 34, { loop: true, pose: t => ({ N: [-26, -128], Ni: () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(5, -30, Math.sin(t * 2) * 6, -58); fs(0, 1.3); at(Math.sin(t * 2) * 6, -74, () => balloon(C.blue, 14)); } }) });
E(1, 1330, 1150, 24, 40, t => bird(t, C.white, pulse(cyc(t, 2.3), .2, .5, .1))); E(1, 1365, 1140, 24, 40, t => bird(t, C.lav, pulse(cyc(t, 3.1, 1), .4, .75, .1)));

// ========== 2. Булочная и дорога ==========
stall(2, 2010, 1050, {
  w: 240, sign: 'булочная', a1: C.blue, a2: C.coral, c1: C.pink, sc: { w: 150, c: C.blue },
  back: () => { for (let i = 0; i < 6; i++) at(-88 + i * 12, -118 + (i % 2) * 5, F.baguette, 1); box(-98, -108, 74, 30, 10, C.yel, C.coral, C.dark); },
  vendor: t => flip(-22, -8, () => person({ skin: 'a', hair: 'short', hc: C.dark, stache: C.dark, top: C.white, pat: 'stripes', pc: C.dark, slv: 'long', scarf: C.coral, hat: 'chef' }, { t, seed: 2, ...giver(9, 3, () => at(0, -4, F.baguette, .8), [50, -88])(t) })),
  goods: () => { row(4, 22, 25, i => at(0, -4, F.loaf)); row(3, 34, 25, i => at(0, -13, F.loaf)); at(47, -22, F.loaf); at(-100, -2, () => { F.plate(); for (const [a, b] of [[-6, -5], [5, -5], [0, -11]]) at(a, b, () => cloud(0, 0, 5, 4, 6, C.pink, 1.2)); }); },
  front: () => { p('M-104,-46 h208 v34 h-208Z', C.white, 1.3); row(8, -88, 25, i => at(0, -28, i % 3 ? (i % 3 > 1 ? () => at(0, 0, F.loaf, .75) : () => { ell(0, 0, 8, 7, C.pink, 1.3); ell(0, 0, 2.5, 2, C.white, 1); }) : () => at(0, 3, F.burger, .7))); }
});
NP(2, 1868, 1066, { skin: 'b', hair: 'bob', hc: C.dark, top: C.white, pat: 'stripes', pc: C.coral, slv: 'long', bot: C.blue, shoe: C.coral, hat: 'beret', hatc: C.coral, wide: 1 }, taker(9, 3, () => at(0, -4, F.baguette, .8), [48, -106]), { sync: 1, bub: ['heart', 8] });
E(2, 2120, 1240, 50, 60, t => { const j = Math.abs(Math.sin(t * 3.2)) * pulse(cyc(t, 5), .1, .6, .1) * 14; g.translate(0, -j); dog(t, C.blue, { ear: C.coral, mouth: () => T('croissant', 1.05) }); });
NP(2, 1985, 1255, { skin: 'c', hair: 'afro', hc: C.dark, top: C.coral, jacket: C.white, slv: 'long', bot: C.yel, shoe: C.blue, wide: 1 }, t => ({ F: [44, -92 + Math.sin(t * 6) * 6], talk: cyc(t, 4) < .6, N: [-22, -76] }), { bub: ['wow', 6] });
tree(2, 2155, 960, C.pink, .95); lamp(2, 1900, 1355); lamp(2, 1130, 1360); bush(2, 2150, 1350, C.lav); barrel(2, 2148, 1085); grass(2, 1900, 960, C.yel); grass(2, 1880, 1195); board(2, 1890, 1130, 'хлеб');
function bike(t, sp, st, basket, c = C.coral) {
  const a = t * sp / 27, W = x => at(x, -27, () => { ell(0, 0, 27, 27, null, 5); ell(0, 0, 27, 27, null, 2); g.save(); g.rotate(a); for (let i = 0; i < 6; i++) { const q = i * Math.PI / 6; ln(Math.cos(q) * 25, Math.sin(q) * 25, -Math.cos(q) * 25, -Math.sin(q) * 25, .8); } g.restore(); ell(0, 0, 3.4, 3.4, c); });
  const ped = k => [2 + Math.cos(a * .8 + k) * 10, -24 + Math.sin(a * .8 + k) * 10];
  W(-42); W(46); const bar = (d) => { p(d, 0, 6); p(d, 0, 3, c); }; bar('M-42,-27 L-16,-66 L34,-68 L2,-24 L-42,-27 M-16,-66 L2,-24 M46,-27 L32,-78'); p('M32,-78 L24,-86 L18,-85', 0, 3.4); p('M-28,-72 Q-16,-78 -4,-71 Q-14,-66 -28,-72Z', C.dark); ell(2, -24, 6, 6, C.yel);
  const f1 = ped(0), f2 = ped(Math.PI);
  at(-14, 0, () => person(st, { t, hip: -78, feet: [[f1[0] + 14, f1[1] + 5], [f2[0] + 14, f2[1] + 5]], F: [38, -70], N: [36, -68], lean: .14 }));
  at(48, -70, () => { if (basket) basket(); p('M-14,-4 L16,-4 L12,16 L-10,16Z', C.yel); p('M-12,3 L14,3 M-11,9.5 L13,9.5 M-5,-4 L-3,16 M5,-4 L4,16', 0, 1); });
}
E(2, 0, 0, 80, 180, t => bike(t, 74, { skin: 'a', hair: 'long', hc: C.coral, top: C.lav, slv: 'short', bot: C.yel, bk: 'shorts', shoe: C.coral, hat: 'straw', hatc: C.white, pack: C.blue }, () => { at(-6, -7, F.baguette, .7, -.3); at(5, -10, () => T('pineapple', .95), 1, .1); }), { pos: roadPos(1438, 74, .35), npc: true });
E(2, 0, 0, 40, 150, t => { ell(-10, -4, 4, 4, C.coral); ell(12, -4, 4, 4, C.coral); rr(-22, -11, 46, 5, 2.5, C.lav); g.translate(0, -10 - Math.max(0, Math.sin(t * 1.3)) * 3); person({ skin: 'd', hair: 'curly', hc: C.dark, top: C.white, pat: 'waves', pc: C.coral, bot: C.blue, bk: 'shorts', shoe: C.yel, hat: 'helmet', hatc: C.yel, socks: 1 }, { t, feet: [[13, 0], [-12, 0]], F: [36, -88 + Math.sin(t * 2) * 5], N: [-34, -86 - Math.sin(t * 2) * 5], lean: .07 }); }, { pos: roadPos(1462, 104, .75, -1), npc: true });
WK(2, { skin: 'b', hair: 'pony', hc: C.dark, top: C.dark, bot: C.pink, bk: 'skirt', shoe: C.dark, bag: C.yel, slv: 'long' }, [[1170, 1335], [2080, 1345]], 42, { pose: t => ({ F: [18, -92], Fi: () => F.cup(), fFront: true }), off: .2 });

// ========== 3. Гигантский рожок ==========
E(3, 810, 1140, 150, 370, t => {
  ell(6, 0, 100, 12, C.bg2, 0);
  p('M-104,-190 L104,-190 L46,-8 Q0,8 -46,-8Z', C.yel, 2); clipTo('M-104,-190 L104,-190 L46,-8 Q0,8 -46,-8Z', () => { for (let i = -8; i < 9; i++) { ln(i * 30 - 70, -200, i * 30 + 50, 10, 1.4); ln(i * 30 + 70, -200, i * 30 - 50, 10, 1.4); } });
  const w = Math.sin(t * 1.1) * 1.5; cloud(0, -205, 112, 26, 11, C.white, 2, 1.25); cloud(w * .4, -242, 88, 30, 9, C.white, 2, 1.2); cloud(w, -282, 58, 28, 8, C.white, 2, 1.2); p(`M-34,-300 Q-20,-338 16,-346 Q6,-326 36,-302Z`, C.white, 2); p('M-34,-298 L36,-298 L30,-280 L-30,-280Z', C.white, 0);
  const r = rnd(7); for (let i = 0; i < 34; i++) { const y = -318 + r() * 118, hw = 24 + (y + 318) * .72, x = (r() * 2 - 1) * hw; at(x, y, () => rr(-5, -2, 10, 4, 2, [C.coral, C.blue, C.yel][i % 3], 1), 1, r() * 3); }
  ell(32, -340, 12, 12, C.coral, 2); p('M34,-352 Q38,-366 50,-368', 0, 2);
  rr(-62, -170, 124, 82, 5, C.pink, 2); g.save(); g.beginPath(); g.rect(-62, -169, 124, 81); g.clip(); at(-8, -2, () => person({ beast: 'bear', bc: C.white, top: C.coral, apron: C.white, slv: 'short' }, { t, ...giver(7, 1, () => F.cone(C.coral), [44, -92])(t) }), .98); g.restore();
  rr(-62, -170, 124, 82, 5, null, 2); rr(-72, -92, 144, 10, 3, C.lav, 1.8); rr(-70, -192, 140, 24, 6, C.coral, 1.8); txt('мороженое', 0, -181, 18, C.white, 'Pacifico', 400); at(-52, -104, F.cone, .8); at(-40, -104, () => F.cone(C.lav), .8);
});
NP(3, 900, 1160, { skin: 'c', hair: 'wavy', hc: C.lav, top: C.yel, bot: C.blue, shoe: C.pink, slv: 'long', bag: C.coral }, taker(7, 1, () => F.cone(C.coral), [46, -112]), { flip: true, sync: 1, bub: ['heart', 7] });
WK(3, { s: .7, hs: 1.3, skin: 'd', hair: 'puffs', hc: C.dark, top: C.white, pat: 'stripes', pc: C.coral, bk: 'skirt', bot: C.yel, shoe: C.coral, socks: 1 }, [[700, 1330], [940, 1345], [980, 1215], [730, 1230]], 40, { loop: true, pose: () => ({ F: [30, -108], Fi: () => at(0, -14, () => T('lollipop', 1.25)) }) });
NP(3, 1005, 1262, { s: .66, hs: 1.32, skin: 'a', hair: 'spiky', hc: C.yel, top: C.blue, bot: C.coral, bk: 'shorts', shoe: C.white }, t => ({ F: [13, -112], N: [2, -114], closed: true, talk: true, tilt: Math.sin(t * 6) * .06 }), { flip: true, bub: ['wow', 5] });
E(3, 962, 1286, 22, 24, () => T('icecream', 1));
for (const [x, y, o] of [[668, 1190, 0], [720, 1172, 1.6]]) E(3, x, y, 30, 60, t => { const k = t * 4 + o; g.translate(Math.sin(k) * 5, -Math.abs(Math.cos(k)) * 9); g.rotate(Math.sin(k) * .13); p('M-7,-6 L-9,4 M7,-6 L9,4 M-17,-22 L-26,-32 M17,-22 L26,-30', 0, 2.4); p('M0,-3 Q-22,-16 -17,-34 Q0,-44 17,-34 Q22,-16 0,-3Z', C.coral); p('M-15,-34 L-5,-34 L0,-26 L5,-34 L15,-34 L0,-44Z', C.blue); ell(-5, -22, 1.6, 2, C.ink, 0); ell(5, -22, 1.6, 2, C.ink, 0); p('M-3,-17 Q0,-13 3,-17', 0, 1.4); for (const [a, b] of [[-11, -26], [11, -27], [-7, -12], [7, -12]]) ell(a, b, 1, 1.5, C.yel, 0); }, { say: 'note' });
tree(3, 672, 930, C.lav, 1.1); tree(3, 1010, 900, C.pink, .9); bush(3, 1040, 1010, C.blue, .8); E(3, 1186, 1292, 20, 20, () => T('key', .9, .4)); pot(3, 952, 1050, C.coral); lamp(3, 640, 1355); grass(3, 760, 1215, C.yel); bush(3, 648, 1300, C.pink, .7);
cafe(3, 1010, 1135, [{ s: .95, skin: 'b', hair: 'curly', hc: C.yel, top: C.lav, bot: C.coral, shoe: C.dark }, eater(() => F.cone(C.pink), 3.4), ['note', 9]], [{ beast: 'rabbit', bc: C.white, top: C.blue, bot: C.pink, shoe: C.yel, slv: 'long' }, talker, [['ice', 'ha'], 6]], () => { at(-14, -4, () => F.glass(C.coral)); at(12, -4, () => F.glass(C.blue)); }, { c: C.pink });

// ========== 4. Рыночный ряд ==========
E(4, 850, 640, 140, 290, t => { // гриб-прилавок
  ell(4, 0, 90, 10, C.bg2, 0); p('M-60,-2 L-52,-54 M60,-2 L52,-54', 0, 4); p('M-16,-2 Q-20,-90 -26,-190 L26,-190 Q18,-90 18,-2Z', C.yel, 1.8);
  ell(0, -60, 108, 22, C.blue, 1.8); p('M-108,-60 Q-104,-36 0,-34 Q104,-36 108,-60', C.lav, 1.8); ell(0, -62, 100, 18, C.dark, 1.4);
  const r = rnd(3); const put = (x, y, f, s = 1) => at(x, y, f, s); for (let i = 0; i < 9; i++) put(-86 + i * 6.8, -66 - (i % 2) * 8, () => F.lemon(), 1); for (let i = 0; i < 8; i++) put(20 + i * 9, -64 - (i % 2) * 9, () => F.apple(i % 3 ? C.coral : C.pink), 1.1); for (let i = 0; i < 7; i++) put(-70 + i * 9, -53 - (i % 2) * 5, () => F.plum(), 1); at(8, -56, () => T('avocado', .74, .4)); for (let i = 0; i < 6; i++) put(26 + i * 11, -51 - (i % 2) * 5, () => F.berry(), 1.1);
  p('M-126,-172 Q-120,-262 0,-268 Q120,-262 126,-172 Q60,-152 0,-154 Q-60,-152 -126,-172Z', C.coral, 2); for (const [x, y, a, b] of [[-70, -205, 16, 12], [-14, -238, 20, 11], [48, -196, 18, 14], [92, -190, 9, 9], [-22, -182, 10, 8], [62, -236, 11, 7], [-102, -180, 8, 6]]) ell(x, y, a, b, C.white, 1.3);
});
NP(4, 720, 660, { skin: 'a', hair: 'bun', hc: C.lav, top: C.lav, bot: C.coral, bk: 'skirt', apron: C.yel, slv: 'long', shoe: C.blue, specs: 1 }, t => { const k = pulse(cyc(t, 5), .2, .7, .15); return { F: mix([24, -70], [48, -88], k), Fi: k > .3 ? () => F.apple() : 0, talk: k > .5 }; }, { bub: ['heart', 9] });
NP(4, 985, 668, { beast: 'croc', bc: C.blue, top: C.yel, slv: 'long', bot: C.coral, shoe: C.white, bag: C.pink }, chat(2), { flip: true, bub: [['dots', 'q'], 7] });
stall(4, 1300, 600, { w: 210, sign: 'цветы', a1: C.lav, a2: C.white, c1: C.lav, c4: C.pink, sc: { c: C.blue },
  back: () => { for (let i = 0; i < 7; i++) at(-84 + i * 13, -100 - (i % 3) * 9, () => F.flower([C.coral, C.yel, C.pink][i % 3], 6)); box(-92, -92, 92, 26, 8, C.coral, C.blue, C.dark); },
  vendor: t => at(34, -8, () => person({ beast: 'flower', bc: C.white, top: C.blue, slv: 'long', apron: C.white }, { t, ...giver(8, 5, () => F.tulips(), [48, -90])(t) })),
  goods: () => { for (const [x, c] of [[-86, C.coral], [-62, C.yel], [-38, C.pink], [-14, C.lav]]) at(x, 0, () => { for (const a of [-6, 0, 6]) at(a, -22 - (a ? 0 : 5), () => F.flower(c, 5)); p('M-9,-14 L9,-14 L7,2 L-7,2Z', C.white, 1.4); }); } });
NP(4, 1445, 620, { skin: 'd', hair: 'bald', top: C.yel, beard: C.dark, bot: C.coral, slv: 'long', shoe: C.blue }, taker(8, 5, () => F.tulips(), [48, -106]), { flip: true, sync: 1, bub: ['heart', 6] });
stall(4, 1720, 620, { w: 270, sign: 'рынок', a1: C.coral, a2: C.blue, c1: C.yel, c4: C.yel, sc: { c: C.coral },
  vendor: t => { at(-60, -8, () => person({ skin: 'b', hair: 'side', hc: C.dark, top: C.white, slv: 'short', apron: C.coral, hat: 'cap', hatc: C.blue }, { t, seed: 1, F: [28 + Math.sin(t * 2) * 8, -78], Fi: () => F.lemon(), N: [8, -76], talk: cyc(t, 5) < .5 })); flip(60, -8, () => person({ skin: 'c', hair: 'braids', hc: C.dark, top: C.pink, slv: 'long' }, { t, seed: 3, ...wave(t) })); },
  goods: () => { for (const [x, f, c] of [[-128, F.lemon, C.lav], [-74, F.apple, C.coral], [-20, F.plum, C.lav], [34, F.mush, C.coral], [86, F.berry, C.lav]]) at(x, 0, () => { box(0, -14, 42, 14, 16, c, C.blue, C.dark, 1.3); for (let i = 0; i < 9; i++) at(8 + (i % 5) * 8.6 + (i > 4 ? 4 : 0), -17 - (i > 4 ? 8 : 0), f, .82); }); } });
crate(4, 1905, 650, t => { const k = pulse(cyc(t, 7), .15, .7, .08); g.save(); g.beginPath(); g.rect(-60, -110, 120, 79); g.clip(); at(8, -34 + (1 - k) * 34, () => { if (k > .1) T('cat', 1.05); }); g.restore(); }, 58, C.yel, { w: 60, h: 90 });
crate(4, 1960, 640, () => { for (let i = 0; i < 6; i++) at(-18 + (i % 4) * 14 + (i > 3 ? 7 : 0), -32 - (i > 3 ? 9 : 0), () => F.apple(C.pink)); }, 54);
E(4, 2080, 640, 90, 190, t => { // игрушки
  box(-70, -56, 130, 56, 26, C.coral, C.blue, C.pink); txt('игрушки', -5, -28, 24, C.white, 'Pacifico', 400); at(-48, -72, F.gift); at(-20, -72, () => { BEASTsmall('bear', C.yel, t); }); at(12, -72, () => BEASTsmall('rabbit', C.white, t)); at(70, -76, () => { ell(0, 0, 9, 9, C.blue); p('M-9,0 Q0,5 9,0', 0, 1.6, C.yel); }); at(41, -80, () => T('rocket', .85, .15)); });
function BEASTsmall(k, c, t) { at(0, -6, () => { ell(0, 14, 9, 10, c, 2); BEAST[k](c, { t, seed: 4 }); }, .62); }
NP(4, 2188, 662, { s: .7, hs: 1.3, skin: 'a', hair: 'short', hc: C.coral, top: C.lav, bot: C.dark, shoe: C.yel }, t => ({ F: [40, -120 + Math.sin(t * 5) * 4], talk: true }), { flip: true, bub: ['wow', 6] });
WK(4, { beast: 'bear', bc: C.pink, top: C.white, pat: 'flowers', pc: C.blue, bot: C.blue, bk: 'shorts', shoe: C.coral, s: 1.03 }, [[1040, 730], [1560, 728], [2060, 735]], 38, { pose: () => ({ onHead: () => at(4, -7, () => T('sunglasses', .98)) }), off: .1 });
WK(4, { skin: 'b', hair: 'long', hc: C.dark, top: C.coral, bk: 'dress', len: -22, pat: 'dots', pc: C.white, shoe: C.dark, hat: 'sun', hatc: C.yel }, [[1088, 360], [1070, 560], [1095, 800], [1085, 1180]], 36, { pose: () => ({ F: [13, -76], N: [2, -72], Fi: () => at(-1, -9, () => T('watermelon', 1)), fFront: true }), off: .3 });
tree(4, 680, 500, C.pink, 1.1); tree(4, 1530, 470, C.lav, 1); tree(4, 1050, 440, C.blue, .8, 1); tree(4, 2170, 480, C.pink, .9); tree(4, 1930, 470, C.lav, .9); pot(4, 1180, 650, C.yel); bush(4, 1560, 690, C.pink, .7); lamp(4, 1190, 480); grass(4, 760, 740); grass(4, 1630, 400, C.yel); grass(4, 890, 400, C.yel); grass(4, 1400, 720);
bunting(4, 1190, 330, 1530, 350, 26, i => { if (i !== 7) return false; let ok; at(0, 14, () => { ok = T('sock', .85); }); return ok; });

// ========== 5. Фургон с хот-догами ==========
E(5, 2470, 670, 230, 330, t => {
  const j = Math.sin(t * 7) * .5; ell(0, 2, 200, 12, C.bg2, 0); g.translate(0, j);
  p('M-190,-26 L-190,-160 Q-190,-196 -156,-196 L64,-196 Q104,-194 130,-126 L172,-112 Q196,-104 196,-76 L196,-26Z', C.coral, 2); p('M-190,-26 L-190,-54 L196,-54 L196,-26Z', C.yel, 1.8); p('M-190,-74 Q-170,-90 -150,-74 T-110,-74 T-70,-74 T-30,-74 T10,-74 T50,-74 T90,-74 T130,-74 T170,-74 L196,-74 L196,-54 L-190,-54Z', C.pink, 1.4);
  p('M66,-182 Q94,-178 114,-124 L66,-124Z', C.blue, 1.8); p('M76,-172 L92,-134', 0, 2.4, C.lav); ell(188, -72, 7, 10, C.white, 1.6); p('M38,-186 L38,-54', 0, 1.4); rr(48, -106, 14, 4, 2, C.white, 1.2);
  rr(-168, -178, 184, 92, 4, C.pink, 1.8); g.save(); g.beginPath(); g.rect(-167, -177, 182, 91); g.clip();
  at(-112, -4, () => person({ beast: 'dog', bc: C.yel, top: C.white, slv: 'short', hat: 'paper' }, { t, ...giver(8, 2, () => F.hotdog(), [40, -86])(t) })); flip(-30, -4, () => person({ beast: 'dog', bc: C.lav, top: C.white, slv: 'short', hat: 'paper' }, { t, seed: 2, F: [22 + Math.sin(t * 4) * 9, -80], Fi: () => F.bottle(C.yel), N: [0, -78] })); g.restore();
  rr(-168, -178, 184, 92, 4, null, 1.8); rr(-176, -90, 200, 9, 3, C.white, 1.7); at(-150, -100, () => F.bottle(C.blue), .75); at(-138, -100, () => F.bottle(C.yel), .75);
  p('M-182,-196 L30,-196 L40,-180 L-192,-180Z', C.white, 1.6); for (let i = 0; i < 6; i++) p(`M${-182 + i * 36},-196 h18 l1,16 h-19Z`, C.blue, 1.2);
  at(-60, -226, () => { rr(-92, -8, 190, 32, 16, C.yel, 2); rr(-106, -24, 218, 32, 16, C.coral, 2); p('M-88,-8 Q-72,-24 -56,-8 T-24,-8 T8,-8 T40,-8 T72,-8 T96,-10', 0, 6); p('M-88,-8 Q-72,-24 -56,-8 T-24,-8 T8,-8 T40,-8 T72,-8 T96,-10', 0, 3, C.yel); });
  txt('хот-доги', 117, -88, 17, C.white, 'Pacifico', 400);
  for (const x of [-118, 116]) { ell(x, -22, 28, 28, C.dark, 1.8); ell(x, -22, 14, 14, C.lav, 1.6); ell(x, -22, 4, 4, C.white, 1.2); }
});
NP(5, 2275, 690, { skin: 'd', hair: 'pony', hc: C.dark, top: C.white, bot: C.coral, bk: 'skirt', socks: 1, shoe: C.yel, bag: C.lav }, t => { const s = G1(cyc(t, 8, 2)); return { ...taker(8, 2, () => F.hotdog(), [46, -118])(t) }; }, { sync: 1, bub: ['burger', 8] });
NP(5, 2222, 705, { beast: 'cat', bc: C.yel, top: C.blue, pat: 'stripes', pc: C.lav, slv: 'long', bot: C.pink, shoe: C.dark, tail: C.yel }, phone, { bub: ['ha', 9] });
cafe(5, 2370, 910, [{ skin: 'a', hair: 'long', hc: C.yel, top: C.blue, bot: C.pink, shoe: C.coral, slv: 'long' }, eater(() => at(4, 0, F.hotdog, .62), 3.6), ['note', 8]], [{ skin: 'c', hair: 'short', hc: C.dark, beard: C.dark, top: C.coral, jacket: C.white, slv: 'long', bot: C.blue, shoe: C.yel, hat: 'bucket', hatc: C.yel }, talker, [['dots', 'ha'], 6]], () => { at(-17, -5, () => F.glass(C.blue)); at(12, 1, () => { F.plate(); at(0, -5, F.burger, .8); }); }, { par: [C.coral, C.white] });
cafe(5, 2570, 1120, [{ beast: 'frog', bc: C.lav, top: C.yel, bot: C.dark, shoe: C.coral, slv: 'short' }, talker, [['dots', 'wow'], 6]], [{ skin: 'b', hair: 'bob', hc: C.coral, top: C.lav, pat: 'dots', pc: C.blue, bot: C.yel, shoe: C.dark, slv: 'long' }, eater(() => F.pizza(), 4.4), ['heart', 9]], () => { at(-20, -6, () => F.bottle(C.blue), .72); at(-8, -6, () => F.bottle(C.yel), .72); at(5, -11, () => T('ketchup', .76)); at(22, 0, F.plate, .7); }, { par: [C.yel, C.blue], c: C.pink });
WK(5, { skin: 'a', hair: 'pony', hc: C.lav, top: C.yel, bot: C.coral, bk: 'shorts', socks: 1, shoe: C.blue, hat: 'helmet', hatc: C.coral }, [[2260, 1260], [2660, 1240], [2640, 1000], [2470, 1010], [2250, 1030]], 78, { loop: true, pose: (t, e) => ({ legs: 0, feet: [[10 + Math.sin(t * 3) * 12, -4], [-10 - Math.sin(t * 3) * 10, -4 - Math.max(0, Math.sin(t * 3)) * 7]], lean: .12, F: [32, -78 - Math.sin(t * 3) * 10], N: [-30, -72 + Math.sin(t * 3) * 10] }) });
E(5, 2320, 1210, 34, 110, t => { const k = t * 5; g.translate(0, -Math.abs(Math.sin(k)) * 5); g.rotate(Math.sin(k) * .05); p('M-7,-14 L-9,0 M7,-14 L9,0', 0, 3.4); ell(-11, 0, 7, 3.6, C.blue); ell(12, 0, 7, 3.6, C.blue); g.beginPath(); g.moveTo(16, -52); g.lineTo(30, -66 + Math.sin(k) * 9); g.moveTo(-16, -52); g.lineTo(-30, -44 - Math.sin(k) * 9); fs(0, 3); rr(-20, -84, 40, 72, 19, C.yel); rr(-12, -98, 24, 92, 12, C.coral); p('M2,-90 Q-8,-80 1,-72 T1,-54 T1,-36 T0,-18', 0, 3.2, C.yel); ell(-4, -78, 5.4, 5.4, C.white); ell(6, -78, 5.4, 5.4, C.white); ell(-3, -78, 1.8, 1.8, C.ink, 0); ell(7, -78, 1.8, 1.8, C.ink, 0); p('M-4,-66 Q1,-61 6,-66', 0, 1.6); }, { say: 'ha' });
WK(5, { skin: 'a', hair: 'side', hc: C.dark, top: C.white, pat: 'flowers', pc: C.coral, bot: C.lav, bk: 'shorts', socks: 1, shoe: C.dark, hat: 'bucket', hatc: C.blue }, [[640, 1372], [1000, 1368], [1600, 1360]], 33, { pose: () => ({ F: [18, -84], N: [6, -82], Fi: () => at(-3, -2, () => T('camera', .82)), fFront: true }), off: .55 });
E(5, 1240, 712, 26, 24, () => T('bone', .9, -.3)); E(5, 2152, 1102, 30, 60, () => at(0, -18, () => T('skateboard', 1, -1.25)));
tree(5, 2650, 480, C.lav, 1.1); tree(5, 2280, 420, C.blue, .85, 1); tree(5, 2660, 900, C.pink, 1); bush(5, 2250, 1130, C.pink, .8); bush(5, 2660, 1340, C.blue, .9); lamp(5, 2480, 1356); grass(5, 2420, 1300, C.yel); grass(5, 2550, 770); board(5, 2690, 700, 'соусы'); barrel(5, 2664, 1160, C.pink);
E(5, 2450, 1300, 60, 50, t => { const x = Math.sin(t * .7) * 14; g.translate(x, 0); g.scale(1, .8); g.save(); g.scale(1.35, 1); dog(t, C.coral, { ear: C.dark }); g.restore(); }, { say: 'heart' });

// ========== 6. Парк и пруд ==========
E(6, 1260, 1660, 380, 60, () => {}, {}); // место пруда: сам пруд рисуется на земле
for (const [x, sp, o, dy] of [[1080, .25, 0, 0], [1410, .2, 2, 20]]) E(6, x, 1745 + dy, 80, 40, (t, e) => { const a = t * sp + o, c = Math.cos(a); g.translate(Math.sin(a) * 60, Math.sin(t * 2) * 1); if (c < 0) g.scale(-1, 1); for (let i = 0; i < 3; i++) at(-i * 34, i * 3 + Math.sin(t * 2 + i) * 1.2, () => { ell(0, 2, 19, 3.5, C.white, 0); duckling(i ? C.white : C.pink); }, i ? .72 : 1); });
E(6, 1330, 1836, 60, 40, t => { g.translate(Math.sin(t * .3) * 34, Math.sin(t * 2.4) * 1.6); ell(0, 13, 20, 4, C.white, 0); T('duck', .92, Math.sin(t * 1.7) * .07); });
E(6, 1210, 1790, 90, 170, t => { const r = Math.sin(t * 1.2); g.translate(Math.sin(t * .15) * 50, r * 1.5); g.rotate(r * .015); ell(0, 6, 78, 8, C.white, 0);
  at(-14, 10, () => person({ skin: 'a', hair: 'bald', beard: C.lav, top: C.yel, slv: 'long', bot: C.blue, shoe: C.dark, hat: 'bucket', hatc: C.coral }, { t, hip: -34, F: [34, -84 + r * 3], N: [20, -76], fFront: true, Fi: () => { p('M-10,8 L58,-46', 0, 3); p('M-10,8 L58,-46', 0, 1.2, C.yel); g.beginPath(); g.moveTo(58, -46); g.quadraticCurveTo(66, 0, 68, 78 - r * 3); fs(0, .9); } }));
  p('M-72,-20 L62,-20 Q74,-22 80,-28 Q72,8 48,10 L-54,10 Q-70,6 -72,-20Z', C.coral, 1.8); p('M-71,-12 L70,-13', 0, 3.4, C.white); p('M-71,-14.5 L72,-15 M-70,-9.5 L68,-10.5', 0, 1.2); });
E(6, 1450, 1800, 70, 90, t => { const f = cyc(t, 4.6), k = clamp((f - .1) / .36, 0, 1); if (k > 0 && k < 1) { const x = lerp(-34, 34, k), y = -Math.sin(k * Math.PI) * 74; g.save(); g.beginPath(); g.rect(-80, -120, 160, 124); g.clip(); at(x, y + 6, () => T('fish', 1.1, lerp(-.9, .9, k))); g.restore(); } const s = f > .46 && f < .8 ? (f - .46) / .34 : f < .22 ? f / .22 : 0; if (s) { g.globalAlpha = 1 - s; ell(f > .4 ? 34 : -34, 4, 10 + s * 24, 3 + s * 6, null, 1.8); g.globalAlpha = 1; } });
E(6, 1880, 1800, 130, 60, () => { p('M-104,0 L-66,-52 L104,-52 L74,0Z', C.white, 1.8); clipTo('M-104,0 L-66,-52 L104,-52 L74,0Z', () => { for (let i = 0; i < 5; i++) p(`M${-104 + i * 40},0 l38,-52 h18 l-38,52Z`, C.pink, 0); p('M-110,-14 h220 M-110,-32 h220', 0, 6, C.coral); }); p('M-104,0 L-66,-52 L104,-52 L74,0Z', 0, 1.8); at(0, -20, () => { F.plate(); at(-4, -7, F.loaf, .7); }); at(-32, -30, () => F.bottle(C.blue), .9); at(34, -14, () => T('cheese', .85)); at(24, -38, () => { box(-14, -12, 26, 14, 14, C.yel, C.coral, C.dark); p('M-10,-14 Q4,-38 18,-16', 0, 2.4); }); }, { sortY: -40 });
const sitG = f => t => ({ hip: -10, feet: [[34, 0], [28, 2]], ...f(t) });
NP(6, 1818, 1776, { skin: 'b', hair: 'wavy', hc: C.yel, top: C.coral, bot: C.blue, shoe: C.yel, slv: 'short' }, sitG(t => ({ F: [34, -88 + Math.sin(t * 4) * 6], N: [-24, -58], talk: cyc(t, 5) < .5 })), { bub: [['sun', 'heart'], 7] });
NP(6, 1950, 1778, { beast: 'rooster', bc: C.white, top: C.blue, slv: 'long', bot: C.dark, shoe: C.coral }, sitG(t => ({ F: mix([28, -76], MOUTH, pulse(cyc(t, 3.7), .3, .6, .12)), Fi: () => F.pizza(), N: [-22, -58], fFront: true })), { flip: true, bub: ['ha', 8] });
const ballF = t => cyc(t, 2.8);
const thrower = o => t => { const f = (ballF(t) + o) % 1, k = pulse(f, .86, 1.12, .1) + pulse(f, -.1, .12, .08); return { F: mix([24, -74], [38, -122], clamp(k, 0, 1)), N: mix([4, -72], [22, -120], clamp(k, 0, 1)), talk: k > .4 }; };
NP(6, 2210, 1830, { s: .72, hs: 1.28, skin: 'd', hair: 'braids', hc: C.dark, top: C.yel, bot: C.coral, bk: 'shorts', shoe: C.white }, thrower(0), { sync: 1 }); NP(6, 2440, 1830, { s: .72, hs: 1.28, skin: 'a', hair: 'curly', hc: C.coral, top: C.lav, pat: 'stripes', pc: C.white, bot: C.dark, bk: 'shorts', shoe: C.yel }, thrower(.5), { sync: 1, flip: true });
E(6, 2325, 1832, 120, 240, t => { const f = ballF(t), k = f < .5 ? f * 2 : 2 - f * 2; at(lerp(-80, 80, k), -94 - Math.sin(k * Math.PI) * 95, () => T('ball', .9, t * 3)); });
NP(6, 775, 1812, { skin: 'c', hair: 'bun', hc: C.dark, top: C.pink, slv: 'long', bot: C.blue, shoe: C.white, specs: 1 }, sitG(() => ({ F: [27, -80], N: [16, -78], tilt: .16, Fi: () => at(-3, -4, () => T('book', .92)), fFront: true })), { bub: ['dots', 9] });
bench(6, 2570, 1690);
NP(6, 2556, 1694, { skin: 'a', hair: 'long', hc: C.dark, top: C.yel, slv: 'long', bot: C.blue, shoe: C.coral, hat: 'straw', hatc: C.white }, t => ({ hip: -40, F: [28, -88], N: [6 + Math.sin(t * 9) * 3, -72 + Math.sin(t * 9) * 5], talk: cyc(t, 8) < .7, tilt: Math.sin(t * 3) * .07, Fi: () => at(-20, 12, () => { p('M-10,-9 Q0,-15 7,-6 L30,-22 L33,-18 L11,-1 Q13,10 1,12 Q-14,14 -16,3 Q-17,-6 -10,-9Z', C.coral); ell(-3, 2, 4, 4, C.dark, 1); }) }), { bub: ['note', 4] });
NP(6, 2470, 1716, { beast: 'shiba', bc: C.yel, top: C.white, bot: C.pink, shoe: C.blue, slv: 'short' }, t => ({ F: [28 + Math.sin(t * 8) * 7, -96], N: [22 - Math.sin(t * 8) * 7, -92], fFront: true, tilt: Math.sin(t * 4) * .08 }), { bub: ['heart', 6] });
WK(6, { skin: 'd', hair: 'bald', beard: C.dark, top: C.white, bot: C.pink, shoe: C.dark, slv: 'long' }, [[1700, 1950], [1670, 1720], [1690, 1560]], 32, { off: .1, pose: t => ({ N: [-24, -74], F: [18, -84], Fi: () => F.cup(), fFront: true }) });
WK(6, { skin: 'a', hair: 'pony', hc: C.coral, top: C.blue, bot: C.dark, bk: 'shorts', shoe: C.yel, hat: 'phones', hatc: C.yel }, [[660, 1580], [900, 1590], [1300, 1585], [1600, 1600]], 76, { pose: (t, e) => ({ F: [20 + Math.sin(t * 6) * 12, -84], N: [-10 - Math.sin(t * 6) * 12, -82], lean: .1 }) });
E(6, 0, 0, 24, 40, () => at(0, -10, () => T('snail', .72)), { pos: t => { const r = route([[1560, 1372], [1330, 1368]], 7)(t); return { ...r, dir: r.dir }; }, face: 1 });
tree(6, 700, 1740, C.pink, 1.25); tree(6, 1010, 1610, C.lav, .9); tree(6, 2120, 1690, C.pink, 1.1); tree(6, 2660, 1880, C.blue, 1.1, 1); tree(6, 905, 1975, C.blue, .8, 1); bush(6, 1610, 1940, C.lav); bush(6, 960, 1930, C.pink, .9); bush(6, 1560, 1680, C.blue, .7); lamp(6, 1780, 1600); lamp(6, 2350, 1600); grass(6, 2030, 1900, C.yel); grass(6, 2250, 1640); grass(6, 1800, 1920); grass(6, 2520, 1920, C.yel); grass(6, 1130, 1950); grass(6, 1950, 1620);
E(6, 2020, 1880, 34, 44, t => chicken(t, pulse(cyc(t, 2), .3, .7, .15))); E(6, 940, 1720, 30, 40, t => bird(t, C.white, pulse(cyc(t, 2.6), .3, .6, .1)));

// ========== 7. Улица вкусов ==========
E(7, 370, 720, 190, 260, t => { // фургончик тако
  ell(0, 2, 150, 11, C.bg2, 0); for (const x of [-70, 78]) { ell(x, -18, 24, 24, C.dark, 1.8); ell(x, -18, 11, 11, C.white, 1.4); }
  p('M-160,-30 L-160,-120 Q-156,-206 -70,-208 L84,-208 Q156,-206 160,-120 L160,-30Z', C.yel, 2); p('M-160,-30 L-160,-58 L-144,-48 L-128,-58 L-112,-48 L-96,-58 L-80,-48 L-64,-58 L-48,-48 L-32,-58 L-16,-48 L0,-58 L16,-48 L32,-58 L48,-48 L64,-58 L80,-48 L96,-58 L112,-48 L128,-58 L144,-48 L160,-58 L160,-30Z', C.coral, 1.6);
  p('M-140,-90 L-140,-122 Q-136,-168 -108,-168 Q-80,-168 -80,-122 L-80,-90Z', C.pink, 1.8); at(-110, -108, () => T('cactus', .9)); p('M-146,-90 L-74,-90', 0, 3);
  rr(-56, -174, 180, 88, 4, C.pink, 1.8); g.save(); g.beginPath(); g.rect(-55, -173, 178, 87); g.clip(); at(-6, -4, () => person({ skin: 'b', hair: 'braids', hc: C.dark, top: C.blue, slv: 'short' }, { t, F: [24 + Math.sin(t * 5) * 6, -82], N: [2, -78], Fi: () => F.pizza(), talk: cyc(t, 6) < .3 })); at(66, -4, () => person({ skin: 'c', hair: 'short', hc: C.dark, stache: C.dark, top: C.coral, slv: 'long' }, { t, seed: 5, ...giver(8, 6, () => at(0, 0, F.bowl, .9), [46, -88])(t) })); g.restore(); rr(-56, -174, 180, 88, 4, null, 1.8);
  rr(-66, -90, 200, 9, 3, C.lav, 1.7); p('M-62,-176 L130,-176 L150,-212 L-52,-212Z', C.lav, 1.8); txt('тако', 48, -194, 23, C.dark, 'Pacifico', 400); row(5, -54, 17, i => i !== 9 && at(0, -98, () => F.bottle([C.coral, C.yel, C.blue][i % 3]), .62)); });
NP(7, 555, 742, { skin: 'a', hair: 'afro', hc: C.coral, top: C.lav, bk: 'dress', pat: 'waves', pc: C.white, shoe: C.yel, boots: 1 }, taker(8, 6, () => at(0, 0, F.bowl, .9), [48, -112]), { flip: true, sync: 1, bub: ['heart', 7] });
E(7, 340, 1090, 180, 260, t => { // лапша
  ln(-96, -40, -96, -212, 3.4); ln(76, -40, 76, -212, 3.4); at(0, 0, () => { person({ skin: 'a', hair: 'bun', hc: C.blue, top: C.yel, slv: 'short', apron: C.white }, { t, F: [30 + Math.sin(t * 2.4) * 10, -88 + Math.cos(t * 2.4) * 4], N: [6, -78], Fi: () => p('M0,2 L10,18 M4,0 L14,16', 0, 2.2) }); });
  box(-120, -66, 226, 46, 26, C.lav, C.blue, C.white, 1.8); for (const x of [-80, 74]) { ell(x, -20, 24, 24, C.bg, 4); ell(x, -20, 24, 24, null, 1.5); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; ln(x + Math.cos(a) * 23, -20 + Math.sin(a) * 23, x - Math.cos(a) * 23, -20 - Math.sin(a) * 23, 1); } ell(x, -20, 4, 4, C.coral); }
  at(48, -72, () => { p('M-24,-18 L24,-18 L21,4 L-21,4Z', C.coral, 1.7); ell(0, -18, 24, 6, C.yel, 1.5); F.steam(t, -8, -16); F.steam(t + 1, 9, -16); }); at(-84, -76, F.bowl); at(-84, -84, F.bowl); at(-56, -76, () => F.bowl(C.blue)); at(-26, -72, () => { F.plate(); at(0, -9, () => T('onigiri', .72)); }); at(4, -76, () => at(0, 0, F.bowl, .8));
  p('M-110,-212 L94,-212 L94,-178 L-110,-178Z', C.white, 1.8); txt('лапша', -8, -195, 25, C.coral, 'Pacifico', 400); for (const x of [-84, 70]) at(x, -160, () => { ln(0, -18, 0, -12, 1.4); ell(0, 0, 12, 13, C.coral, 1.5); p('M-11,-5 L11,-5 M-11,5 L11,5', 0, 1.1); }, 1, Math.sin(t * 1.5 + x) * .08); });
NP(7, 190, 1115, { beast: 'cat', bc: C.lav, top: C.coral, slv: 'long', bot: C.dark, shoe: C.white, tail: C.lav }, t => ({ ...eater(() => { }, 3)(t), hip: undefined, Ni: () => at(4, -4, F.bowl), N: [14, -80] }), { bub: ['heart', 8] });
NP(7, 520, 1110, { beast: 'croc', bc: C.pink, top: C.dark, pat: 'dots', pc: C.yel, slv: 'long', bot: C.blue, shoe: C.coral }, t => ({ ...chat(1)(t), onHead: () => at(-3, -24, () => T('crown', .85)) }), { flip: true, bub: [['q', 'dots'], 7] });
stall(7, 370, 1760, { w: 240, sign: 'лимонад', a1: C.yel, a2: C.white, c1: C.blue, c4: C.yel, sc: { w: 142, c: C.coral },
  back: () => { row(4, -80, 26, i => at(0, -88, () => F.bottle([C.yel, C.coral][i % 2]), 1)); box(-98, -78, 108, 20, 8, C.lav, C.blue, C.dark); },
  vendor: t => at(42, -8, () => person({ skin: 'd', hair: 'curly', hc: C.yel, top: C.white, slv: 'short', bib: C.coral }, { t, ...giver(7.5, 2, () => F.glass(C.yel), [48, -88])(t) })),
  goods: () => { at(-96, -22, () => { rr(-14, -20, 28, 40, 4, C.yel, 1.6); rr(-10, -26, 20, 7, 2, C.white, 1.4); p('M12,12 L20,12 L20,18', 0, 2.6); ell(-3, 2, 5, 5, C.white, 1); }); at(-58, -14, () => T('teapot', .95)); row(5, -26, 13, i => at(0, -8, () => F.glass([C.coral, C.yel, C.lav][i % 3]), .85)); at(58, 0, () => { p('M-16,-12 L16,-12 L12,2 L-12,2Z', C.coral, 1.5); for (const [a, b] of [[-9, -15], [0, -16], [9, -15], [-4, -23], [5, -23]]) at(a, b, F.lemon, .9); }); } });
NP(7, 535, 1780, { skin: 'b', hair: 'long', hc: C.blue, top: C.yel, bot: C.white, bk: 'skirt', shoe: C.coral, specs: 1, slv: 'short' }, taker(7.5, 2, () => F.glass(C.yel), [48, -106]), { flip: true, sync: 1, bub: ['sun', 6] });
WK(7, { skin: 'c', hair: 'spiky', hc: C.dark, top: C.coral, jacket: C.yel, slv: 'long', bot: C.dark, shoe: C.white, pack: C.lav }, [[180, 1360], [420, 1300], [590, 1200], [600, 850], [560, 860], [200, 1250]], 44, { loop: true });
WK(7, { skin: 'a', hair: 'bob', hc: C.pink, top: C.blue, bk: 'dress', pat: 'flowers', pc: C.white, shoe: C.dark }, [[170, 1560], [560, 1575], [590, 1900]], 36, { pose: t => ({ N: [-20, -58], F: [17, -96], Fi: () => F.cone(C.coral), fFront: true }) });
E(7, 0, 0, 40, 60, (t) => { bird(t, C.white, 0, 1); at(24, -10, () => T('envelope', .72, Math.sin(t * 3) * .15)); }, { pos: (t, b) => { const L = b[2] - b[0] + 700, d = (t * 88) % L; return { x: b[0] - 200 + d, y: 1000 + Math.sin(d / 260) * 230, dir: 1 }; }, sortY: 3000 });
E(7, 2116, 1100, 24, 40, () => at(0, -14, () => T('umbrella', .95, .3))); E(7, 1006, 1908, 24, 50, () => at(0, -18, () => T('gnome', .95)));
tree(7, 190, 560, C.pink, 1.1); tree(7, 570, 500, C.lav, 1); tree(7, 200, 1020, C.blue, .9, 1); tree(7, 200, 1660, C.lav, 1.1); tree(7, 570, 1680, C.pink, .9); bush(7, 180, 1920, C.pink); bush(7, 590, 1010, C.blue, .8); lamp(7, 400, 1356); lamp(7, 480, 1600); board(7, 215, 770, 'тако'); barrel(7, 160, 1800, C.pink); barrel(7, 200, 1812); grass(7, 300, 900); grass(7, 480, 880, C.yel); grass(7, 300, 1900); grass(7, 160, 1280, C.yel);
cafe(7, 370, 1930, [{ beast: 'bear', bc: C.yel, top: C.blue, bot: C.coral, shoe: C.white, slv: 'long' }, talker, ['dots', 7]], [{ skin: 'd', hair: 'bob', hc: C.dark, top: C.pink, bot: C.yel, shoe: C.dark }, eater(() => F.glass(C.coral), 4), ['heart', 8]], () => { at(-12, -4, () => F.glass(C.yel)); at(10, 0, F.plate, .7); });

// ========== 8. Большой фестиваль ==========
E(8, 1660, 330, 230, 480, t => { // колесо обозрения
  const R = 150, cy = -236, a = t * .13; ell(0, 2, 120, 10, C.bg2, 0); p('M0,-236 L-84,0 M0,-236 L84,0', 0, 11); p('M0,-236 L-84,0 M0,-236 L84,0', 0, 7, C.lav);
  g.save(); g.translate(0, cy); g.save(); g.rotate(a); ell(0, 0, R, R, null, 7); ell(0, 0, R, R, null, 3.6); g.lineWidth = 3.6; g.strokeStyle = C.yel; g.stroke(); ell(0, 0, R * .62, R * .62, null, 1.6); for (let i = 0; i < 10; i++) { const q = i * TAU / 10; ln(0, 0, Math.cos(q) * R, Math.sin(q) * R, 2); ell(Math.cos(q + .31) * R, Math.sin(q + .31) * R, 4, 4, [C.coral, C.white][i % 2], 1.2); } g.restore();
  cloud(0, 0, 24, 24, 8, C.coral, 1.8, 1.4); ell(0, 0, 13, 13, C.yel);
  for (let i = 0; i < 10; i++) { const q = i * TAU / 10 + a, sw = Math.sin(t * 1.5 + i) * .06; at(Math.cos(q) * R, Math.sin(q) * R, () => { ln(0, 0, 0, 8, 2.4); p('M-22,20 L-22,8 Q0,-2 22,8 L22,20', C.white, 1.5); rr(-20, 10, 40, 22, 1, C.pink, 1.3); if (i === 6) at(0, 24, () => T('clock', .72)); else if (i % 3 === 0) at(0, 24, () => BEAST[['rabbit', 'bear', 'cat', 'frog'][(i / 3) % 4]]([C.white, C.yel, C.lav, C.blue][(i / 3) % 4], { t, seed: i }), .62); else if (i % 3 === 1) at(-2, 26, () => { cloud(0, -3, 10, 10, 8, C.dark, 1.3); ell(1, 0, 8, 9, SK.b, 1.3); eyes({ t, seed: i }, -1, 5, -1); mouth({ t }, 2, 4, 2.5); }); p('M-23,26 L23,26 L18,44 Q0,49 -18,44Z', [C.coral, C.blue, C.yel, C.lav, C.pink][i % 5], 1.6); }, 1, sw); }
  g.restore(); box(-40, -26, 70, 26, 18, C.coral, C.blue, C.pink); });
E(8, 2900, 860, 200, 360, t => { // сцена
  ell(6, 4, 175, 12, C.bg2, 0); p('M-160,-40 L-150,-250 Q0,-330 150,-250 L160,-40Z', C.dark, 2); clipTo('M-160,-40 L-150,-250 Q0,-330 150,-250 L160,-40Z', () => { for (let i = 0; i < 7; i++) { const a = -1.1 + i * .366; p(`M0,-60 L${Math.sin(a - .14) * 210},${-60 - Math.cos(a - .14) * 210} L${Math.sin(a + .14) * 210},${-60 - Math.cos(a + .14) * 210}Z`, i % 2 ? C.blue : C.lav, 0); } });
  p('M-172,-34 L-158,-256 Q0,-344 158,-256 L172,-34 L146,-34 L138,-240 Q0,-300 -138,-240 L-146,-34Z', C.coral, 2); for (let i = 0; i < 11; i++) { const a = -1 + i * .2; ell(Math.sin(a) * 178, -114 - Math.cos(a) * 178 + Math.abs(a) * 14, 5, 5, (Math.floor(t * 3) + i) % 2 ? C.yel : C.white, 1.3); }
  for (const x of [-128, 128]) { box(x - 18, -98, 32, 60, 8, C.pink, C.blue, C.lav); ell(x - 2, -82, 7, 7, C.dark); ell(x - 2, -56, 11, 11, C.dark); ell(x - 2, -56, 4, 4, C.coral, 1); }
  const b = Math.abs(Math.sin(t * 5)) * 3; at(-78, -30 - b, () => person({ beast: 'cat', bc: C.yel, top: C.coral, slv: 'long', bot: C.white, shoe: C.blue }, { t, F: [30, -88], N: [8 + Math.sin(t * 12) * 4, -72], fFront: 1, Fi: () => at(-20, 12, () => { p('M-10,-9 Q0,-15 7,-6 L32,-24 L35,-19 L11,-1 Q13,10 1,12 Q-14,14 -16,3 Q-17,-6 -10,-9Z', C.blue); ell(-3, 2, 3.4, 3.4, C.white, 1); }) }), .95);
  at(4, -28, () => { person({ skin: 'd', hair: 'afro', hc: C.coral, top: C.yel, bk: 'dress', len: -24, shoe: C.white, slv: 0 }, { t, talk: cyc(t, 9) < .8, F: [15, -108], N: [-30 - Math.sin(t * 5) * 8, -120], fFront: 1, tilt: Math.sin(t * 5) * .08, Fi: () => { ln(0, 6, 0, -4, 3.6); ell(0, -7, 4, 4, C.lav, 1.3); } }); });
  flip(84, -30 - Math.abs(Math.cos(t * 5)) * 3, () => person({ beast: 'bear', bc: C.lav, top: C.pink, slv: 'long', bot: C.dark, shoe: C.yel, hat: 'beret', hatc: C.blue }, { t, F: [30, -106], N: [22, -104], fFront: 1, Fi: () => at(4, -4, () => T('trumpet', 1)) }), .95);
  box(-168, -34, 330, 34, 10, C.yel, C.coral, C.pink, 2); for (let i = 0; i < 11; i++) p(`M${-168 + i * 30},-34 h15 v34 h-15Z`, C.white, 1.1); for (let i = 0; i < 3; i++) { const f = cyc(t, 4, i * 1.3); g.globalAlpha = 1 - f; at(-60 + i * 60 + Math.sin(t * 2 + i) * 10, -210 - f * 90, ICON.note, 1.5); g.globalAlpha = 1; } });
const dance = (k, o) => t => ({ F: [26 + Math.sin(t * k) * 6, -128 - Math.abs(Math.cos(t * k)) * 8], N: [-26 - Math.sin(t * k) * 6, -128 - Math.abs(Math.sin(t * k)) * 8], tilt: Math.sin(t * k) * .12, feet: [[9, -Math.max(0, Math.sin(t * k)) * 7], [-9, -Math.max(0, -Math.sin(t * k)) * 7]] });
[[2765, 985, { skin: 'a', hair: 'long', hc: C.coral, top: C.blue, bk: 'skirt', bot: C.yel, shoe: C.white }, 5], [2840, 1010, { beast: 'frog', bc: C.lav, top: C.coral, bot: C.dark, shoe: C.yel }, 4.4], [2925, 990, { skin: 'b', hair: 'spiky', hc: C.dark, top: C.white, pat: 'heart', pc: C.coral, bot: C.blue, shoe: C.coral }, 5.4], [3010, 1015, { skin: 'd', hair: 'puffs', hc: C.dark, top: C.pink, bot: C.yel, shoe: C.dark, wide: 1 }, 4.8], [2790, 1090, { beast: 'rabbit', bc: C.white, top: C.yel, pat: 'stripes', pc: C.coral, bk: 'shorts', bot: C.blue, shoe: C.coral, s: .8 }, 5], [2890, 1105, { skin: 'c', hair: 'curly', hc: C.yel, top: C.dark, bk: 'dress', pat: 'dots', pc: C.pink, shoe: C.coral }, 4.6]].forEach(([x, y, s, k], i) => NP(8, x, y, s, dance(k), { flip: i % 2, bub: i % 3 ? 0 : [['heart', 'note'], 6] }));
E(8, 2920, 270, 110, 370, t => { g.translate(Math.sin(t * .25) * 22, -40 + Math.sin(t * .6) * 12); p('M-20,-34 L-44,-104 M20,-34 L44,-104 M-6,-34 L-12,-92 M6,-34 L12,-92', 0, 1.4); const B = 'M-26,-88 Q-92,-150 -88,-214 Q-78,-292 0,-294 Q78,-292 88,-214 Q92,-150 26,-88Z'; p(B, C.yel, 0); clipTo(B, () => { p('M-30,-80 Q-110,-200 0,-300 Q-60,-200 -10,-80Z', C.coral, 1.4); p('M30,-80 Q110,-200 0,-300 Q60,-200 10,-80Z', C.coral, 1.4); p('M-100,-196 Q0,-168 100,-196 L100,-172 Q0,-144 -100,-172Z', C.lav, 1.6); }); p(B, 0, 2); at(-8, 0, () => person({ skin: 'a', hair: 'side', hc: C.dark, top: C.blue, slv: 'long', scarf: C.coral }, { t, ...wave(t) }), .55); p('M-24,-42 L24,-42 L19,-4 Q0,0 -19,-4Z', C.lav, 1.8); p('M-23,-30 L23,-30 M-21,-17 L21,-17 M-9,-42 L-7,-3 M9,-42 L7,-3', 0, 1.1); }, { sortY: 200 });
E(8, 430, 260, 170, 280, t => { // карусель
  ell(0, 0, 126, 18, C.lav, 2); p('M-126,0 L-126,10 A126,18 0 0 0 126,10 L126,0 A126,18 0 0 1 -126,0Z', C.blue, 2); rr(-14, -176, 28, 172, 4, C.yel, 1.8); const hs = []; for (let i = 0; i < 6; i++) { const a = t * .5 + i * TAU / 6; hs.push([Math.sin(a) * 94, Math.cos(a), i]); } hs.sort((a, b) => a[1] - b[1]);
  for (const [x, z, i] of hs) at(x, z * 11 - 6, () => { ln(0, 0, 0, -170, 3); ln(0, 0, 0, -170, 1, C.yel); const y = -34 + Math.sin(t * 2 + i * 2) * 11; g.translate(0, y); if (z > 0) g.scale(-1, 1); g.scale(.86, .86); p('M-20,12 L-26,26 M-10,14 L-8,28 M12,13 L20,25 M18,10 L30,18', 0, 5); p('M-28,-4 Q-38,0 -34,14 Q-28,6 -22,6 Q-10,16 14,14 Q24,10 23,-2 L30,-14 Q36,-14 42,-10 Q46,-14 40,-22 Q32,-34 22,-28 Q12,-16 6,-10 Q-14,-12 -28,-4Z', [C.white, C.pink, C.coral, C.blue, C.yel, C.lav][i], 1.7); p('M-10,-11 Q0,-6 6,-10 L6,4 L-8,4Z', C.coral, 1.3); p('M22,-28 Q14,-24 12,-14', 0, 3.4); ell(33, -21, 1.5, 1.5, C.ink, 0); });
  for (let i = 0; i < 9; i++) { const a = -140 + i * 280 / 9, b = a + 280 / 9; g.beginPath(); g.moveTo(0, -238); g.quadraticCurveTo(a * .5, -206, a, -176); g.arc((a + b) / 2, -176, (b - a) / 2, Math.PI, 0, true); g.quadraticCurveTo(b * .5, -206, 0, -238); fs(i % 2 ? C.white : C.coral, 1.6); } p('M0,-238 L0,-262 L22,-254 L0,-246', C.yel, 1.6); });
NP(8, 270, 275, { skin: 'c', hair: 'side', hc: C.dark, top: C.yel, jacket: C.white, slv: 'long', bot: C.coral, shoe: C.blue, hat: 'cap', hatc: C.dark, stache: C.dark }, wave, { bub: ['sun', 7] });
NP(8, 940, 250, { skin: 'a', hair: 'curly', hc: C.blue, top: C.white, bib: C.coral, bot: C.coral, shoe: C.yel, slv: 'long' }, t => ({ N: [-20, -120], F: [22, -76], talk: cyc(t, 5) < .4, Ni: () => { [[-26, -52, C.coral], [0, -66, C.blue], [26, -52, C.yel], [-13, -84, C.lav], [14, -88, C.pink]].forEach(([x, y, c], i) => { const s = Math.sin(t * 1.4 + i) * 4; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(x * .3, y * .5, x + s, y + 14); fs(0, 1.1); at(x + s, y, () => balloon(c, 13)); }); } }), { h: 260, bub: ['heart', 9] });
E(8, 0, 0, 24, 50, t => T('heart', 1.05, Math.sin(t * 1.3) * .12), { pos: (t, b) => { const f = cyc(t, 34); return { x: 1000 + f * 900 + Math.sin(t * .7) * 40, y: 1250 - f * 1300 }; }, sortY: 3000 });
NP(8, 740, 270, { beast: 'dog', bc: C.pink, top: C.blue, slv: 'long', jacket: C.white, bot: C.dark, shoe: C.dark, hat: 'bucket', hatc: C.yel }, t => ({ F: [36 + Math.sin(t) * 6, -86], Fi: () => at(5, -8, () => T('magnifier', .95)), lean: .1, tilt: .1 }), { bub: ['q', 6] });
stall(8, 2380, 250, { w: 220, sign: 'сладости', a1: C.pink, a2: C.white, c1: C.lav, c4: C.pink, sc: { w: 146, c: C.blue },
  vendor: t => at(20, -8, () => person({ skin: 'b', hair: 'wavy', hc: C.coral, top: C.white, slv: 'short', apron: C.blue }, { t, F: [32, -96], N: [4, -76], Fi: () => { ln(0, 6, 0, -8, 2.4, C.ink); cloud(0, -20, 12, 13, 8, C.pink); } })), goods: () => { row(3, -96, 20, i => at(0, -12, () => { rr(-8, -10, 16, 22, 3, C.white, 1.4); for (let k = 0; k < 5; k++) ell(-4 + (k % 3) * 4, 6 - Math.floor(k / 3) * 6, 2.4, 2.4, [C.coral, C.yel, C.blue][(i + k) % 3], .8); })); row(4, 40, 17, i => at(0, -10, () => cloud(0, 0, 7, 8, 7, i % 2 ? C.lav : C.pink))); } });
cafe(8, 2620, 270, [{ skin: 'd', hair: 'short', hc: C.dark, top: C.coral, bot: C.lav, shoe: C.white, slv: 'long' }, talker, ['ha', 6]], [{ skin: 'a', hair: 'braids', hc: C.yel, top: C.blue, bot: C.pink, shoe: C.dark }, eater(() => F.glass(C.pink), 4), ['heart', 8]], () => { at(-14, -4, () => F.glass(C.yel)); at(8, -1, () => { F.plate(); at(0, -8, () => T('donut', .66)); }); }, { par: [C.lav, C.coral] });
E(8, 2890, 1790, 150, 90, t => { p('M-120,0 L-100,-60 L100,-60 L124,0 L118,12 L-114,12Z', C.yel, 2); p('M-120,0 L124,0', 0, 1.6); at(-46, -26, () => { p('M-26,8 L-22,-26 L-12,-26 L-12,-18 L-4,-18 L-4,-34 L8,-34 L8,-18 L16,-18 L16,-26 L26,-26 L30,8Z', C.white); p('M-3,8 L-3,-4 Q2,-10 7,-4 L7,8Z', C.dark, 1.2); ln(2, -34, 2, -52, 1.4); p('M2,-52 L14,-47 L2,-42Z', C.coral, 1.2); }); at(56, -14, () => { p('M-10,-12 L10,-12 L7,6 L-7,6Z', C.coral); p('M-10,-12 Q0,-28 10,-12', 0, 1.6); }); at(24, -44, () => T('star', .72, .3)); p('M80,-24 l3,0 M-90,-12 l3,0 M10,-10 l3,0 M-20,-50 l3,0', 0, 2.4); }, { sortY: -50 });
NP(8, 2820, 1800, { s: .66, hs: 1.3, skin: 'a', hair: 'puffs', hc: C.coral, top: C.lav, bot: C.blue, bk: 'shorts', shoe: C.white }, t => ({ hip: -10, feet: [[34, 0], [28, 2]], F: [34, -66 + Math.sin(t * 5) * 8], Fi: () => p('M0,-4 L4,12 L-4,12Z', C.coral), talk: cyc(t, 4) < .4 }), { bub: ['ha', 7] });
WK(8, { skin: 'b', hair: 'bun', hc: C.dark, top: C.yel, slv: 'long', bot: C.blue, shoe: C.coral, bag: C.pink }, [[2740, 1330], [2760, 1230], [3040, 1240], [3030, 1340]], 38, { loop: true, pose: phone });
E(8, 0, 0, 24, 40, t => at(0, -9 - Math.abs(Math.sin(t * 6)) * 1.5, () => T('hedgehog', .85)), { pos: route([[2700, 1560], [2300, 1545], [1950, 1555], [1500, 1540]], 15, false, .1) });
WK(8, { beast: 'shiba', bc: C.coral, top: C.lav, pat: 'waves', pc: C.white, slv: 'long', bot: C.dark, shoe: C.yel }, [[1240, 60], [1080, 260], [1230, 270], [1380, 200]], 36, { loop: true, pose: () => ({ F: [16, -94], Fi: () => F.cone(C.yel), fFront: true }) });
tree(8, 180, 220, C.lav, 1); tree(8, 640, 180, C.pink, 1); tree(8, 1440, 180, C.pink, .9); tree(8, 2060, 250, C.lav, 1.05); tree(8, 2190, 170, C.pink, .8); tree(8, 2740, 160, C.blue, .9, 1); tree(8, 3030, 560, C.pink, 1); tree(8, 2750, 1720, C.lav, 1.1); tree(8, 3030, 1650, C.pink, 1.1); tree(8, 3030, 1960, C.lav, .9); bush(8, 820, 160, C.blue, .9); bush(8, 1960, 120, C.pink); bush(8, 2760, 1950, C.blue); lamp(8, 2740, 1356); lamp(8, 3040, 1356); lamp(8, 1290, 130); grass(8, 560, 60, C.yel); grass(8, 1000, 60); grass(8, 1900, 280); grass(8, 2860, 620); grass(8, 2900, 1580, C.yel); bush(8, 3040, 1170, C.lav, .8);
bunting(8, 2160, -10, 2740, 10, 30); bunting(8, 640, 20, 1240, 0, 30);
NP(8, 1890, 250, { skin: 'c', hair: 'bob', hc: C.coral, top: C.white, pat: 'dots', pc: C.blue, bk: 'dress', shoe: C.coral, slv: 'short' }, chat(0), { bub: [['wow', 'dots'], 6] }); NP(8, 1965, 254, { beast: 'cat', bc: C.white, top: C.coral, slv: 'long', bot: C.blue, shoe: C.dark, tail: C.white }, chat(3.5), { flip: true, bub: ['heart', 8] });

// ---------- Массовка: чем больше картина, тем многолюднее ----------
const pair = (lv, x, y, a, b, bub, d = 74) => { NP(lv, x - d / 2, y, a, chat(0), { bub: [bub, 7], sync: 1 }); NP(lv, x + d / 2, y + 3, b, chat(3.5), { flip: true, sync: 1 }); };
pair(4, 1470, 1290, { skin: 'c', hair: 'wavy', hc: C.dark, top: C.white, bk: 'dress', pat: 'flowers', pc: C.coral, shoe: C.blue }, { beast: 'bear', bc: C.white, top: C.blue, slv: 'long', bot: C.yel, shoe: C.coral }, ['dots', 'heart']);
pair(5, 1700, 850, { skin: 'a', hair: 'bun', hc: C.dark, top: C.coral, bot: C.dark, shoe: C.yel, slv: 'long' }, { skin: 'd', hair: 'short', hc: C.dark, top: C.yel, bib: C.blue, bot: C.blue, shoe: C.white, specs: 1 }, ['q', 'ha']);
pair(6, 880, 1560, { beast: 'dog', bc: C.white, top: C.coral, bot: C.blue, shoe: C.yel, slv: 'long', scarf: C.yel }, { skin: 'b', hair: 'braids', hc: C.yel, top: C.blue, bk: 'skirt', bot: C.white, shoe: C.coral }, ['ice', 'dots']);
pair(6, 1800, 1955, { skin: 'd', hair: 'pony', hc: C.dark, top: C.pink, bot: C.blue, wide: 1, shoe: C.yel }, { skin: 'a', hair: 'afro', hc: C.yel, top: C.white, pat: 'stripes', pc: C.blue, bot: C.coral, shoe: C.dark }, ['sun', 'ha']);
pair(8, 2500, 1570, { skin: 'c', hair: 'bob', hc: C.yel, top: C.dark, bot: C.coral, shoe: C.white, slv: 'long' }, { beast: 'rooster', bc: C.white, top: C.yel, slv: 'long', bot: C.blue, shoe: C.dark }, ['note', 'wow']);
pair(8, 1240, 880, { beast: 'frog', bc: C.blue, top: C.white, pat: 'dots', pc: C.coral, bot: C.yel, shoe: C.dark }, { skin: 'a', hair: 'side', hc: C.coral, top: C.lav, bot: C.dark, shoe: C.coral, slv: 'long' }, ['fish', 'ha'], 70);
E(6, 2060, 1965, 60, 110, t => { p('M-22,0 L-6,-84 M26,0 L8,-84 M2,-10 L2,-88', 0, 2.6); rr(-28, -78, 58, 46, 2, C.white, 1.8); p('M-26,-46 Q-10,-62 4,-48 T28,-50 L28,-34 L-26,-34Z', C.lav, 1.2); ell(14, -66, 5, 5, C.yel, 1.1); rr(-31, -33, 64, 5, 2, C.yel, 1.4); });
NP(6, 2125, 1972, { skin: 'b', hair: 'curly', hc: C.dark, top: C.yel, slv: 'long', apron: C.white, bot: C.blue, shoe: C.coral, hat: 'beret', hatc: C.blue }, t => ({ F: [38 + Math.sin(t * 3) * 5, -98 + Math.cos(t * 2.3) * 9], Fi: () => { ln(-4, 6, 10, -8, 3); ell(11, -9, 2.4, 2.4, C.coral, 1); }, N: [8, -72], fFront: true }), { flip: true, bub: ['sun', 8] });
NP(5, 2440, 1215, { skin: 'c', hair: 'spiky', hc: C.coral, top: C.white, pat: 'stripes', pc: C.dark, bib: C.yel, bot: C.yel, shoe: C.coral, slv: 'long' }, t => ({ F: [26, -88 - Math.max(0, Math.sin(t * 6)) * 10], N: [-8, -84 - Math.max(0, -Math.sin(t * 6)) * 10], fFront: true, tilt: -.1, onHead: () => { for (let i = 0; i < 3; i++) { const a = t * 3 + i * TAU / 3; ell(3 + Math.cos(a) * 24, -14 - Math.abs(Math.sin(a * .5)) * 46, 6, 6, [C.coral, C.blue, C.yel][i], 1.5); } } }), { bub: ['star', 9] });
E(7, 700, 1010, 60, 110, t => { box(-26, -44, 44, 44, 14, C.white, C.lav, C.pink); for (const x of [-26, -11, 4]) p(`M${x},-44 h7 v44 h-7Z`, C.coral, 1); for (let i = 0; i < 7; i++) cloud(-20 + (i % 4) * 11 + (i > 3 ? 5 : 0), -50 - (i > 3 ? 8 : 0), 6, 5, 6, C.yel, 1.2); const k = cyc(t, 1.1); cloud(-4 + k * 8, -66 - Math.sin(k * Math.PI) * 22, 4, 4, 5, C.yel, 1.2); });
NP(7, 1620, 1290, { skin: 'd', hair: 'bald', beard: C.white, top: C.blue, slv: 'long', jacket: C.yel, bot: C.white, shoe: C.dark, hat: 'beret', hatc: C.coral }, t => { const k = Math.sin(t * 3) * 12; return { F: [30 + k * .6, -84], N: [6 - k * .6, -84], fFront: true, tilt: Math.sin(t * 3) * .08, talk: cyc(t, 6) < .5, Fi: () => at(-12 - k * .3, 0, () => { const w = 13 + k * .5; p('M-20,-14 L-10,-14 L-10,14 L-20,14Z', C.coral); p('M-10,-13 L-6,-10 L-2,-13 L2,-10 L6,-13 L6,13 L2,10 L-2,13 L-6,10 L-10,13Z', C.white, 1.2); p('M6,-14 L15,-14 L15,14 L6,14Z', C.coral); }) }; }, { bub: ['note', 4] });
const CROWD = [
  [4, { skin: 'a', hair: 'side', hc: C.yel, top: C.blue, slv: 'long', bot: C.white, shoe: C.dark, pack: C.coral }, [[660, 1452], [2150, 1455]], 46, .4],
  [5, { beast: 'rabbit', bc: C.lav, top: C.coral, bk: 'dress', pat: 'dots', pc: C.white, shoe: C.dark }, [[2240, 830], [2240, 1330]], 34, .2],
  [6, { skin: 'b', hair: 'bob', hc: C.blue, top: C.yel, bot: C.dark, bk: 'skirt', shoe: C.coral, bag: C.blue }, [[2660, 1402], [1300, 1405]], 48, .6],
  [6, { beast: 'cat', bc: C.pink, top: C.dark, slv: 'long', bot: C.yel, shoe: C.white, tail: C.pink }, [[1960, 1960], [2600, 1965]], 36, .3],
  [7, { skin: 'c', hair: 'bun', hc: C.coral, top: C.white, pat: 'waves', pc: C.blue, bk: 'dress', shoe: C.yel, boots: 1 }, [[160, 1465], [1050, 1462]], 40, .1],
  [7, { skin: 'd', hair: 'braids', hc: C.dark, top: C.coral, bib: C.white, bot: C.white, shoe: C.blue }, [[700, 790], [1020, 782]], 34, .5],
  [8, { skin: 'a', hair: 'curly', hc: C.dark, top: C.lav, slv: 'long', bot: C.coral, shoe: C.yel, hat: 'sun', hatc: C.white }, [[2700, 700], [2720, 1120], [2950, 1160]], 38, .2],
  [8, { beast: 'croc', bc: C.lav, top: C.yel, bk: 'shorts', bot: C.coral, shoe: C.white, pack: C.blue }, [[480, 320], [960, 330], [1160, 300]], 36, .7],
  [8, { skin: 'b', hair: 'spiky', hc: C.yel, top: C.dark, bot: C.pink, shoe: C.white, slv: 'long' }, [[3040, 1470], [1800, 1466]], 52, .35],
  [8, { skin: 'd', hair: 'long', hc: C.pink, top: C.white, bib: C.blue, bot: C.blue, shoe: C.coral }, [[1960, 330], [2200, 60], [2560, 90]], 34, .1],
  [8, { s: .7, hs: 1.3, skin: 'a', hair: 'puffs', hc: C.yel, top: C.coral, bk: 'dress', pat: 'dots', pc: C.white, shoe: C.blue }, [[2560, 1700], [2700, 1600], [2960, 1600]], 44, .5]
];
for (const [lv, st, pts, sp, off] of CROWD) WK(lv, st, pts, sp, { off });
const bfly = (lv, x, y, c) => E(lv, 0, 0, 14, 60, t => { const w = Math.abs(Math.sin(t * 9)); g.translate(0, -40); for (const d of [-1, 1]) { g.save(); g.scale(d * (.3 + w * .7), 1); p('M0,0 Q4,-12 12,-9 Q14,-1 0,1 Q9,3 7,8 Q2,9 0,1Z', c, 1.2); g.restore(); } ln(0, -4, 0, 5, 1.8); }, { pos: t => ({ x: x + Math.sin(t * .5 + x) * 70, y: y + Math.sin(t * .83 + y) * 40, dir: 1 }) });
bfly(1, 1560, 1110, C.yel); bfly(4, 1420, 700, C.coral); bfly(6, 1980, 1720, C.lav); bfly(6, 2380, 1700, C.yel); bfly(7, 480, 1500, C.coral); bfly(8, 2860, 1640, C.blue);

// ---------- Земля: дорожки, пруд, крапинки ----------
const PATHS = ['M-200,1425 L3300,1425', 'M1260,-260 C1130,0 1010,200 1080,420 C1130,600 1080,800 1090,1000 S1090,1300 1100,1425', 'M2330,-260 C2220,0 2230,240 2215,420 S2200,900 2215,1100 S2230,1300 2220,1425', 'M1700,1425 C1690,1560 1640,1640 1665,1760 S1720,1950 1710,2120', 'M610,1425 C600,1250 600,1000 595,820'];
const GROUND = (() => {
  const r = rnd(11), sq = new Path2D(), sp = new Path2D(), el = typeof document !== 'undefined' && document.createElementNS('http://www.w3.org/2000/svg', 'path');
  for (const d of PATHS) { el.setAttribute('d', d); const L = el.getTotalLength(), road = d === PATHS[0]; for (let s = 0; s < L; s += road ? 9 : 13) { const q = el.getPointAtLength(s), o = (r() * 2 - 1) * (road ? 44 : 30), n = el.getPointAtLength(Math.min(L, s + 1)), dx = n.x - q.x || .01, dy = n.y - q.y, x = q.x - dy * o, y = q.y + dx * o, a = r() * 6.3, c = Math.cos(a) * 5, e = Math.sin(a) * 5; sq.moveTo(x - c, y - e); sq.quadraticCurveTo(x + e * 1.2, y - c * 1.2, x + c, y + e); } }
  for (let i = 0; i < 900; i++) { const x = 130 + r() * 2950, y = -120 + r() * 2110; sp.moveTo(x, y); sp.ellipse(x, y, 1 + r() * 3.4, 1 + r() * 1.2, 0, 0, TAU); }
  return { sq, sp };
})();
function drawGround(t, lv) {
  g.fillStyle = C.bg; g.fillRect(-400, -500, 3900, 3000); g.fillStyle = C.bg2; g.fill(GROUND.sp); groundUnder();
  g.lineCap = 'round'; g.strokeStyle = C.lav2; PATHS.forEach((d, i) => { g.lineWidth = i ? 78 : 108; g.stroke(P2(d)); }); g.lineWidth = 2; g.strokeStyle = C.lav; g.stroke(GROUND.sq);
  g.lineWidth = 7; g.strokeStyle = C.white; g.setLineDash([26, 34]); g.beginPath(); g.moveTo(100, 1425); g.lineTo(3100, 1425); g.stroke(); g.setLineDash([]);
  g.lineWidth = 1.3; g.strokeStyle = C.lav; for (const y of [1370, 1480]) { g.beginPath(); g.moveTo(100, y); g.lineTo(3100, y); g.stroke(); }
  for (const X of [1160, 1770, 2300, 660]) for (let i = 0; i < 6; i++) rr(X - 22, 1376 + i * 17, 46, 9, 2, C.white, 0);
  groundOver();
  if (lv >= 6) at(1260, 1790, () => { const D = 'M-330,0 Q-350,-90 -190,-104 Q-60,-150 90,-108 Q270,-124 326,-30 Q360,70 190,100 Q40,140 -130,104 Q-310,100 -330,0Z'; p(D, C.white, 1.8); g.save(); g.scale(.95, .92); p(D, C.lav, 1.6); clipTo(D, () => { for (let i = 0; i < 16; i++) { const x = -280 + (i * 137) % 560 + Math.sin(t * .8 + i) * 8, y = -84 + (i * 53) % 176; p(`M-14,0 q7,-5 14,0 q7,5 14,0`, 0, 0); g.save(); g.translate(x, y); p('M-14,0 q7,-5 14,0 q7,5 14,0', 0, 2, C.white); g.restore(); } for (const [x, y] of [[-240, 50], [-190, 72], [230, -50], [200, 66]]) at(x, y, () => { p('M0,0 L18,-5 A19,9 0 1 0 18,5Z', C.blue, 1.4); }); at(-200, 66, () => cloud(0, -3, 7, 5, 6, C.pink, 1.2, 1.5)); }); g.restore(); });
}
