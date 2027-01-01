{
const $ = id => document.getElementById(id), app = $('app'), foot = $('foot'), nav = $('nav'), sheet = $('sheet');
const DAY = 864e5, KEY = 'ton-i-cherta', now = () => Date.now();
const byH = Object.fromEntries(W.map(w => [w.h, w]));
const LV = { 1: 'HSK 1', 2: 'HSK 2', 3: 'HSK 3', B: 'Деловые' };
const shuf = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const plural = (n, a, b, c) => n + ' ' + (n % 10 == 1 && n % 100 != 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c);
const dkey = (t = now()) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const punct = t => /^[，。？！：]$/.test(t);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const I = {
  day: '<path d="M4 4h16v16H4zM12 4v16M4 12h16"/>', words: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11"/>',
  prac: '<path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/>', prog: '<path d="M5 20v-6M12 20V9M19 20V4"/>',
  say: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', undo: '<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4"/>' };
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

/* ---------- состояние и синхронизация ---------- */
const blank = () => ({ path: '', level: '', pt: 0, cards: {}, log: {}, done: {}, resetAt: 0 });
let st = blank(), ddoc = null, dready = false, saving = false, dirty = false, timer = 0, sync = 'local';
const num = v => Number.isFinite(+v) ? +v : 0;
const merge = o => {
  if (!o || typeof o !== 'object') return;
  if (num(o.resetAt) > st.resetAt) { st = blank(); st.resetAt = num(o.resetAt); }
  if (num(o.pt) > st.pt && PATHS[o.path]) { st.path = o.path; st.level = String(o.level || ''); st.pt = num(o.pt); }
  for (const h in o.cards || {}) {
    const c = o.cards[h]; if (!byH[h] || !c || num(c.t) <= st.resetAt || (st.cards[h] && st.cards[h].t >= num(c.t))) continue;
    st.cards[h] = { i: num(c.i), e: num(c.e) || 2.5, d: num(c.d), r: num(c.r), l: num(c.l), t: num(c.t), est: c.est ? 1 : 0, x: c.x ? 1 : 0 };
  }
  if (num(o.resetAt) < st.resetAt) return;
  for (const d in o.log || {}) if (/^\d{4}-\d\d-\d\d$/.test(d) && Array.isArray(o.log[d])) {
    const a = st.log[d] || [0, 0], b = o.log[d].map(num); st.log[d] = b[0] > a[0] ? b.slice(0, 2) : a; }
  for (const s in o.done || {}) if (S.some(x => x.id == s)) st.done[s] = Math.max(st.done[s] || 0, num(o.done[s]));
};
try { merge(JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
const push = async () => {
  if (!ddoc || !dready || saving || !dirty) return;
  saving = true; dirty = false;
  try { await ddoc.set(JSON.parse(JSON.stringify(st))); sync = 'cloud'; } catch (e) { sync = 'local'; }
  saving = false; if (dirty) timer = setTimeout(push, 1500);
};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} dirty = true; clearTimeout(timer); timer = setTimeout(push, 1500); };
addEventListener('visibilitychange', () => { if (document.hidden) push(); });
(async () => {
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return;
    const id = await user.id(); if (!id) return;
    ddoc = db.doc('data/users/' + id + '/state');
    ddoc.onSnapshot(s => {
      const had = st.path, first = !dready;
      if (s.exists) merge(s.data());
      if (!s.metadata?.fromCache) { dready = true; sync = 'cloud'; if (first && st.path) save(); }
      if (!ses && (first || had != st.path)) render();
    }, () => { sync = 'local'; });
  } catch (e) {}
})();

/* ---------- интервальные повторения ---------- */
const card = h => { const c = st.cards[h]; return c && !c.x ? c : null; };
const next = (c, g) => {
  c = c ? { ...c } : { i: 0, e: 2.5, r: 0, l: 0 }; c.est = 0; c.x = 0;
  if (g == 0) { c.i = 0; c.r = 0; c.l++; c.e = Math.max(1.3, c.e - .2); }
  else if (g == 1) { c.i = Math.max(1, c.i * 1.2); c.e = Math.max(1.3, c.e - .15); c.r++; }
  else { c.i = c.r == 0 ? (g == 3 ? 4 : 1) : c.r == 1 ? (g == 3 ? 7 : 3) : c.i * c.e * (g == 3 ? 1.3 : 1); if (g == 3) c.e += .1; c.r++; }
  c.i = Math.min(365, Math.round(c.i * 10) / 10); c.t = now();
  // срок считается от начала дня, чтобы карточки приходили утром
  const m = new Date(); m.setHours(4, 0, 0, 0); c.d = g == 0 ? now() + 6e4 : +m + Math.max(1, Math.round(c.i)) * DAY;
  return c;
};
const ivl = d => d < 1 ? 'сейчас' : d < 30 ? Math.round(d) + ' дн.' : d < 360 ? Math.round(d / 30) + ' мес.' : '1 год';
const setLevel = (path, level) => {
  st.path = path; st.level = level; st.pt = now(); let k = 0;
  const m = new Date(); m.setHours(4, 0, 0, 0);
  W.forEach(w => { if (w.lv != 'B' && +w.lv <= +level && !st.cards[w.h]) st.cards[w.h] = { i: 10, e: 2.5, r: 2, l: 0, d: +m + (k++ % 8) * DAY, t: now(), est: 1, x: 0 }; });
  save();
};
const isKnown = h => { const c = card(h); return !!c && (c.est || c.i >= 7); };
const due = () => W.filter(w => card(w.h) && card(w.h).d <= now()).sort((a, b) => card(a.h).d - card(b.h).d);
const fresh = () => PATHS[st.path].lv.flatMap(l => W.filter(w => w.lv == l && !card(w.h)));
const story = () => { const a = S.filter(s => s.paths.includes(st.path)); return a.sort((x, y) => (st.done[x.id] || 0) - (st.done[y.id] || 0))[0]; };
const plan = () => ({ rev: due().slice(0, 12), neu: fresh().slice(0, 4), s: story() });

/* ---------- звук ---------- */
let zv = null, tts = null, ac = null;
const synth = window.speechSynthesis;
const pick = () => { const v = (synth?.getVoices() || []).filter(v => /^(zh|cmn)/i.test(v.lang) && !/HK|TW|yue/i.test(v.lang)); zv = v.find(x => /natural|online|google|xiaoxiao/i.test(x.name)) || v[0] || null; };
try { pick(); synth?.addEventListener?.('voiceschanged', pick); } catch (e) {}
(async () => { try { tts = await claude.use('tts'); } catch (e) {} })();
const canSay = () => !!(zv || tts);
const say = (t, rate = .85) => {
  t = t.replace(/ /g, '');
  if (zv) { synth.cancel(); const u = new SpeechSynthesisUtterance(t); u.voice = zv; u.lang = zv.lang; u.rate = rate; synth.speak(u); }
  else if (tts) tts.speak(t, { rate }).catch(e => { if (e?.code == 'not_granted') tts = null; });
};
const tone = s => { const d = s.normalize('NFD'); return d.includes('\u0304') ? 1 : d.includes('\u0301') ? 2 : d.includes('\u030c') ? 3 : d.includes('\u0300') ? 4 : 5; };
const flat = s => s.normalize('NFD').replace(/[\u0304\u0301\u030c\u0300]/g, '').normalize('NFC');
const TN = ['', '1-й, ровный', '2-й, вверх', '3-й, низкий', '4-й, вниз', 'нейтральный'];
const CV = { 1: [[0, 5], [1, 5]], 2: [[0, 3], [1, 5]], 3: [[0, 2], [.45, 1], [1, 4]], 4: [[0, 5], [1, 1]], 5: [[.4, 3], [.6, 3]] };
const curve = t => `<svg viewBox="0 0 56 34" aria-hidden="true"><path d="${t == 3 ? 'M8 20Q24 40 48 11' : 'M' + CV[t].map(([x, y]) => (8 + x * 40) + ' ' + (33 - y * 5.6)).join('L')}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>`;
const hum = ts => { // мелодия тонов без голоса
  try { ac ||= new (window.AudioContext || webkitAudioContext)(); ac.resume(); let t = ac.currentTime + .05;
    const f = y => 105 * Math.pow(2, (y - 1) / 4);
    for (const n of ts) { const o = ac.createOscillator(), g = ac.createGain(), L = n == 5 ? .16 : n == 3 ? .55 : .42; o.type = 'triangle';
      CV[n].forEach(([x, y], i) => i ? o.frequency.linearRampToValueAtTime(f(y), t + x * L) : o.frequency.setValueAtTime(f(y), t));
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35, t + .03); g.gain.setValueAtTime(.35, t + L - .06); g.gain.linearRampToValueAtTime(0, t + L);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + L); t += L + .06; } } catch (e) {}
};
const sayBtn = (t, big) => canSay() ? `<button class="ic say" data-a="say" data-v="${t}" aria-label="Прослушать"${big ? ' style="width:84px;height:84px;border-radius:50%"' : ''}>${ic('say')}</button>` : '';

