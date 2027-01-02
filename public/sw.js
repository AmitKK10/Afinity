/**
 * Afinity PWA Service Worker (Release v3.0.0)
 * Provides safe offline shell caching, message-driven updates, and strict cache scoping.
 * Never touches IndexedDB or localStorage, and never caches API/backup/attachment responses.
 */

const CACHE_PREFIX = 'afinity-vault-';
const CACHE_NAME = `${CACHE_PREFIX}v7`;
const APP_RELEASE_VERSION = '3.0.0';
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json?v=v3-18.1',
  '/icon.svg?v=v3-18.1',
  '/logo.svg?v=v3-18.1',
  '/pwa-192x192.png?v=v3-18.1',
  '/pwa-512x512.png?v=v3-18.1',
  '/pwa-maskable-192x192.png?v=v3-18.1',
  '/pwa-maskable-512x512.png?v=v3-18.1',
  '/apple-touch-icon.png?v=v3-18.1',
];

function isCacheableResponse(request, response) {
  if (!response || response.status !== 200 || response.type !== 'basic') {
    return false;
  }

  const cacheControl = (response.headers.get('cache-control') || '').toLowerCase();
  if (cacheControl.includes('no-store') || cacheControl.includes('private')) {
    return false;
  }

  const contentDisposition = (response.headers.get('content-disposition') || '').toLowerCase();
  if (contentDisposition.includes('attachment')) {
    return false;
  }

  // Never cache backup, export, API, or Vite dev-server module endpoints
  const urlPath = new URL(request.url).pathname.toLowerCase();
  if (
    urlPath.startsWith('/api/') ||
    urlPath.startsWith('/node_modules/') ||
    urlPath.startsWith('/@vite/') ||
    urlPath.startsWith('/@fs/') ||
    urlPath.startsWith('/@react-refresh') ||
    urlPath.startsWith('/src/') ||
    urlPath.includes('backup') ||
    urlPath.includes('export')
  ) {
    return false;
  }

  return true;
}

// Install event - precache core app shell without interrupting active sessions
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        PRECACHE_ASSETS.map((url) =>
          cache.add(url).catch((err) => {
            console.warn('[SW] Pre-cache skipped:', url, err);
          })
        )
      );
    })
  );
});

// Message-driven activation so active edits/restores are never interrupted
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Activate event - clean only older Afinity caches and claim clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event - network-first with cache fallback for HTML, safe stale-while-revalidate for static assets
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Skip non-GET requests, API routes, cross-origin, and non-http URLs
  if (request.method !== 'GET' || !request.url.startsWith('http')) {
    return;
  }

  const requestUrl = new URL(request.url);
  if (
    requestUrl.origin !== self.location.origin ||
    requestUrl.pathname.startsWith('/api/') ||
    requestUrl.pathname.startsWith('/node_modules/') ||
    requestUrl.pathname.startsWith('/@vite/') ||
    requestUrl.pathname.startsWith('/@fs/') ||
    requestUrl.pathname.startsWith('/@react-refresh') ||
    requestUrl.pathname.startsWith('/src/')
  ) {
    return;
  }

  // Handle SPA navigation requests
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (isCacheableResponse(request, networkResponse)) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy)).catch(() => {});
          }
          return networkResponse;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const cachedResponse = (await cache.match('/index.html')) || (await cache.match('/'));
          return (
            cachedResponse ||
            new Response('Offline — please reconnect to load Afinity.', {
              status: 503,
              statusText: 'Offline',
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  // Static same-origin assets
  const isImmutableHashedAsset =
    requestUrl.pathname.startsWith('/assets/') &&
    /-[A-Za-z0-9_-]{6,}\.(js|mjs|css|woff2|woff|svg|png|jpg|jpeg|webp)$/i.test(requestUrl.pathname);

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        // Vite hashed build artifacts are content-addressed & immutable: serve directly with zero redundant network revalidation
        if (isImmutableHashedAsset) {
          return cachedResponse;
        }

        // Refresh mutable non-hashed assets (manifest, icons) safely in the background
        fetch(request)
          .then((networkResponse) => {
            if (isCacheableResponse(request, networkResponse)) {
              const responseToCache = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, responseToCache)).catch(() => {});
            }
          })
          .catch(() => {
            /* Ignore offline background fetch failure */
          });

        return cachedResponse;
      }

      // If not cached, fetch from network and cache only if safe
      return fetch(request)
        .then((networkResponse) => {
          if (isCacheableResponse(request, networkResponse)) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseToCache)).catch(() => {});
          }
          return networkResponse;
        })
        .catch(() => {
          if (request.destination === 'image') {
            return caches.match('/icon.svg');
          }
          return new Response(null, { status: 503, statusText: 'Offline' });
        });
    })
  );
});
