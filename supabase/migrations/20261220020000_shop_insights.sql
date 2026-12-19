-- Aggregate anonymous shop interactions by Tashkent day. No visitor, account or device ID.
create table public.burando_daily_counts (
  day date not null default (now() at time zone 'Asia/Tashkent')::date,
  source text not null check (source in ('instagram','telegram','direct')),
  kind text not null check (kind in ('visit','view','basket','checkout','order','help','favorite','quote_error')),
  sku text not null default '' check (sku = '' or sku ~ '^BD-[0-9]{1,12}$'),
  hits bigint not null default 1 check (hits > 0),
  primary key (day, source, kind, sku)
);
alter table public.burando_daily_counts enable row level security;
revoke all on public.burando_daily_counts from public, anon, authenticated;
grant select, insert, update on public.burando_daily_counts to service_role;

create function public.burando_count(p_source text, p_kind text, p_sku text) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_sku <> '' and not exists (select 1 from public.products where code=p_sku and active) then return; end if;
  insert into public.burando_daily_counts(source,kind,sku) values (p_source,p_kind,p_sku)
    on conflict(day,source,kind,sku) do update set hits=public.burando_daily_counts.hits+1;
end; $$;

create table public.burando_feedback (
  id uuid primary key default gen_random_uuid(),
  order_id bigint not null references public.orders(id) on delete cascade,
  sku text not null,
  stars smallint not null check(stars between 1 and 5),
  body text not null check(length(trim(body)) between 3 and 500),
  state text not null default 'pending' check(state in ('pending','published','hidden')),
  created_at timestamptz not null default now(),
  unique(order_id,sku)
);
alter table public.burando_feedback enable row level security;
revoke all on public.burando_feedback from public, anon, authenticated;
grant select, insert, update on public.burando_feedback to service_role;
create index burando_feedback_public on public.burando_feedback(state,created_at desc);

create function public.burando_shop_report(p_days integer) returns jsonb
language sql stable security invoker set search_path = '' as $$
with period as (
 select (now() at time zone 'Asia/Tashkent')::date - (least(30,greatest(1,p_days))-1) as first_day
), counts as (
 select * from public.burando_daily_counts,period where day>=first_day
), summary as (
 select source, kind, sum(hits)::int n from counts group by source,kind
), popular as (
 select sku, sum(hits) filter(where kind='view') as views,
   coalesce(sum(hits) filter(where kind='basket'),0) as baskets
 from counts where sku<>'' group by sku having sum(hits) filter(where kind='view')>0 order by views desc,sku limit 8
), sales as (
 select o.* from public.orders o,period where o.created_at >= (first_day::timestamp at time zone 'Asia/Tashkent')
   and o.order_status <> 'cancelled' and not exists (
    select 1 from public.notification_config n where o.telegram_user_id::text=nullif(n.admin_chat_id::text,'')
    or coalesce(to_jsonb(n.test_recipient_ids),'[]'::jsonb) ? nullif(o.telegram_user_id::text,''))
)
select jsonb_build_object('from_day',(select first_day from period),
 'counts',coalesce((select jsonb_agg(to_jsonb(s)) from summary s),'[]'::jsonb),
 'popular',coalesce((select jsonb_agg(to_jsonb(p) order by p.views desc) from popular p),'[]'::jsonb),
 'orders',count(*),'paid',count(*) filter(where payment_status='paid'),
 'deposits',count(*) filter(where deposit_paid_at is not null and payment_status<>'paid'),
 'paid_usd',coalesce(sum(total) filter(where payment_status='paid'),0)) from sales;
$$;
revoke execute on function public.burando_count(text,text,text), public.burando_shop_report(integer) from public,anon,authenticated;
grant execute on function public.burando_count(text,text,text), public.burando_shop_report(integer) to service_role;
