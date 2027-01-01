/* Связка: ввод, экраны, цикл. */
(function () {
'use strict';
const $ = id => document.getElementById(id), { Sim, Bot, T, CFG } = window.Iznanka, Snd = window.Snd;
const store = { get(k) { try { return localStorage.getItem('iznanka.' + k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('iznanka.' + k, v); } catch (e) {} } };
const touch = matchMedia('(pointer:coarse)').matches;
let view;
const buzz = n => { if (touch && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(n); };
try { view = new window.View($('c')); } catch (e) {
  console.error(e); document.body.insertAdjacentHTML('beforeend', '<div id="err"><p>Не удалось запустить 3D-графику. Включи аппаратное ускорение в браузере или открой игру в другом браузере.</p></div>'); return;
}

$('keys').innerHTML = [['W', 45], ['D', 135], ['S', 225], ['A', 315]].map(([k, r]) => `<div>${k}<svg viewBox="0 0 20 20" style="transform:rotate(${r}deg)" fill="currentColor"><path d="M10 1l7 9h-4.5v9h-5v-9H3z"/></svg></div>`).join('');
$('how').innerHTML = (touch
  ? [['Свайп', 'по диагонали: бежать в эту сторону'], ['Молния', 'отогнать монстра вспышкой']]
  : [['W A S D', 'или стрелки: четыре диагонали, W вправо-вверх'], ['Пробел', 'вспышка, отгоняет монстра'], ['P', 'пауза']]
).concat([['Стрелка', 'у ног героя показывает на выход']]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');

let sim, bot, mode = 'menu', hold = 0, endT = 0, muted = store.get('mute') === '1', seen = {}, toastT = 0, stepN = 0, danger = 0, whiteV = 0, wasDark = false;
const THEMES = window.THEMES; let startAt = Math.min(THEMES.length - 1, Math.max(0, +(store.get('start') || 0) || 0));
const bestKey = () => startAt ? 'best.' + startAt : 'best'; // рекорд свой для каждого стартового уровня
const pickEls = THEMES.map((t, i) => { const b = document.createElement('button'); b.style.background = `linear-gradient(135deg,${t.floor} 0 34%,${t.left} 34% 67%,${t.right} 67%)`; b.innerHTML = `<b>${i + 1}</b>`; b.setAttribute('aria-label', `Уровень ${i + 1}. ${t.name}`); b.onclick = () => { startAt = i; store.set('start', i); newRun(false); b.blur(); }; $('pick').append(b); return b; });
const keyEls = [...$('keys').children], held = [];

const HINT = {
  water: 'Вода замедляет тебя, но монстр в ней почти тонет', spike: 'Шипы: дождись, пока спрячутся', crumble: 'Пол рушится за тобой, монстру придётся обходить', goo: 'Жижа замедляет, обходи пятна',
  portal: 'Портал выбросил ближе к выходу', clock: 'Время замедлилось для всех, кроме тебя', bottle: 'Миндальная вода: быстрее бежишь', shard: `Собери ${CFG.shardsPerFlash} осколков, получишь вспышку`,
  ice: 'Лёд: скользишь прямо, пока он не кончится', belt: 'Лента несёт по стрелкам', piston: 'Плита сама опустится, просто подожди', jump: 'В полёте монстр тебя не достанет', echo: 'Это твой двойник: он повторяет твой путь',
  rail: 'Лампы мигают перед поездом: пережди или проскочи', squash: 'Поезд сбил монстра! У тебя есть пара секунд', hide: 'Ты в траве: монстр потерял тебя, но ненадолго',
  gate: 'Дверь захлопнулась и ненадолго задержит его', dead: 'Тупик! Разворачивайся', stop: 'Развилка: выбирай сторону'
};
function toast(s, t) { $('toast').textContent = s; $('toast').classList.add('on'); toastT = t || 2.6; }
function hint(k) { if (mode !== 'play' || (seen[k] || 0) > (k === 'dead' ? 2 : 0)) return; seen[k] = (seen[k] || 0) + 1; toast(HINT[k]); }

function newRun(play) {
  sim = new Sim((Math.random() * 1e9) | 0, startAt); wasDark = false; bot = new Bot(sim); mode = play ? 'play' : 'menu'; hold = 0; danger = 0; seen = {};
  $('menu').hidden = play; $('over').hidden = true; $('pause').hidden = true; $('hud').hidden = !play; $('keys').style.opacity = 1; $('fade').classList.remove('on');
  pickEls.forEach((b, i) => b.setAttribute('aria-pressed', i === startAt)); $('pickN').textContent = `${startAt + 1}. ${THEMES[startAt].name}`; const bs = store.get(bestKey()); $('pickB').textContent = bs ? `Рекорд ${bs} м` : '';
  events(); if (play) { Snd.start(); Snd.mute(muted); toast(THEMES[startAt].tip, 3.4); }
}
function pause(v) {
  if (v && mode === 'play') { mode = 'pause'; $('pause').hidden = false; Snd.pause(true); $('bResume').focus({ preventScroll: true }); }
  else if (!v && mode === 'pause') { mode = 'play'; $('pause').hidden = true; Snd.pause(false); last = 0; }
}
function flash() { if (mode === 'play' && !hold && !sim.flash() && sim.flashes < 1) toast('Вспышек нет: собирай осколки', 1.6); }
function setMute(v) { muted = v; store.set('mute', v ? '1' : '0'); Snd.mute(v); $('bMute').textContent = v ? 'Без звука' : 'Звук'; $('bMute').setAttribute('aria-pressed', v); }

function events() {
  const on = mode === 'play';
  for (const e of sim.events.splice(0)) {
    if (e.type === 'level') {
      view.theme(e.n); const th = view.th; $('lvl').textContent = `Уровень ${e.n + 1}. ${th.name}`;
      if (on && e.n > startAt) { hold = 2; $('fN3').textContent = th.tip; $('fade').style.background = th.bg; $('fN1').textContent = 'Уровень ' + (e.n + 1); $('fN2').textContent = th.name; $('fade').classList.add('on'); Snd.level(); }
      continue;
    }
    view.event(e, sim);
    if (!on) continue;
    switch (e.type) {
      case 'step': stepN++; Snd.step(e.t === T.WATER); if (e.t === T.WATER) hint('water'); else if (e.t === T.SPIKE) hint('spike'); else if (e.t === T.GOO) hint('goo'); else if (e.t === T.ICE) hint('ice'); else if (e.t === T.BELT) hint('belt'); else if (e.t === T.RAIL) hint('rail');
        if (sim.p.wait >= 0) hint('piston'); break;
      case 'train': Snd.train(); Snd.hurt(); buzz(120); break;
      case 'squash': Snd.train(); Snd.smash(); hint('squash'); break;
      case 'hide': Snd.hide(); hint('hide'); break;
      case 'jump': Snd.jump(); hint('jump'); break;
      case 'land': Snd.land(); break;
      case 'echo': Snd.echo(); hint('echo'); break;
      case 'item': if (e.k === 'shard') { Snd.shard(); hint('shard'); } else { Snd.item(); hint(e.k === 'clock' ? 'clock' : 'bottle'); } break;
      case 'charge': Snd.charge(); toast('Вспышка заряжена'); break;
      case 'hurt': Snd.hurt(); buzz(60); break;
      case 'crack': Snd.crack(); hint('crumble'); break;
      case 'fall': Snd.fall(); break;
      case 'gate': Snd.gate(); hint('gate'); break;
      case 'smash': Snd.smash(); break;
      case 'portal': Snd.portal(); whiteV = 0.6; hint('portal'); break;
      case 'emerge': Snd.emerge(); break;
      case 'flash': Snd.flash(); whiteV = 0.9; break;
      case 'tooFar': toast('Монстр слишком далеко', 1.4); break;
      case 'stop': hint(e.deadEnd ? 'dead' : 'stop'); break;
      case 'dead': die(); break;
    }
  }
}
function die() {
  Snd.dead(); mode = 'dying'; endT = 1.1; buzz(200);
}
function showOver() {
  mode = 'over'; const best = +(store.get(bestKey()) || 0), n = sim.total; if (n > best) store.set(bestKey(), n);
  $('score').textContent = n + ' м'; const s = Math.round(sim.runTime);
  $('rec').textContent = `Уровень ${sim.level + 1}, время ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}. ` + (n > best ? 'Новый рекорд!' : `Рекорд ${best} м`);
  $('over').hidden = false; $('hud').hidden = true; $('bAgain').focus({ preventScroll: true });
}

/* ввод */
const MAP = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
addEventListener('keydown', e => {
  const d = MAP[e.code];
  if (d !== undefined) { e.preventDefault(); if (!e.repeat) { held.push(d); keyEls[d].classList.add('on'); if (mode === 'play') sim.steer(d); } return; }
  if (e.code === 'Space') { e.preventDefault(); if (e.repeat) return; if (mode === 'play') flash(); else if (mode === 'menu' || mode === 'over') newRun(true); else if (mode === 'pause') pause(false); }
  else if (e.code === 'Enter' && !e.repeat && (mode === 'menu' || mode === 'over')) { e.preventDefault(); newRun(true); }
  else if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) pause(mode === 'play');
  else if (e.code === 'KeyM' && !e.repeat) setMute(!muted);
});
addEventListener('keyup', e => { const d = MAP[e.code]; if (d === undefined) return; for (let i = held.length; i--;) if (held[i] === d) held.splice(i, 1); keyEls[d].classList.remove('on'); });
addEventListener('blur', () => { held.length = 0; keyEls.forEach(k => k.classList.remove('on')); pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
let sw = null;
$('c').addEventListener('pointerdown', e => { sw = [e.clientX, e.clientY]; try { $('c').setPointerCapture(e.pointerId); } catch (_) {} });
$('c').addEventListener('pointermove', e => {
  if (!sw || mode !== 'play') return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; if (Math.hypot(dx, dy) < 26) return;
  let d = dx > 0 ? (dy < 0 ? 0 : 1) : (dy > 0 ? 2 : 3); const r = Math.abs(dy) / (Math.abs(dx) + 0.01);
  if (r < 0.22 || r > 4.5) { // почти горизонтальный или вертикальный свайп: берём ту из двух диагоналей, где есть проход
    const alt = r < 0.22 ? [1, 0, 3, 2][d] : [3, 2, 1, 0][d], ex = sim.exits(sim.p.tx, sim.p.tz); if (!ex.includes(d) && ex.includes(alt)) d = alt;
  }
  sim.steer(d); sw = [e.clientX, e.clientY];
});
for (const n of ['pointerup', 'pointercancel']) $('c').addEventListener(n, () => { sw = null; });
$('bMenu').onclick = () => newRun(false);
$('bPlay').onclick = $('bAgain').onclick = () => newRun(true); $('bResume').onclick = () => pause(false); $('bPause').onclick = () => { $('bPause').blur(); pause(true); };
$('bMute').onclick = () => { setMute(!muted); $('bMute').blur(); }; $('flash').onclick = () => { flash(); $('flash').blur(); };

/* интерфейс */
let cache = {};
function text(id, s) { if (cache[id] !== s) { cache[id] = s; $(id).textContent = s; } }
function hud(dt) {
  const p = sim.p, m = sim.m, [ex, ez] = sim.world.exitCell;
  text('dist', sim.total + ' м'); text('exit', `До выхода ${Math.round(Math.hypot(ex - p.x, ez - p.z))} м`);
  text('fN', 'Вспышки: ' + sim.flashes); text('fS', sim.flashes >= CFG.flashMax ? 'Полный заряд' : `Осколки ${sim.shards % CFG.shardsPerFlash} из ${CFG.shardsPerFlash}`); $('flash').classList.toggle('empty', !sim.flashes);
  const st = (sim.slow > 0 ? 's' : '') + (p.boost > 0 ? 'b' : '') + (p.hidden ? 'h' : ''); if (cache.st !== st) { cache.st = st; $('status').innerHTML = (sim.slow > 0 ? '<div><i id="iS"></i><span>Замедление</span></div>' : '') + (p.boost > 0 ? '<div class="b"><i id="iB"></i><span>Ускорение</span></div>' : '') + (p.hidden ? '<div class="b"><i id="iH"></i><span>Тебя не видно</span></div>' : ''); }
  if (sim.slow > 0) $('iS').style.transform = `scaleX(${sim.slow / CFG.slowTime})`; if (p.boost > 0) $('iB').style.transform = `scaleX(${p.boost / CFG.boostTime})`;
  if (p.hidden) $('iH').style.transform = `scaleX(${1 - p.hideT / CFG.hideTime})`;
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
  if (sim.runTime > 45) $('keys').style.opacity = 0.35;
  const v = view.screen(m.x, m.z), off = m.state === 'chase' && (Math.abs(v.x) > 1.03 || Math.abs(v.y) > 1.06), eye = $('eye'); eye.style.opacity = off ? 0.95 : 0;
  if (off) { const k = 1 / Math.max(Math.abs(v.x), Math.abs(v.y)), w = innerWidth, h = innerHeight; eye.style.transform = `translate(${(v.x * k * 0.5 + 0.5) * (w - 70) + 35}px,${(-v.y * k * 0.5 + 0.5) * (h - 190) + 120}px) scale(${1 + danger * 0.35 * Math.sin(view.t * 12)})`; }
}

function tick(dt) {
  if (mode === 'pause') { if (view.stale) view.draw(sim, 0, { danger, menu: false, zoom: 1 }); return; }
  if (hold > 0) { hold -= dt; if (hold <= 0) { hold = 0; $('fade').classList.remove('on'); } }
  else if (mode === 'menu') { bot.think(); sim.update(dt); events(); if (sim.dead) { newRun(false); } }
  else if (mode === 'play') {
    if (auto) bot.think(); else if (held.length) { const d = held[held.length - 1]; if (d !== sim.p.dir || !sim.p.moving) sim.steer(d); }
    const n = dt > 0.02 ? 2 : 1; for (let i = 0; i < n && !sim.dead && !hold; i++) { sim.update(dt / n); events(); }
  } else if (mode === 'dying') { endT -= dt; if (endT <= 0) showOver(); }
  const m = sim.m, near = m.state === 'chase' ? Math.max(0, Math.min(1, 1 - (m.dist - 2) / 9)) : m.state === 'emerge' ? 0.3 : 0; danger += (near - danger) * Math.min(1, dt * 5);
  whiteV = Math.max(0, whiteV - dt * 2.2); $('white').style.opacity = whiteV; $('danger').style.opacity = mode === 'play' || mode === 'dying' ? (danger * 0.75 * (0.85 + 0.15 * Math.sin(view.t * 8))).toFixed(3) : 0;
  view.draw(sim, dt, { danger: mode === 'menu' ? 0 : danger, menu: mode === 'menu', zoom: mode === 'dying' || mode === 'over' ? 1.9 : mode === 'menu' ? 1.05 : 1 });
  if (mode === 'play' && view.dark !== wasDark) { wasDark = view.dark; Snd.power(!wasDark); }
  if (mode === 'play') hud(dt); if (mode !== 'menu') Snd.tick(dt, mode === 'over' ? 0 : danger, sim.slow > 0);
}
let last = 0, auto = false;
function loop(t) { const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016; last = t; tick(dt); requestAnimationFrame(loop); }
setMute(muted); newRun(false); requestAnimationFrame(loop);
// для отладки из консоли: game.auto(true) включает бота, game.level(3) переносит на уровень
window.game = { get sim() { return sim; }, view, tick, auto(v) { auto = v; }, level(n) { sim.startLevel(n); events(); }, get mode() { return mode; }, play: () => newRun(true) };
})();
