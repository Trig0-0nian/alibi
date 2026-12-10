/* Alibi offline cache. Same-origin files only; the Live Room relay is never cached. */
const CACHE = 'alibi-v3';
const FILES = [
  './', 'index.html', 'live.html', 'notes.html', 'favicon.svg', 'manifest.webmanifest',
  'css/style.css',
  'js/core.js', 'js/cases.js', 'js/plot.js', 'js/case-view.js', 'js/forge.js', 'js/app.js', 'js/extras.js', 'js/live.js', 'js/vendor-qrcode.js',
  'fonts/fraunces.woff2', 'fonts/fraunces-italic.woff2', 'fonts/instrument-400.woff2', 'fonts/instrument-500.woff2',
  'fonts/instrument-600.woff2', 'fonts/jbmono-400.woff2', 'fonts/jbmono-600.woff2', 'fonts/caveat.woff2',
  'icons/icon-192.png', 'icons/icon-512.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // stale-while-revalidate: instant from cache, refreshed in the background
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req).then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      const res = await net;
      return res || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
    })
  );
});
