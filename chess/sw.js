/* Keeps every file on the device so the book opens with no internet (finding new games still needs it).
   After an update, change V here and the book-version tag in index.html to the same value.
   The web host can hand out an old page for some minutes, so a page is only saved if its tag matches V. */
const V = 'chess-11', F = ['./', 'index.html', 'chess.js', 'engine.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png', 'anek-latin.woff2', 'openings-1.txt'];
const wait = ms => new Promise(r => setTimeout(r, ms));
async function get(f, tries) {
  for (;;) {
    const r = await fetch(`${f}?${V}`, { cache: 'reload' });
    if (r.ok && (!/^(\.\/|index\.html)$/.test(f) || (await r.clone().text()).includes(`content="${V}"`))) return r;
    if (--tries < 1) throw new Error(`${f} is not ready`);
    await wait(10000);
  }
}
async function fill(tries = 1) { // fetch everything first, then save, so a half update is never kept
  const c = await caches.open(V), need = [];
  for (const f of F) if (!await c.match(f)) need.push(f);
  const got = await Promise.all(need.map(f => get(f, tries)));
  await Promise.all(need.map((f, i) => c.put(f, got[i])));
}
self.addEventListener('install', e => e.waitUntil(fill(12).then(() => self.skipWaiting())));
// Remove the old copy and reload any open page so nobody is left on the old version.
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(x => x !== V && x.startsWith('chess-'));
  await Promise.all(old.map(x => caches.delete(x))); await self.clients.claim();
  if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) if (new URL(c.url).pathname.includes('/chess/')) c.navigate(c.url).catch(() => {});
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
  if (e.request.mode === 'navigate') e.waitUntil(fill().catch(() => {}));
});
