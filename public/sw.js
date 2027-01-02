/**
 * Afinity PWA Service Worker (Release v3.0.0 — REL 01.1)
 * Provides safe offline shell caching, message-driven updates, and precise cache scoping.
 * Never touches IndexedDB or localStorage, and never caches API responses, financial backups,
 * user exports, attachments, or private/no-store responses.
 *
 * Immutable Vite hashed app chunks (e.g. /assets/backupRestoreService-<hash>.js) are explicitly
 * permitted so Backup/Restore, PDF Export, and Cashflow Data Management work offline once visited.
 */

const CACHE_PREFIX = 'afinity-vault-';
const CACHE_NAME = `${CACHE_PREFIX}v8`;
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

const IMMUTABLE_HASHED_ASSET_RE =
  /^\/assets\/.+-[A-Za-z0-9_-]{6,}\.(js|mjs|css|woff2|woff|svg|png|jpg|jpeg|webp)$/i;

const SENSITIVE_FILE_EXT_RE = /\.(csv|xlsx|xls|mmbak|bak|zip|pdf|txt)$/i;

function isImmutableHashedAppAsset(urlPath) {
  return IMMUTABLE_HASHED_ASSET_RE.test(urlPath);
}

function isApiOrDevServerPath(urlPath) {
  const lower = urlPath.toLowerCase();
  return (
    lower.startsWith('/api/') ||
    lower === '/api' ||
    lower.startsWith('/node_modules/') ||
    lower.startsWith('/@vite/') ||
    lower.startsWith('/@fs/') ||
    lower.startsWith('/@react-refresh') ||
    lower.startsWith('/src/')
  );
}

function isSensitiveFinancialRequest(parsedUrl) {
  const lowerPath = parsedUrl.pathname.toLowerCase();
  // Immutable hashed Vite code/font/image chunks under /assets/ are static app code, not user files
  if (isImmutableHashedAppAsset(parsedUrl.pathname)) {
    return false;
  }
  if (SENSITIVE_FILE_EXT_RE.test(lowerPath)) {
    return true;
  }
  if (lowerPath.endsWith('.json') && lowerPath !== '/manifest.json') {
    return true;
  }
  if (
    lowerPath.includes('backup') ||
    lowerPath.includes('export') ||
    lowerPath.includes('download') ||
    lowerPath.includes('statement') ||
    lowerPath.includes('vault-')
  ) {
    return true;
  }
  if (
    parsedUrl.searchParams.has('download') ||
    parsedUrl.searchParams.has('export') ||
    parsedUrl.searchParams.has('backup')
  ) {
    return true;
  }
  return false;
}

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

  const parsedUrl = new URL(request.url);
  if (isApiOrDevServerPath(parsedUrl.pathname)) {
    return false;
  }

  if (isSensitiveFinancialRequest(parsedUrl)) {
    return false;
  }

  // Only permit JSON caching for the public PWA web app manifest
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/json') && parsedUrl.pathname.toLowerCase() !== '/manifest.json') {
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

// Activate event - clean only older Afinity caches and claim clients (never touches IndexedDB/localStorage)
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
            .map((name) => caches.delete(name))
        );
      })
      .then(() => self.clients.claim())
  );
});

// Fetch event - network-first with cache fallback for HTML, safe stale-while-revalidate for static assets
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Skip non-GET requests and non-http URLs
  if (request.method !== 'GET' || !request.url.startsWith('http')) {
    return;
  }

  const requestUrl = new URL(request.url);
  if (
    requestUrl.origin !== self.location.origin ||
    isApiOrDevServerPath(requestUrl.pathname) ||
    isSensitiveFinancialRequest(requestUrl)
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

  // Static same-origin assets (including hashed JS/CSS chunks whose names contain backup/export)
  const isImmutableHashedAsset = isImmutableHashedAppAsset(requestUrl.pathname);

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
