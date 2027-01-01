// Сначала сеть (всегда свежая версия), без интернета берём сохранённую копию
const PREFIX = NAME.replace(/-[0-9a-f]{10}$/, "-");
self.addEventListener("install", e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n !== NAME && n.startsWith(PREFIX) && /^[0-9a-f]{10}$/.test(n.slice(PREFIX.length))).map(n => caches.delete(n))))
  .then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || r.headers.has("range") || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).catch(async () => (await caches.match(r, { ignoreSearch: true })) || Response.error()));
});
