// Персонажи: один скелет с инверсной кинематикой, внешность собирается из параметров.
// Точка (0,0) — между ступнями, рост взрослого ~150. По умолчанию смотрит вправо.
const SK = { a: '#ffe9df', b: '#fbb3a9', c: '#aab2f7', d: '#7d7ff4', e: '#fff3ec' };

function ik(x0, y0, x2, y2, l1, l2, bend) {
  let dx = x2 - x0, dy = y2 - y0, d = Math.hypot(dx, dy) || .01; const m = l1 + l2 - .6;
  if (d > m) { x2 = x0 + dx / d * m; y2 = y0 + dy / d * m; d = m; }
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), an = Math.atan2(dy, dx) + bend * a;
  return [x0 + Math.cos(an) * l1, y0 + Math.sin(an) * l1, x2, y2];
}
// Сужающаяся конечность с плавным сгибом
function limb(x0, y0, x1, y1, x2, y2, w0, w1, w2, fill) {
  const n = (ax, ay, bx, by) => { const l = Math.hypot(bx - ax, by - ay) || 1; return [-(by - ay) / l, (bx - ax) / l]; };
  const a = n(x0, y0, x1, y1), c = n(x1, y1, x2, y2), b = n(x0, y0, x2, y2);
  const kx = x1 + (x1 - (x0 + x2) / 2) * .55, ky = y1 + (y1 - (y0 + y2) / 2) * .55;
  g.beginPath(); g.moveTo(x0 + a[0] * w0, y0 + a[1] * w0);
  g.quadraticCurveTo(kx + b[0] * w1, ky + b[1] * w1, x2 + c[0] * w2, y2 + c[1] * w2);
  g.lineTo(x2 - c[0] * w2, y2 - c[1] * w2);
  g.quadraticCurveTo(kx - b[0] * w1, ky - b[1] * w1, x0 - a[0] * w0, y0 - a[1] * w0);
  fs(fill, 1.5);
}

const TORSO = 'M-8,-110 Q-17,-108 -18,-97 L-14.5,-58 Q0,-54 14.5,-58 L18,-97 Q17,-108 8,-110 Q0,-104 -8,-110Z';
const PAT = {
  stripes(c) { for (let y = -102; y < -54; y += 8) ln(-20, y, 20, y, 3.2, c); },
  check(c) { for (let y = -106; y < -20; y += 11) ln(-26, y, 26, y, 2.6, c); for (let x = -22; x < 26; x += 11) ln(x, -114, x, -20, 2.6, c); },
  zig(c) { for (let y = -98; y < -20; y += 13) { g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(-24 + i * 6, y + (i % 2 ? -5 : 2)); g.lineWidth = 2.6; g.strokeStyle = c; g.stroke(); } },
  band(c) { p('M-30,-92 L30,-92 L30,-78 L-30,-78Z', c, 1.1); },
  berries(c) { for (const [x, y] of [[-8, -97], [7, -87], [-7, -75], [9, -66], [-13, -48], [3, -42], [15, -34], [-3, -28]]) { ell(x, y, 2.8, 3, c, .9); ln(x, y - 3, x + 2, y - 6, 1, C.blue); } },
  dots(c) { for (let y = -103, r = 0; y < -20; y += 9, r++) for (let x = -24 + (r % 2) * 5; x < 25; x += 10) ell(x, y, 1.8, 1.8, c, 0); },
  flowers(c) { for (const [x, y] of [[-9, -98], [8, -90], [-7, -78], [9, -70], [-10, -60], [4, -52], [-14, -40], [12, -38], [0, -28]]) { cloud(x, y, 3.6, 3.6, 5, c, 0, 1.6); ell(x, y, 1.5, 1.5, C.yel, 0); } },
  waves(c) { for (let y = -100; y < -20; y += 10) { g.beginPath(); for (let x = -24; x <= 24; x += 8) g.quadraticCurveTo(x - 4, y + ((x / 8) % 2 ? 6 : -6), x, y); g.lineWidth = 2.6; g.strokeStyle = c; g.stroke(); } },
  heart(c) { p('M0,-78 Q-10,-85 -7,-91 Q-3,-94 0,-89 Q3,-94 7,-91 Q10,-85 0,-78Z', c, 1.2); }
};

