-- Storefront editorial settings are private. Only a server-side projection is public.
create table public.burando_boutique (
  id smallint primary key default 1 check (id=1),
  revision integer not null default 0,
  settings jsonb not null default '{}'::jsonb
);
insert into public.burando_boutique default values;

create table public.burando_price_drops (
  sku text primary key,
  previous_price numeric not null,
  current_price numeric not null,
  changed_at timestamptz not null default now()
);
alter table public.burando_boutique enable row level security;
alter table public.burando_price_drops enable row level security;
revoke all on public.burando_boutique, public.burando_price_drops from public,anon,authenticated;
grant select,update on public.burando_boutique to service_role;
grant select on public.burando_price_drops to service_role;

-- Only observe changes of a live regular price. A sale has its own date window.
create function public.burando_log_drop() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if old.active and new.active and old.code = new.code and new.price > 0 and new.price < old.price then
    insert into public.burando_price_drops(sku,previous_price,current_price)
      values(new.code, old.price, new.price)
      on conflict(sku) do update set previous_price=excluded.previous_price,
        current_price=excluded.current_price, changed_at=now();
  elsif old.price is distinct from new.price or old.code is distinct from new.code or not new.active then
    delete from public.burando_price_drops where sku=old.code;
  end if;
  return new;
end $$;
revoke all on function public.burando_log_drop() from public,anon,authenticated;
create trigger burando_capture_drop after update of price,active,code on public.products
for each row execute function public.burando_log_drop();

create function public.burando_store_proof() returns jsonb language sql stable security invoker set search_path='' as $$
  with fulfilled as (
    select o.id from public.orders o
    where o.order_status='delivered' and o.payment_status='paid'
    and not exists(select 1 from public.notification_config n
        where o.telegram_user_id::text=nullif(n.admin_chat_id::text,'')
        or coalesce(to_jsonb(n.test_recipient_ids),'[]'::jsonb) ? nullif(o.telegram_user_id::text,''))
  )
  select jsonb_build_object(
    'delivered',(select count(*) from fulfilled),
    'products', (select coalesce(jsonb_agg(t.sku),'[]') from
       (select distinct i.product_code as sku from public.order_items i join fulfilled f on f.id=i.order_id
        join public.products p on p.active and p.code=i.product_code order by sku limit 6) t),
    'drops', (select coalesce(jsonb_agg(d),'[]') from public.burando_price_drops d
       join public.products p on p.active and p.code=d.sku and d.current_price=p.price
       where d.changed_at > now()-interval '14 days')
  );
$$;
revoke execute on function public.burando_store_proof() from public,anon,authenticated;
grant execute on function public.burando_store_proof() to service_role;
