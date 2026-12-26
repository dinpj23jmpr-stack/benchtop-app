/* Offline cache for the installed (PWA) version. Bump CACHE when files change. */
const CACHE = 'benchtop-v2';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/fonts.css',
  'fonts/Inter-latin.woff2', 'fonts/Inter-latin-ext.woff2', 'fonts/SpaceGrotesk-latin.woff2', 'fonts/SpaceGrotesk-latin-ext.woff2',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'js/config.js', 'js/math.js', 'js/core.js', 'js/t-conc.js', 'js/t-dilute.js', 'js/t-buffers.js', 'js/t-tm.js', 'js/t-pcr.js', 'js/t-seq.js',
  'js/t-digest.js', 'js/t-ligation.js', 'js/t-na.js', 'js/t-bca.js', 'js/t-protein.js', 'js/t-cells.js', 'js/t-qpcr.js', 'js/t-bench.js', 'js/main.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => { if (r.ok && new URL(e.request.url).origin === location.origin) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match('index.html'))));
});
