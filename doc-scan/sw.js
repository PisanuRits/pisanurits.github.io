/* Doc Scan service worker — offline after first visit, always fresh when online */
const VERSION = '1.4.1';
const CACHE = 'doc-scan-' + VERSION;
const SHELL = ['./', 'index.html', 'app.js?v=' + VERSION, 'worker.js?v=' + VERSION, 'cvproc.js?v=' + VERSION,
  'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'vendor/jspdf.umd.min.js', 'vendor/opencv.js'];

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the browser's HTTP cache so a new release never stores old files
  e.waitUntil(caches.open(CACHE)
    .then((c) => Promise.all(SHELL.map((u) => fetch(new Request(u, { cache: 'reload' })).then((r) => { if (r.ok) return c.put(u, r); }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((k) => {
    if (k.startsWith('doc-scan-') && k !== CACHE) return caches.delete(k);
    return null;
  }))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Google Fonts: cache-first, opaque responses allowed
  if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open(CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((r) => { c.put(req, r.clone()); return r; }))));
    return;
  }
  if (url.origin !== location.origin) return;
  // OpenCV (10 MB, rarely changes): cache-first
  if (url.pathname.endsWith('/vendor/opencv.js')) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); return r; })));
    return;
  }
  // everything else: network first, revalidating with the server (no stale HTTP cache), cache when offline
  e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((r) => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); }
    return r;
  }).catch(() => caches.match(req).then((hit) => hit || caches.match(req, { ignoreSearch: true })).then((hit) => hit || caches.match('index.html'))));
});