const HAIR = {
  short: { f: c => p('M-13,0 Q-18,-21 0,-21.5 Q16,-22 13,-6 Q7,-7 4,-13 Q-2,-8 -8,-8 Q-9,-3 -10.5,1Z', c) },
  side: { f: c => p('M-13,1 Q-18,-18 -6,-21 Q10,-26 15,-14 Q14,-9 12,-8 Q2,-9 -4,-14 Q-6,-7 -10,-5Z', c) },
  spiky: { f: c => p('M-13,1 L-17,-7 L-14,-9 L-17,-17 L-10,-16 L-9,-23 L-3,-19 L2,-25 L5,-18 L12,-21 L11,-14 L16,-11 L12,-7 Q4,-8 1,-12 Q-3,-7 -9,-7Z', c) },
  bob: { b: c => p('M-17,12 Q-21,-23 0,-22.5 Q20,-23 17,11 Q0,17 -17,12Z', c), f: c => p('M-13.5,0 Q-16,-22 0,-21.5 Q16,-22 13.5,-2 Q5,-6 2,-13 Q-3,-5 -13.5,0Z', c) },
  long: { b: (c, t) => { const s = Math.sin(t * 1.6) * 1.5; g.beginPath(); g.moveTo(-15, -8); g.quadraticCurveTo(-14, -23, 1, -22.5); g.quadraticCurveTo(18, -21, 16, -4); g.quadraticCurveTo(17, 14, 21 + s, 30); g.quadraticCurveTo(9 + s, 38, -3 + s, 33); g.quadraticCurveTo(-17 + s, 39, -24 + s, 28); g.quadraticCurveTo(-15, 10, -15, -8); fs(c); }, f: c => p('M-13.5,1 Q-16,-22 0,-21.5 Q16,-22 13.5,-2 Q5,-6 2,-13 Q-3,-5 -13.5,1Z', c) },
  wavy: { b: c => { cloud(-13, 2, 9, 13, 7, c); cloud(14, 2, 8, 13, 7, c); cloud(-15, 18, 8, 9, 7, c); cloud(16, 17, 7, 9, 7, c); p('M-15,-6 Q-14,-23 1,-22.5 Q18,-21 16,-4 L15,14 L-15,14Z', c, 0); }, f: c => p('M-13.5,1 Q-19,-24 1,-23 Q18,-23 13.5,-1 Q7,-5 1,-14 Q-4,-5 -13.5,1Z', c) },
  bun: { b: c => ell(-3, -26, 8, 7.5, c), f: c => p('M-13,0 Q-17,-21 0,-21.5 Q16,-21 13,-5 Q6,-12 0,-14 Q-8,-11 -13,0Z', c) },
  puffs: { b: c => { cloud(-14, -18, 8, 8, 8, c); cloud(14, -18, 8, 8, 8, c); }, f: c => p('M-13,0 Q-16,-20 0,-20.5 Q15,-20 13,-4 Q7,-12 1,-14 Q-8,-11 -13,0Z', c) },
  afro: { b: c => cloud(0, -9, 21, 20, 13, c, 1.5, 1.18), f: c => p('M-13,0 Q-16,-20 0,-20.5 Q15,-20 13,-4 Q8,-11 1,-12 Q-8,-11 -13,0Z', c, 0) },
  curly: { b: c => cloud(-1, -6, 16, 17, 10, c), f: c => { cloud(-9, -13, 6, 5, 6, c); cloud(9, -14, 6, 5, 6, c); cloud(0, -17, 7, 5, 6, c); } },
  pony: { b: (c, t) => { const s = Math.sin(t * 3) * 3; g.beginPath(); g.moveTo(-9, -18); g.quadraticCurveTo(-28 + s, -20, -25 + s, 6); g.quadraticCurveTo(-23 + s, 14, -18 + s, 18); g.quadraticCurveTo(-13, 0, -10, -8); fs(c); }, f: c => p('M-13,0 Q-17,-21 0,-21.5 Q16,-21 13,-5 Q6,-9 2,-14 Q-6,-8 -13,0Z', c) },
  braids: { b: c => { for (const x of [-16, 16]) for (let i = 0; i < 4; i++) ell(x, 6 + i * 8, 4.6, 5, c, 1.3); }, f: c => p('M-13.5,3 Q-18,-22 0,-21.5 Q18,-22 13.5,3 Q12,-8 0,-15 Q-11,-8 -13.5,3Z', c) },
  mohawk: { f: c => p('M-9,-15 L-12,-25 L-6,-22 L-4,-31 L1,-24 L6,-31 L8,-22 L14,-25 L10,-13 Q0,-19 -9,-15Z', c) },
  bowl: { f: c => p('M-14.500,2 Q-18,-23 0,-22.500 Q18,-23 14,-3 Q0,-7 -9,-5 L-10,3Z', c) },
  tufts: { f: c => { cloud(-12, -5, 5, 7, 6, c); p('M-2,-18 Q-4,-25 3,-24 M1,-18 Q2,-23 7,-23', 0, 1.3); } },
  dreads: { b: (c, t) => { for (let i = 0; i < 6; i++) { const x = -17 + i * 6.6, s = Math.sin(t * 2 + i) * .06; at(x * .8, -10, () => rr(-3, 0, 6, 32 - Math.abs(i - 2.5) * 2, 3, c, 1.3), 1, -x * .012 + s); } }, f: c => { p('M-13.5,0 Q-17,-22 0,-22 Q17,-22 13.5,-3 Q6,-9 2,-14 Q-5,-7 -13.5,0Z', c); p('M-8,-18 L-10,-7 M-2,-21 L-3,-11 M5,-21 L7,-9', 0, 1); } },
  hijab: { b: c => p('M-17,14 Q-22,-23 0,-23.500 Q21,-23 17,13 Q20,24 0,24 Q-21,24 -17,14Z', c), f: c => p('M-9.500,-4 Q-9,-13.500 1,-14 Q13,-14 13,-3 L16,-6 Q15,-23.500 0,-23 Q-17,-23 -16,-2 Q-17,12 -7,19 L6,18 Q12,14 13,6 Q9,14 2,14.500 Q-9,12 -9.500,-4Z', c) },
  updo: { b: c => { cloud(-1, -25, 11, 9, 8, c); }, f: c => { p('M-13,2 Q-18,-21 0,-21.5 Q17,-21 13,-3 Q9,-13 0,-14 Q-9,-11 -13,2Z', c); ell(-6, -22, 2, 2, C.coral, 1); } },
  bald: { f: () => {} }
};
const HAT = {
  cap: c => { p('M-14,-8 Q-14,-24 0,-24 Q13,-24 13.5,-9Z', c); p('M7,-10 Q20,-12 23,-6 Q14,-6 7,-7.5Z', c); },
  beanie: c => { p('M-14,-9 Q-14,-27 0,-27 Q14,-27 14,-9Z', c); rr(-15.5, -12, 31, 6.5, 3, C.white); ell(0, -29, 4, 4, C.white); },
  sun: c => { ell(0, -11, 25, 6, c); p('M-12.5,-12 Q-13,-27 0,-27 Q13,-27 12.5,-12 Q0,-8 -12.5,-12Z', c); p('M-12.7,-14 Q0,-10 12.7,-14', 0, 3, C.coral); },
  bucket: c => { p('M-11,-22 Q0,-26 11,-22 L14,-11 L-14,-11Z', c); p('M-14,-12 L14,-12 L18,-5 Q0,-9 -18,-5Z', c); },
  beret: c => { p('M-15,-12 Q-22,-24 -2,-25 Q18,-27 16,-13 Q0,-17 -15,-12Z', c); ln(0, -25, 1, -29, 2.4); },
  chef: c => { p('M-12,-10 L-12,-20 Q-21,-24 -14,-31 Q-8,-37 0,-32 Q8,-37 14,-31 Q21,-24 12,-20 L12,-10Z', c || C.white); ln(-12, -15, 12, -15, 1.2); },
  paper: c => p('M-15,-10 L-10,-22 Q0,-18 10,-24 L15,-11 Q0,-14 -15,-10Z', c || C.white),
  helmet: c => { p('M-15,-7 Q-17,-26 1,-26 Q18,-25 16,-8 Q0,-12 -15,-7Z', c); p('M-7,-24 Q-9,-16 -9,-10 M1,-26 L1,-10.5 M9,-24 Q10,-16 9.5,-10', 0, 1.6); },
  phones: c => { p('M-14,-4 Q-16,-25 0,-25 Q16,-25 14,-4', 0, 4.2); p('M-14,-4 Q-16,-25 0,-25 Q16,-25 14,-4', 0, 1.6, c); rr(-18, -8, 7, 13, 3, c); },
  straw: c => { ell(0, -12, 21, 5, c); rr(-11, -24, 22, 12, 3, c); p('M-11,-15 L11,-15', 0, 3.4, C.blue); }
};

