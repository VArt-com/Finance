// VArt Tools — единые настройки подписки для ВСЕГО сайта (замок, VArt Page, цены, ссылки оплаты).
// ENABLED: false — замок и регистрация выключены, сайт работает как раньше.
// ENABLED: true  — запуск: включаются вход, неделя гостевого доступа, проверка подписки и регистрация в VArt Page.
// Сюда можно класть только публичный (publishable/anon) ключ. service_role сюда НЕЛЬЗЯ.
window.VPSITE = {
  ENABLED: false,
  GUEST_DAYS: 7,      // сколько дней гость пользуется инструментами без входа
  TRIAL_DAYS: 7,      // пробный период после регистрации (должен совпадать с базой: supabase.sql)
  SUPABASE_URL: 'https://pybuiidfxnszfezxttyo.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_D34uHN--1edXVjcfWv4tyw_IjQHzCyw',
  PRICE_MONTH: 1,     // $ в месяц (уровень «VArt Page» в Ko-fi); 0 = месячного плана нет. С 30.12.2026 два плана: $1 в месяц или $12 в год
  PRICE_YEAR: 12,     // $ в год (такая же цена должна стоять у годового товара в Ko-fi)
  KOFI_MONTH_URL: 'https://ko-fi.com/varthur', // ссылка на уровень подписки «VArt Page» в Ko-fi; пусто = кнопка выключена
  KOFI_YEAR_URL: 'https://ko-fi.com/s/059dba8b70',  // ссылка на годовой товар в Ko-fi Shop; пусто = кнопка выключена
  SUPPORT_EMAIL: ''
};