/* ---------- фрагменты ---------- */
const contours = p => `<div class="contours">${p.map(s => `<button data-a="hum" data-v="${tone(s)}" aria-label="${s}, тон ${TN[tone(s)]}">${curve(tone(s))}<span class="py">${s}</span></button>`).join('')}</div>`;
const cells = h => `<div class="cells" style="--n:${[...h].length}">${[...h].map(c => `<div class="grid"><span class="zh" lang="zh">${c}</span></div>`).join('')}</div>`;
let pinyin = false;
const sent = (toks, hide) => `<span class="sent zh" lang="zh">${toks.map(t => { if (punct(t)) return t; if (t == hide) return '＿＿'; const g = byH[t] || G[t]; const r = pinyin ? `<ruby>${t}<rt>${g.p.join('')}</rt></ruby>` : t; return `<button data-a="tok" data-v="${t}">${r}</button>`; }).join('')}</span>`;
const parts = h => { const l = [...h].filter(c => PARTS[c]); return l.length ? `<dl class="parts">${l.map(c => { const p = PARTS[c];
  return `<dt class="zh" lang="zh">${c}</dt><dd>${p.parts.map(x => `<span class="zh" lang="zh">${x.c}</span> ${x.snd ? `подсказывает звук: <span class="py">${x.v}</span>` : esc(x.v)}`).join('<br>')}${p.note ? `${p.parts.length ? '<br>' : ''}<small class="mut">${esc(p.note)}</small>` : ''}</dd>`; }).join('')}</dl>` : ''; };
