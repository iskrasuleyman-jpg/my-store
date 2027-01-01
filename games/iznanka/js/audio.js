/* Все звуки синтезируются на лету, файлов нет. */
(function () {
'use strict';
let ac, master, hum, humGain, beatT = 0, muted = false, noiseBuf;
const A = {
  start() { // только из клика или нажатия
    if (ac) { ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    humGain = ac.createGain(); humGain.gain.value = 0.05; humGain.connect(master);
    hum = [[55, 'sine', 0.9], [110.4, 'triangle', 0.35], [164.8, 'sine', 0.25], [220.9, 'sine', 0.12]].map(([f, t, g]) => {
      const o = ac.createOscillator(), a = ac.createGain(); o.type = t; o.frequency.value = f; a.gain.value = g; o.connect(a); a.connect(humGain); o.start(); return o;
    });
  },
  mute(v) { muted = v; if (ac) master.gain.setTargetAtTime(v ? 0 : 0.5, ac.currentTime, 0.05); },
  pause(v) { if (ac) v ? ac.suspend() : ac.resume(); },
  tone(f0, f1, t, vol, type, delay) {
    if (!ac) return; const n = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), n + t);
    g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(vol, n + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, n + t);
    o.connect(g); g.connect(master); o.start(n); o.stop(n + t + 0.05);
  },
  noise(freq, q, t, vol, type) {
    if (!ac) return; const n = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(0.0001, n + t);
    s.connect(f); f.connect(g); g.connect(master); s.start(n, Math.random() * 0.5); s.stop(n + t);
  },
  step(water) { water ? A.noise(700 + Math.random() * 300, 1.2, 0.22, 0.16) : A.noise(240 + Math.random() * 90, 1.5, 0.07, 0.3); },
  item() { [660, 880, 1320].forEach((f, i) => A.tone(f, f, 0.35, 0.1, 'sine', i * 0.06)); },
  shard() { const f = [784, 880, 988, 1175][Math.random() * 4 | 0]; A.tone(f, f, 0.3, 0.1, 'triangle'); },
  charge() { [523, 659, 784, 1047].forEach((f, i) => A.tone(f, f, 0.5, 0.1, 'triangle', i * 0.07)); },
  hurt() { A.noise(1800, 2, 0.15, 0.4); A.tone(190, 60, 0.3, 0.3, 'square'); },
  portal() { A.tone(180, 1400, 0.5, 0.18, 'sine'); A.tone(270, 2100, 0.5, 0.08, 'triangle', 0.05); },
  crack() { A.noise(900, 3, 0.1, 0.16); },
  fall() { A.noise(160, 1, 0.3, 0.2, 'lowpass'); },
  gate() { A.noise(120, 1, 0.35, 0.9, 'lowpass'); A.tone(90, 40, 0.3, 0.4, 'square'); },
  smash() { A.noise(400, 0.7, 0.5, 0.7); A.tone(120, 30, 0.5, 0.4, 'sawtooth'); },
  flash() { A.noise(4000, 0.5, 0.5, 0.35, 'highpass'); A.tone(1600, 90, 0.7, 0.2, 'sawtooth'); },
  emerge() { A.tone(48, 130, 0.9, 0.3, 'sawtooth'); A.noise(300, 4, 0.9, 0.5); },
  jump() { A.tone(180, 760, 0.35, 0.22, 'triangle'); A.noise(900, 1, 0.3, 0.1); },
  land() { A.noise(180, 1, 0.14, 0.5, 'lowpass'); },
  power(on) { on ? A.tone(90, 220, 0.3, 0.2, 'square') : (A.noise(150, 1, 0.3, 0.7, 'lowpass'), A.tone(240, 30, 0.9, 0.2, 'sawtooth')); },
  train() { A.noise(260, 0.8, 0.7, 0.8); A.tone(420, 300, 0.6, 0.16, 'sawtooth'); A.tone(530, 380, 0.6, 0.12, 'sawtooth'); },
  hide() { A.noise(3200, 0.8, 0.35, 0.16); },
  echo() { A.tone(900, 120, 0.6, 0.2, 'square'); A.tone(913, 110, 0.6, 0.2, 'square'); },
  level() { [262, 392, 523, 784].forEach((f, i) => A.tone(f, f, 1.6, 0.09, 'sine', i * 0.13)); },
  dead() { A.tone(220, 28, 1.6, 0.45, 'sawtooth'); A.noise(500, 0.6, 1.2, 0.5); },
  tick(dt, danger, slow) { // гул ламп и сердце, которое частит, когда оно рядом
    if (!ac) return;
    humGain.gain.setTargetAtTime(0.05 + danger * 0.09, ac.currentTime, 0.2);
    hum.forEach((o, i) => o.detune.setTargetAtTime((slow ? -900 : 0) + danger * i * 60, ac.currentTime, 0.15));
    beatT -= dt;
    if (danger > 0.05 && beatT <= 0) { A.tone(70, 38, 0.16, 0.25 + danger * 0.5); A.tone(60, 34, 0.18, 0.18 + danger * 0.35, 'sine', 0.17); beatT = 1.0 - danger * 0.58; }
  }
};
window.Snd = A;
})();
