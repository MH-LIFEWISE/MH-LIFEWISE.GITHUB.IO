// MH-LIFEWISE Service Worker v5.3 — Full CMS, Ad-Free Video Shield, Instant Update & Auth-Safe
const CACHE_NAME = 'MH-LIFE-OS-v6.5-eye-wall';

const AD_BLOCK_HOSTS = [
  'doubleclick.net', 'googlesyndication.com', 'googleadservices.com',
  'adservice.google.com', 'imasdk.googleapis.com', '2mdn.net',
  'taboola.com', 'outbrain.com', 'criteo.com', 'adnxs.com',
  'pubmatic.com', 'rubiconproject.com', 'amazon-adsystem.com', 'moatads.com'
];

function isBlockedAdUrl(url) {
  const host = url.hostname.toLowerCase();
  if (AD_BLOCK_HOSTS.some((h) => host === h || host.endsWith('.' + h))) return true;
  if (host.includes('youtube') && (/\/pagead\//i.test(url.pathname) || /\/api\/stats\/ads/i.test(url.pathname))) return true;
  return false;
}

const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './lab3d.js',
  './assets/3d/dental-bass.webp',
  './assets/3d/cat-cow.webp',
  './assets/3d/ergo-posture.webp',
  './assets/3d/eye-relax.webp',
  './assets/3d/eye-relax-poster.webp',
  './assets/3d/squat-biomech.webp',
  './assets/3d/breath-sleep.webp',
  './assets/3d/neck-mobility.webp',
  './assets/3d/uv-skin.webp',
  './assets/3d/breath-exhale.webp',
  './assets/3d/dental-bass-2.webp',
  './assets/3d/ergo-slouch.webp',
  './assets/3d/squat-stand.webp',
  './assets/3d/cat-cow-cow.webp',
  './assets/3d/cat-cow-cat.webp',
  './nutrition-ai.js',
  './default-data.js',
  './firebase-config.js',
  './private-vault.js',
  './public-template.js',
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
      .then((names) => Promise.all(names.filter((n) => n.startsWith('MH-LIFE-OS-') && n !== CACHE_NAME).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (isBlockedAdUrl(url)) {
    event.respondWith(new Response(null, { status: 204, statusText: 'Blocked by LifeWise AdShield' }));
    return;
  }
  if (url.origin !== self.location.origin || url.pathname.includes('/__/')) return;
  // Motion-loop MP4s: let the browser stream/cache them natively (Range requests),
  // and never precache them — they load lazily only when a viewer is on screen.
  if (url.pathname.endsWith('.mp4')) return;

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
