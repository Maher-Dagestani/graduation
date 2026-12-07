const CACHE = 'masar57-v24';
const V = '?v=20270416e';
const SHELL = [
  '/',
  '/app',
  '/static/css/one.css' + V,
  '/static/js/app-one.js' + V,
  '/static/js/banner.js' + V,
  '/static/js/college-motion.js' + V,
  '/static/js/campus.js' + V,
  '/static/js/seat-overlay.js' + V,
  '/static/vendor/three.module.js',
  '/static/img/mark.svg',
  '/static/img/sources/seating-plan.png',
  '/static/fonts/reem-kufi-arabic-400-normal.woff2',
  '/static/fonts/reem-kufi-arabic-600-normal.woff2',
  '/static/fonts/reem-kufi-arabic-700-normal.woff2',
  '/static/fonts/tajawal-arabic-300-normal.woff2',
  '/static/fonts/tajawal-arabic-400-normal.woff2',
  '/static/fonts/tajawal-arabic-500-normal.woff2',
  '/static/fonts/tajawal-arabic-700-normal.woff2',
  '/static/fonts/space-grotesk-latin-400-normal.woff2',
  '/static/fonts/space-grotesk-latin-500-normal.woff2',
  '/static/fonts/space-grotesk-latin-600-normal.woff2'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin')) return;
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(async () => (await caches.match(req)) || caches.match('/app') || caches.match('/')));
    return;
  }
  if (url.pathname.startsWith('/static/')) {
    event.respondWith(caches.match(req).then(cached => cached || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
  }
});
