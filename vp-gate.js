/* VArt Tools — общий вход и проверка подписки для проектов сайта.
   Подключение: <script src="/vp-config.js"></script><script src="/vp-gate.js" defer></script>
   Работает только при VPSITE.ENABLED = true (vp-config.js).
   Логика: гость пользуется неделю без входа; потом нужен вход и активная подписка (пробный период или оплата).
   Это «мягкий замок»: код страницы открыт в браузере, поэтому защита от опытного пользователя не полная.
   Проверку доступа решает сервер (функция vp_access в базе), а не страница. */
(function () {
  'use strict';
  var S = window.VPSITE;
  if (!S || !S.ENABLED) return;

  var LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
  var LIB_SRI = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
  var K_FIRST = 'vp_first_visit', K_OK = 'vp_access_ok';
  var DAY = 864e5, GUEST_MS = (S.GUEST_DAYS || 7) * DAY;
  var REF = (S.SUPABASE_URL.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/) || [])[1] || '';
  var SESSION_KEY = 'sb-' + REF + '-auth-token';

  /* ---------- тексты ---------- */
  var T = {
    ru: {
      authTitle: 'Вход и регистрация', blockedTitle: 'Бесплатная неделя закончилась',
      authSub: function (p) { return 'Один аккаунт открывает все инструменты VArt Tools. После регистрации — ' + p.trial + ' дней пробного периода, затем ' + (p.m ? '$' + p.m + ' в месяц или ' : '') + '$' + p.y + ' в год.'; },
      blockedSub: 'Войдите или зарегистрируйтесь, чтобы продолжить пользоваться инструментами.',
      email: 'Электронная почта', pass: 'Пароль (минимум 8 символов)', login: 'Войти', signup: 'Зарегистрироваться', forgot: 'Забыли пароль?',
      agree: 'Я принимаю условия и политику конфиденциальности', terms: 'Условия', privacy: 'Конфиденциальность',
      checkMail: 'Мы отправили письмо. Подтвердите адрес по ссылке в письме, затем войдите.',
      resetSent: 'Если такой адрес зарегистрирован, мы отправили письмо для смены пароля.',
      newPass: 'Новый пароль (минимум 8 символов)', savePass: 'Сохранить пароль', passSaved: 'Пароль изменён.',
      fillAll: 'Введите почту и пароль (минимум 8 символов).', needAgree: 'Нужно принять условия.',
      fail: 'Не получилось. Проверьте данные и попробуйте ещё раз.', netFail: 'Нет связи с сервером. Попробуйте ещё раз.',
      payTitle: 'Нужна подписка', paySub: 'Пробный период закончился. Подписка открывает все инструменты сайта.',
      payNote: 'Платите с тем же адресом почты, с которым зарегистрировались. Доступ откроется автоматически в течение нескольких минут.',
      month: 'в месяц', year: 'в год', paySoon: 'Оплата скоро откроется', paid: 'Я оплатил — обновить', logout: 'Выйти', close: 'Закрыть',
      checking: 'Проверяем доступ…', cancelNote: 'Месячную подписку можно отменить в Ko-fi в любой момент.',
      signedAs: 'Вы вошли как', guestPill: function (n) { return 'Бесплатно ещё ' + n + ' дн.'; },
      subTill: 'Подписка до', trialTill: 'Пробный период до', active: 'Доступ открыт', retry: 'Повторить'
    },
    he: {
      authTitle: 'כניסה והרשמה', blockedTitle: 'שבוע השימוש החינמי הסתיים',
      authSub: function (p) { return 'חשבון אחד פותח את כל הכלים של VArt Tools. אחרי ההרשמה — ' + p.trial + ' ימי ניסיון, ואז ' + (p.m ? '$' + p.m + ' לחודש או ' : '') + '$' + p.y + ' לשנה.'; },
      blockedSub: 'היכנסו או הירשמו כדי להמשיך להשתמש בכלים.',
      email: 'אימייל', pass: 'סיסמה (לפחות 8 תווים)', login: 'כניסה', signup: 'הרשמה', forgot: 'שכחתי סיסמה',
      agree: 'אני מאשר/ת את תנאי השימוש ומדיניות הפרטיות', terms: 'תנאי שימוש', privacy: 'פרטיות',
      checkMail: 'שלחנו מייל. אשרו את הכתובת בקישור ואז היכנסו.',
      resetSent: 'אם הכתובת רשומה, שלחנו מייל לאיפוס סיסמה.',
      newPass: 'סיסמה חדשה (לפחות 8 תווים)', savePass: 'שמירת סיסמה', passSaved: 'הסיסמה עודכנה.',
      fillAll: 'הזינו אימייל וסיסמה (לפחות 8 תווים).', needAgree: 'יש לאשר את התנאים.',
      fail: 'לא הצלחנו. בדקו את הפרטים ונסו שוב.', netFail: 'אין חיבור לשרת. נסו שוב.',
      payTitle: 'נדרש מנוי', paySub: 'תקופת הניסיון הסתיימה. המנוי פותח את כל הכלים באתר.',
      payNote: 'שלמו עם אותה כתובת אימייל שבה נרשמתם. הגישה תיפתח אוטומטית תוך כמה דקות.',
      month: 'לחודש', year: 'לשנה', paySoon: 'התשלום ייפתח בקרוב', paid: 'שילמתי — רענון', logout: 'יציאה', close: 'סגירה',
      checking: 'בודקים גישה…', cancelNote: 'ניתן לבטל מנוי חודשי ב-Ko-fi בכל עת.',
      signedAs: 'מחוברים כ-', guestPill: function (n) { return 'חינם עוד ' + n + ' ימים'; },
      subTill: 'מנוי עד', trialTill: 'תקופת ניסיון עד', active: 'הגישה פתוחה', retry: 'ניסיון חוזר'
    },
    en: {
      authTitle: 'Sign in or register', blockedTitle: 'Your free week has ended',
      authSub: function (p) { return 'One account opens all VArt Tools. After registration you get a ' + p.trial + '-day trial, then ' + (p.m ? '$' + p.m + ' per month or ' : '') + '$' + p.y + ' per year.'; },
      blockedSub: 'Sign in or register to keep using the tools.',
      email: 'Email', pass: 'Password (at least 8 characters)', login: 'Sign in', signup: 'Register', forgot: 'Forgot password?',
      agree: 'I accept the terms and the privacy policy', terms: 'Terms', privacy: 'Privacy',
      checkMail: 'We sent you an email. Confirm your address with the link, then sign in.',
      resetSent: 'If this address is registered, we sent a password reset email.',
      newPass: 'New password (at least 8 characters)', savePass: 'Save password', passSaved: 'Password updated.',
      fillAll: 'Enter your email and a password (at least 8 characters).', needAgree: 'You need to accept the terms.',
      fail: 'That did not work. Check your details and try again.', netFail: 'Cannot reach the server. Please try again.',
      payTitle: 'Subscription needed', paySub: 'Your trial has ended. A subscription opens all tools on the site.',
      payNote: 'Pay with the same email you registered with. Access opens automatically within a few minutes.',
      month: 'per month', year: 'per year', paySoon: 'Payment opens soon', paid: 'I paid — refresh', logout: 'Sign out', close: 'Close',
      checking: 'Checking access…', cancelNote: 'You can cancel the monthly plan in Ko-fi at any time.',
      signedAs: 'Signed in as', guestPill: function (n) { return 'Free for ' + n + ' more day' + (n === 1 ? '' : 's'); },
      subTill: 'Subscription until', trialTill: 'Trial until', active: 'Access open', retry: 'Retry'
    }
  };
  function lang() {
    var l = String(document.documentElement.lang || navigator.language || 'en').slice(0, 2).toLowerCase();
    if (l === 'iw') l = 'he';
    return T[l] ? l : 'en';
  }
  function t(k) { return T[lang()][k]; }
  var LOCALE = { ru: 'ru-RU', he: 'he-IL', en: 'en-GB' };
  function fmt(iso) { try { return new Date(iso).toLocaleDateString(LOCALE[lang()]); } catch (e) { return ''; } }

  /* ---------- хранилище (безопасно, если запрещено) ---------- */
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }

  /* ---------- безопасный DOM ---------- */
  function h(tag, attrs) {
    var e = document.createElement(tag), a = attrs || {};
    Object.keys(a).forEach(function (k) {
      if (k === 'class') e.className = a[k];
      else if (k.indexOf('on') === 0) e[k] = a[k];
      else e.setAttribute(k, a[k]);
    });
    for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c != null) e.append(c); }
    return e;
  }
  function put(parent) { for (var i = 1; i < arguments.length; i++) { if (arguments[i] != null) parent.append(arguments[i]); } }
  var CSS = '.vpg-b{position:fixed!important;inset:0;z-index:2147483600!important;background:rgba(8,8,16,.92);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
    '.vpg-c{background:#15151f;color:#eef;border:1px solid #2c2c44;border-radius:16px;width:min(100%,430px);max-height:92vh;overflow:auto;padding:22px;box-shadow:0 12px 40px rgba(0,0,0,.5)}' +
    '.vpg-c h2{margin:0 0 8px;font-size:1.25rem}.vpg-c p{margin:0 0 12px;line-height:1.5;color:#b9b9d0;font-size:.95rem}' +
    '.vpg-c label{display:block;margin:10px 0 4px;font-size:.85rem;color:#b9b9d0}' +
    '.vpg-c input[type=email],.vpg-c input[type=password]{width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid #3a3a58;background:#0d0d18;color:#fff;font-size:16px}' +
    '.vpg-r{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}.vpg-r>*{flex:1 1 140px}' +
    '.vpg-btn{display:block;text-align:center;text-decoration:none;cursor:pointer;border:0;border-radius:10px;padding:12px 14px;font-size:1rem;font-weight:600;background:#6C63FF;color:#fff}' +
    '.vpg-btn.g{background:#26263a;color:#dde}.vpg-btn[disabled],.vpg-btn.off{opacity:.55;cursor:default;pointer-events:none}' +
    '.vpg-l{background:none;border:0;color:#9aa0ff;cursor:pointer;padding:6px 0;font-size:.9rem;text-decoration:underline}' +
    '.vpg-ck{display:flex;gap:8px;align-items:flex-start;margin-top:12px;font-size:.85rem;color:#b9b9d0}.vpg-ck input{margin-top:3px}.vpg-ck a{color:#9aa0ff}' +
    '.vpg-m{margin-top:10px;font-size:.9rem;min-height:1.2em}.vpg-m.e{color:#ff8a8a}.vpg-m.o{color:#7be3a0}' +
    '.vpg-p{position:fixed!important;left:12px;bottom:12px;z-index:2147483000!important;background:#15151f;color:#dde;border:1px solid #3a3a58;border-radius:999px;padding:8px 14px;font:600 13px system-ui,sans-serif;cursor:pointer;opacity:.92}' +
    '.vpg-pr{display:flex;justify-content:space-between;align-items:center;gap:10px;background:#0d0d18;border:1px solid #2c2c44;border-radius:12px;padding:12px;margin-top:10px}.vpg-pr b{font-size:1.2rem}';
  var styleDone = false;
  function addStyle() { if (styleDone) return; styleDone = true; var s = h('style'); s.textContent = CSS; document.head.append(s); }

  /* ---------- Supabase ---------- */
  var sb = null, libPromise = null, modal = null, pill = null, busy = false;
  var SOFT = !!window.VPGATE_SOFT; // на главной странице окно не блокирует, а только показывает кнопку входа
  function loadLib() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve();
    if (libPromise) return libPromise;
    libPromise = new Promise(function (ok, bad) {
      var s = h('script', { src: LIB, integrity: LIB_SRI, crossorigin: 'anonymous' });
      s.onload = ok; s.onerror = function () { libPromise = null; bad(new Error('lib')); };
      document.head.append(s);
    });
    return libPromise;
  }
  function client() {
    if (sb) return Promise.resolve(sb);
    return loadLib().then(function () {
      sb = window.supabase.createClient(S.SUPABASE_URL, S.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      sb.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') show('recover', true); });
      return sb;
    });
  }

  /* ---------- окно ---------- */
  function close() { if (modal) { modal.remove(); modal = null; document.documentElement.style.overflow = ''; } }
  function show(mode, blocking, extra) {
    addStyle(); close();
    var c = h('div', { class: 'vpg-c', role: 'dialog', 'aria-modal': 'true' });
    var b = h('div', { class: 'vpg-b', dir: lang() === 'he' ? 'rtl' : 'ltr', lang: lang() }, c);
    var msg = h('div', { class: 'vpg-m', role: 'status', 'aria-live': 'polite' });
    function say(text, cls) { msg.textContent = text || ''; msg.className = 'vpg-m' + (cls ? ' ' + cls : ''); }
    var P = { trial: S.TRIAL_DAYS || 7, m: S.PRICE_MONTH, y: S.PRICE_YEAR };

    function closeBtn() { return blocking ? null : h('div', { class: 'vpg-r' }, h('button', { class: 'vpg-btn g', type: 'button', onclick: close }, t('close'))); }
    function logoutBtn() { return h('button', { class: 'vpg-btn g', type: 'button', onclick: function () { logout(); } }, t('logout')); }

    if (mode === 'auth') {
      var em = h('input', { type: 'email', id: 'vpg-em', autocomplete: 'email', required: 'required' });
      var pw = h('input', { type: 'password', id: 'vpg-pw', autocomplete: 'current-password', minlength: '8', required: 'required' });
      var ag = h('input', { type: 'checkbox', id: 'vpg-ag' });
      function run(kind) {
        if (busy) return;
        var e = em.value.trim(), p = pw.value;
        if (!e || !/^\S+@\S+\.\S+$/.test(e) || p.length < 8) return say(t('fillAll'), 'e');
        if (kind === 'signup' && !ag.checked) return say(t('needAgree'), 'e');
        busy = true; say(t('checking'));
        client().then(function (c2) {
          if (kind === 'login') return c2.auth.signInWithPassword({ email: e, password: p }).then(function (r) { if (r.error) throw r.error; return 'in'; });
          return c2.auth.signUp({ email: e, password: p, options: { emailRedirectTo: location.origin + location.pathname } }).then(function (r) { if (r.error) throw r.error; return r.data.session ? 'in' : 'mail'; });
        }).then(function (r) { busy = false; if (r === 'in') { close(); evaluate(true); } else say(t('checkMail'), 'o'); })
          .catch(function (err) { busy = false; say(/fetch|network|lib/i.test(String(err && err.message)) ? t('netFail') : t('fail'), 'e'); });
      }
      function forgot() {
        var e = em.value.trim();
        if (!/^\S+@\S+\.\S+$/.test(e)) return say(t('fillAll'), 'e');
        if (busy) return; busy = true;
        client().then(function (c2) { return c2.auth.resetPasswordForEmail(e, { redirectTo: location.origin + location.pathname }); })
          .then(function () { busy = false; say(t('resetSent'), 'o'); }).catch(function () { busy = false; say(t('netFail'), 'e'); });
      }
      put(c, h('h2', null, blocking ? t('blockedTitle') : t('authTitle')), blocking ? h('p', null, t('blockedSub')) : null,
        h('p', null, t('authSub')(P)),
        h('label', { for: 'vpg-em' }, t('email')), em, h('label', { for: 'vpg-pw' }, t('pass')), pw,
        h('div', { class: 'vpg-ck' }, ag, h('label', { for: 'vpg-ag', style: 'margin:0' }, t('agree') + ' (', h('a', { href: '/terms.html', target: '_blank', rel: 'noopener' }, t('terms')), ' · ', h('a', { href: '/privacy.html', target: '_blank', rel: 'noopener' }, t('privacy')), ')')),
        h('div', { class: 'vpg-r' }, h('button', { class: 'vpg-btn', type: 'button', onclick: function () { run('login'); } }, t('login')), h('button', { class: 'vpg-btn g', type: 'button', onclick: function () { run('signup'); } }, t('signup'))),
        h('button', { class: 'vpg-l', type: 'button', onclick: forgot }, t('forgot')), msg, closeBtn());
    } else if (mode === 'recover') {
      var np = h('input', { type: 'password', id: 'vpg-np', autocomplete: 'new-password', minlength: '8' });
      put(c, h('h2', null, t('newPass')), h('label', { for: 'vpg-np' }, t('newPass')), np,
        h('div', { class: 'vpg-r' }, h('button', { class: 'vpg-btn', type: 'button', onclick: function () {
          if (np.value.length < 8) return say(t('fillAll'), 'e');
          client().then(function (c2) { return c2.auth.updateUser({ password: np.value }); })
            .then(function (r) { if (r.error) throw r.error; say(t('passSaved'), 'o'); setTimeout(function () { close(); evaluate(true); }, 900); })
            .catch(function () { say(t('fail'), 'e'); });
        } }, t('savePass'))), msg);
    } else if (mode === 'pay') {
      function plan(label, price, per, url) {
        var a = url ? h('a', { class: 'vpg-btn', href: url, target: '_blank', rel: 'noopener' }, '$' + price) : h('span', { class: 'vpg-btn off' }, t('paySoon'));
        return h('div', { class: 'vpg-pr' }, h('div', null, h('b', null, label), h('div', { style: 'font-size:.8rem;color:#b9b9d0' }, per)), a);
      }
      put(c, h('h2', null, t('payTitle')), h('p', null, t('paySub')),
        S.PRICE_MONTH ? plan('$' + S.PRICE_MONTH, S.PRICE_MONTH, t('month'), S.KOFI_MONTH_URL) : null, plan('$' + S.PRICE_YEAR + ' ⭐', S.PRICE_YEAR, t('year'), S.KOFI_YEAR_URL),
        h('p', { style: 'margin-top:12px' }, t('payNote')), S.PRICE_MONTH ? h('p', null, t('cancelNote')) : null,
        h('div', { class: 'vpg-r' }, h('button', { class: 'vpg-btn', type: 'button', onclick: function () { say(t('checking')); evaluate(true); } }, t('paid')), logoutBtn()), msg);
    } else if (mode === 'status') {
      put(c, h('h2', null, (extra && extra.title) || t('active')), h('p', null, (extra && extra.email) ? t('signedAs') + ' ' + extra.email : ''),
        h('div', { class: 'vpg-r' }, logoutBtn()), closeBtn());
    } else if (mode === 'error') {
      put(c, h('h2', null, t('netFail')), h('div', { class: 'vpg-r' }, h('button', { class: 'vpg-btn', type: 'button', onclick: function () { evaluate(true); } }, t('retry'))));
    }
    document.body.append(b); modal = b;
    if (blocking) document.documentElement.style.overflow = 'hidden';
    else b.addEventListener('click', function (ev) { if (ev.target === b) close(); });
    document.addEventListener('keydown', function esc(ev) { if (ev.key === 'Escape' && !blocking) { close(); document.removeEventListener('keydown', esc); } });
    var f = c.querySelector('input,button'); if (f) f.focus();
  }

  function setPill(text, onclick) {
    addStyle();
    if (!pill) { pill = h('button', { class: 'vpg-p', type: 'button' }); document.body.append(pill); }
    pill.textContent = text; pill.onclick = onclick;
  }
  function logout() {
    client().then(function (c2) { return c2.auth.signOut(); }).catch(function () { }).then(function () { try { localStorage.removeItem(K_OK); } catch (e) { } close(); location.reload(); });
  }

  /* ---------- главная проверка ---------- */
  function block(mode) {
    if (!SOFT) return show(mode, true);
    var label = mode === 'pay' ? t('payTitle') : mode === 'error' ? t('netFail') : t('login');
    setPill(label, function () { show(mode, false); });
  }
  function hasSessionHint() { try { return !!localStorage.getItem(SESSION_KEY); } catch (e) { return false; } }
  function authInUrl() { return /[#&?](access_token|type=recovery|code=|error_code)/.test(location.hash + location.search); }
  function guestLeft() {
    var f = +get(K_FIRST);
    if (!f) { f = Date.now(); set(K_FIRST, String(f)); }
    return f + GUEST_MS - Date.now();
  }
  function cachedOk() { try { var o = JSON.parse(get(K_OK) || 'null'); return o && Date.now() - o.t < 3 * DAY ? o : null; } catch (e) { return null; } }

  function evaluate(force) {
    var left = guestLeft(), days = Math.max(1, Math.ceil(left / DAY));
    var needLib = hasSessionHint() || authInUrl() || (left <= 0) || force;
    if (!needLib) { setPill(t('guestPill')(days), function () { show('auth', false); }); return; }
    client().then(function (c2) { return c2.auth.getSession(); }).then(function (r) {
      var ses = r.data && r.data.session;
      if (!ses) {
        if (left > 0) { setPill(t('guestPill')(days), function () { show('auth', false); }); close(); return; }
        block('auth'); return;
      }
      return sb.rpc('vp_access').then(function (res) {
        if (res.error) throw res.error;
        var a = res.data || {};
        if (a.active) {
          set(K_OK, JSON.stringify({ t: Date.now() }));
          close();
          var title = a.paid ? t('subTill') + ' ' + fmt(a.paid_until) : t('trialTill') + ' ' + fmt(a.trial_ends_at);
          setPill('✓ ' + title, function () { show('status', false, { title: title, email: ses.user && ses.user.email }); });
        } else if (left > 0) {
          close(); setPill(t('guestPill')(days), function () { show('pay', false); });
        } else block('pay');
      });
    }).catch(function () {
      if (cachedOk() || left > 0) { setPill('✓', function () { evaluate(true); }); return; }
      block('error');
    });
  }

  function init() { try { evaluate(false); } catch (e) { /* замок не должен ломать страницу */ } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
