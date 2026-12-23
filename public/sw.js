/* Service Worker de DM Companion.
 * Objetivo: que la tablet del DM siga funcionando con mala conexión.
 *  - Navegaciones: red primero, caché como respaldo (siempre versión fresca).
 *  - Assets de Next (hasheados), fuentes y estáticos: caché primero.
 *  - Compendio SRD (/api/compendium): stale-while-revalidate para disponer
 *    del bestiario/grimorio/objetos sin red.
 *  - Resto de API y Supabase: siempre red (nunca cachear datos privados).
 */
// v3: descarta copias de /login guardadas por error como '/' o como el worker PDF.
const CACHE = 'dm-companion-v3';
const COMPENDIUM_CACHE = 'dm-companion-compendium-v2';
const ACTIVE_CACHES = [CACHE, COMPENDIUM_CACHE];

// Una respuesta redirigida (p. ej. a /login) no es el recurso pedido: no se guarda.
const isCacheable = res => res.ok && !res.redirected && res.type !== 'opaqueredirect';

const SHELL_URLS = ['/', '/combat', '/login'];
const STATIC_ASSETS = [
  '/manifest.webmanifest',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/pdf.worker.min.js',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(cache =>
        Promise.allSettled(
          [...SHELL_URLS, ...STATIC_ASSETS].map(url =>
            fetch(url, { credentials: 'same-origin' }).then(res => {
              if (isCacheable(res)) {
                return cache.put(url, res);
              }
              return undefined;
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(keys.filter(key => !ACTIVE_CACHES.includes(key)).map(key => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Compendio SRD público: stale-while-revalidate.
  if (url.pathname === '/api/compendium') {
    event.respondWith(
      caches.open(COMPENDIUM_CACHE).then(async cache => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then(response => {
            if (response.ok) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkPromise;
      })
    );
    return;
  }

  // Datos vivos de usuario/sesión: siempre red.
  if (url.pathname.startsWith('/api/')) return;

  // Páginas: red primero para no quedarse con HTML obsoleto.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (isCacheable(response)) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then(cached => cached || caches.match('/')))
    );
    return;
  }

  const isStatic =
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/_next/data/') ||
    url.pathname.startsWith('/icon') ||
    url.pathname.startsWith('/fonts/') ||
    /\.(?:js|css|png|svg|jpg|jpeg|webp|ico|woff2?|ttf)$/i.test(url.pathname);

  if (!isStatic) return;

  event.respondWith(
    caches.match(request).then(
      cached =>
        cached ||
        fetch(request).then(response => {
          if (isCacheable(response)) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put(request, copy));
          }
          return response;
        })
    )
  );
});
