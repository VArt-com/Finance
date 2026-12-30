-- VArt Page. Запустить один раз в Supabase → SQL Editor.
create table if not exists public.vp_pages(
  owner uuid primary key references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$' and slug <> 'example'),
  data jsonb not null check (octet_length(data::text) < 700000),
  updated_at timestamptz default now()
);
create table if not exists public.vp_subs(
  owner uuid primary key references auth.users(id) on delete cascade,
  trial_ends_at timestamptz not null default now() + interval '7 days',
  paid_until timestamptz
);
create table if not exists public.vp_payments(
  tx_id text primary key,
  email text not null,
  amount numeric not null,
  currency text,
  kind text,
  days int not null,
  owner uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);
alter table public.vp_pages enable row level security;
alter table public.vp_subs enable row level security;
alter table public.vp_payments enable row level security;
-- владелец видит и меняет только свою страницу
create policy vp_own_page on public.vp_pages for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
-- подписку и платежи из браузера изменить нельзя (политик записи нет)
create policy vp_own_sub on public.vp_subs for select to authenticated using (owner = auth.uid());

-- привязать оплаты к пользователю по ПОДТВЕРЖДЁННОМУ email
create or replace function public.vp_apply_payments(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record; v_email text;
begin
  select lower(email) into v_email from auth.users where id = p_user and email_confirmed_at is not null;
  if v_email is null then return; end if;
  insert into vp_subs(owner) values (p_user) on conflict do nothing;
  for r in update vp_payments set owner = p_user where owner is null and lower(email) = v_email returning days loop
    update vp_subs set paid_until = greatest(coalesce(paid_until, now()), now()) + make_interval(days => r.days) where owner = p_user;
  end loop;
end $$;

create or replace function public.vp_my_subscription() returns json
language plpgsql security definer set search_path = public as $$
declare res json;
begin
  if auth.uid() is null then raise exception 'not logged in'; end if;
  insert into vp_subs(owner) values (auth.uid()) on conflict do nothing;
  perform vp_apply_payments(auth.uid());
  select row_to_json(s) into res from vp_subs s where owner = auth.uid();
  return res;
end $$;

-- публичная страница видна только при активной пробной или платной подписке
create or replace function public.vp_public_page(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select p.data from vp_pages p join vp_subs s on s.owner = p.owner
  where p.slug = lower(p_slug) and (s.trial_ends_at > now() or s.paid_until > now())
$$;

-- вызывается только Worker'ом (service_role)
create or replace function public.vp_record_payment(p_tx text, p_email text, p_amount numeric, p_currency text, p_kind text, p_days int) returns void
language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  insert into vp_payments(tx_id,email,amount,currency,kind,days) values (p_tx,lower(p_email),p_amount,p_currency,p_kind,p_days) on conflict do nothing;
  select id into v_user from auth.users where lower(email) = lower(p_email) and email_confirmed_at is not null limit 1;
  if v_user is not null then perform vp_apply_payments(v_user); end if;
end $$;

revoke execute on function public.vp_apply_payments(uuid) from public, anon, authenticated;
revoke execute on function public.vp_record_payment(text,text,numeric,text,text,int) from public, anon, authenticated;
revoke execute on function public.vp_my_subscription() from public, anon;
grant execute on function public.vp_record_payment(text,text,numeric,text,text,int) to service_role;
grant execute on function public.vp_my_subscription() to authenticated;
grant execute on function public.vp_public_page(text) to anon, authenticated;

-- статистика: только счётчики по дням, без данных о посетителях
create table if not exists public.vp_stats(
  owner uuid references auth.users(id) on delete cascade,
  day date not null default current_date,
  views int not null default 0,
  wa int not null default 0,
  primary key(owner,day)
);
alter table public.vp_stats enable row level security;  -- политик нет: доступ только через функции
create or replace function public.vp_hit(p_slug text, p_kind text) returns void
language sql security definer set search_path = public as $$
  insert into vp_stats(owner,views,wa)
  select p.owner, (p_kind='view')::int, (p_kind='wa')::int from vp_pages p join vp_subs s on s.owner=p.owner
  where p.slug=lower(p_slug) and p_kind in ('view','wa') and (s.trial_ends_at>now() or s.paid_until>now())
  on conflict (owner,day) do update set views=least(vp_stats.views+excluded.views, 20000), wa=least(vp_stats.wa+excluded.wa, 5000)
$$;
create or replace function public.vp_my_stats() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('views',coalesce(sum(views),0),'wa',coalesce(sum(wa),0)) from vp_stats where owner=auth.uid() and day>current_date-30
$$;
revoke execute on function public.vp_my_stats() from public, anon;
grant execute on function public.vp_my_stats() to authenticated;
grant execute on function public.vp_hit(text,text) to anon, authenticated;

-- минимальные права: из браузера доступно только своё (остальное закрывает RLS)
revoke all on public.vp_pages, public.vp_subs, public.vp_payments, public.vp_stats from anon, authenticated;
grant select, insert, update, delete on public.vp_pages to authenticated;
grant select on public.vp_subs to authenticated;

-- единая проверка доступа для всех проектов сайта (замок vp-gate.js); решает сервер
create or replace function public.vp_access() returns json
language plpgsql security definer set search_path = public as $$
declare s record;
begin
  if auth.uid() is null then raise exception 'not logged in'; end if;
  insert into vp_subs(owner) values (auth.uid()) on conflict do nothing;
  perform vp_apply_payments(auth.uid());
  select * into s from vp_subs where owner = auth.uid();
  return json_build_object(
    'active', (s.trial_ends_at > now() or coalesce(s.paid_until, '-infinity'::timestamptz) > now()),
    'paid', coalesce(s.paid_until, '-infinity'::timestamptz) > now(),
    'trial_ends_at', s.trial_ends_at,
    'paid_until', s.paid_until);
end $$;
revoke execute on function public.vp_access() from public, anon;
grant execute on function public.vp_access() to authenticated;

-- 30.12.2026: бесплатный доступ владельца. Флаг ставится только в базе (из браузера vp_subs только читается).
-- Включить: update vp_subs set is_owner = true where owner = (select id from auth.users where lower(email) = 'почта');
alter table public.vp_subs add column if not exists is_owner boolean not null default false;
-- vp_my_subscription, vp_access, vp_public_page, vp_hit: is_owner считается активной подпиской
-- (полный текст функций — миграция vp_owner_free_access в проекте Supabase vart-page)
