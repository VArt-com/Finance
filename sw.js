// ─────────────────────────────────────────────────────────────
//  VArt Tools — Service Worker (один на весь сайт, область "/")
//
//  Как обновляется: страницы, скрипты и стили ВСЕГДА берутся
//  свежими с сервера (с проверкой, а не из кэша на 10 минут).
//  Кэш нужен только чтобы приложение открывалось без интернета.
//  Менять версию при обычных обновлениях сайта НЕ нужно.
//  CACHE_VERSION меняется, только если меняется сам этот файл.
// ─────────────────────────────────────────────────────────────

const CACHE_PREFIX = 'vart-';
const CACHE_VERSION = 'vart-v3';
const NAV_TIMEOUT_MS = 7000; // если сеть очень медленная и есть копия — показать копию

// Что можно класть в кэш для работы без интернета (не аудио/видео — они большие)
const CACHEABLE = new Set(['document', 'script', 'style', 'manifest', 'font', 'image', '']);

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => Promise.allSettled(['/', '/manifest.json'].map(u => cache.add(new Request(u, { cache: 'no-cache' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      // удаляем только СВОИ старые кэши (vart-...), чужие (например yfit- у Юлии) не трогаем
      .then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function putInCache(req, res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return;
  if (!CACHEABLE.has(req.destination)) return;
  const copy = res.clone();
  caches.open(CACHE_VERSION).then(c => c.put(req, copy)).catch(() => {});
}

async function fromCache(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  if (req.mode === 'navigate') {
    return (await caches.match(req, { ignoreSearch: true })) || (await caches.match('/')) || Response.error();
  }
  return Response.error();
}

self.addEventListener('fetch', event => {
  const req = event.request;
  // чужие сайты (API, Supabase, радио-потоки, YouTube) и не-GET не трогаем
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  if (req.headers.has('range')) return;              // перемотка аудио/видео — напрямую
  if (req.destination === 'audio' || req.destination === 'video') return;

  // 'no-cache' = браузер обязан спросить сервер, есть ли новая версия
  const network = fetch(req, { cache: 'no-cache' }).then(res => { putInCache(req, res); return res; });

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cached = await caches.match(req);
      if (!cached) return network.catch(() => fromCache(req));
      // есть копия: ждём сеть, но не бесконечно (плохой интернет)
      const timeout = new Promise(r => setTimeout(() => r(null), NAV_TIMEOUT_MS));
      const res = await Promise.race([network.catch(() => null), timeout]);
      return res || cached;
    })());
    return;
  }

  event.respondWith(network.catch(() => fromCache(req)));
});
