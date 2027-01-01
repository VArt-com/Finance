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

/* ─────────────────────────────────────────────────────────────
   Кнопка «Установить приложение» (с 1 января 2027)
   - Android / компьютер (Chrome, Edge, Samsung): кнопка появляется,
     только когда браузер сам готов поставить приложение, и ставит его.
   - iPhone / iPad: кнопка открывает короткую подсказку
     «Поделиться → На экран Домой».
   - В установленном приложении, в APK (WebView) и во фрейме не видна.
   - ✕ прячет кнопку на 14 дней для этого приложения.
   Отключить на странице: data-install="off" у тега pwa-update.js.
   Проверка вида: ?vart-install=ios или ?vart-install=android в адресе.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  var me = document.querySelector('script[src*="pwa-update.js"]');
  if (me && me.getAttribute('data-install') === 'off') return;
  try { if (window.top !== window) return; } catch (e) { return; }
  var ua = navigator.userAgent || '';
  if (/; wv\)|VArtBrowser|VArtSend/i.test(ua)) return;           // внутри APK / WebView

  var test = (location.search.match(/[?&]vart-install=(ios|android)/) || [])[1] || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (test) isIOS = test === 'ios';

  function installed() {
    if (navigator.standalone === true) return true;
    var m = ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'];
    for (var i = 0; i < m.length; i++) if (window.matchMedia && matchMedia('(display-mode: ' + m[i] + ')').matches) return true;
    return false;
  }
  if (installed() && !test) return;

  var man = document.querySelector('link[rel="manifest"]');
  var KEY = 'vart-install:' + (man ? man.getAttribute('href') : location.pathname);
  function hiddenUntil() { try { return +(localStorage.getItem(KEY) || 0); } catch (e) { return 0; } }
  function hideFor(days) { try { localStorage.setItem(KEY, String(Date.now() + days * 864e5)); } catch (e) {} }
  if (!test && hiddenUntil() > Date.now()) return;

  var T = {
    ru: { btn: 'Установить приложение', ios: 'Установить на ', s1: 'Нажми «Поделиться»', s1b: 'внизу экрана Safari', s1c: 'в строке адреса', s2: 'Выбери «На экран „Домой“»', s2b: 'если не видно, прокрути список вниз', s3: 'Нажми «Добавить»', s3b: 'значок появится на экране, как у приложения', s0: 'Открой эту страницу в Safari', s0b: 'в меню ⋯ выбери «Открыть в Safari»', ok: 'Понятно', close: 'Закрыть' },
    en: { btn: 'Install app', ios: 'Install on ', s1: 'Tap “Share”', s1b: 'at the bottom of Safari', s1c: 'in the address bar', s2: 'Choose “Add to Home Screen”', s2b: 'scroll down the list if you don’t see it', s3: 'Tap “Add”', s3b: 'the icon appears on your screen like an app', s0: 'Open this page in Safari', s0b: 'in the ⋯ menu choose “Open in Safari”', ok: 'Got it', close: 'Close' },
    he: { btn: 'התקנת האפליקציה', ios: 'התקנה ב-', s1: 'הקישו על "שיתוף"', s1b: 'בתחתית Safari', s1c: 'בשורת הכתובת', s2: 'בחרו "הוספה למסך הבית"', s2b: 'אם לא רואים, גללו את הרשימה למטה', s3: 'הקישו על "הוספה"', s3b: 'הסמל יופיע במסך כמו אפליקציה', s0: 'פתחו את הדף ב-Safari', s0b: 'בתפריט ⋯ בחרו "פתיחה ב-Safari"', ok: 'הבנתי', close: 'סגירה' },
    ar: { btn: 'تثبيت التطبيق', ios: 'التثبيت على ', s1: 'اضغط على «مشاركة»', s1b: 'أسفل شاشة Safari', s1c: 'في شريط العنوان', s2: 'اختر «إضافة إلى الشاشة الرئيسية»', s2b: 'إذا لم تظهر، مرّر القائمة للأسفل', s3: 'اضغط «إضافة»', s3b: 'ستظهر الأيقونة على الشاشة مثل التطبيق', s0: 'افتح هذه الصفحة في Safari', s0b: 'من القائمة ⋯ اختر «فتح في Safari»', ok: 'حسناً', close: 'إغلاق' }
  };
  function lang() {
    var l = (document.documentElement.lang || navigator.language || 'ru').slice(0, 2).toLowerCase();
    return T[l] ? l : (l === 'iw' ? 'he' : 'ru');
  }

  // Светлая страница или тёмная (игры, чат, кино) — под неё цвет тени
  function isDark() {
    function rgb(c) { var m = (c || '').match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/); return m && (m[4] === undefined || +m[4] > 0.1) ? [+m[1], +m[2], +m[3]] : null; }
    var c = rgb(getComputedStyle(document.body).backgroundColor) || rgb(getComputedStyle(document.documentElement).backgroundColor);
    if (!c) { var tc = document.querySelector('meta[name="theme-color"]'); var h = tc && tc.content.match(/^#([0-9a-f]{6})$/i); if (h) { var n = parseInt(h[1], 16); c = [n >> 16, n >> 8 & 255, n & 255]; } }
    if (!c) return false;
    return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) < 110;
  }

  var ICON_DL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>';
  var ICON_SHARE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" x2="12" y1="2" y2="15"/></svg>';
  var ICON_PLUS = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="4"/><path d="M8 12h8"/><path d="M12 8v8"/></svg>';
  var ICON_CHECK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  var ICON_SAFARI = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>';

  var FONT_HEAD = "'Dela Gothic One','Rubik',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
  var FONT_BODY = "'Golos Text','Manrope','Rubik',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";

  var css = '' +
    '.vart-inst{position:fixed!important;z-index:2147483645!important;bottom:calc(var(--vi-up,0px) + 14px + env(safe-area-inset-bottom,0px));right:12px;display:flex;align-items:stretch;' +
      'max-width:calc(100vw - 24px);border:2px solid #141414;border-radius:14px;background:#ffd23f;color:#141414;box-shadow:4px 4px 0 var(--vi-sh,#141414);' +
      'font:13px/1.1 ' + FONT_HEAD + ';animation:vart-inst-in .35s ease-out both}' +
    '.vart-inst button{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;-webkit-tap-highlight-color:transparent}' +
    '.vart-inst .vart-inst__go{gap:8px;padding:11px 6px 11px 12px;letter-spacing:.02em}' +
    '.vart-inst[dir=rtl] .vart-inst__go{padding:11px 12px 11px 6px}' +
    '.vart-inst__go span{text-transform:uppercase}' +
    '.vart-inst[lang=he] .vart-inst__go span,.vart-inst[lang=ar] .vart-inst__go span{font-family:Rubik,system-ui,sans-serif;font-weight:900;font-size:14px}' +
    '.vart-inst .vart-inst__x{padding:0 12px;font:700 16px/1 system-ui,sans-serif;opacity:.7;border-inline-start:2px solid rgba(20,20,20,.18)}' +
    '.vart-inst button:focus-visible{outline:3px solid #2f4bff;outline-offset:-3px;border-radius:12px}' +
    '.vart-inst:active{transform:translate(2px,2px);box-shadow:2px 2px 0 var(--vi-sh,#141414)}' +
    '@keyframes vart-inst-in{from{transform:translateY(14px)}to{transform:none}}' +
    '.vart-sheet{position:fixed!important;inset:0;z-index:2147483647!important;display:flex;align-items:flex-end;justify-content:center;background:rgba(10,10,14,.62);padding:12px;' +
      'padding-bottom:calc(12px + env(safe-area-inset-bottom,0px));font:15px/1.35 ' + FONT_BODY + '}' +
    '.vart-sheet__box{width:100%;max-width:420px;background:#fffaf0;color:#141414;border:2.5px solid #141414;border-radius:18px;box-shadow:5px 5px 0 #141414;padding:18px 18px 16px;' +
      'animation:vart-inst-in .3s ease-out both}' +
    '.vart-sheet__top{display:flex;align-items:center;gap:10px;margin:0 0 14px}' +
    '.vart-sheet__dots{display:flex;gap:4px}.vart-sheet__dots i{width:10px;height:10px;border-radius:50%;background:#ff4b2b;display:block}.vart-sheet__dots i+i{background:#2f4bff}' +
    '.vart-sheet h2{all:unset;flex:1;font:20px/1.1 ' + FONT_HEAD + ';text-transform:uppercase}' +
    '.vart-sheet[lang=he] h2,.vart-sheet[lang=ar] h2{font-family:Rubik,system-ui,sans-serif;font-weight:900}' +
    '.vart-sheet ol{list-style:none;margin:0;padding:0;display:grid;gap:10px}' +
    '.vart-sheet li{display:flex;gap:12px;align-items:center;background:#fff;border:2px solid #141414;border-radius:14px;padding:10px 12px}' +
    '.vart-sheet li b{display:block;font-weight:700}.vart-sheet li small{display:block;font-size:13px;opacity:.7;margin-top:2px}' +
    '.vart-sheet__ic{flex:none;width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#141414;color:#fff}' +
    '.vart-sheet__ic--blue{background:#2f4bff}.vart-sheet__ic--red{background:#ff4b2b}' +
    '.vart-sheet__ok{all:unset;box-sizing:border-box;cursor:pointer;display:block;width:100%;text-align:center;margin-top:14px;padding:13px;border:2px solid #141414;border-radius:14px;' +
      'background:#2f4bff;color:#fff;box-shadow:4px 4px 0 #141414;font:15px/1 ' + FONT_HEAD + ';text-transform:uppercase}' +
    '.vart-sheet[lang=he] .vart-sheet__ok,.vart-sheet[lang=ar] .vart-sheet__ok{font-family:Rubik,system-ui,sans-serif;font-weight:900}' +
    '.vart-sheet__ok:active{transform:translate(2px,2px);box-shadow:2px 2px 0 #141414}' +
    '.vart-sheet__x{all:unset;cursor:pointer;width:34px;height:34px;display:flex;align-items:center;justify-content:center;border-radius:10px;font:700 18px/1 system-ui,sans-serif}' +
    '.vart-sheet__arrow{display:block;text-align:center;font:22px/1 system-ui;margin-top:10px;animation:vart-bob 1.2s ease-in-out infinite;color:#fff;text-shadow:0 1px 3px #000}' +
    '@keyframes vart-sh-fade{from{opacity:0}to{opacity:1}}' +
    '@keyframes vart-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(5px)}}' +
    '@media (prefers-reduced-motion:reduce){.vart-inst,.vart-sheet,.vart-sheet__box,.vart-sheet__arrow{animation:none}}';

  var deferred = null, pill = null, styled = false, dismissed = false;

  function addStyle() {
    if (styled) return; styled = true;
    var s = document.createElement('style'); s.id = 'vart-install-css'; s.textContent = css;
    document.head.appendChild(s);
  }
  function dirAttrs(el) { var l = lang(); el.setAttribute('lang', l); el.dir = l === 'he' || l === 'ar' ? 'rtl' : 'ltr'; }

  function renderPill() {
    if (!pill) return;
    var x = T[lang()];
    dirAttrs(pill);
    pill.innerHTML = '';
    var go = document.createElement('button'); go.type = 'button'; go.className = 'vart-inst__go';
    go.innerHTML = ICON_DL + '<span></span>'; go.lastChild.textContent = x.btn;
    go.onclick = onInstall;
    var c = document.createElement('button'); c.type = 'button'; c.className = 'vart-inst__x'; c.textContent = '✕';
    c.setAttribute('aria-label', x.close);
    c.onclick = function () { dismissed = true; hideFor(14); removePill(); };
    pill.appendChild(go); pill.appendChild(c);
    place();
  }
  function showPill() {
    if (pill || dismissed || !document.body) return;
    if (installed() && !test) return;
    addStyle();
    pill = document.createElement('div'); pill.className = 'vart-inst';
    pill.style.setProperty('--vi-sh', isDark() ? '#ff4b2b' : '#141414');
    renderPill();
    document.body.appendChild(pill);
    place(); setTimeout(place, 1500); window.addEventListener('resize', place);
    if (window.MutationObserver) new MutationObserver(function () { place(); }).observe(document.body, { childList: true });
    if (window.MutationObserver) new MutationObserver(renderPill).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
  // Не налезать на плавающие кнопки внизу: значок подписки «Бесплатно ещё N дн.» (слева)
  // и круглую кнопку WhatsApp на главной (справа). Поднимаемся над ними.
  function place() {
    if (!pill) return;
    pill.style.setProperty('--vi-up', '0px');
    var pr = pill.getBoundingClientRect(), vh = window.innerHeight, up = 0;
    var list = document.querySelectorAll('.vpg-p, a[href*="wa.me/"]');
    for (var i = 0; i < list.length; i++) {
      var g = list[i];
      if (!g.getClientRects().length || getComputedStyle(g).position !== 'fixed') continue;
      var gr = g.getBoundingClientRect();
      if (gr.bottom < vh - 160 || gr.top > vh) continue;          // не внизу экрана
      if (gr.right + 8 <= pr.left || gr.left - 8 >= pr.right) continue; // не пересекаемся
      up = Math.max(up, Math.round(vh - gr.top) - 4);
    }
    pill.style.setProperty('--vi-up', Math.min(up, 160) + 'px');
  }
  function removePill() { if (pill) { pill.remove(); pill = null; } }

  function onInstall() {
    if (isIOS) return showSheet();
    if (!deferred) { removePill(); return; }
    var ev = deferred; deferred = null;
    dismissed = true; removePill();
    ev.prompt();
    if (ev.userChoice) ev.userChoice.then(function (r) { if (!r || r.outcome !== 'accepted') hideFor(3); }).catch(function () {});
  }

  function showSheet() {
    addStyle();
    var l = lang(), x = T[l];
    var dev = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad' : 'iPhone';
    var otherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
    var inApp = !test && !otherBrowser && !/Safari\//.test(ua);
    var steps = [];
    if (inApp) steps.push([ICON_SAFARI, 'red', x.s0, x.s0b]);
    steps.push([ICON_SHARE, 'blue', x.s1, otherBrowser || dev === 'iPad' ? x.s1c : x.s1b]);
    steps.push([ICON_PLUS, '', x.s2, x.s2b]);
    steps.push([ICON_CHECK, 'red', x.s3, x.s3b]);

    var wrap = document.createElement('div'); wrap.className = 'vart-sheet'; dirAttrs(wrap);
    wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true');
    var box = document.createElement('div'); box.className = 'vart-sheet__box';
    var top = document.createElement('div'); top.className = 'vart-sheet__top';
    top.innerHTML = '<span class="vart-sheet__dots"><i></i><i></i></span><h2></h2><button type="button" class="vart-sheet__x">✕</button>';
    top.querySelector('h2').textContent = x.ios + dev;
    top.querySelector('button').setAttribute('aria-label', x.close);
    var ol = document.createElement('ol');
    steps.forEach(function (s) {
      var li = document.createElement('li');
      li.innerHTML = '<span class="vart-sheet__ic' + (s[1] ? ' vart-sheet__ic--' + s[1] : '') + '">' + s[0] + '</span><span><b></b><small></small></span>';
      li.querySelector('b').textContent = s[2]; li.querySelector('small').textContent = s[3];
      ol.appendChild(li);
    });
    var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'vart-sheet__ok'; ok.textContent = x.ok;
    box.appendChild(top); box.appendChild(ol); box.appendChild(ok);
    wrap.appendChild(box);
    if (dev === 'iPhone' && !otherBrowser && !inApp) { var ar = document.createElement('span'); ar.className = 'vart-sheet__arrow'; ar.textContent = '▼'; ar.setAttribute('aria-hidden', 'true'); wrap.appendChild(ar); wrap.style.flexDirection = 'column'; wrap.style.alignItems = 'center'; wrap.style.justifyContent = 'flex-end'; }
    if (pill) pill.style.visibility = 'hidden';
    function close() { wrap.remove(); document.removeEventListener('keydown', esc); if (pill) pill.style.visibility = ''; }
    function esc(e) { if (e.key === 'Escape') close(); }
    top.querySelector('button').onclick = close; ok.onclick = close;
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    document.addEventListener('keydown', esc);
    document.body.appendChild(wrap);
    ok.focus();
  }

  function later(fn) {
    var go = function () { setTimeout(fn, test ? 300 : 3500); };
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
  }

  // Android / компьютер: ждём, когда браузер сам готов ставить
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    later(showPill);
  });
  window.addEventListener('appinstalled', function () { deferred = null; removePill(); hideFor(3650); });
  if (window.matchMedia) {
    try { matchMedia('(display-mode: standalone)').addEventListener('change', function (e) { if (e.matches) removePill(); }); } catch (e) {}
  }
  // iPhone / iPad: своей кнопки у Safari нет — показываем нашу с подсказкой
  if (isIOS || test) later(showPill);

  window.__vartInstall = { show: showPill, sheet: showSheet, ready: function () { return !!deferred; } };
})();
