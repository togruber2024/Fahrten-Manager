// Fahrten-Manager – Service Worker
// Bei jedem Update VERSION um 1 erhöhen. Die App zeigt sie als Versionsnummer an (1 = 0.01, 12 = 0.12, 100 = 1.00).
const VERSION = 17;
const CACHE = 'fahrten-manager-v' + VERSION;
const ASSETS = ['./', './index.html', './manifest.json', './jszip.min.js', './app-icon-180.png', './app-icon-192.png', './app-icon-512.png', './vendor/pdfjs.js', './vendor/pdfjs-worker.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('fahrten-manager-') && k !== CACHE) await caches.delete(k);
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
