// Настройки VArt Page. Общие значения (цены, ссылки оплаты, запуск) берутся из ../vp-config.js — единого файла для всего сайта.
(function () {
  var S = window.VPSITE || {};
  window.CFG = {
    BRAND: 'VArt Page',
    LAUNCHED: !!S.ENABLED,          // единый выключатель запуска: ENABLED в ../vp-config.js
    SUPABASE_URL: S.SUPABASE_URL || 'https://pybuiidfxnszfezxttyo.supabase.co',
    SUPABASE_ANON_KEY: S.SUPABASE_ANON_KEY || 'sb_publishable_D34uHN--1edXVjcfWv4tyw_IjQHzCyw', // только публичный ключ. service_role сюда НЕЛЬЗЯ
    PRICE_MONTH: S.PRICE_MONTH != null ? S.PRICE_MONTH : 1, // 0 = только годовой план
    PRICE_YEAR: S.PRICE_YEAR || 12,
    TRIAL_DAYS: S.TRIAL_DAYS || 7,   // должен совпадать с базой (supabase.sql)
    KOFI_MONTH_URL: S.KOFI_MONTH_URL || '',
    KOFI_YEAR_URL: S.KOFI_YEAR_URL || '',
    SUPPORT_EMAIL: S.SUPPORT_EMAIL || ''
  };
})();
