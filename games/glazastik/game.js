// Логика: камера, поиск, уровни, рост картины, звук, интерфейс.
const $ = id => document.getElementById(id), cv = $('scene'), main = cv.getContext('2d');
const TLV = {}; LEVELS.forEach((l, i) => l.find.forEach(id => { TLV[id] = i + 1; }));
const SAVE = 'glazastik-v1', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const S = { lv: 1, found: new Set(), phase: 'intro', snd: true, clean: true };
try { const d = JSON.parse(localStorage.getItem(SAVE)); if (d && d.lv >= 1 && d.lv <= LEVELS.length) { S.lv = d.lv; S.found = new Set(d.found.filter(i => TLV[i] === d.lv)); S.snd = d.snd !== false; S.done = !!d.done; } } catch (e) { /* хранилище недоступно — играем без сохранения */ }
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ lv: S.lv, found: [...S.found], snd: S.snd, done: !!S.done })); } catch (e) { /* ок */ } };

let W = 0, H = 0, D = 1, frame = 0, now = 0, noCull = false, last = 0;
const cam = { x: 0, y: 0, z: 1 }, ct = { x: 0, y: 0, z: 1 };
let cb = [...LEVELS[S.lv - 1].b], grow = null, hint = null, hintAt = -99, wantHint = false;
const POS = {}, fx = [];
let cur = null; // кто сейчас рисуется
const INS = { t: 12, b: 150 };

// Вызывается из рисунков мира
function T(id, s = 1, r = 0) {
  if (TLV[id] > S.lv) return false;
  g.save(); if (r) g.rotate(r); g.scale(s, s); g.lineJoin = g.lineCap = 'round'; ITEMS[id][1](); g.restore();
  if (cur) { const m = g.getTransform(), o = cur.m; cur.tg[id] = [(m.e - o.e) / o.a, (m.f - o.f) / o.a, Math.hypot(m.a, m.b) / o.a * s]; }
  return true;
}

// ---------- Камера ----------
const bT = () => LEVELS[S.lv - 1].b;
const fitZ = b => Math.min((W - 24) / (b[2] - b[0]), (H - INS.t - INS.b - 12) / (b[3] - b[1]));
const minZ = () => fitZ(bT()), maxZ = () => Math.max(2.6, minZ() * 1.8);
const offY = () => (INS.t - INS.b) / 2;
function clampCam(c) {
  const b = bT(); c.z = clamp(c.z, minZ(), maxZ()); const hw = (W - 24) / 2 / c.z, hh = (H - INS.t - INS.b - 12) / 2 / c.z;
  c.x = b[2] - b[0] <= hw * 2 + 1 ? (b[0] + b[2]) / 2 : clamp(c.x, b[0] + hw, b[2] - hw); c.y = b[3] - b[1] <= hh * 2 + 1 ? (b[1] + b[3]) / 2 : clamp(c.y, b[1] + hh, b[3] - hh);
}
const toWorld = (sx, sy) => [(sx - W / 2) / cam.z + cam.x, (sy - H / 2 - offY()) / cam.z + cam.y];
function zoomAt(k, sx = W / 2, sy = H / 2 + offY()) { const z = clamp(ct.z * k, minZ(), maxZ()), wx = (sx - W / 2) / ct.z + ct.x, wy = (sy - H / 2 - offY()) / ct.z + ct.y; ct.x = wx - (sx - W / 2) / z; ct.y = wy - (sy - H / 2 - offY()) / z; ct.z = z; clampCam(ct); }
function home(snap) { const b = bT(); ct.x = (b[0] + b[2]) / 2; ct.y = (b[1] + b[3]) / 2; ct.z = minZ(); clampCam(ct); if (snap) Object.assign(cam, ct); }
function resize() { const full = Math.abs(ct.z - minZ()) < .01; D = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * D; cv.height = H * D; INS.b = $('panel').offsetHeight + 24; if (full || !frame) home(!frame || !grow); else clampCam(ct); }

