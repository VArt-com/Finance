/* ─────────────────────────────────────────────────────────────
   VArt Tools — автообновление установленных приложений
   Подключается одной строкой на странице:
     <script src="/pwa-update.js" defer></script>
   Необязательные настройки (атрибуты этого тега):
     data-reload="auto"  — (по умолчанию) после долгого перерыва
                            обновиться само, если это ничего не сломает
     data-reload="ask"   — не перезагружать само, а показать кнопку
                            «Новая версия — Обновить» (игры, редакторы)
     data-reload="never" — ничего не показывать: новая версия будет
                            при следующем открытии (VArt Chat)
     data-sw="off"       — у страницы свой service worker (Юлия)
   Данные пользователей (localStorage, IndexedDB, вход, подписка)
   этот файл не трогает.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:' && location.hostname !== 'localhost') return;
  var me = document.currentScript || document.querySelector('script[src*="pwa-update.js"]');
  var mode = (me && me.getAttribute('data-reload')) || 'auto';
  var ownSW = !(me && me.getAttribute('data-sw') === 'off');
  var KNOWN = ['/sw.js', '/yulia/app/sw.js'];
  var AUTO_AFTER_MS = 10 * 60 * 1000;   // само обновляем только после перерыва 10+ минут
  var CHECK_AFTER_MS = 30 * 1000;       // проверяем, если приложение было свёрнуто 30+ секунд
  var reg = null, baseHash = null, hiddenAt = 0, lastCheck = 0, bannerShown = false;

  // 1) Service worker сайта + уборка старых/чужих воркеров, которые держали старую копию
  navigator.serviceWorker.getRegistrations().then(function (list) {
    list.forEach(function (r) {
      var w = r.active || r.waiting || r.installing;
      var path = w ? new URL(w.scriptURL).pathname : '';
      if (KNOWN.indexOf(path) < 0) r.unregister();
    });
  }).catch(function () {});
  if (ownSW) {
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then(function (r) { reg = r; r.update().catch(function () {}); })
      .catch(function () {});
  } else {
    navigator.serviceWorker.getRegistration().then(function (r) { reg = r || null; }).catch(function () {});
  }

  // 2) «Отпечаток» текущей версии страницы
  function pageHash() {
    var url = location.pathname + location.search;
    return fetch(url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) {
      if (!res.ok) throw 0;
      return res.text();
    }).then(function (t) {
      var h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
      return t.length + ':' + h;
    });
  }
  function remember() { pageHash().then(function (h) { baseHash = h; }).catch(function () {}); }
  if (document.readyState === 'complete') setTimeout(remember, 1500);
  else window.addEventListener('load', function () { setTimeout(remember, 1500); });

  // 3) Можно ли перезагрузить, ничего не потеряв
  function safeToReload() {
    var a = document.activeElement;
    if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return false;
    var media = document.querySelectorAll('audio,video');
    for (var i = 0; i < media.length; i++) if (!media[i].paused && !media[i].ended) return false;
    var fields = document.querySelectorAll('textarea,input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range])');
    for (var j = 0; j < fields.length; j++) if (fields[j].value && fields[j].value !== fields[j].defaultValue) return false;
    return true;
  }

  function texts() {
    var l = (document.documentElement.lang || navigator.language || 'ru').slice(0, 2).toLowerCase();
    if (l === 'he') return { t: 'יש גרסה חדשה', b: 'לעדכן', rtl: true };
    if (l === 'en') return { t: 'A new version is ready', b: 'Update', rtl: false };
    return { t: 'Есть новая версия', b: 'Обновить', rtl: false };
  }

  function showBanner() {
    if (bannerShown || !document.body) return;
    bannerShown = true;
    var x = texts();
    var d = document.createElement('div');
    d.setAttribute('role', 'status');
    d.dir = x.rtl ? 'rtl' : 'ltr';
    d.style.cssText = 'position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483646;' +
      'display:flex;align-items:center;gap:10px;padding:10px 12px 10px 16px;border-radius:14px;background:#111;color:#fff;' +
      'font:600 14px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.35);max-width:calc(100vw - 24px)';
    var s = document.createElement('span'); s.textContent = x.t;
    var b = document.createElement('button'); b.type = 'button'; b.textContent = x.b;
    b.style.cssText = 'border:0;border-radius:10px;padding:8px 14px;background:#ffd400;color:#111;font:inherit;cursor:pointer';
    b.onclick = function () { location.reload(); };
    var c = document.createElement('button'); c.type = 'button'; c.textContent = '✕'; c.setAttribute('aria-label', 'close');
    c.style.cssText = 'border:0;background:none;color:#aaa;font:inherit;cursor:pointer;padding:4px';
    c.onclick = function () { d.remove(); };
    d.appendChild(s); d.appendChild(b); d.appendChild(c);
    document.body.appendChild(d);
  }

  // 4) Проверка при возвращении в приложение (телефон держит его в памяти)
  function check(awayMs) {
    var now = Date.now();
    if (now - lastCheck < CHECK_AFTER_MS) return;
    lastCheck = now;
    if (reg) reg.update().catch(function () {});
    if (!baseHash || mode === 'never') return;
    pageHash().then(function (h) {
      if (h === baseHash) return;
      if (mode === 'auto' && awayMs >= AUTO_AFTER_MS && safeToReload()) location.reload();
      else showBanner();
    }).catch(function () {});
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
    var away = hiddenAt ? Date.now() - hiddenAt : 0;
    if (away >= CHECK_AFTER_MS) check(away);
  });
  window.__vartPwa = { check: function (ms) { lastCheck = 0; check(ms); }, base: function () { return baseHash; }, mode: mode };
  // страница восстановлена из кэша «назад/вперёд»
  window.addEventListener('pageshow', function (e) { if (e.persisted) check(AUTO_AFTER_MS); });
})();
