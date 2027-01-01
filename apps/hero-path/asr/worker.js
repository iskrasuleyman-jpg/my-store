// Recognition worker for TinyASR (https://github.com/dkaraush/tinyasr), GPL-3.0-or-later.
// Shortened from web/index.html of that project, 29 Dec 2026: one thread, no language detection. See README.txt.
let x = null, MEM = null, vad = null, para = null, M = 0, S = 0;
const BEAM = 1;
const mem = () => new Uint8Array(MEM.buffer);
function str(p) { if (!p) return ""; const m = mem(); let e = p; while (m[e]) e++; return new TextDecoder().decode(m.slice(p, e)); }
function put(b) { const p = x.tinyasr_alloc(b.length); mem().set(b, p); return [p, b.length]; }
function free([p, n]) { x.tinyasr_dealloc(p, n); }
function withPcm(a, f) {
  const p = x.tinyasr_alloc(a.length * 4);
  new Float32Array(MEM.buffer, p, a.length).set(a);
  try { return f(p); } finally { x.tinyasr_dealloc(p, a.length * 4); }
}
function load(buf) {
  const a = put(new Uint8Array(buf)), v = put(vad), err = x.tinyasr_alloc(256);
  mem()[err] = 0;
  M = x.tinyasr_load(a[0], a[1], v[0], v[1], err, 256);
  free(a); free(v);
  const e = str(err); x.tinyasr_dealloc(err, 256);
  if (!M) throw new Error(e || "could not load the model");
  if (para) { const pb = put(para), pe = x.tinyasr_alloc(256); x.tinyasr_set_para(M, pb[0], pb[1], pe, 256); free(pb); x.tinyasr_dealloc(pe, 256); }
}
function create(make, lang) {
  const l = put(new TextEncoder().encode(lang + "\0")), err = x.tinyasr_alloc(512);
  mem()[err] = 0;
  const p = make(l[0], err, 512), e = str(err);
  free(l); x.tinyasr_dealloc(err, 512);
  if (!p) throw new Error(e || "could not start recognition");
  return p;
}
const start = lang => { S = create((l, err, n) => x.tinyasr_session_new(M, l, x.tinyasr_clock(), BEAM, 0, err, n), lang); };
const push = c => JSON.parse(str(withPcm(c, p => x.tinyasr_session_push(S, p, c.length))));
function drop() { if (S) { x.tinyasr_session_free(S); S = 0; } }
onmessage = ev => {
  const m = ev.data;
  try {
    if (m.type === "init") {
      vad = new Uint8Array(m.vad); para = m.para ? new Uint8Array(m.para) : null;
      x = new WebAssembly.Instance(new WebAssembly.Module(m.wasm), { env: { now: () => performance.now() / 1000 } }).exports;
      MEM = x.memory; load(m.model);
      postMessage({ type: "ready" });
    } else if (m.type === "start") { drop(); start(m.lang); }
    else if (m.type === "audio") { if (S) postMessage({ type: "events", id: m.id, ev: push(m.x) }); }
    else if (m.type === "drop") drop();
    else if (m.type === "stop") {
      if (S) { postMessage({ type: "events", id: m.id, ev: JSON.parse(str(x.tinyasr_session_finish(S))) }); drop(); }
      postMessage({ type: "done", id: m.id });
    } else if (m.type === "file") {
      const f = create((l, err, n) => x.tinyasr_file_new(M, l, BEAM, err, n), m.lang), total = m.x.length / 16000;
      const drain = () => { for (let r; (r = x.tinyasr_file_next(f));) postMessage({ type: "events", id: m.id, ev: [{ type: "commit", words: JSON.parse(str(r)) }], part: Math.min(1, x.tinyasr_file_position(f) / total) }); };
      for (let o = 0; o < m.x.length; o += 80000) { const c = m.x.subarray(o, Math.min(o + 80000, m.x.length)); withPcm(c, p => x.tinyasr_file_push(f, p, c.length)); drain(); }
      x.tinyasr_file_finish(f); drain(); x.tinyasr_file_free(f);
      postMessage({ type: "done", id: m.id });
    }
  } catch (err) { postMessage({ type: "error", id: m.id, text: String(err && err.message || err) }); }
};