const detail = w => `${contours(w.p)}<p class="c" style="font-size:20px;margin:6px 0 14px">${w.ru} ${sayBtn(w.h)}</p>${parts(w.h)}${w.ex ? `<div class="row"><div style="flex:1">${sent(w.ex)}</div>${sayBtn(w.ex.join(''))}</div><p class="mut">${w.exru}</p>` : ''}`;
const status = h => { const c = card(h); return !c ? 'новое' : c.est ? 'знаю, проверим' : c.d <= now() ? 'повторить' : 'через ' + ivl((c.d - now()) / DAY + .5); };
const openWord = h => {
  const w = byH[h] || G[h], c = byH[h] && card(h);
  sheet.innerHTML = `<div class="in"><div class="big zh" lang="zh">${h}</div>${detail(w)}${byH[h] ? `<p class="mut">${LV[w.lv]}. Статус: ${status(h)}</p><div class="row" style="margin-bottom:10px">${!c ? `<button class="btn sec" data-a="know" data-v="${h}">Уже знаю</button>` : `<button class="btn sec" data-a="now" data-v="${h}">Повторить сегодня</button>`}<button class="btn sec" data-a="write1" data-v="${h}">Написать</button></div>` : ''}<button class="btn" data-a="close">Закрыть</button></div>`;
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
};

/* ---------- экраны ---------- */
let tab = 'day', ses = null, fl = 'all', qs = '', sure = false, pend = { path: 'mix', level: '1' }, choosing = false;
const TABS = { day: 'Сегодня', words: 'Слова', prac: 'Практика', prog: 'Прогресс' };
const setup = () => `<div class="field"><div class="in"><h1>${st.path ? 'Сменить путь' : 'Китайский как система'}</h1><p style="margin:0">${st.path ? 'Выученные слова общие для всех путей, они сохранятся.' : 'Знаки по частям, тоны, повторения вовремя. Выберите, ради чего вы учите язык.'}</p></div></div>
<div class="in"><div class="opts" role="radiogroup" aria-label="Путь">${Object.entries(PATHS).map(([k, p]) => `<button class="opt" role="radio" aria-checked="${pend.path == k}" data-a="ppath" data-v="${k}"><b>${p.t}</b><small class="mut">${p.d}</small></button>`).join('')}</div>
<h2>Что вы уже знаете</h2><div class="seg" role="radiogroup" aria-label="Уровень">${[['0', 'С нуля'], ['1', 'HSK 1'], ['2', 'HSK 1 и 2']].map(([k, t]) => `<button role="radio" aria-checked="${pend.level == k}" data-a="plevel" data-v="${k}">${t}</button>`).join('')}</div>
<p class="mut" style="margin-top:10px"><small>Знакомые слова не придётся учить заново: они понемногу придут на проверку. Забытые вернутся в обучение.</small></p>
<button class="btn" data-a="setup">${st.path ? 'Сохранить' : 'Начать'}</button></div>`;
const day = () => {
  const p = plan(), n = p.rev.length + p.neu.length, w = p.neu[0] || p.rev[0] || W[new Date().getDate() % W.length], l = st.log[dkey()];
  return `<div class="field"><div class="in">${cells(w.h)}<div style="margin:10px 0 2px">${contours(w.p)}</div><p class="c" style="font-size:19px">${w.ru}</p>
<button class="btn" data-a="start">${l ? 'Продолжить занятие' : 'Начать занятие'}</button></div></div>
<div class="in"><h1 style="font-size:26px">Занятие на сегодня</h1><ul class="list">
<li class="wr"><b style="min-width:56px;font-size:26px">${p.rev.length}</b><span>на повторение${due().length > 12 ? `<br><small>всего ждут ${due().length}, идём порциями</small>` : ''}</span></li>
<li class="wr"><b style="min-width:56px;font-size:26px">${p.neu.length}</b><span>${p.neu.length ? 'новые слова: <span class="zh" lang="zh">' + p.neu.map(w => `<span style="white-space:nowrap">${w.h}</span>`).join(' ') + '</span>' : 'новые слова этого пути закончились'}</span></li>
<li class="wr"><b style="min-width:56px;font-size:26px">1</b><span>${p.s.k == 'd' ? 'диалог' : 'текст'} «${p.s.t}»</span></li></ul>
<h2>Путь: ${PATHS[st.path].t}</h2><p class="mut">${PATHS[st.path].d}</p><button class="btn sec" data-a="change">Сменить путь</button></div>`;
};
const wlist = () => { const q = flat(qs.trim().toLowerCase()).replace(/ /g, '');
  const a = W.filter(w => (fl == 'all' || w.lv == fl) && (!q || w.h.includes(q) || flat(w.p.join('')).includes(q) || flat(w.ru.toLowerCase()).replace(/ /g, '').includes(q)));
  return a.map(w => `<li><button class="wr" data-a="word" data-v="${w.h}"><span class="zh" lang="zh">${w.h}</span><span>${w.ru}<br><small class="py">${w.p.join(' ')}</small></span><small>${status(w.h)}</small></button></li>`).join('') || '<li style="padding:16px 0">Ничего не нашлось. Попробуйте пиньинь без тонов или русское слово.</li>'; };
