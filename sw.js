// Offline cache. Bump VERSION whenever any file changes.
const VERSION = 'aisle-v5';
const FILES = ['./', 'index.html', 'logic.js', 'icons.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'fonts/nunito.woff2', 'fonts/inter.woff2', 'fonts/space-grotesk.woff2', 'fonts/fredoka.woff2',
  'fonts/plex-mono-500.woff2', 'fonts/plex-mono-600.woff2', 'fonts/plex-mono-700.woff2'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first (so updates arrive), cache when offline in the supermarket basement.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    // no-cache: always ask GitHub if the file changed (skips Pages' 10-minute browser cache)
    fetch(e.request, { cache: 'no-cache' }).then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