const eyes = (q, x1 = 1.5, x2 = 9, y = -2) => {
  const bl = ((q.t || 0) + (q.seed || 0) * 1.7) % 3.7 < .13;
  if (q.mood === 'joy') p(`M${x1 - 2.4},${y + 1} Q${x1},${y - 3} ${x1 + 2.4},${y + 1} M${x2 - 2.4},${y + 1} Q${x2},${y - 3} ${x2 + 2.4},${y + 1}`, 0, 1.6);
  else if (q.mood === 'wow') { ell(x1, y, 2.8, 3.2, C.white, 1.1); ell(x2, y, 2.8, 3.2, C.white, 1.1); ell(x1 + .4, y, 1.2, 1.4, C.ink, 0); ell(x2 + .4, y, 1.2, 1.4, C.ink, 0); }
  else if (bl || q.closed) p(`M${x1 - 2},${y} L${x1 + 2},${y} M${x2 - 2},${y} L${x2 + 2},${y}`, 0, 1.4);
  else { ell(x1, y, 1.6, 1.9, C.ink, 0); ell(x2, y, 1.6, 1.9, C.ink, 0); }
};
const mouth = (q, x, y, w = 3.4) => {
  if (q.mood === 'joy') { g.beginPath(); g.moveTo(x - w, y - 1); g.quadraticCurveTo(x, y + 8 + Math.sin(q.t * 9), x + w, y - 1); g.closePath(); fs(C.coral, 1.2); }
  else if (q.mood === 'sad' || q.mood === 'mad') { g.beginPath(); g.moveTo(x - w * .8, y + 2); g.quadraticCurveTo(x, y - 2, x + w * .8, y + 2); fs(0, 1.4); }
  else if (q.mood === 'wow') ell(x, y + 1.500, 2.2, 3, C.coral, 1.2);
  else if (q.talk) { const o = Math.abs(Math.sin(q.t * 9 + (q.seed || 0))) * 3 + .6; ell(x, y + 1, w * .8, o, C.coral, 1.2); }
  else { g.beginPath(); g.moveTo(x - w, y - .5); g.quadraticCurveTo(x, y + 3.6, x + w, y - .8); g.lineWidth = 1.4; g.strokeStyle = C.ink; g.stroke(); }
};
const BEAST = {
  dog(c, q, c2 = C.white) { p('M-13,-10 Q-14,-19 0,-19 Q13,-19 13,-8 Q22,-4 20,4 Q17,11 7,11 Q-2,15 -10,9 Q-15,2 -13,-10Z', c); p('M7,-2 Q21,-6 20,4 Q17,11 7,11 Q1,7 7,-2Z', c2, 1.2); p('M-10,-16 Q-23,-15 -21,3 Q-17,9 -12,2 Q-10,-6 -7,-14Z', C.blue); ell(17, -3, 3.4, 2.6, C.ink, 0); eyes(q, 2, 10, -7); mouth(q, 13, 5); },
  shiba(c, q) { p('M-14,-10 L-13,-26 L-4,-18 Q2,-20 6,-18 L15,-25 L14,-8 Q16,4 6,11 Q0,14 -7,10 Q-16,3 -14,-10Z', c); p('M-6,3 Q3,-4 12,2 Q12,8 5,11 Q0,13 -5,10Z', C.white, 0); eyes(q, -2, 8, -5); p('M1,0 L6,0 L3.5,3Z', C.ink); mouth(q, 3.5, 6, 3); },
  cat(c, q) { p('M-14,-6 L-14,-25 L-5,-17 Q1,-18.5 6,-17 L15,-25 L15,-5 Q14,10 1,11 Q-14,10 -14,-6Z', c); p('M-11.5,-19 L-11,-13 L-7.5,-15.5Z M12.5,-19 L12,-13 L8.5,-15.5Z', C.pink, 0); eyes(q, -4, 8, -4); p('M.4,0 L4,0 L2.2,2.2Z', C.ink, 0); mouth(q, 2.2, 4, 3); p('M-8,2 L-18,0 M-8,4 L-17,6 M12,2 L21,0 M12,4 L20,6', 0, 1.1); p('M-3,-17 L-2,-12 M2,-17.5 L2,-12 M7,-17 L6,-12', 0, 1.8); },
  bear(c, q) { ell(-11, -17, 6.5, 6.5, c); ell(12, -17, 6.5, 6.5, c); ell(-11, -17, 3, 3, C.pink, 0); ell(12, -17, 3, 3, C.pink, 0); ell(0, -4, 16, 15, c); ell(4, 3, 8, 6, C.white, 1.2); ell(4, 0, 2.7, 2, C.ink, 0); eyes(q, -3, 10, -6); mouth(q, 4, 4.5, 2.8); },
  rabbit(c, q) { const s = Math.sin(q.t * 2) * .05; at(-6, -14, () => { ell(0, -15, 5, 16, c); ell(0, -14, 2.2, 11, C.pink, 0); }, 1, -.12 + s); at(6, -14, () => { ell(0, -15, 5, 16, c); ell(0, -14, 2.2, 11, C.pink, 0); }, 1, .16 - s); ell(0, -3, 14, 14, c); eyes(q, -2, 8, -5); p('M1.5,0 L5.5,0 L3.5,2.4Z', C.coral, 1); mouth(q, 3.5, 4.5, 3); },
  frog(c, q) { ell(-7, -15, 6, 6, c); ell(8, -15, 6, 6, c); p('M-16,-4 Q-14,-16 0,-15 Q16,-16 18,-4 Q18,10 1,10 Q-17,10 -16,-4Z', c); ell(-7, -16, 2.2, 2.6, C.ink, 0); ell(9, -16, 2.2, 2.6, C.ink, 0); p('M-10,0 Q2,8 14,0', 0, 1.5); ell(-9, 3, 2.6, 1.8, C.coral, 0); ell(13, 3, 2.6, 1.8, C.coral, 0); },
  croc(c, q) { p('M-12,8 Q-16,-14 -4,-17 Q3,-21 7,-14 Q12,-11 22,-9 Q32,-9 32,-2 Q32,5 24,5 Q14,6 9,11 Q-2,14 -12,8Z', c); ell(1, -14, 4.6, 4.6, C.white); ell(2.4, -14, 1.7, 1.9, C.ink, 0); ell(28, -7, 1, 1, C.ink, 0); p('M31,0 Q18,2 8,3', 0, 1.4); p('M27,.5 L25.5,4 L23.5,1Z M20,1.2 L18.5,4.6 L16.5,1.8Z', C.white, 1); p('M-12,-6 L-17,-9 L-13,-12 L-15,-17 L-8,-16', 0, 1.6); },
  rooster(c, q) { p('M-7,-16 Q-10,-26 -4,-24 Q-2,-31 3,-25 Q9,-29 9,-20 Q10,-16 7,-14Z', C.coral); p('M-13,10 Q-14,-17 1,-18 Q14,-17 13,0 L15,12 Q0,16 -13,10Z', c); p('M11,-6 L23,-1 L11,3Z', C.yel); p('M11,3 Q17,11 12,13 Q7,10 9,3Z', C.coral, 1.3); eyes(q, 1, 8, -7); },
  pig(c, q) { p('M-14,-10 L-17,-22 L-5,-17Z M12,-12 L18,-22 L7,-17Z', c); ell(0, -4, 16, 14.500, c); eyes(q, -3, 10, -7); ell(5, 1, 6.500, 4.800, C.coral, 1.3); ell(3, 1, 1.1, 1.6, C.ink, 0); ell(7.500, 1, 1.1, 1.6, C.ink, 0); mouth(q, 4, 7, 2.8); },
  elephant(c, q) { const s = Math.sin(q.t * 1.5) * .08; at(-13, -6, () => cloud(-6, 0, 10, 13, 7, c, 1.5, 1.15), 1, s); p('M-13,-6 Q-13,-20 1,-20 Q15,-19 15,-6 Q20,0 18,13 Q17,22 25,20 Q27,26 19,27 Q9,27 9,12 Q8,9 2,10 Q-12,8 -13,-6Z', c); p('M11,8 h7 M10.500,13 h7 M11,18 l6,-1', 0, 1); eyes(q, 0, 9, -7); ell(-2, 2, 3, 2, C.coral, 0); },
  lion(c, q) { cloud(0, -4, 20, 20, 12, C.coral, 1.5, 1.2); ell(0, -4, 14, 13.500, c); eyes(q, -3, 8, -6); p('M0,-1 L6,-1 L3,2.500Z', C.ink, 0); mouth(q, 3, 5, 3); p('M-6,3 L-13,2 M12,3 L18,2', 0, 1); },
  flower(c, q) { cloud(0, -5, 17, 17, 9, c, 1.5, 1.6); ell(0, -5, 13, 13, C.yel); eyes(q, -3, 5, -7); mouth(q, 1, -1); }
};

