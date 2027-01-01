// Палитра, примитивы рисования и все маленькие предметы.
// Рисуем всегда в текущий контекст g (его подменяет игра: сцена или карточка в панели).
const C = {
  ink: '#241d96', bg: '#fedfd3', bg2: '#fbcfc2', paper: '#fff7f0', coral: '#f55c5c', pink: '#fba9a5',
  blue: '#6c6ef2', lav: '#aab2f7', lav2: '#cfd4fd', yel: '#f7dd4e', white: '#fffaf5', dark: '#241d96'
};
const TAU = Math.PI * 2;
let g = null;
const setG = c => { g = c; };

const pathCache = new Map();
const P2 = d => { let p = pathCache.get(d); if (!p) pathCache.set(d, p = new Path2D(d)); return p; };

function fs(fill, lw = 1.5) {
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (lw) { g.lineWidth = lw; g.strokeStyle = C.ink; g.stroke(); }
}
function p(d, fill, lw = 1.5, col = C.ink) {
  const q = P2(d);
  if (fill) { g.fillStyle = fill; g.fill(q); }
  if (lw) { g.lineWidth = lw; g.strokeStyle = col; g.stroke(q); }
}
function ell(x, y, rx, ry = rx, fill, lw = 1.5, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); fs(fill, lw); }
function rr(x, y, w, h, r, fill, lw = 1.5) { g.beginPath(); g.roundRect(x, y, w, h, r); fs(fill, lw); }
function poly(a, fill, lw = 1.5) { g.beginPath(); g.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]); g.closePath(); fs(fill, lw); }
function ln(x1, y1, x2, y2, lw = 1.5, col = C.ink) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineWidth = lw; g.strokeStyle = col; g.stroke(); }
function at(x, y, fn, s = 1, r = 0) { g.save(); g.translate(x, y); if (r) g.rotate(r); if (s !== 1) g.scale(s, s); fn(); g.restore(); }
function flip(x, y, fn, s = 1) { g.save(); g.translate(x, y); g.scale(-s, s); fn(); g.restore(); }
function clipTo(d, fn) { g.save(); g.clip(P2(d)); fn(); g.restore(); }
// Пухлое облако: кроны, афро, взбитые сливки
function cloud(x, y, rx, ry, n, fill, lw = 1.5, k = 1.3, a0 = 0) {
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = a0 + i / n * TAU, m = a - TAU / n / 2;
    const px = x + Math.cos(a) * rx, py = y + Math.sin(a) * ry;
    if (!i) g.moveTo(px, py);
    else g.quadraticCurveTo(x + Math.cos(m) * rx * k, y + Math.sin(m) * ry * k, px, py);
  }
  g.closePath(); fs(fill, lw);
}
function txt(s, x, y, size, col = C.ink, font = 'Nunito', w = 900, align = 'center') {
  g.font = `${w} ${size}px "${font}", "Trebuchet MS", sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y);
}
// Коробка в косой проекции: перед, бок, верх
function box(x, y, w, h, d, front, side, top, lw = 1.5) {
  const dx = d * .7, dy = -d * .45;
  poly([x, y, x + w, y, x + w + dx, y + dy, x + dx, y + dy], top, lw);
  poly([x + w, y, x + w + dx, y + dy, x + w + dx, y + dy + h, x + w, y + h], side, lw);
  poly([x, y, x + w, y, x + w, y + h, x, y + h], front, lw);
}
const rnd = seed => { let s = seed * 9301 + 49297; return () => (s = (s * 9301 + 49297) % 233280) / 233280; };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
// Плавный импульс: 0 → 1 → 0 на отрезке фазы [a,b], с фронтами e
const pulse = (f, a, b, e = .08) => ease(clamp((f - a) / e, 0, 1)) * (1 - ease(clamp((f - b + e) / e, 0, 1)));

// ---------- Предметы. Каждый примерно 32×32, центр в нуле ----------
const ITEMS = {
  newspaper: ['газета', () => {
    p('M-17,-8 L12,-12 L17,8 L-12,12Z', C.white); p('M-17,-8 L-19,-5 L-14,14 L-12,12', C.lav2);
    p('M-12,-5 L9,-8', 0, 2.6); p('M-10,0 L-1,-1.3 M-9,3.5 L0,2.2 M-8,7 L1,5.7', 0, 1.1); p('M3,-2 L11,-3.2 L12.8,4.6 L4.8,5.8Z', C.coral, 1);
  }],
  pineapple: ['ананас', () => {
    p('M0,-6 Q-12,-10 -11,-17 Q-5,-14 -3,-11 Q-4,-19 0,-22 Q4,-19 3,-11 Q5,-14 11,-17 Q12,-10 0,-6Z', C.blue);
    ell(0, 5, 10, 12.5, C.yel); p('M-9,0 L5,16 M-6,-5 L9,11 M0,-7 L10,3 M9,0 L-5,16 M6,-5 L-9,11 M0,-7 L-10,3', 0, .9);
  }],
  croissant: ['круассан', () => {
    p('M-17,8 Q-18,-10 0,-12 Q18,-10 17,8 Q14,12 11,6 Q8,-1 0,-1 Q-8,-1 -11,6 Q-14,12 -17,8Z', C.yel); p('M-6,-11.5 L-4,-1 M6,-11.5 L4,-1 M-13.5,-7 L-9,3 M13.5,-7 L9,3', 0, 1.2);
  }],
  key: ['ключ', () => { p('M-3,-2.5 L15,-2.5 L15,7 L11,7 L11,2.5 L7.5,2.5 L7.5,6 L4,6 L4,2.5 L-3,2.5Z', C.yel); ell(-9, 0, 7.5, 7.5, C.yel); ell(-10, 0, 3, 3, C.bg); }],
  lollipop: ['леденец', () => {
    ln(0, 4, 0, 19, 4.4); ln(0, 4, 0, 18.4, 1.8, C.white); ell(0, -6, 11.5, 11.5, C.coral);
    p('M0,-6 Q4,-9 5,-4 Q4,2 -3,1 Q-9,-2 -7,-9 Q-3,-15 4,-13', 0, 2.4, C.white); p('M0,8 L-7,5 L-7,12Z M0,8 L7,5 L7,12Z', C.lav, 1.2);
  }],
  icecream: ['упавшее мороженое', () => {
    p('M-19,9 Q-20,4 -12,4 Q-9,-2 0,-1 Q8,-3 11,3 Q20,4 18,9 Q14,14 6,11 Q0,16 -6,12 Q-14,15 -19,9Z', C.pink); p('M-8,2 L2,-20 L9,3 Q0,7 -8,2Z', C.yel);
    p('M-3,-8 L6,-5 M-5,-3 L8,0 M5,-9 L-3,3', 0, 1); ell(16, 14, 1.6, 1.2, C.pink, 1);
  }],
  avocado: ['авокадо', () => { p('M-3,-15 Q4,-17 6,-8 Q13,0 11,8 Q7,16 -2,15 Q-12,13 -11,3 Q-8,-6 -3,-15Z', C.blue); p('M-2,-11 Q2,-12 3,-6 Q9,1 7,7 Q4,12 -1,11 Q-8,10 -7,3 Q-4,-4 -2,-11Z', C.yel, 1); ell(0, 5, 4.4, 4.4, C.coral, 1.2); }],
  watermelon: ['арбуз', () => {
    ell(0, 2, 15, 14, C.lav); p('M0,-12 Q-14,2 0,16 M0,-12 Q14,2 0,16 M-4,-11.5 Q-26,3 -4,15.5 M4,-11.5 Q26,3 4,15.5', 0, 2.2, C.blue); p('M0,-12 L0,16', 0, 2.2, C.blue);
    ell(0, 2, 15, 14, null); p('M0,-12 Q0,-18 6,-17', 0, 2.2);
  }],
  sunglasses: ['тёмные очки', () => { p('M-17,-4 L17,-4', 0, 2.2); p('M-16,-4 L-2,-4 Q-2,7 -9,7 Q-16,7 -16,-4Z M16,-4 L2,-4 Q2,7 9,7 Q16,7 16,-4Z', C.dark); p('M-12,-1 L-9,3 M6,-1 L9,3', 0, 1.6, C.lav); }],
  cat: ['кот в ящике', () => {
    p('M-10,14 L-12,-2 L-12,-15 L-5,-10 Q0,-11.5 5,-10 L12,-15 L12,-2 L10,14Z', C.dark); p('M-10.5,-11.5 L-10,-7 L-6.5,-9Z M10.5,-11.5 L10,-7 L6.5,-9Z', C.pink, 0);
    ell(-5, -2, 2.8, 3.2, C.yel, 0); ell(5, -2, 2.8, 3.2, C.yel, 0); ell(-5, -2, 1, 2.6, C.dark, 0); ell(5, -2, 1, 2.6, C.dark, 0); p('M-1.5,3 L1.5,3 L0,5Z', C.pink, 0);
    p('M-7,4 L-15,3 M-7,6 L-14,8 M7,4 L15,3 M7,6 L14,8', 0, 1, C.lav);
  }],
  ketchup: ['кетчуп', () => { p('M-2,-10 L0,-19 L2,-10Z', C.coral, 1.3); rr(-5, -11, 10, 5, 1.5, C.white); p('M-6,-6 L6,-6 Q9,-3 8.5,1 L8,14 Q8,16 6,16 L-6,16 Q-8,16 -8,14 L-8.5,1 Q-9,-3 -6,-6Z', C.coral); p('M-5,1 L5,1 L5,9 L-5,9Z', C.white, 1); ell(0, 5, 2.4, 2.4, C.coral, 0); }],
  bone: ['косточка', () => p('M-10,-3.5 Q-11,-9 -15,-8 Q-19,-6 -16.5,0 Q-19,6 -15,8 Q-11,9 -10,3.5 L10,3.5 Q11,9 15,8 Q19,6 16.5,0 Q19,-6 15,-8 Q11,-9 10,-3.5Z', C.white)],
  camera: ['фотоаппарат', () => { rr(-6, -13, 12, 6, 2, C.lav); rr(-16, -9, 32, 21, 3.5, C.coral); p('M-16,-3 L16,-3', 0, 1); ell(0, 2, 8, 8, C.white); ell(0, 2, 4.6, 4.6, C.dark, 0); ell(-1.6, .4, 1.3, 1.3, C.white, 0); ell(11.5, -6, 1.6, 1.3, C.yel, 1); }],
  skateboard: ['скейтборд', () => { ell(-10, 7, 3.8, 3.8, C.coral); ell(10, 7, 3.8, 3.8, C.coral); p('M-20,-5 Q-17,2 -11,2 L11,2 Q17,2 20,-5 Q22,-2 18,3 Q16,5.5 11,5.5 L-11,5.5 Q-16,5.5 -18,3 Q-22,-2 -20,-5Z', C.yel); }],
  sock: ['носок', () => { p('M-6,-16 L6,-16 L6,2 Q14,5 14,10 Q13,15 6,14.5 L-3,14 Q-8,12 -7,4Z', C.yel); p('M-6,-16 L6,-16 L6,-11 L-6.2,-11Z M6,2 Q14,5 14,10 Q13,15 6,14.5 Q5,9 6,2Z', C.coral, 1.2); p('M-6.4,-6 L6,-6 M-6.5,-2 L6,-2', 0, 2, C.blue); }],
  fish: ['рыбка', () => { p('M-6,0 L-18,-9 Q-14,0 -18,9Z', C.pink); p('M-9,0 Q0,-12 12,-7 Q18,-3 18,0 Q18,3 12,7 Q0,12 -9,0Z', C.coral); ell(12, -2, 1.7, 1.7, C.dark, 0); p('M7,-7 Q3,0 7,7 M-1,-3 Q-3,0 -1,3 M2,-4 Q0,0 2,4', 0, 1.1); }],
  duck: ['резиновая уточка', () => { p('M-15,1 Q-17,-4 -12,-3 Q-6,2 -1,-1 Q-3,-14 7,-14 Q16,-13 14,-4 Q12,0 14,4 Q15,13 2,13 L-6,13 Q-15,12 -15,1Z', C.yel); p('M14,-8 Q21,-9 21,-6 Q19,-3 14,-4Z', C.coral, 1.3); ell(8, -8, 1.7, 1.7, C.dark, 0); p('M-7,5 Q0,10 6,3', 0, 1.3); }],
  book: ['книга', () => { p('M0,-8 Q-9,-13 -18,-9 L-18,9 Q-9,5 0,10 Q9,5 18,9 L18,-9 Q9,-13 0,-8Z', C.coral); p('M0,-8 Q-8,-12 -15.5,-9 L-15.5,6 Q-8,3 0,7.5 Q8,3 15.5,6 L15.5,-9 Q8,-12 0,-8 L0,7.5', C.white, 1.2); p('M-12,-5 Q-7,-7 -3,-4.5 M-12,-1 Q-7,-3 -3,-.5 M12,-5 Q7,-7 3,-4.5 M12,-1 Q7,-3 3,-.5', 0, 1); }],
  ball: ['мяч', () => { ell(0, 0, 13, 13, C.white); p('M0,-13 Q8,0 0,13 Q-8,0 0,-13Z', C.coral, 1.2); p('M-13,0 Q-10,-12 0,-13 Q-8,0 0,13 Q-10,12 -13,0Z', C.yel, 1.2); ell(0, 0, 13, 13, null); }],
  cheese: ['сыр', () => { p('M-16,2 L10,-10 Q17,-6 17,1 L17,11 L-16,11Z', C.yel); p('M-16,2 L17,1', 0, 1.3); ell(-6, 6.5, 2.5, 2.2, C.bg, 1.1); ell(5, 6, 3, 2.8, C.bg, 1.1); ell(8, -4, 2.4, 1.6, C.bg, 1.1); }],
  snail: ['улитка', () => { p('M-17,11 Q-12,6 2,7 Q9,6 9,-2 Q10,-7 14,-6 Q18,-4 16,3 Q14,11 5,11Z', C.pink); p('M12,-6 L10,-13 M15,-5 L18,-12', 0, 1.5); ell(10, -13, 1.5, 1.5, C.dark, 0); ell(18, -12, 1.5, 1.5, C.dark, 0); ell(-3, -1, 10, 10, C.blue); p('M-3,-1 Q0,-4 2,0 Q1,6 -5,4 Q-10,0 -6,-6 Q0,-9 4,-5', 0, 1.6); }],
  onigiri: ['онигири', () => { p('M0,-14 Q4,-14 7,-9 L15,6 Q17,13 9,13 L-9,13 Q-17,13 -15,6 L-7,-9 Q-4,-14 0,-14Z', C.white); p('M-6,2 L6,2 L6,13 L-6,13Z', C.dark); p('M-1,-8 L1,-7 M4,-4 L5,-2 M-6,-3 L-5,-5', 0, 1.1); }],
  teapot: ['чайник', () => { p('M11,-2 Q21,-6 19,3 Q17,9 9,8', 0, 5); p('M11,-2 Q21,-6 19,3 Q17,9 9,8', 0, 2, C.lav); p('M-10,4 Q-17,2 -19,-8 L-15,-8 Q-13,-3 -9,-3Z', C.lav); p('M-12,2 Q-11,-8 0,-8 Q11,-8 12,2 Q12,12 6,13 L-6,13 Q-12,12 -12,2Z', C.lav); p('M-7,-7.5 Q0,-12 7,-7.5Z', C.coral); ell(0, -12.5, 2.4, 2.4, C.yel); ell(0, 3, 3, 3, C.white, 1); }],
  crown: ['корона', () => { p('M-14,9 L-16,-8 L-7,0 L0,-13 L7,0 L16,-8 L14,9Z', C.yel); p('M-14,9 L-13.3,4 L13.3,4 L14,9Z', C.coral, 1.2); ell(-16, -9, 2, 2, C.coral, 1.1); ell(16, -9, 2, 2, C.coral, 1.1); ell(0, -14, 2.2, 2.2, C.lav, 1.1); }],
  umbrella: ['зонтик', () => { p('M0,-15 L0,12 Q0,17 5,16 Q8,15 7,11', 0, 2.4); p('M-18,1 Q-16,-15 0,-15 Q16,-15 18,1 Q12,-4 6,1 Q0,-4 -6,1 Q-12,-4 -18,1Z', C.blue); p('M-6,1 Q-6,-10 0,-15 Q6,-10 6,1 Q0,-4 -6,1Z', C.yel, 1.2); }],
  cactus: ['кактус в горшке', () => { p('M-6,5 L-6,-10 Q0,-20 6,-10 L6,5Z', C.blue); p('M6,-1 L11,-1 L11,-7 Q14,-11 16,-7 L15,4 L6,5Z', C.blue); p('M-2,-11 L-2,1 M2,-9 L2,3', 0, 1.1, C.lav2); cloud(0, -15, 3, 2.6, 5, C.coral, 1.1); p('M-10,4 L10,4 L7,16 L-7,16Z', C.pink); }],
  envelope: ['письмо', () => { p('M-16,-10 L16,-10 L16,10 L-16,10Z', C.white); p('M-16,-10 L0,3 L16,-10 M-16,10 L-5,0 M16,10 L5,0', 0, 1.3); p('M0,6 Q-6,2 -4,-1.5 Q-1.5,-3 0,0 Q1.5,-3 4,-1.5 Q6,2 0,6Z', C.coral, 1); }],
  gnome: ['гном', () => { p('M-9,16 L-8,4 L8,4 L9,16Z', C.blue); ell(0, -1, 7, 6.5, C.bg); p('M-8,0 Q-7,13 0,14 Q7,13 8,0 Q0,5 -8,0Z', C.white); ell(0, 0, 2.2, 1.8, C.pink, 1.1); p('M-9,-3 Q-3,-9 1,-22 Q8,-10 9,-3 Q0,-7 -9,-3Z', C.coral); }],
  heart: ['шарик-сердце', () => { p('M0,11 Q-3,18 2,24', 0, 1.2); p('M0,11 Q-17,0 -13,-9 Q-7,-17 0,-8 Q7,-17 13,-9 Q17,0 0,11Z', C.coral); p('M-8,-8 Q-10,-5 -8,-2', 0, 2, C.white); }],
  magnifier: ['лупа', () => { ln(5, 5, 15, 16, 6.5); ln(5, 5, 14.5, 15.5, 3.4, C.coral); ell(-3, -4, 11, 11, C.yel); ell(-3, -4, 7.6, 7.6, C.lav2); p('M-7,-6 Q-5,-9 -2,-9', 0, 1.8, C.white); }],
  clock: ['будильник', () => { p('M-8,11 L-11,16 M8,11 L11,16', 0, 2.6); ell(-8, -11, 5, 4, C.yel, 1.5, -.7); ell(8, -11, 5, 4, C.yel, 1.5, .7); ell(0, 1, 13, 13, C.coral); ell(0, 1, 9.2, 9.2, C.white, 1.2); p('M0,1 L0,-5 M0,1 L4,3', 0, 1.7); }],
  hedgehog: ['ёжик', () => { p('M-16,9 L-19,3 L-14,3 L-16,-4 L-10,-3 L-10,-10 L-4,-7 L-1,-13 L3,-7 Q9,-3 9,9Z', C.dark); p('M3,-5 Q10,-4 18,5 Q18,9 14,9.5 L1,9.5 Q-1,1 3,-5Z', C.bg); ell(18, 5, 1.8, 1.8, C.dark, 0); ell(10, 1, 1.4, 1.4, C.dark, 0); p('M-8,9.5 L-4,9.5 M5,9.5 L9,9.5', 0, 3); ell(-7, -8, 4, 3.6, C.coral, 1.2); }],
  donut: ['пончик', () => { ell(0, 1, 15, 13.5, C.yel); cloud(0, -.5, 12, 10.5, 9, C.pink, 1.4, 1.15); ell(0, 0, 4.6, 4, C.bg); p('M-9,-3 L-7,-5 M-6,5 L-8,3 M6,-7 L8,-5 M9,2 L7,4 M0,8 L2,7 M-1,-8 L-3,-8', 0, 1.9, C.blue); }],
  rocket: ['ракета', () => { p('M-3,12 Q0,22 3,12Z', C.yel, 1.2); p('M-7,3 L-13,12 L-6,11Z M7,3 L13,12 L6,11Z', C.blue); p('M0,-20 Q9,-10 7,12 L-7,12 Q-9,-10 0,-20Z', C.white); p('M0,-20 Q5,-15 6.6,-8 L-6.6,-8 Q-5,-15 0,-20Z', C.coral); ell(0, -1, 3.6, 3.6, C.lav, 1.3); }],
  star: ['морская звезда', () => { p('M0,-16 Q3,-5 5,-5 Q16,-6 16,-4 Q7,3 7,5 Q11,15 9,15 Q1,9 0,9 Q-1,9 -9,15 Q-11,15 -7,5 Q-7,3 -16,-4 Q-16,-6 -5,-5 Q-3,-5 0,-16Z', C.pink); for (const [x, y] of [[0, -8], [8, -2], [-8, -2], [4.5, 8], [-4.5, 8], [0, 1]]) ell(x, y, 1.2, 1.2, C.coral, 0); }],
  trumpet: ['труба', () => { p('M-17,0 L6,0', 0, 6); p('M-17,0 L6,0', 0, 3, C.yel); p('M4,-2.5 Q12,-3 17,-10 L17,10 Q12,3 4,2.5Z', C.yel); p('M-9,1 Q-10,9 -4,9 L1,9 Q6,8 4,1', 0, 4.6); p('M-9,1 Q-10,9 -4,9 L1,9 Q6,8 4,1', 0, 1.8, C.yel); p('M-6,-3 L-6,-8 M-2,-3 L-2,-8 M2,-3 L2,-8', 0, 2.4); }]
};

// ---------- Мелочь для прилавков ----------
const F = {
  cup(s = 1) { p('M-5,-8 L5,-8 L4,6 L-4,6Z', C.white, 1.3); p('M-4.7,-4 L4.7,-4 L4.3,2 L-4.3,2Z', C.coral, 1); rr(-6, -10, 12, 3, 1, C.dark, 0); },
  mug() { p('M5,-4 Q11,-4 9,1 Q8,3 4,3', 0, 1.6); p('M-6,-6 L6,-6 L5,5 Q0,7 -5,5Z', C.white, 1.4); },
  steam(t, x = 0, y = 0) { g.save(); g.globalAlpha = .75; g.lineWidth = 1.6; g.strokeStyle = C.lav; for (const i of [-1, 1]) { g.beginPath(); for (let k = 0; k <= 6; k++) { const yy = y - 9 - k * 2.6, xx = x + i * 3 + Math.sin(t * 3 + k * .9 + i) * 1.8; k ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } g.restore(); },
  loaf() { ell(0, 0, 13, 6, C.yel); p('M-6,-4 L-3,2 M-1,-5 L2,2 M4,-5 L7,1', 0, 1.2); },
  baguette() { rr(-3.5, -20, 7, 32, 3.5, C.yel, 1.3); p('M-2,-14 L2,-12 M-2,-8 L2,-6 M-2,-2 L2,0', 0, 1.1); },
  apple(c = C.coral) { ell(0, 0, 6, 5.8, c, 1.3); p('M0,-5 L1.5,-8.5', 0, 1.3); },
  lemon() { ell(0, 0, 6.5, 5, C.yel, 1.3, .3); },
  berry() { p('M0,6 Q-7,1 -5,-4 Q0,-6 5,-4 Q7,1 0,6Z', C.coral, 1.2); p('M-4,-4 L0,-7 L4,-4Z', C.blue, 1); },
  plum() { ell(0, 0, 5.5, 5.5, C.blue, 1.3); },
  bottle(c = C.coral) { p('M-2.5,-18 L2.5,-18 L2.5,-10 Q6,-7 6,-3 L6,9 L-6,9 L-6,-3 Q-6,-7 -2.5,-10Z', c, 1.4); p('M-6,-1 L6,-1 L6,5 L-6,5Z', C.white, 1); },
  burger() { p('M-10,0 Q-10,-9 0,-9 Q10,-9 10,0Z', C.yel, 1.4); rr(-11, 0, 22, 3.6, 1.8, C.blue, 1.2); rr(-10, 3.4, 20, 4.4, 2.2, C.coral, 1.3); },
  hotdog() { rr(-15, -2, 30, 8, 4, C.yel, 1.4); rr(-17, -5, 34, 7, 3.5, C.coral, 1.4); p('M-13,-2 Q-10,-5 -7,-2 Q-4,1 -1,-2 Q2,-5 5,-2 Q8,1 12,-2', 0, 1.5, C.yel); },
  bowl(c = C.coral) { p('M-10,-3 Q-9,7 0,7 Q9,7 10,-3Z', c, 1.4); ell(0, -3, 10, 3, C.yel, 1.3); p('M-6,-3 Q-3,-5 0,-3 Q3,-1 6,-3', 0, 1); },
  plate() { ell(0, 0, 14, 4, C.white, 1.4); },
  pizza() { p('M-9,-6 Q0,-11 9,-6 L1,12Z', C.yel, 1.4); ell(-2, -2, 2, 2, C.coral, 1); ell(3, 1, 1.8, 1.8, C.coral, 1); },
  cone(c = C.pink) { p('M-5,-1 L5,-1 L0,14Z', C.yel, 1.3); cloud(0, -5, 5.6, 5, 7, c, 1.3, 1.2); },
  glass(c = C.coral) { p('M-4.5,-7 L4.5,-7 L3.5,6 L-3.5,6Z', C.white, 1.2); p('M-4.1,-3 L4.1,-3 L3.5,6 L-3.5,6Z', c, 1); p('M1,-3 L4,-12', 0, 1.3); },
  flower(c = C.coral, r = 5) { ln(0, 0, 0, 14, 1.4, C.blue); cloud(0, 0, r, r, 5, c, 1.2, 1.5); ell(0, 0, r * .4, r * .4, C.yel, 1); },
  mush() { rr(-2.6, -1, 5.2, 8, 2, C.white, 1.2); p('M-8,1 Q-7,-9 0,-9 Q7,-9 8,1Z', C.coral, 1.3); ell(-2, -4, 1.4, 1.2, C.white, 0); ell(3, -3, 1.2, 1, C.white, 0); },
  gift() { rr(-8, -7, 16, 15, 1.5, C.yel, 1.4); p('M0,-7 L0,8 M-8,0 L8,0', 0, 2, C.coral); p('M0,-7 Q-7,-14 -6,-7Z M0,-7 Q7,-14 6,-7Z', C.coral, 1.2); },
  tulips() { p('M-8,-2 L8,-2 L3,16 L-3,16Z', C.white, 1.4); for (const [x, y, c] of [[-6, -7, C.coral], [6, -7, C.coral], [0, -11, C.yel], [-2, -5, C.pink], [3, -4, C.lav]]) cloud(x, y, 3.6, 3.6, 5, c, 1.1, 1.4); }
};
