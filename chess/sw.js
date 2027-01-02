/* Keeps every file on the device so the game opens with no internet (finding new games still needs it). Change V after an update.
   Other apps on this site may clear all caches, so missing files are put back on each visit. */
const V = 'chess-5', F = ['./', 'index.html', 'chess.js', 'engine.js', 'logic.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png', 'source-serif.woff2', 'source-serif-italic.woff2', 'zilla-600.woff2'];
async function fill() { // ?V skips old copies that the web host may still be handing out
  const c = await caches.open(V);
  await Promise.all(F.map(async f => {
    if (await c.match(f)) return;
    const r = await fetch(`${f}?${V}`, { cache: 'reload' }); if (!r.ok) throw new Error(f);
    await c.put(f, r);
  }));
}
self.addEventListener('install', e => e.waitUntil(fill().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && x.startsWith('chess-')).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
  if (e.request.mode === 'navigate') e.waitUntil(fill().catch(() => {}));
});
