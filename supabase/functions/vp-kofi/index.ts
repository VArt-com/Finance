// Supabase Edge Function vp-kofi: webhook Ko-fi → продление подписки.
// Деплой с verify_jwt=false: запрос проверяется по токену Ko-fi.
// Secrets: VP_KOFI_TOKEN, VP_YEAR_ITEM_CODE
// Необязательный secret VP_FORWARD_URL: Ko-fi умеет слать уведомления только на ОДИН адрес.
//   Если у вас уже есть другой обработчик Ko-fi (например, для музыки), укажите здесь его адрес:
//   проверенные уведомления будут пересылаться ему без изменений.
// (копия функции, развёрнутой в проекте Supabase vart-page; при изменении обновите оба места)
function planDays(p: any, env: any) {
  const amount = Number(p.amount), month = Number(env.PRICE_MONTH || 1), year = Number(env.PRICE_YEAR || 10);
  if (p.currency !== 'USD' || !(amount > 0)) return 0;
  // месячная подписка: только наш уровень
  if (p.is_subscription_payment) return p.tier_name === env.TIER_NAME && amount >= month ? 35 : 0;
  // годовая: только наш товар в Ko-fi Shop (код товара), чтобы обычные донаты не считались
  if (p.type === 'Shop Order' && env.YEAR_ITEM_CODE && (p.shop_items || []).some((i: any) => i.direct_link_code === env.YEAR_ITEM_CODE) && amount >= year) return 366;
  return 0;
}
function same(a: string, b: string) { // сравнение токенов без утечки по времени
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
Deno.serve(async (req: Request) => {
  const env: any = {
    KOFI_TOKEN: Deno.env.get('VP_KOFI_TOKEN'), YEAR_ITEM_CODE: Deno.env.get('VP_YEAR_ITEM_CODE'), FORWARD_URL: Deno.env.get('VP_FORWARD_URL'),
    TIER_NAME: 'VArt Page', PRICE_MONTH: 1, PRICE_YEAR: 10,
    SUPABASE_URL: Deno.env.get('SUPABASE_URL'), SUPABASE_SERVICE_KEY: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  };
  if (req.method !== 'POST') return new Response('ok');
  const raw = await req.text();
  const ctype = req.headers.get('content-type') || 'application/x-www-form-urlencoded';
  let p: any;
  try { p = JSON.parse(String(new URLSearchParams(raw).get('data'))); } catch { return new Response('bad request', { status: 400 }); }
  if (!env.KOFI_TOKEN || !p || typeof p.verification_token !== 'string' || !same(p.verification_token, env.KOFI_TOKEN)) return new Response('forbidden', { status: 403 });
  // пересылаем проверенное уведомление другому обработчику (если задан), его сбой не мешает подписке
  if (env.FORWARD_URL) { try { await fetch(env.FORWARD_URL, { method: 'POST', headers: { 'Content-Type': ctype }, body: raw }); } catch { /* игнорируем */ } }
  const days = planDays(p, env);
  if (!days || !p.email || !p.kofi_transaction_id) return new Response('ignored');
  const r = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/vp_record_payment', {
    method: 'POST',
    headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_tx: p.kofi_transaction_id, p_email: p.email, p_amount: Number(p.amount), p_currency: p.currency, p_kind: p.type, p_days: days })
  });
  return r.ok ? new Response('ok') : new Response('db error', { status: 500 }); // 500 → Ko-fi повторит
});
