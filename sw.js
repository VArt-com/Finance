// ─────────────────────────────────────────────────────────────
//  VArt Tools — Service Worker
//  Версия кэша: меняй CACHE_VERSION когда обновляешь сайт
// ─────────────────────────────────────────────────────────────

const CACHE_VERSION = 'vart-v2';

// Файлы которые кэшируются сразу при установке
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/work-tracker.html',
  '/radio.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

// ── INSTALL: кэшируем нужные файлы ──────────────────────────
self.addEventListener('install', event => {
  console.log('[SW] Installing...');
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => {
        console.log('[SW] Precaching files');
        // addAll может упасть если какого-то файла нет — используем add по одному
        return Promise.allSettled(
          PRECACHE_URLS.map(url => cache.add(url).catch(e => console.warn('[SW] Could not cache:', url, e)))
        );
      })
      .then(() => self.skipWaiting())
  );
});

// ── ACTIVATE: удаляем старые кэши ───────────────────────────
self.addEventListener('activate', event => {
  console.log('[SW] Activating...');
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_VERSION)
          .map(key => {
            console.log('[SW] Deleting old cache:', key);
            return caches.delete(key);
          })
      )
    ).then(() => self.clients.claim())
  );
});

// ── FETCH: сначала сеть (всегда свежая версия), кэш — только без интернета ──
self.addEventListener('fetch', event => {
  const req = event.request;
  // чужие сайты (API, радио-потоки) и не-GET не трогаем
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  if (req.headers.has('range')) return;

  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then(res => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_VERSION).then(cache => cache.put(req, clone));
        }
        return res;
      })
      .catch(async () => (await caches.match(req)) ||
        (req.mode === 'navigate' ? caches.match('/index.html') : Response.error()))
  );
});