// ---------- Кадр ----------
function draw(ms) {
  requestAnimationFrame(draw); const dt = Math.min(.1, (ms - last) / 1000 || 0); last = ms; now += dt; frame++; step(dt); const a = performance.now(); spent = 0; paint(); const rest = performance.now() - a - spent; budget += (clamp(15 - rest, 2.5, 9) - budget) * .05;
}
function step(dt) {
  if (grow) { const k = ease(clamp((now - grow.t) / grow.d, 0, 1)); cb = grow.a.map((v, i) => lerp(v, grow.b[i], k)); if (k >= 1) { grow = null; S.phase = 'play'; panel(); if (S.lv === 2) toast('Картину можно приближать колёсиком или щипком и двигать'); } }
  const f = 1 - Math.exp(-dt * (grow ? 2.6 : 11)); cam.x += (ct.x - cam.x) * f; cam.y += (ct.y - cam.y) * f; cam.z += (ct.z - cam.z) * f;
  const w = clamp((now - hintAt) / 12, 0, 1); $('hint').style.setProperty('--k', w); $('hint').disabled = w < 1 || S.phase !== 'play';
}
function paint() {
  setG(main); g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = C.blue; g.fillRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round';
  g.fillStyle = '#5a5ce6'; const o = 46, ox = ((-cam.x * cam.z * .4) % o + o) % o, oy = ((-cam.y * cam.z * .4) % o + o) % o; g.beginPath(); for (let y = oy - o; y < H + o; y += o) for (let x = ox - o; x < W + o; x += o) g.rect(x, y, 5, 5); g.fill();
  g.save(); g.translate(W / 2, H / 2 + offY()); g.scale(cam.z, cam.z); g.translate(-cam.x, -cam.y);
  const R = 26, frameR = m => { g.beginPath(); g.roundRect(cb[0] - m, cb[1] - m, cb[2] - cb[0] + m * 2, cb[3] - cb[1] + m * 2, R + m); };
  g.save(); g.translate(7 / cam.z, 9 / cam.z); frameR(7 / cam.z); g.fillStyle = '#4a4bd0'; g.fill(); g.restore();
  frameR(7 / cam.z); g.fillStyle = C.paper; g.fill(); g.lineWidth = 2 / cam.z; g.strokeStyle = C.ink; g.stroke();
  g.save(); frameR(0); g.clip(); drawGround(now, S.lv);
  const [vx0, vy0] = toWorld(0, 0), [vx1, vy1] = toWorld(W, H), list = [];
  for (const e of ENT) { if (e.lv > S.lv) continue; e.T = now; if (e.pos) { const q = e.pos(now, cb); e.x = q.x; e.y = q.y; e.dir = q.dir; }
    if (!noCull && (e.x + e.w < vx0 || e.x - e.w > vx1 || e.y - e.h > vy1 || e.y + 40 < vy0)) { e.c = null; continue; } list.push(e); }
  list.sort((a, b) => a.y + (a.sortY || 0) - b.y - (b.sortY || 0));
  const z = cam.z * D, spr = z < 1.9; if (spr) refreshAll(list, z); const wx0 = main.getTransform();
  for (const e of list) {
    let k = 1; if (e.born != null) { const q = (now - e.born) / .55; if (q <= 0) continue; if (q < 1) k = 1 + 2.4 * Math.pow(q - 1, 3) + 1.4 * Math.pow(q - 1, 2); else e.born = null; }
    const re = e.hit != null ? now - e.hit : 9;
    if (spr && k === 1 && re > 1.8) { const q = z / e.cz; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(e.c, Math.round(wx0.e + e.x * z - (e.w + 24) * z), Math.round(wx0.f + e.y * z - (e.h + 30) * z), e.c.width * q, e.c.height * q); spots(e); continue; }
    g.setTransform(wx0); g.save(); g.translate(e.x, e.y); if (k !== 1) g.scale(k, k); shade(e);
    if (re < .5) g.translate(0, -Math.abs(Math.sin(re * TAU)) * 12 * (1 - re));
    sketch(e); spots(e);
    if (re < 1.8) bubble(16, -(e.st ? 156 * (e.st.s || 1) : 52), e.sayNow || 'heart', pulse(re / 1.8, 0, 1, .12));
    g.restore();
  }
  g.setTransform(wx0); g.restore(); frameR(0); g.lineWidth = 2.4 / cam.z; g.strokeStyle = C.ink; g.stroke(); g.restore();
  overlay(); noCull = false;
}
function sketch(e) { e.tg = {}; cur = e; e.m = g.getTransform(); g.save(); if (e.dir < 0 && !e.st) g.scale(-1, 1); e.draw(now, e); g.restore(); cur = null; }
// Каждая фигурка живёт в своём маленьком холсте. За кадр перерисовываем самые «устаревшие», пока не кончится бюджет
// времени, поэтому даже тысяча движущихся деталей не тормозит. Вплотную к картине рисуем напрямую вектором.
let budget = 7, spent = 0; const pad = document.createElement('canvas'), pk = pad.getContext('2d', { willReadFrequently: true });
function refresh(e, z) {
  const wd = e.w + 24, up = e.h + 30, w = Math.ceil(wd * 2 * z), h = Math.ceil((up + 40) * z);
  if (!e.c) { e.c = document.createElement('canvas'); e.k = e.c.getContext('2d'); }
  if (e.c.width !== w || e.c.height !== h) { e.c.width = w; e.c.height = h; } if (pad.width < w || pad.height < h) { pad.width = Math.max(pad.width, w); pad.height = Math.max(pad.height, h); } const k = pk; e.cz = z; e.cd = e.dir; e.cf = frame;
  k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, w, h); k.setTransform(z, 0, 0, z, wd * z, up * z); k.lineJoin = k.lineCap = 'round'; setG(k); k.save(); shade(e); sketch(e); k.restore(); setG(main); e.k.clearRect(0, 0, w, h); e.k.drawImage(pad, 0, 0, w, h, 0, 0, w, h);
}
function shade(e) { if (e.npc) { g.globalAlpha = .13; ell(0, 1, 24 * (e.st?.s || 1), 5, C.ink, 0); g.globalAlpha = 1; } }
function refreshAll(list, z) {
  const t0 = performance.now(), due = []; for (const e of list) { if (!e.c || e.cd !== e.dir) refresh(e, z); else due.push(e); }
  const age = e => (frame - e.cf) * (e.still ? .08 : 1) * (Math.abs(e.cz / z - 1) > .02 ? 6 : 1); for (const e of due) e.age = age(e); due.sort((a, b) => b.age - a.age);
  for (const e of due) { if (performance.now() - t0 > budget) break; if (e.still && e.age < .9) continue; refresh(e, z); }
  spent = performance.now() - t0;
}
const spots = e => { for (const id in e.tg) { const [dx, dy, q] = e.tg[id]; POS[id] = { x: (e.x + dx - cam.x) * cam.z + W / 2, y: (e.y + dy - cam.y) * cam.z + H / 2 + offY(), k: q * cam.z, f: frame }; } };
function overlay() {
  g.lineCap = 'round';
  if (wantHint) { const id = LEVELS[S.lv - 1].find.find(i => !S.found.has(i)); const q = POS[id]; if (q && q.f === frame) { wantHint = false; const [x, y] = toWorld(q.x, q.y); hint = { id, t: now, ox: (Math.random() * 2 - 1) * 45, oy: (Math.random() * 2 - 1) * 35 }; ct.z = Math.max(ct.z, minZ() * 1.25, .95); ct.x = x; ct.y = y; clampCam(ct); } else noCullNext = true; }
  if (hint) { const a = now - hint.t, q = POS[hint.id]; if (a > 4.5 || S.found.has(hint.id)) hint = null; else if (q && q.f > frame - 200) { const r = (105 + Math.sin(a * 5) * 8) * cam.z, x = q.x + hint.ox * cam.z, y = q.y + hint.oy * cam.z, al = Math.min(1, a * 3, (4.5 - a) * 2); g.globalAlpha = al * .32; g.fillStyle = C.ink; g.beginPath(); g.rect(0, 0, W, H); g.arc(x, y, r, 0, TAU, true); g.fill(); g.globalAlpha = al; g.setLineDash([12, 10]); g.lineDashOffset = -a * 30; g.lineWidth = 4; g.strokeStyle = C.yel; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; } }
  if (S.phase === 'play' || S.phase === 'won') for (const id of S.found) { const q = POS[id]; if (!q || q.f !== frame) continue; const r = Math.max(20 * q.k + 6, 15); g.lineWidth = Math.max(2.2, 2.6 * cam.z); g.strokeStyle = C.coral; g.beginPath(); for (let i = 0; i <= 26; i++) { const a = -1.9 + i / 26 * 6.9, rr0 = r * (1 + i * .006); const x = q.x + Math.cos(a) * rr0 * 1.08, y = q.y + Math.sin(a) * rr0; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i], a = now - f.t; if (a > f.d) { fx.splice(i, 1); continue; } const k = a / f.d;
    if (f.k === 'miss') { g.globalAlpha = 1 - k; g.lineWidth = 3; g.strokeStyle = C.ink; const s = 6 + k * 4; g.beginPath(); g.moveTo(f.x - s, f.y - s); g.lineTo(f.x + s, f.y + s); g.moveTo(f.x + s, f.y - s); g.lineTo(f.x - s, f.y + s); g.stroke(); }
    else { g.globalAlpha = 1 - k * k; const x = f.x + f.vx * a, y = f.y + f.vy * a + 420 * a * a; g.save(); g.translate(x, y); g.rotate(f.r + a * f.w); g.scale(f.s, f.s); g.lineJoin = 'round'; f.q % 3 ? rr(-6, -3, 12, 6, 3, f.c, 1.6) : cloud(0, 0, 5, 5, 5, f.c, 1.6, 1.5); g.restore(); } g.globalAlpha = 1; }
  if (noCullNext) { noCull = true; noCullNext = false; }
}
let noCullNext = false;
const burst = (x, y, n = 18, v = 230) => { if (calm) n = 5; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 3.6, q = v * (.4 + Math.random() * .8); fx.push({ k: 'c', q: i, x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, r: Math.random() * 6, w: Math.random() * 10 - 5, s: .8 + Math.random() * .7, c: [C.coral, C.yel, C.lav, C.white, C.pink][i % 5], t: now, d: .9 + Math.random() * .5 }); } };