const words = () => `<div class="in"><h1>Слова</h1><input class="srch" id="q" type="search" placeholder="Иероглиф, пиньинь или перевод" aria-label="Поиск" value="${esc(qs)}"><div class="seg" role="radiogroup" aria-label="Уровень">${[['all', 'Все'], ...Object.entries(LV)].map(([k, t]) => `<button role="radio" aria-checked="${fl == k}" data-a="fl" data-v="${k}">${t}</button>`).join('')}</div><ul class="list" id="wl">${wlist()}</ul></div>`;
const cover = s => { const a = [...new Set(s.l.flatMap(l => l.h))].filter(t => byH[t]); return [a.filter(isKnown).length, a.length]; };
const prac = () => `<div class="in"><h1>Практика</h1><p class="mut">Отдельные тренировки. На график повторений они не влияют.</p>
<div class="opts"><button class="opt" data-a="ear"><b>Тоны на слух</b><small class="mut">Десять слогов, угадать тон</small></button><button class="opt" data-a="pen"><b>Письмо по чертам</b><small class="mut">Пять слов, порядок черт проверяется</small></button>
<button class="opt" data-a="test" data-v="2"><b>Мини-тест HSK 2</b><small class="mut">Десять вопросов по словам этого уровня</small></button><button class="opt" data-a="test" data-v="3"><b>Мини-тест HSK 3</b><small class="mut">Десять вопросов по словам этого уровня</small></button></div>
<h2>Диалоги и тексты</h2><ul class="list">${S.map(s => { const [a, b] = cover(s); return `<li><button class="wr" style="grid-template-columns:minmax(0,1fr) auto" data-a="story" data-v="${s.id}"><span>${s.t}<br><small>${s.k == 'd' ? 'Диалог' : 'Текст'}, знаете ${a} из ${plural(b, 'учебного слова', 'учебных слов', 'учебных слов')}</small></span><small>${st.done[s.id] ? 'пройден' : ''}</small></button></li>`; }).join('')}</ul></div>`;
const prog = () => {
  const cs = W.map(w => card(w.h)).filter(Boolean), sure2 = cs.filter(c => !c.est && c.i >= 7).length, est = cs.filter(c => c.est).length, lrn = cs.length - sure2 - est;
  const chars = new Set(W.filter(w => isKnown(w.h)).flatMap(w => [...w.h])).size;
  let n = 0, ok = 0; for (const d in st.log) if (now() - new Date(d + 'T12:00') < 30 * DAY) { n += st.log[d][0]; ok += st.log[d][1]; }
  const m = new Date(); m.setHours(0, 0, 0, 0);
  const f = [...Array(7)].map((_, i) => { const d = new Date(m); d.setDate(d.getDate() + i); const e = new Date(d); e.setDate(e.getDate() + 1); return [d, cs.filter(c => c.d < +e && (i == 0 || c.d >= +d)).length]; }), mx = Math.max(1, ...f.map(x => x[1]));
  return `<div class="field"><div class="in"><h1>Что вы знаете</h1><div class="nums"><div><b>${sure2}</b><span>закреплено повторениями</span></div><div><b>${lrn}</b><span>в работе</span></div><div><b>${est}</b><span>знаете с ваших слов, ещё не проверено</span></div></div></div></div>
<div class="in"><p>${n ? `Верных ответов за 30 дней: <b>${Math.round(ok / n * 100)}%</b> из ${n}. ` : ''}Разных иероглифов в знакомых словах: <b>${chars}</b>.</p>
<h2>По уровням</h2>${Object.keys(LV).map(l => { const a = W.filter(w => w.lv == l), k = a.filter(w => isKnown(w.h)).length; return `<div class="lv"><span>${LV[l]}</span><div class="bar"><i style="width:${k / a.length * 100}%"></i></div><small>${k} из ${a.length}</small></div>`; }).join('')}
<p class="mut"><small>Считаются слова этого прототипа, а не полные списки HSK.</small></p>
<h2>Повторения на неделю</h2><div class="days">${f.map(([d, k]) => `<div>${k}<i style="height:${k / mx * 90}px"></i>${d.toLocaleDateString('ru', { weekday: 'short' })}</div>`).join('')}</div>
<h2>Данные</h2><p class="mut">${sync == 'cloud' ? 'Прогресс сохраняется в вашем аккаунте и виден на других устройствах.' : 'Прогресс сохраняется только в этом браузере.'}</p>
${sure ? '<p>Удалить весь прогресс? Вернуть его нельзя.</p><div class="row"><button class="btn sec" data-a="reset0">Оставить</button><button class="btn" data-a="reset1">Удалить</button></div>' : '<button class="btn sec" data-a="reset">Сбросить прогресс</button>'}</div>`;
};
const render = () => {
  foot.innerHTML = ''; writer = null;
  if (ses) { nav.hidden = true; return step(); }
  const s = !st.path || choosing; nav.hidden = s;
  app.innerHTML = s ? setup() : { day, words, prac, prog }[tab]();
  nav.innerHTML = Object.entries(TABS).map(([k, t]) => `<button data-a="tab" data-v="${k}" ${k == tab ? 'aria-current="page"' : ''}>${ic(k)}${t}</button>`).join('');
};

