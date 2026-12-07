const CACHE = 'masar57-v14';
const SHELL = [
  '/',
  '/app',
  '/static/css/app.css?v=20270415b',
  '/static/js/app.js?v=20270415b',
  '/static/js/stadium.js?v=20270415b',
  '/static/vendor/three.module.js',
  '/static/img/mark.svg',
  '/static/manifest.webmanifest?v=20270415b',
  '/static/fonts/reem-kufi-arabic-400-normal.woff2',
  '/static/fonts/reem-kufi-arabic-600-normal.woff2',
  '/static/fonts/tajawal-arabic-300-normal.woff2',
  '/static/fonts/tajawal-arabic-400-normal.woff2',
  '/static/fonts/tajawal-arabic-500-normal.woff2',
  '/static/fonts/tajawal-arabic-700-normal.woff2',
  '/static/fonts/space-grotesk-latin-400-normal.woff2',
  '/static/fonts/space-grotesk-latin-500-normal.woff2',
  '/static/fonts/space-grotesk-latin-600-normal.woff2',
  '/static/fonts/orbitron-latin-500-normal.woff2',
  '/static/fonts/orbitron-latin-700-normal.woff2'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(async () => {
        const cached = await caches.match(request);
        return cached || caches.match('/app') || caches.match('/');
      })
    );
    return;
  }

  if (url.pathname.startsWith('/static/')) {
    event.respondWith(
      caches.match(request).then(cached => cached || fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => cached))
    );
  }
});
