// Fahrten-Manager – Service Worker
// Bei jedem Update VERSION um 1 erhöhen. Die App zeigt sie als Versionsnummer an (1 = 0.01, 12 = 0.12, 100 = 1.00).
const VERSION = 22;
const CACHE = 'fahrten-manager-v' + VERSION;
const ASSETS = ['./', './index.html', './manifest.json', './jszip.min.js', './icon.svg', './app-icon.svg', './apple-touch-icon.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './favicon-32.png', './vendor/pdfjs.js', './vendor/pdfjs-worker.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('fahrten-manager-') && k !== CACHE && k !== 'fahrten-manager-merker') await caches.delete(k);
    await self.clients.claim();
  })());
});
// Immer zuerst beim Server nachfragen (meist nur „unverändert“), damit eine neue Version nicht im Zwischenspeicher hängen bleibt.
// Ohne Internet kommt alles aus dem Speicher – die App läuft offline weiter.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(new Request(e.request, { cache: 'no-cache' }));
      if (res.ok && !new URL(e.request.url).searchParams.has('update-check')) await cache.put(e.request, res.clone());
      return res;
    } catch (err) {
      return (await cache.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  })());
});
