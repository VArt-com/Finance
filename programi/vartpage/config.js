// Единственный файл настроек. Пока SUPABASE_URL пустой — сайт работает в ДЕМО-режиме.
window.CFG = {
  BRAND: 'VArt Page',
  LAUNCHED: false,                // true = открыть регистрацию для всех
  SUPABASE_URL: 'https://pybuiidfxnszfezxttyo.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_D34uHN--1edXVjcfWv4tyw_IjQHzCyw',          // только anon/publishable ключ. service_role сюда НЕЛЬЗЯ
  PRICE_MONTH: 1,                 // $ в месяц (цены менять здесь И в переменных Worker)
  PRICE_YEAR: 10,                 // $ в год
  TRIAL_DAYS: 30,                 // менять также в supabase.sql
  KOFI_MONTH_URL: '',   // пусто = кнопка выключена до настройки Ko-fi
  KOFI_YEAR_URL: '',  // ссылка на годовой товар в Ko-fi Shop
  SUPPORT_EMAIL: ''
};
