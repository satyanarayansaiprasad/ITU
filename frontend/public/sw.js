/* eslint-disable no-restricted-globals */
/**
 * Indian Taekwondo Union (ITU) Progressive Web App Service Worker
 *
 * Caching strategy designed for zero interference with backend API logic,
 * authentication, visitor tracking, or multi-backend failover:
 * - App shell & offline fallback: precached on install
 * - Same-origin hashed JS/CSS assets (/assets/*): Cache-First with background update
 * - Same-origin static media/icons/fonts: Stale-While-Revalidate
 * - HTML navigations: Network-First -> cached SPA shell (/index.html) -> /offline.html
 * - Public read-only GET API calls (states, news, sliders, gallery): Network-First with cache fallback
 * - All mutations (POST/PUT/PATCH/DELETE), auth, admin private data, and visitor tracking: Network-Only (never intercepted)
 */

const CACHE_VERSION = 'itu-pwa-v1';
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const ASSET_CACHE = `${CACHE_VERSION}-assets`;
const API_CACHE = `${CACHE_VERSION}-public-api`;

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/ITU%20LOGO.png',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/icons/apple-touch-icon-180x180.png',
];

const PUBLIC_CACHEABLE_API_PATTERNS = [
  '/api/states',
  '/api/admin/getSlider',
  '/api/admin/getSelfDefenceSlider',
  '/api/admin/getCategorySlider',
  '/api/admin/getallNews',
  '/api/admin/getNews/',
  '/api/admin/getGallery',
  '/api/admin/blog/posts',
  '/api/admin/blog/featured',
  '/api/admin/blog/categories',
  '/api/admin/blog/tags',
];

function isPublicCacheableApi(url) {
  return PUBLIC_CACHEABLE_API_PATTERNS.some((pattern) => url.pathname.includes(pattern));
}

function isStaticAsset(url) {
  return /\.(?:js|mjs|css|png|jpg|jpeg|webp|svg|gif|ico|woff2?|ttf|eot)$/i.test(url.pathname);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((resource) =>
            cache.add(new Request(resource, { cache: 'reload' })).catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const activeCaches = new Set([SHELL_CACHE, ASSET_CACHE, API_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map((name) => {
            if (!activeCaches.has(name)) {
              return caches.delete(name);
            }
            return Promise.resolve();
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Never intercept non-GET requests (POST/PUT/DELETE/etc.) or unsupported schemes
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Never intercept Range requests (video/audio streaming like flag.webm)
  if (request.headers.has('range')) return;

  // 1. Navigation requests (SPA routes)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && url.origin === self.location.origin) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('/index.html', copy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const shellCache = await caches.open(SHELL_CACHE);
          const cachedIndex =
            (await shellCache.match('/index.html')) || (await shellCache.match('/'));
          if (cachedIndex) return cachedIndex;
          const offlineFallback = await shellCache.match('/offline.html');
          return (
            offlineFallback ||
            new Response('Offline - Please check your internet connection.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  // 2. Public read-only API GET requests (Network-First with offline cache fallback)
  if (url.pathname.startsWith('/api/')) {
    if (!isPublicCacheableApi(url)) {
      // Leave auth, visitor tracking, admin data, and private APIs strictly network-only
      return;
    }

    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(API_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const apiCache = await caches.open(API_CACHE);
          const cached = await apiCache.match(request);
          if (cached) return cached;
          return new Response(
            JSON.stringify({
              success: false,
              offline: true,
              message: 'You are currently offline.',
            }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            }
          );
        })
    );
    return;
  }

  // 3. Same-origin static assets & hashed Vite chunks
  if (url.origin === self.location.origin && isStaticAsset(url)) {
    // Vite hashed assets under /assets/ are immutable: Cache-First
    if (url.pathname.startsWith('/assets/')) {
      event.respondWith(
        caches.open(ASSET_CACHE).then(async (cache) => {
          const cached = await cache.match(request);
          if (cached) return cached;
          const response = await fetch(request);
          if (response && response.ok) {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        })
      );
      return;
    }

    // Other same-origin static files (images, icons, manifest): Stale-While-Revalidate
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              cache.put(request, response.clone()).catch(() => {});
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkPromise;
      })
    );
  }
});
