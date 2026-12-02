/* Status Window service worker: app shell works offline. Bump VERSION when you ship new files. */
const VERSION = 'v1';
const CACHE = 'status-window-' + VERSION;
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'css/base.css', 'css/components.css', 'css/views.css',
  'js/util.js', 'js/store.js', 'js/audio.js', 'js/charts.js', 'js/game.js', 'js/ui.js', 'js/views.js', 'js/app.js',
  'assets/tree.webp', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/favicon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // network first so updates show up, cached shell when offline
    e.respondWith(fetch(req).catch(() => caches.match('index.html')));
    return;
  }
  // stale-while-revalidate for static files
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
