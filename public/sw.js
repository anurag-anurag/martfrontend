/* global self, caches, fetch, URL */
const CACHE_VERSION = 'surya-store-static-v2';
const SHELL_CACHE = [
  '/',
  '/surya.webmanifest',
  '/media/surya-sun.svg',
  '/media/surya-icon-192.png',
  '/media/surya-icon-512.png',
  '/startup/splash.css',
  '/startup/bootstrap.js',
];

const BYPASS_PREFIXES = ['/api/', '/admin', '/developer', '/uploads/', '/socket.io'];
const STATIC_PREFIXES = ['/assets/', '/media/', '/startup/', '/fonts/'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(SHELL_CACHE).catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function shouldBypass(request, url) {
  if (request.method !== 'GET') return true;
  if (url.origin !== self.location.origin) return true;
  if (request.headers.has('authorization')) return true;
  if (BYPASS_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return true;
  if (url.pathname.toLowerCase().endsWith('.pdf')) return true;
  return false;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (shouldBypass(request, url)) return;

  // Network-first for customer navigations so fresh deploys are never trapped behind cached HTML
  if (request.mode === 'navigate') {
    if (!['/', '/login', '/register'].includes(url.pathname)) return;
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          if (response && response.ok && url.pathname === '/') {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put('/', copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('/')),
    );
    return;
  }

  const cacheableStatic =
    STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix)) ||
    url.pathname === '/surya.webmanifest';
  if (!cacheableStatic) return;

  // Cache-first with background revalidation only for immutable/static frontend assets
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    }),
  );
});