/* ---------- занятие ---------- */
let writer = null;
const begin = (q, o = {}) => { ses = { q, i: 0, n: 0, ok: 0, miss: [], hist: [], ...o }; if (sheet.open) sheet.close(); render(); app.scrollTop = 0; };
const fit = (m, w) => { if (m == 'listen' && !canSay()) m = 'choice'; if (m == 'build' && w.ex.filter(t => !punct(t)).length < 4) m = 'recall'; if (m == 'write' && !window.HanziWriter) m = 'recall'; return m; };
const start = () => {
  const p = plan(), m = PATHS[st.path].m, o = Math.random() * m.length | 0;
  const rev = p.rev.map((w, i) => ({ k: fit(m[(i + o) % m.length], w), w: w.h }));
  const neu = p.neu.flatMap(w => [{ k: 'intro', w: w.h }]), chk = p.neu.map((w, i) => ({ k: fit(i % 2 ? 'listen' : 'choice', w), w: w.h }));
  begin([...rev.slice(0, 6), ...neu, ...rev.slice(6), ...chk, { k: 'story', s: p.s.id }], { srs: true, title: 'Занятие' });
};
const others = (w, n = 3) => { const a = shuf(W.filter(x => x.h != w.h && x.ru != w.ru)); return [...a.filter(x => x.lv == w.lv), ...a.filter(x => x.lv != w.lv)].slice(0, n); };
const cur = () => ses.q[ses.i];
const step = () => {
  foot.innerHTML = ''; foot.className = ''; const it = cur();
  if (!it) return finish();
  const w = byH[it.w], head = `<div class="top"><button class="ic" data-a="quit" aria-label="Закончить">${ic('x')}</button><div class="bar" role="progressbar" aria-valuenow="${ses.i}" aria-valuemax="${ses.q.length}" aria-label="Ход занятия"><i style="width:${ses.i / ses.q.length * 100}%"></i></div>${ses.hist.length ? `<button class="ic" data-a="undo" aria-label="Отменить последний ответ">${ic('undo')}</button>` : ''}</div>`;
  let b = '', f = '';
  if (it.k == 'intro') { b = `<p class="mut c">Новое слово</p>${cells(w.h)}<div style="margin-top:12px">${detail(w)}</div>`; f = `<div class="row"><button class="btn sec" data-a="skip">Уже знаю</button><button class="btn" data-a="next">Учить</button></div>`; }
  if (it.k == 'recall') { b = `<p class="mut c">Вспомните чтение и значение</p>${cells(w.h)}`; f = `<button class="btn" data-a="show">Показать ответ</button>`; }
  if (it.k == 'choice' || it.k == 'listen' || it.k == 'gap') {
    it.o ||= shuf([w, ...others(w)]).map(x => x.h);
    b = it.k == 'listen' ? `<h2 class="c" style="margin-top:0">Что вы услышали?</h2><p class="c" style="margin:28px 0">${sayBtn(w.h, 1)}</p>` : it.k == 'gap' ? `<h2 style="margin-top:0">Какое слово пропущено?</h2><p>${sent(w.ex, w.h)}</p><p class="mut">${w.exru}</p>` : `<p class="mut c">Что это значит?</p>${cells(w.h)}<div style="height:18px"></div>`;
    b += `<div class="opts" id="ops">${it.o.map(h => `<button class="opt" data-a="ans" data-v="${h}">${it.k == 'gap' ? `<span class="zh" lang="zh">${h}</span>` : byH[h].ru}</button>`).join('')}</div>`;
    if (it.k == 'listen') say(w.h);
  }
  if (it.k == 'tones') { it.t = [];
    b = `<p class="mut c">Поставьте тоны</p><div class="big zh" lang="zh">${w.h}</div><p class="c mut">${w.ru}</p><div class="row" id="syl" style="justify-content:center;font-size:26px;margin-bottom:18px"></div><div class="opts" id="ops">${[1, 2, 3, 4, 5].map(t => `<button class="opt row" style="display:flex" data-a="ton" data-v="${t}"><span style="width:56px">${curve(t)}</span>${TN[t]}</button>`).join('')}</div>`; }
  if (it.k == 'ear') { b = `<h2 class="c" style="margin-top:0">Какой это тон?</h2><p class="c" style="margin:24px 0"><button class="ic say" data-a="again" style="display:inline-grid;width:84px;height:84px;border-radius:50%" aria-label="Повторить звук">${ic('say')}</button></p><div class="opts" id="ops">${[1, 2, 3, 4].map(t => `<button class="opt" style="display:flex;align-items:center;gap:10px" data-a="earans" data-v="${t}"><span style="width:56px">${curve(t)}</span>${TN[t]}</button>`).join('')}</div>`; }
  if (it.k == 'build') { it.a = w.ex.filter(t => !punct(t)); it.o ||= shuf(it.a.map((t, i) => i)); it.p = [];
    b = `<h2 style="margin-top:0">Соберите фразу</h2><p style="font-size:19px">${w.exru}</p><div class="tray" id="tray" aria-label="Ваша фраза"></div><div class="row" id="pool" style="flex-wrap:wrap"></div>`; f = `<button class="btn" id="chk" data-a="check" disabled>Проверить</button>`; }
  if (it.k == 'write') { it.c = 0; it.m = 0; b = `<p class="mut c">Напишите</p><p class="c" style="font-size:22px;margin:0">${w.ru}</p>${contours(w.p)}<p class="c zh" id="wdone" lang="zh" style="font-size:28px;min-height:44px;margin:0"></p><div class="grid wgrid"><div id="pad" style="width:100%;height:100%"></div></div><p class="c mut" style="margin-top:12px"><small>После двух неверных попыток черта подсветится</small></p>`; f = `<button class="btn sec" data-a="demo">Показать порядок черт</button>`; }
  if (it.k == 'story') return tale(head);
  app.innerHTML = head + `<div class="in">${b}</div>`; app.scrollTop = 0;
  if (f) foot.innerHTML = `<div class="foot"><div>${f}</div></div>`;
  if (it.k == 'tones') syl(); if (it.k == 'build') tray(); if (it.k == 'write') pad(); if (it.k == 'ear') playEar();
};
const syl = () => { const it = cur(), w = byH[it.w]; $('syl').innerHTML = w.p.map((s, i) => `<span class="py" style="display:grid;justify-items:center;border-bottom:3px solid ${i == it.t.length ? 'var(--redt)' : 'transparent'}"><span style="width:56px;height:34px">${it.t[i] ? curve(it.t[i]) : ''}</span>${flat(s)}</span>`).join(''); };
const tray = () => { const it = cur(); $('tray').innerHTML = it.p.map((k, i) => `<button class="tok zh" lang="zh" data-a="untok" data-v="${i}">${it.a[k]}</button>`).join(''); $('pool').innerHTML = it.o.map(k => `<button class="tok zh" lang="zh" data-a="addtok" data-v="${k}" ${it.p.includes(k) ? 'disabled' : ''}>${it.a[k]}</button>`).join(''); if ($('chk')) $('chk').disabled = it.p.length < it.a.length; };
const playEar = () => { const it = cur(); canSay() ? say(it.e[0], .75) : hum([tone(it.e[1])]); };
let SD = null; const strokes = () => SD ||= fetch('strokes.json').then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { SD = null; throw e; });
const pad = async () => {
  const it = cur(), w = byH[it.w], c = [...w.h][it.c], el = $('pad');
  try {
    const d = await strokes(); if (cur() != it || $('pad') != el) return;
    el.innerHTML = ''; const sz = el.clientWidth;
    writer = HanziWriter.create(el, c, { width: sz, height: sz, padding: sz * .07, showCharacter: false, showOutline: false, strokeColor: '#1c1214', drawingColor: '#1c1214', highlightColor: '#1746a2', outlineColor: '#d8c9cb', drawingWidth: 22, charDataLoader: (x, ok) => ok(d[x]) });
    writer.quiz({ showHintAfterMisses: 2, onComplete: s => { it.m += s.totalMistakes; if (cur() != it) return; $('wdone').textContent += c; it.c++; if (it.c < [...w.h].length) setTimeout(() => cur() == it && pad(), 600); else verdict(!it.demo && it.m <= 2 * [...w.h].length, it.demo ? 'Написано с подсказкой' : it.m ? plural(it.m, 'ошибка', 'ошибки', 'ошибок') + ' в чертах' : 'Без ошибок'); } });
  } catch (e) { it.k = 'recall'; step(); }
};
const record = (it, g) => {
  ses.n++; if (g) ses.ok++; else ses.miss.push(it.w || it.e[0]);
  if (!ses.srs) return;
  const k = dkey(); ses.hist.push({ h: it.w, c: st.cards[it.w] ? { ...st.cards[it.w] } : null, i: ses.i, q: ses.q.length, g, k });
  st.cards[it.w] = next(card(it.w), g); const l = st.log[k] ||= [0, 0]; l[0]++; if (g) l[1]++;
  if (!g) ses.q.splice(Math.max(ses.i + 1, ses.q.length - 1), 0, { k: 'recall', w: it.w });
  save();
};
const verdict = (ok, note) => {
  const it = cur(), w = byH[it.w]; if (it.dn) return; it.dn = 1; record(it, ok ? 2 : 0);
  foot.innerHTML = `<div class="foot ${ok ? 'good' : 'bad'}" role="status"><div><p><b>${ok ? 'Верно' : 'Не совсем'}.</b> ${note || ''}</p>${w && it.k != 'build' ? `<p><button data-a="word" data-v="${w.h}" style="text-align:start"><span class="zh" lang="zh" style="font-size:22px">${w.h}</span> <span class="py">${w.p.join(' ')}</span> ${w.ru}</button></p>` : ''}<button class="btn" data-a="next">Дальше</button></div></div>`;
};
const TIME = ['今天', '明天', '昨天', '现在', '每天', '去年', '最近'];
const mark = (sel, good) => app.querySelectorAll('#ops .opt').forEach(b => { b.disabled = true; if (b.dataset.v == good) b.classList.add('good'); else if (b.dataset.v == sel) b.classList.add('bad'); });
const finish = () => {
  const s = ses, m = [...new Set(s.miss)];
  app.innerHTML = `<div class="field"><div class="in"><h1>${s.srs ? 'Занятие окончено' : 'Готово'}</h1>${s.n ? `<p style="font-size:52px;line-height:1.1;margin:0;font-weight:600">${s.ok} из ${s.n}</p><p style="margin:0">верных ответов</p>` : ''}</div></div><div class="in">${m.length ? `<h2 style="margin-top:0">Стоит посмотреть ещё раз</h2><ul class="list">${m.map(h => byH[h] ? `<li><button class="wr" data-a="word" data-v="${h}"><span class="zh" lang="zh">${h}</span><span>${byH[h].ru}<br><small class="py">${byH[h].p.join(' ')}</small></span></button></li>` : `<li class="wr"><span class="zh" lang="zh">${h}</span><span class="py">${QALL[h]}</span></li>`).join('')}</ul>` : s.n ? '<p>Ошибок не было.</p>' : ''}<p style="margin-top:18px" class="mut">${s.srs ? `Ждут повторения сейчас: ${due().length}. Новых слов на этом пути осталось: ${fresh().length}.` : ''}</p><button class="btn" data-a="quit">Закрыть</button></div>`;
  app.scrollTop = 0; foot.innerHTML = '';
};
const tale = head => {
  const it = cur(), s = S.find(x => x.id == it.s), y = app.scrollTop; it.a ||= {}; it.r ||= {};
  app.innerHTML = head + `<div class="in"><h1>${s.t}</h1><div class="row" style="margin-bottom:14px"><button class="btn sec" data-a="py" aria-pressed="${pinyin}">${pinyin ? 'Скрыть пиньинь' : 'Показать пиньинь'}</button>${canSay() ? '<button class="btn sec" data-a="all">Прослушать</button>' : ''}</div><p class="mut"><small>Нажмите на слово, чтобы увидеть перевод</small></p>
${s.l.map((l, i) => `<div class="line"><div>${l.w ? `<span class="who">${l.w}</span>` : ''}${sent(l.h)}</div>${it.r[i] ? `<span class="mut">${l.ru}</span>` : `<button class="mut" data-a="rev" data-v="${i}"><small>Перевод строки</small></button>`}</div>`).join('')}${s.after ? `<p>${s.after}</p>` : ''}
<h2>Проверьте себя</h2>${s.q.map(([q, o], i) => { it['o' + i] ||= shuf(o); return `<p style="margin-top:14px"><b>${q}</b></p><div class="opts">${it['o' + i].map((x, j) => `<button class="opt ${it.a[i] != null ? (x == o[0] ? 'good' : it.a[i] == j ? 'bad' : '') : ''}" ${it.a[i] != null ? 'disabled' : ''} data-a="sq" data-v="${i}:${j}">${x}</button>`).join('')}</div>`; }).join('')}</div>`;
  app.scrollTop = it.seen ? y : 0; it.seen = 1;
  foot.innerHTML = `<div class="foot"><div><button class="btn" data-a="tdone">${Object.keys(it.a).length < s.q.length ? 'Пропустить вопросы' : 'Готово'}</button></div></div>`;
};
const QUADS = '妈mā 麻má 马mǎ 骂mà 汤tāng 糖táng 躺tǎng 烫tàng 书shū 熟shú 鼠shǔ 树shù 衣yī 姨yí 椅yǐ 意yì 猪zhū 竹zhú 主zhǔ 住zhù 七qī 骑qí 起qǐ 气qì'.split(' ').map(x => [x[0], x.slice(1)]);
const QALL = Object.fromEntries(QUADS);

