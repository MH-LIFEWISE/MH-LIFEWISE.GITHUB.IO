// MH Life OS Service Worker — Offline Ready & Auth-Safe
const CACHE_NAME = 'MH-LIFE-OS-v1.0';

const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './default-data.js',
  './firebase-config.js',
  './manifest.json',
  './icon.svg',
  './calm-hero.svg',
  './calm-morning.svg',
  './calm-fitness.svg',
  './calm-nutrition.svg',
  './calm-home.svg',
  './calm-sleep.svg'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map(async (asset) => {
          const res = await fetch(asset, { cache: 'no-cache' });
          if (res && res.ok) await cache.put(asset, res.clone());
        })
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  // לעולם לא מיירטים חיבורי Firebase או Google Auth
  if (url.origin !== self.location.origin || url.pathname.includes('/__/')) return;

  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      })
  );
});