// ---------- Клики ----------
let misses = [];
function tap(x, y, touch) {
  if (S.phase === 'intro' || grow) return;
  let best = null, bd = 1e9; if (S.phase === 'play') for (const id of LEVELS[S.lv - 1].find) { if (S.found.has(id)) continue; const q = POS[id]; if (!q || frame - q.f > 1) continue; const d = Math.hypot(q.x - x, q.y - y), r = Math.max(19 * q.k + 5, touch ? 24 : 15); if (d < r && d < bd) { bd = d; best = id; } }
  if (best) return found(best);
  const [wx, wy] = toWorld(x, y); if (wx < cb[0] || wx > cb[2] || wy < cb[1] || wy > cb[3]) return;
  let n = null; for (const e of ENT) { if (e.lv > S.lv || !(e.npc || e.say)) continue; const h = e.st ? 165 * (e.st.s || 1) : e.npc ? 160 : 60; if (Math.abs(wx - e.x) < (e.st ? 24 : 34) && wy < e.y + 6 && wy > e.y - h && (!n || e.y > n.y)) n = e; }
  if (n) { n.hit = now; n.sayNow = n.say || ['heart', 'wow', 'ha', 'note', 'q', 'sun'][Math.floor(Math.random() * 6)]; tone([520, 660][Math.floor(Math.random() * 2)], 0, .1, .05, 'triangle'); return; }
  fx.push({ k: 'miss', x, y, t: now, d: .5 }); tone(190, 0, .09, .05, 'sine');
  misses = misses.filter(m => now - m < 3); misses.push(now); if (misses.length > 5) { toast('Не спеши: рассмотри картину поближе или нажми на лампочку'); misses = []; }
}
function found(id) {
  S.found.add(id); save(); const q = POS[id]; burst(q.x, q.y); [659, 784, 1047].forEach((f, i) => tone(f, i * .08, .22, .1, 'triangle'));
  const c = document.querySelector(`[data-id="${id}"]`); if (c) { c.classList.add('ok'); c.querySelector('i').textContent = 'найдено'; } count();
  if (LEVELS[S.lv - 1].find.every(i => S.found.has(i))) { S.phase = 'won'; setTimeout(() => { if (S.lv === LEVELS.length) S.done = true; save(); home(); for (let i = 0; i < 5; i++) setTimeout(() => burst(W * (.15 + i * .175), H * .3, 14, 300), i * 110);[523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * .1, .4, .09, 'triangle')); panel(); }, 1000); }
}
function next() {
  const a = [...bT()]; S.lv++; S.found = new Set(); save(); const b = bT(); S.phase = 'grow'; panel(); hint = null;
  const inside = e => e.x > a[0] && e.x < a[2] && e.y > a[1] && e.y < a[3];
  for (const e of ENT) if (e.lv === S.lv && !e.pos && !inside(e)) { const d = Math.max(a[0] - e.x, e.x - a[2], a[1] - e.y, e.y - a[3], 0), m = Math.max(a[0] - b[0], b[2] - a[2], a[1] - b[1], b[3] - a[3], 1); e.born = now + .7 + d / m * 1.3 + Math.random() * .35; }
  grow = { a, b: [...b], t: now, d: calm ? .3 : 2.3 }; home(); for (let i = 0; i < 9; i++) tone([392, 440, 523, 587, 659, 784, 880, 1047, 1175][i], .2 + i * .17, .25, .07, 'triangle');
}
function restart() { S.lv = 1; S.found = new Set(); S.done = false; S.phase = 'play'; cb = [...bT()]; ENT.forEach(e => { e.born = null; }); save(); panel(); home(); }