// Фигуры: силуэт корпуса, плечи, бёдра, толщина ног, ширина одежды
const FIG = {
  norm: { d: TORSO, sh: 12, hp: 6, lw: 1, k: 1 },
  slim: { d: 'M-7,-110 Q-14,-108 -14.5,-97 L-11.5,-58 Q0,-54 11.5,-58 L14.5,-97 Q14,-108 7,-110 Q0,-104 -7,-110Z', sh: 9.5, hp: 5, lw: .82, k: .82 },
  fat: { d: 'M-8,-110 Q-19,-109 -20,-97 Q-31,-74 -21,-56 Q0,-49 21,-56 Q33,-74 20,-97 Q19,-109 8,-110 Q0,-104 -8,-110Z', sh: 15, hp: 9.5, lw: 1.3, k: 1.38 },
  broad: { d: 'M-8,-111 Q-22,-111 -24,-97 L-15,-58 Q0,-54 15,-58 L24,-97 Q22,-111 8,-111 Q0,-105 -8,-111Z', sh: 17, hp: 6.5, lw: 1.08, k: 1.12 },
  curvy: { d: 'M-8,-110 Q-15,-108 -16,-97 Q-10,-80 -18,-57 Q0,-51 18,-57 Q10,-80 16,-97 Q15,-108 8,-110 Q0,-104 -8,-110Z', sh: 11, hp: 8, lw: 1.18, k: 1.12 }
};
function person(o, q) {
  const F0 = FIG[o.fig] || FIG.norm, ll = o.ll || 30, base = -(ll * 2 + 2);
  const t = q.t || 0, hip = q.hip ?? base, walk = q.legs === 'walk', ph = q.ph || 0, dy = hip + 62;
  const skin = SK[o.skin || 'a'] || o.skin, top = o.top || C.coral, bot = o.bot || C.blue, shoe = o.shoe || C.coral, kind = o.bk || 'pants';
  const breathe = Math.sin(t * 1.8 + (q.seed || 0)) * .7, bob = walk ? -Math.abs(Math.cos(ph)) * 2.6 : (q.hop || 0), idle = q.hip == null && !walk && !q.feet;
  const sway = idle ? Math.sin(t * .7 + (q.seed || 0)) * 2 : 0, lean = (q.lean || 0) + (o.old ? .13 : 0) + (walk ? .035 : 0);
  g.save(); if (o.s) g.scale(o.s, o.s); g.lineJoin = 'round'; g.lineCap = 'round';
  const upper = () => { g.translate(sway, dy + bob + breathe * .5); if (lean) { g.translate(0, -60); g.rotate(lean); g.translate(0, 60); } };
  // --- ноги
  const leg = (hx, fx, fy, rot) => {
    const hy = hip + bob, W0 = F0.lw; hx += sway;
    const [kx, ky, ex, ey] = ik(hx, hy + 3, fx, fy - 5, ll, ll, -1);
    if (kind === 'pants') {
      limb(hx, hy + 3, kx, ky, ex, ey, 4, 4, 3.2, skin); const ux = ex + (kx - ex) * .13, uy = ey + (ky - ey) * .13, w2 = (o.wide ? 9.5 : 6.2) * W0;
      limb(hx, hy + 1, kx, ky, ux, uy, 8.5 * W0, (o.wide ? 8.5 : 7.3) * W0, w2, bot);
      if (o.side) { const cx = kx + (kx - (hx + ux) / 2) * .55, cy = ky + (ky - (hy + uy) / 2) * .55; g.beginPath(); g.moveTo(hx + 2, hy + 6); g.quadraticCurveTo(cx + 2, cy, ux + 1.5, uy - 2); g.lineWidth = 3; g.strokeStyle = o.side; g.stroke(); }
      if (o.cuff) limb((ux * 5 + kx) / 6, (uy * 5 + ky) / 6, ux, uy, ux + (ex - ux) * .3, uy + (ey - uy) * .3, w2 + .6, w2 + .6, w2 + .6, o.cuff);
      ln(kx - 4 * W0, ky + 1, kx + 1, ky + 3, 1); ln(kx - 3 * W0, ky + 5, kx + .5, ky + 6, .9);
    } else {
      limb(hx, hy + 3, kx, ky, ex, ey, 5 * W0, 4.2 * W0, 3.2, skin);
      if (kind === 'shorts' || q.hip != null) { limb(hx, hy + 1, (hx + kx) / 2, (hy + ky) / 2, kx, ky, 9 * W0, 9 * W0, 9 * W0, kind === 'dress' ? top : bot); if (kind === 'shorts') ln(kx - 5, ky - 5, kx + 1, ky - 3, 1); }
      if (o.socks) { limb(kx, ky, (kx + ex) / 2, (ky + ey) / 2, ex, ey, 0, 4, 3.6, C.white); const mx = (kx + ex) / 2, my = (ky + ey) / 2; ln(mx - 3, my, mx + 3, my, 1.8, C.coral); }
    }
    at(ex, ey, () => { if (o.boots) p('M-5.5,-16 L5.5,-16 L6,-3 Q13,-2 13,5 L-5.5,5Z', shoe); else p('M-5,-3 Q0,-5 5,-3 Q7,0 12,1 Q15,3 13,5.5 L-5.5,5.5 Q-7,1 -5,-3Z', shoe); if (!o.boots) { ln(-5.4, 3.4, 13.4, 3.4, 1.1); p('M4,-2.500 L6.5,-4 M6.5,-.5 L9,-1.800', 0, 1.1); } }, 1, rot || 0);
  };
  let f = q.feet;
  if (walk) f = [[Math.sin(ph) * 21, -Math.max(0, Math.cos(ph)) * 9], [Math.sin(ph + Math.PI) * 21, -Math.max(0, Math.cos(ph + Math.PI)) * 9]];
  else if (!f) f = q.hip != null ? [[24, 0], [17, 0]] : [[8 + F0.hp - 6, -1], [-9 - F0.hp + 6, 0]];
  const rots = walk ? [Math.cos(ph) > 0 ? .25 : -.05, Math.cos(ph) < 0 ? .25 : -.05] : [0, 0];
  const drawArm = (sx, tx, ty, item, near) => {
    const [ex, ey, hx, hy] = ik(sx, -101, tx, ty, 25, 25, near ? 1 : (tx > sx + 2 ? 1 : -1)), W0 = Math.min(1.15, F0.lw);
    const slv = o.slv || 'short';
    limb(sx, -101, ex, ey, hx, hy, 4.6 * W0, 4 * W0, 3.2, skin); ell(hx, hy, 4.4, 4.4, skin);
    if (slv === 'long') { limb(sx, -101, ex, ey, hx + (ex - hx) * .16, hy + (ey - hy) * .16, 6.6 * W0, 5.8 * W0, 4.8, top); ln(ex - 3, ey - 2, ex + 1, ey + 1, 1); }
    else if (slv === 'short') limb(sx, -102, (sx + ex) / 2, (-101 + ey) / 2, sx + (ex - sx) * .75, -101 + (ey + 101) * .75, 6.6 * W0, 6.8 * W0, 6.8 * W0, top);
    if (o.watch && near) ell(hx + (ex - hx) * .25, hy + (ey - hy) * .25, 3.4, 3.4, C.yel, 1.1);
    if (item) at(hx, hy, item);
  };
  const sw = walk ? Math.sin(ph) * 15 : 0, xw = F0.sh - 12;
  const Fh = q.F || [20 + xw - sw * .9, -57 - Math.abs(sw) * .25], Nh = q.N || [-20 - xw + sw, -57 - Math.abs(sw) * .25];
  g.save(); upper();
  if (o.pack) { rr(-29 - xw, -106, 20, 38, 8, o.pack); rr(-31 - xw, -86, 9, 15, 4, o.pack, 1.2); }
  if (!q.fFront) drawArm(F0.sh, Fh[0], Fh[1], q.Fi, false);
  g.restore();
  leg(F0.hp, f[0][0], f[0][1], rots[0]); leg(-F0.hp, f[1][0], f[1][1], rots[1]);
  // --- корпус
  g.save(); upper();
  const H = (o.hair && HAIR[o.hair]) || null, hc = o.hc || C.dark, hs = o.hs || 1, tilt = (q.tilt || 0) + Math.sin(t * 1.3 + (q.seed || 0)) * .025;
  const inHead = fn => { g.save(); g.translate(0, -112); g.rotate(tilt); g.scale(hs * (q.look === -1 ? -1 : 1), hs); g.translate(0, -14); fn(); g.restore(); };
  if (!o.beast && H && H.b) inHead(() => H.b(hc, t));
  if (o.tail) { const w = Math.sin(t * 2.4) * 5; for (const [lw, c] of [[7, C.ink], [4, o.tail]]) { g.beginPath(); g.moveTo(-10, -62); g.bezierCurveTo(-34, -56, -36, -74, -30 + w, -86); g.lineWidth = lw; g.strokeStyle = c; g.stroke(); } }
  const stand = q.hip == null, sx = fn => { g.save(); g.scale(F0.k, 1); fn(); g.restore(); };
  if (kind === 'skirt' && stand) sx(() => { const s = sw * .25 + Math.sin(t * 1.7) * .6; g.beginPath(); g.moveTo(-14, -64); g.lineTo(14, -64); g.quadraticCurveTo(18, -50, 23 + s, -34); g.quadraticCurveTo(0, -27, -23 + s, -34); g.quadraticCurveTo(-18, -50, -14, -64); fs(bot); p('M-7,-58 L-10,-34 M0,-58 L0,-32 M7,-58 L10,-34', 0, 1); });
  if (kind === 'dress') sx(() => {
    const len = stand ? (o.len || -28) : -52, d = 'M-8,-110 Q-17,-108 -18,-97 L-13,-68 Q-17,-50 -24,' + len + ' Q0,' + (len + 7) + ' 24,' + len + ' Q17,-50 13,-68 L18,-97 Q17,-108 8,-110 Q0,-104 -8,-110Z';
    p(d, top, 0); if (o.pat) clipTo(d, () => PAT[o.pat](o.pc || C.white)); p(d); p('M-13,-68 Q0,-64 13,-68', 0, 1.2); if (stand) p('M-8,-60 L-12,-38 M8,-60 L13,-36 M1,-58 L1,-44', 0, .9);
    if (o.collar) p('M-8,-110 Q0,-104 8,-110 L9,-103 Q5,-98 0,-103 Q-5,-98 -9,-103Z', C.white, 1.2);
  }); else {
    p(F0.d, top, 0); if (o.pat) clipTo(F0.d, () => { g.scale(F0.k, 1); PAT[o.pat](o.pc || C.white); });
    if (o.jacket) clipTo(F0.d, () => p('M-5,-112 L7,-112 L10,-50 L-4,-50Z', o.jacket, 1.3));
    p(F0.d);
    if (!o.bib && !o.apron) { sx(() => p('M-13,-66 q4,-3 8,0 M12,-72 q-4,-2 -6,1 M-14,-90 q3,1 4,4 M11,-62 q-3,-2 -5,0', 0, 1)); if (o.belt && kind === 'pants') sx(() => { p('M-14.600,-62 Q0,-57 14.600,-62 L14.500,-57.500 Q0,-53 -14.500,-57.500Z', C.dark, 1); rr(0, -60, 5, 4.500, 1, C.yel, 1); }); }
    if (o.collar) p('M-8,-110 L0,-101 L8,-110 L10,-103 L4,-97 L0,-101 L-4,-97 L-10,-103Z', o.collar === true ? C.white : o.collar, 1.2);
    if (o.btn) for (const y of [-92, -83, -74, -65]) ell(1, y, 1.3, 1.3, C.ink, 0);
    if (o.pkt) p('M5,-92 L13,-92 L13,-84 Q9,-81 5,-84Z', 0, 1.1);
    if (o.bib) sx(() => { p('M-10,-88 L10,-88 L12,-60 Q14,-57 14.500,-57 Q0,-53 -14.500,-57 L-12,-60Z', o.bib); p('M-9,-88 L-11,-108 M9,-88 L11,-108', 0, 4.4); p('M-9,-88 L-11,-108 M9,-88 L11,-108', 0, 2, o.bib); p('M-5,-80 L5,-80 L5,-72 Q0,-69 -5,-72Z', 0, 1.1); ell(-9, -86, 1.5, 1.5, C.yel, .9); ell(9, -86, 1.5, 1.5, C.yel, .9); });
    if (o.apron) sx(() => { p('M-10,-92 L10,-92 L13,-70 L16,-38 Q0,-33 -16,-38 L-13,-70Z', o.apron); p('M-10,-92 L-8,-108 M10,-92 L8,-108 M-13,-70 L13,-70', 0, 1.3); p('M-7,-60 L7,-60 L7,-49 Q0,-46 -7,-49Z', 0, 1.1); });
  }
  if (o.bag) { p('M10,-108 L-17,-64', 0, 3.6); p('M10,-108 L-17,-64', 0, 1.4, o.bag); p('M-28,-66 L-9,-66 L-8,-48 Q-18,-44 -29,-48Z', o.bag); p('M-28,-66 Q-18,-56 -9,-66', 0, 1.2); ell(-18.5, -60, 1.5, 1.5, C.yel, 1); }
  if (o.beads) for (let i = 0; i < 7; i++) { const a = .25 + i * .44; ell(Math.cos(a) * 9, -108 + Math.sin(a) * 9, 1.9, 1.9, o.beads, 1); }
  // --- шея и голова
  p('M-4.5,-117 L-5,-107 Q0,-103 5,-107 L4.5,-117Z', o.beast ? BEASTC(o) : skin, 1.3);
  if (o.scarf) { p('M-9,-111 Q0,-105 9,-111 L10,-105 Q0,-99 -10,-105Z', o.scarf, 1.4); p('M-6,-104 L-10,-90 L-3,-91 L-1,-103Z', o.scarf, 1.3); }
  if (o.tie) p('M-2.500,-103 L2.500,-103 L1.500,-99 L4,-80 L0,-75 L-4,-80 L-1.500,-99Z', o.tie, 1.2);
  inHead(() => {
    if (o.beast) { BEAST[o.beast](BEASTC(o), q); }
    else {
      ell(-12, 0, 3, 4, skin, 1.3);
      p(o.fig === 'fat' ? 'M-13.5,-5 Q-12.5,-18 0,-18 Q12.5,-18 14,-5 Q16.500,10 5,14.5 Q-1,16.5 -8,13.500 Q-15.500,8 -13.5,-5Z' : o.fig === 'broad' ? 'M-12.5,-5 Q-12.5,-18 0,-18 Q12.5,-18 13,-5 L12.500,6 Q11,13 5,14.5 Q-1,15.500 -6,13 Q-12.500,8 -12.5,-5Z' : 'M-12.5,-5 Q-12.5,-18 0,-18 Q12.5,-18 13,-5 Q13.5,8 4,13.5 Q-1,15.5 -6,12 Q-12.5,7 -12.5,-5Z', skin);
      const ck = o.skin === 'b' || o.skin === 'd' ? C.coral : C.pink; g.globalAlpha = .85; ell(-2.5, 4.5, 3, 2, ck, 0); ell(10.6, 4, 2.2, 2, ck, 0); g.globalAlpha = 1;
      if (o.beard) { p('M-12.5,0 Q-13,17 1,20 Q14,18 13,0 Q10,6 5,5.4 Q-4,5 -7,2Z', o.beard); ell(5, 8.5, 3, q.talk ? 1 + Math.abs(Math.sin(t * 9)) * 2 : 1, C.coral, 1.1); }
      else mouth(q, 4.6, 7.5);
      eyes(q); if (o.lash) p('M-.5,-3.500 L-2,-5 M11,-3.500 L12.500,-5', 0, 1.1);
      p(o.nose === 'big' ? 'M5,-2 Q12.500,3.500 5,4.800' : 'M5.4,-1 Q8.6,3.4 5.2,3.8', o.nose === 'big' ? skin : 0, 1.2);
      const m = q.mood; p(m === 'mad' ? 'M-1,-8 L3.600,-5.600 M7.4,-5.6 L11.500,-8' : m === 'sad' ? 'M-1.500,-5.600 L3,-8 M7.6,-8 L11.500,-5.600' : m === 'wow' ? 'M-1,-9 Q1.4,-11 3.6,-9.400 M7.4,-9.400 Q9.4,-11 11,-9' : 'M-1,-6.6 Q1.4,-8 3.6,-6.8 M7.4,-6.8 Q9.4,-7.8 11,-6.4', 0, 1.3);
      if (o.old) p('M-5,1 q2,2 4,1.500 M-6,8 q1,-3 3,-4 M0,-11 h6 M1,-13.500 h4', 0, .8); if (o.freck) p('M-4,2.500 h.1 M-1.500,1.800 h.1 M9,2 h.1 M11,2.600 h.1', 0, 1.5, C.coral);
      if (o.stache) p('M4.8,4.6 Q9,3 12.5,7 Q8,8.4 4.8,6.4 Q1,8.4 -3.5,7 Q0,3 4.8,4.6Z', o.stache, 1);
      if (H) H.f(hc);
      if (o.ear) ell(-12, 6, 2.2, 2.2, C.yel, 1.1); if (o.bow) p('M6,-20 L14,-25 L14,-15Z M6,-20 L-2,-25 L-2,-15Z', o.bow, 1.2);
      if (m === 'sad') { const k = t * 1.4 % 1; ell(0, 2 + k * 9, 1.6, 2.4 - k, C.lav, .9); ell(10, 2 + (k + .5) % 1 * 9, 1.4, 2, C.lav, .9); }
    }
    if (o.specs) { ell(.6, -2, 4.7, 4.7, null, 1.4); ell(10, -2, 4.3, 4.7, null, 1.4); p('M-4,-3 L-11,-4', 0, 1.2); }
    if (o.hat) HAT[o.hat](o.hatc || C.coral);
    if (q.onHead) q.onHead();
  });
  if (q.fFront) drawArm(F0.sh, Fh[0], Fh[1], q.Fi, false);
  drawArm(-F0.sh, Nh[0], Nh[1], q.Ni, true);
  g.restore(); g.restore();
}
const BEASTC = o => o.bc || C.lav;

