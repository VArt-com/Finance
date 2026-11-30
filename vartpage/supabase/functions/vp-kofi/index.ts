// Supabase Edge Function vp-kofi: webhook Ko-fi → продление подписки.
// Деплой с verify_jwt=false: запрос проверяется по токену Ko-fi.
// Secrets: VP_KOFI_TOKEN, VP_YEAR_ITEM_CODE
function planDays(p: any, env: any) {
  const amount = Number(p.amount), month = Number(env.PRICE_MONTH || 1), year = Number(env.PRICE_YEAR || 10);
  if (p.currency !== 'USD' || !(amount > 0)) return 0;
  // месячная подписка: только наш уровень
  if (p.is_subscription_payment) return p.tier_name === env.TIER_NAME && amount >= month ? 35 : 0;
  // годовая: только наш товар в Ko-fi Shop (код товара), чтобы обычные донаты не считались
  if (p.type === 'Shop Order' && (p.shop_items || []).some((i: any) => i.direct_link_code === env.YEAR_ITEM_CODE) && amount >= year) return 366;
  return 0;
}
Deno.serve(async (req: Request) => {
  const env: any = {
    KOFI_TOKEN: Deno.env.get('VP_KOFI_TOKEN'), YEAR_ITEM_CODE: Deno.env.get('VP_YEAR_ITEM_CODE'),
    TIER_NAME: 'VArt Page', PRICE_MONTH: 1, PRICE_YEAR: 10,
    SUPABASE_URL: Deno.env.get('SUPABASE_URL'), SUPABASE_SERVICE_KEY: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  };
  if (req.method !== 'POST') return new Response('ok');
  let p: any;
  try { p = JSON.parse(String((await req.formData()).get('data'))); } catch { return new Response('bad request', { status: 400 }); }
  if (!env.KOFI_TOKEN || !p || p.verification_token !== env.KOFI_TOKEN) return new Response('forbidden', { status: 403 });
  const days = planDays(p, env);
  if (!days || !p.email || !p.kofi_transaction_id) return new Response('ignored');
  const r = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/vp_record_payment', {
    method: 'POST',
    headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_tx: p.kofi_transaction_id, p_email: p.email, p_amount: Number(p.amount), p_currency: p.currency, p_kind: p.type, p_days: days })
  });
  return r.ok ? new Response('ok') : new Response('db error', { status: 500 }); // 500 → Ko-fi повторит
});