/* ---------- действия ---------- */
const goNext = () => { ses.i++; step(); };
const act = {
  tab: v => { tab = v; sure = false; render(); app.scrollTop = 0; }, ppath: v => { pend.path = v; keep(render); }, plevel: v => { pend.level = v; keep(render); },
  setup: () => { setLevel(pend.path, pend.level); choosing = false; tab = 'day'; render(); app.scrollTop = 0; },
  change: () => { pend = { path: st.path, level: st.level || '0' }; choosing = true; render(); app.scrollTop = 0; },
  start, say: v => say(v), hum: v => hum([+v]), tok: openWord, word: openWord, close: () => sheet.close(), again: playEar,
  fl: v => { fl = v; keep(render); },
  know: h => { st.cards[h] = { i: 10, e: 2.5, r: 2, l: 0, d: now() + 5 * DAY, t: now(), est: 1, x: 0 }; save(); sheet.close(); if (!ses) keep(render); },
  now: h => { st.cards[h] = { ...st.cards[h], d: now(), t: now() }; save(); sheet.close(); if (!ses) keep(render); },
  write1: h => { if (ses) return sheet.close(); begin([{ k: fit('write', byH[h]), w: h }]); },
  ear: () => begin(shuf(QUADS).slice(0, 10).map(e => ({ k: 'ear', e }))),
  pen: () => { const a = W.filter(w => card(w.h)); begin(shuf(a.length > 4 ? a : W).slice(0, 5).map(w => ({ k: fit('write', w), w: w.h }))); },
  test: v => begin(shuf(W.filter(w => w.lv == v)).slice(0, 10).map((w, i) => ({ k: fit(['choice', 'gap', 'listen'][i % 3], w), w: w.h }))),
  story: v => begin([{ k: 'story', s: v }]),
  quit: () => { try { synth?.cancel(); tts?.stop(); } catch (e) {} ses = null; render(); app.scrollTop = 0; },
  next: goNext, skip: () => { const h = cur().w; act.know(h); ses.q = ses.q.filter((x, i) => i <= ses.i || x.w != h); goNext(); },
  show: () => { const it = cur(), w = byH[it.w]; app.querySelector('.in').innerHTML = cells(w.h) + `<div style="margin-top:12px">${detail(w)}</div>`; if (canSay()) say(w.h);
    foot.innerHTML = `<div class="foot"><div>${ses.srs ? `<div class="gr">${['Забыл', 'Трудно', 'Помню', 'Легко'].map((t, g) => `<button data-a="g" data-v="${g}">${t}<small>${g ? ivl(next(card(w.h), g).i) : 'сейчас'}</small></button>`).join('')}</div>` : '<div class="row"><button class="btn sec" data-a="g" data-v="0">Не вспомнил</button><button class="btn" data-a="g" data-v="2">Вспомнил</button></div>'}</div></div>`; },
  g: v => { record(cur(), +v); goNext(); },
  ans: v => { const it = cur(); if (it.dn) return; mark(v, it.w); verdict(v == it.w); },
  earans: v => { const it = cur(), t = tone(it.e[1]); if (it.dn) return; mark(v, t); verdict(v == t, `<span class="zh" lang="zh">${it.e[0]}</span> <span class="py">${it.e[1]}</span>, ${TN[t]}`); },
  ton: v => { const it = cur(), w = byH[it.w]; if (it.dn) return; it.t.push(+v); syl(); if (it.t.length == w.p.length) { if (canSay()) say(w.h); verdict(it.t.every((t, i) => t == tone(w.p[i]))); } },
  addtok: v => { const it = cur(); if (it.dn) return; it.p.push(+v); tray(); }, untok: v => { const it = cur(); if (it.dn) return; it.p.splice(+v, 1); tray(); },
  check: () => { const it = cur(), w = byH[it.w], a = it.p.map(k => it.a[k]), sw = x => { x = [...x]; if (TIME.includes(x[0]) || TIME.includes(x[1])) [x[0], x[1]] = [x[1], x[0]]; return x.join(''); }, r = it.a.join(''); if (canSay()) say(r); verdict(a.join('') == r || a.join('') == sw(it.a), sent(w.ex)); },
  demo: () => { const it = cur(); if (!writer) return; it.demo = 1; const wr = writer; wr.cancelQuiz(); wr.animateCharacter({ onComplete: () => setTimeout(() => cur() == it && writer == wr && pad(), 700) }); },
  undo: () => { const h = ses.hist.pop(); if (!h) return; st.cards[h.h] = h.c ? { ...h.c, t: now() } : { i: 0, e: 2.5, r: 0, l: 0, d: 0, t: now(), x: 1 };
    const l = st.log[h.k]; l[0]--; if (h.g) l[1]--; ses.n--; if (h.g) ses.ok--; else { ses.miss.pop(); ses.q.splice(Math.max(h.i + 1, h.q - 1), 1); } ses.i = h.i; const o = ses.q[h.i]; delete o.dn; delete o.demo; save(); step(); },
  py: () => { pinyin = !pinyin; step(); }, rev: v => { cur().r[v] = 1; step(); }, all: () => say(S.find(s => s.id == cur().s).l.map(l => l.h.join('')).join('')),
  sq: v => { const it = cur(), [i, j] = v.split(':').map(Number); it.a[i] = j; const ok = it['o' + i][j] == S.find(s => s.id == it.s).q[i][1][0]; ses.n++; if (ok) ses.ok++; step(); },
  tdone: () => { st.done[cur().s] = now(); save(); goNext(); },
  reset: () => { sure = true; keep(render); }, reset0: () => { sure = false; keep(render); },
  reset1: () => { st = blank(); st.resetAt = now(); sure = false; tab = 'day'; save(); render(); }
};
const keep = f => { const y = app.scrollTop; f(); app.scrollTop = y; };
document.addEventListener('click', e => { if (e.target == sheet) return sheet.close(); const b = e.target.closest('[data-a]'); if (b && !b.disabled) act[b.dataset.a](b.dataset.v); });
document.addEventListener('input', e => { if (e.target.id == 'q') { qs = e.target.value; $('wl').innerHTML = wlist(); } });
document.addEventListener('keydown', e => { if (!ses || sheet.open || e.target.closest('button') || e.ctrlKey || e.metaKey) return;
  if (/^[1-5]$/.test(e.key)) (foot.querySelectorAll('.gr button')[e.key - 1] || app.querySelectorAll('#ops .opt')[e.key - 1])?.click();
  if (e.key == 'Enter' || e.key == ' ') { const b = foot.querySelector('.btn:not(.sec)'); if (b) { e.preventDefault(); b.click(); } } });
// при обновлении страницы возвращаем открытое занятие
window.claude?.hot?.snapshot?.(() => ({ tab, pend, qs, fl, ses: ses && { ...ses, q: ses.q.map(({ k, w, s, e, o, dn }) => ({ k, w, s, e, o, dn })) } }));
const boot = d => { if (d?.tab) { tab = d.tab; pend = d.pend || pend; qs = d.qs || ''; fl = d.fl || 'all'; if (d.ses) { ses = d.ses; if (cur()?.dn) ses.i++; } } render(); };
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}