// Сценарии рук по фазе f∈[0,1]: координаты кисти
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const HANG_F = [20, -57], HANG_N = [-20, -57], MOUTH = [12, -113];

// ---------- Животные ----------
function dog(t, c = C.blue, o = {}) { // стоит, хвост виляет; ~50 px
  const w = Math.sin(t * 10) * 6, ph = o.ph; g.lineJoin = g.lineCap = 'round';
  const L = (x, k) => { const s = ph == null ? 0 : Math.sin(ph + k) * 7; limb(x, -16, x + s * .3, -9, x + s, -1, 4.5, 3.6, 3, c); ell(x + s + 1.5, -1, 4, 2.6, c); };
  g.beginPath(); g.moveTo(-20, -24); g.quadraticCurveTo(-30, -28, -29 + w * .5, -40); g.lineWidth = 7; g.strokeStyle = C.ink; g.stroke(); g.lineWidth = 4; g.strokeStyle = c; g.stroke();
  L(-13, 2); L(12, 0); p('M-22,-22 Q-22,-32 -8,-31 L14,-32 Q22,-30 20,-18 Q18,-9 8,-10 L-14,-9 Q-22,-10 -22,-22Z', c); L(-17, 0); L(16, 3);
  if (o.spots) { ell(-8, -24, 6, 4.5, o.spots, 0); ell(4, -14, 4, 2.6, o.spots, 0); }
  at(20, -36, () => { p('M-10,-4 Q-9,-14 2,-13 Q9,-12 10,-6 Q20,-5 19,1 Q17,7 8,6 Q2,10 -5,7 Q-11,4 -10,-4Z', c); p('M-5,-11 Q-15,-11 -14,2 Q-11,8 -7,1Z', o.ear || C.dark); ell(17.5, -3, 2.6, 2.2, C.ink, 0); ell(5, -6, 1.5, 1.7, C.ink, 0); if (!o.mouth) { p('M16,2 Q11,5 7,2', 0, 1.3); p('M10,3.6 Q11,10 14,3Z', C.coral, 1); } else at(20, 5, o.mouth, .72); }, 1, Math.sin(t * 2.2) * .06);
  p('M12,-31 Q17,-26 23,-29', 0, 3.4, C.coral);
}
function bird(t, c = C.white, peck = 0, fly = 0) {
  g.lineJoin = g.lineCap = 'round'; if (!fly) p('M-2,-6 L-3,0 L1,0 M3,-6 L3,0 L7,0', 0, 1.4, C.coral);
  g.save(); g.translate(0, -8); g.rotate(peck * .8); p('M-16,-7 L-9,-3 Q-6,-9 3,-9 Q4,-18 11,-17 Q17,-15 14,-8 Q14,4 3,5 Q-8,5 -11,0Z', c); p('M15,-13 L21,-10 L14.5,-9Z', C.yel, 1.2); ell(10.6, -12.5, 1.3, 1.3, C.ink, 0);
  if (fly) { const w = Math.sin(t * 12) * 14; g.beginPath(); g.moveTo(-6, -4); g.quadraticCurveTo(-10, -12 - w, -4, -18 - w); g.quadraticCurveTo(4, -10 - w * .5, 5, -4); fs(c); } else p('M-7,-3 Q-2,-7 4,-3 Q0,3 -7,-3Z', C.lav, 1.2);
  g.restore();
}
function duckling(c = C.white) { p('M-16,-6 Q-14,-10 -9,-7 Q-2,-6 3,-9 Q1,-20 9,-20 Q17,-19 15,-10 Q18,2 6,2 L-8,2 Q-16,2 -16,-6Z', c); p('M15,-15 Q22,-15 22,-12 Q18,-10 15,-11Z', C.yel, 1.2); ell(10.5, -15, 1.5, 1.5, C.ink, 0); p('M-7,-4 Q0,1 6,-5', 0, 1.2); }
function chicken(t, peck) { g.lineJoin = g.lineCap = 'round'; p('M-3,-8 L-4,0 L1,0 M4,-8 L4,0 L9,0', 0, 1.6, C.coral); p('M-20,-24 Q-10,-20 -4,-20 Q4,-20 8,-16 Q14,-6 2,-5 Q-16,-4 -20,-24Z', C.white); at(6, -16, () => { p('M-5,-14 Q-6,-20 -1,-18 Q2,-23 5,-17 Q8,-17 7,-13Z', C.coral, 1.3); p('M-6,4 Q-6,-14 2,-15 Q9,-14 7,3 Q0,8 -6,4Z', C.white); p('M8,-9 L14,-6 L8,-5Z', C.yel, 1.2); ell(4, -9, 1.3, 1.3, C.ink, 0); }, 1, peck * 1.2); }