// ---------- Интерфейс ----------
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c;
function icon(c, id) { const d = Math.min(devicePixelRatio || 1, 2), w = 52; c.width = c.height = w * d; const k = c.getContext('2d'), old = g; setG(k); g.scale(d, d); g.translate(w / 2, w / 2 + (id === 'heart' ? -4 : id === 'pineapple' ? 2 : id === 'gnome' ? 2 : 0)); g.scale(1.12, 1.12); g.lineJoin = g.lineCap = 'round'; ITEMS[id][1](); setG(old); }
const count = () => { const L = LEVELS[S.lv - 1], n = L.find.length; $('lvl').textContent = `${S.lv} из ${LEVELS.length} · ${L.name}`; $('cnt').textContent = `${S.found.size}/${n}`; };
function panel() {
  const P = $('panel'), L = LEVELS[S.lv - 1]; P.className = S.phase; $('hud').hidden = S.phase === 'intro'; count();
  if (S.phase === 'intro') P.innerHTML = `<div class="card"><h1>Глазастик</h1><p>Найди спрятанные предметы, и картина начнёт расти: новые улицы, новые жители, новые тайники.</p><div class="row"><button class="go" id="go">${S.lv > 1 || S.found.size ? 'Продолжить' : 'Играть'}</button>${S.lv > 1 ? '<button class="alt" id="re">Начать сначала</button>' : ''}</div></div>`;
  else if (S.phase === 'play' || S.phase === 'grow') { P.innerHTML = `<ul style="--n:${L.find.length}">${L.find.map(id => `<li data-id="${id}" class="${S.found.has(id) ? 'ok' : ''}"><b>${ITEMS[id][0]}</b><canvas aria-hidden="true"></canvas><i>${S.found.has(id) ? 'найдено' : ''}</i></li>`).join('')}</ul>`; P.querySelectorAll('li').forEach(li => icon(li.querySelector('canvas'), li.dataset.id)); }
  else { const N = LEVELS[S.lv], n = N && N.find.length; P.innerHTML = N ? `<div class="card"><h2>Всё найдено!</h2><p>Дальше: «${N.name}». Там ${plural(n, 'спрятан', 'спрятано', 'спрятано')} ${n} ${plural(n, 'предмет', 'предмета', 'предметов')}.</p><div class="row"><button class="go" id="nx">Расширить картину</button></div></div>` : `<div class="card"><h2>Картина собрана целиком</h2><p>Найдены все ${Object.keys(TLV).length} предметов. Гуляй по фестивалю сколько хочешь: жители отвечают на нажатия.</p><div class="row"><button class="go" id="re">Сыграть ещё раз</button></div></div>`; }
  const on = (i, f) => { const b = $(i); if (b) b.onclick = f; }; on('go', () => { audio(); S.phase = S.done ? 'won' : S.found.size === L.find.length ? 'won' : 'play'; panel(); home(); if (S.phase === 'play' && S.lv === 1) toast('Найди на картине предмет из карточки внизу и нажми на него'); }); on('nx', next); on('re', () => { audio(); restart(); });
  INS.b = P.offsetHeight + 24; clampCam(ct); if (S.phase !== 'play' || frame < 5) home(frame < 5);
}
let toastT; function toast(s) { const e = $('toast'); e.textContent = s; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3200); }

// ---------- Звук ----------
let ac, bar = 0, mus; function audio() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); mus = setInterval(music, 420); } catch (e) { /* без звука */ } } else ac.resume?.(); }
function tone(f, at0, d, v, type = 'sine') { if (!ac || !S.snd || document.hidden) return; const o = ac.createOscillator(), q = ac.createGain(), t = ac.currentTime + at0; o.type = type; o.frequency.value = f; q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(v, t + .012); q.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(q).connect(ac.destination); o.start(t); o.stop(t + d + .03); }
function music() { const ch = [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]][Math.floor(bar / 8) % 4], i = bar++ % 8; if (i % 4 === 0) tone(ch[0] / 2, 0, .7, .035); if ([0, 2, 3, 5, 6].includes(i)) tone(ch[(i * 2 + Math.floor(bar / 16)) % 3] * 2, 0, .35, .014, 'triangle'); }
const sndUI = () => { $('snd').setAttribute('aria-pressed', S.snd); $('snd').querySelector('.x').style.display = S.snd ? 'none' : ''; };

// ---------- Ввод ----------
const pt = new Map(); let mv = 0, pinch = 0;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); if (pt.size === 1) mv = 0; else { mv = 99; const [a, b] = [...pt.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
cv.addEventListener('pointermove', e => { const q = pt.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; pt.set(e.pointerId, [e.clientX, e.clientY]); mv += Math.hypot(dx, dy);
  if (grow) return; if (pt.size === 2) { const [a, b] = [...pt.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); ct.x -= dx / 2 / ct.z; ct.y -= dy / 2 / ct.z; if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; Object.assign(cam, ct); } else if (mv > 7) { cv.classList.add('drag'); ct.x -= dx / ct.z; ct.y -= dy / ct.z; clampCam(ct); cam.x = ct.x; cam.y = ct.y; } });
const up = e => { if (!pt.delete(e.pointerId)) return; cv.classList.remove('drag'); if (e.type === 'pointerup' && mv <= 7 && !pt.size) tap(e.clientX, e.clientY, e.pointerType === 'touch'); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); if (!grow) zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0014)), e.clientX, e.clientY); }, { passive: false });
addEventListener('keydown', e => { const k = { ArrowLeft: [-90, 0], ArrowRight: [90, 0], ArrowUp: [0, -90], ArrowDown: [0, 90] }[e.key]; if (k) { ct.x += k[0] / ct.z; ct.y += k[1] / ct.z; clampCam(ct); } else if (e.key === '+' || e.key === '=') zoomAt(1.3); else if (e.key === '-') zoomAt(1 / 1.3); else if (e.key === '0') home(); });
$('in').onclick = () => zoomAt(1.4); $('out').onclick = () => zoomAt(1 / 1.4); $('hint').onclick = () => { hintAt = now; wantHint = true; noCull = true; }; $('snd').onclick = () => { S.snd = !S.snd; audio(); sndUI(); save(); };
addEventListener('resize', resize);
panel(); resize(); sndUI(); requestAnimationFrame(draw);
document.fonts?.ready.then(resize);
