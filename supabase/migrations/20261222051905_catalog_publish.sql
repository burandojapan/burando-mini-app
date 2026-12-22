alter table public.products add column if not exists supplier jsonb;
create table if not exists public.product_gallery (
 code text primary key, photos jsonb not null default '[]', choices jsonb not null default '[]', day date not null
);
alter table public.product_gallery enable row level security;
revoke all on public.product_gallery from public,anon,authenticated;
grant select on public.product_gallery to anon,authenticated,service_role;
create policy active_product_photos on public.product_gallery for select to anon,authenticated using(
 exists(select from public.products p where p.code=product_gallery.code and p.active)
);
-- Historical import costs, audit rows and rate never leave the private schema.
create table burando_import.last_offer (
 code text primary key, day date, yen int, regular int, promo boolean, retail numeric, prev numeric, deadline timestamptz);
alter table burando_import.last_offer enable row level security;
revoke all on burando_import.last_offer from public,anon,authenticated;
create function burando_import.retail(kind text, yen int,jpy numeric,usd numeric)
returns numeric language sql immutable strict set search_path='' as $$
 select case when kind='uq' then burando_import.uniqlo_usd(yen,jpy,usd) else ceil((yen*jpy/ usd +60)/5)*5 end;
$$;
create or replace function burando_import.publish(maxrows int default 60)
returns integer language plpgsql security invoker set search_path='' as $pub$
declare
 d date:=(now() at time zone 'Asia/Tokyo')::date; fx burando_import.day_run; rec record; p public.products;
 last_seen burando_import.last_offer; old_yen int; new_yen int; old_usd numeric; new_usd numeric;
 expires timestamptz; deal bool; auto_hidden bool; meta jsonb; b jsonb; i int:=0; reset_price bool;
begin
 if not pg_try_advisory_xact_lock(785981010016) then return 0; end if;
 select * into fx from burando_import.day_run where day=d;
 if fx.usd is null or fx.jpy is null or fx.fx_date not between d-7 and d then return 0; end if;
 -- No partial repricing on currency errors. No bulk deactivation on site outages.
 for rec in select s.* from burando_import.sweep s where s.day=d and stage in ('ready','out','confirmed_missing')
    order by code desc limit least(maxrows,250) for update of s skip locked
 loop
  begin
   select * into p from public.products where code=rec.code for update;
   auto_hidden:=exists(select from burando_import.suspended where code=rec.code);
   if p.id is null or (not p.active and not auto_hidden) or p.price_uzs is not null
      or (rec.vendor='uq' and p.uniqlo->>'ref' is distinct from rec.sku)
      or (rec.vendor<>'uq' and not exists(select from burando_import.links where code=rec.code and sku=rec.sku)) then
     update burando_import.sweep set stage='manual',done=now() where day=d and code=rec.code; continue;
   end if;
   if rec.stage in ('out','confirmed_missing') then
     if (select count(*) from burando_import.sweep where day=d and vendor=rec.vendor and stage in('out','confirmed_missing','hidden','check_out')) >
        greatest(3, (select count(*) from burando_import.sweep where day=d and vendor=rec.vendor)*0.12) then
       update burando_import.sweep set stage='check_out' where day=d and code=rec.code; continue;
     end if;
     insert into burando_import.suspended values(rec.code,d,rec.stage) on conflict do nothing;
     update public.products set active=false where code=rec.code and active;
     update burando_import.sweep set stage='hidden',done=now() where day=d and code=rec.code;
     i:=i+1;continue;
   end if;
   b:=rec.observed;
   new_yen:=(b->>'yen')::int;old_yen:=(b->>'was')::int;
   deal:=coalesce((b->>'promo')::boolean,false);
   expires:=to_timestamp(nullif((b->>'deadline')::bigint,0));
   if new_yen is null or new_yen not between 1 and 1000000 or (expires is not null and (expires<now() or expires>now()+interval '1 year'))
    or b->>'state' is distinct from 'ok' or rec.vendor='uq' and (coalesce(jsonb_array_length(b->'colors'),0)=0 or coalesce(jsonb_array_length(b->'sizes'),0)=0)
    then raise exception 'Unsupported quote'; end if;
   select * into last_seen from burando_import.last_offer where code=p.code;
   if deal and old_yen is null then
     old_yen:=last_seen.regular;
     if old_yen is null and rec.vendor='uq' and last_seen.day is null then
       select yen into old_yen from burando_import.uniqlo where ref=rec.sku and yen>new_yen and observed_on<d;
     end if;
   end if;
   if not deal or old_yen<=new_yen or old_yen>1000000 then old_yen:=null; end if;
   new_usd:=burando_import.retail(rec.vendor,new_yen,fx.jpy,fx.usd);
   old_usd:=burando_import.retail(rec.vendor,old_yen,fx.jpy,fx.usd);
   if old_usd<=new_usd then old_usd:=null; end if;
   -- Keep operator-set prices on ordinary days. Replace source promotions only.
   reset_price:=(deal or coalesce(last_seen.promo,false)) and (p.sale_price is null or
      (last_seen.promo and last_seen.retail=p.sale_price and last_seen.prev=p.price));
   if (p.sale_price is not null and not reset_price) or
      (last_seen.promo and last_seen.retail is distinct from coalesce(p.sale_price,p.price)) then
       update burando_import.sweep set stage='manual' where code=rec.code and day=d; continue;
   end if;
   meta:=jsonb_strip_nulls(jsonb_build_object('asof',d,'deal',deal,
      'until',case when deal then expires end,'matrix',b->'matrix',
      'more',coalesce(jsonb_array_length(b->'extra'),0),'variants',coalesce(jsonb_array_length(b->'options'),0)));
   insert into public.product_gallery(code,photos,choices,day)
   values(p.code,coalesce(b->'extra','[]'),coalesce(b->'options','[]'),d)
   on conflict(code) do update set photos=excluded.photos,choices=excluded.choices,day=excluded.day;
   update public.products set supplier=meta, active=true,
      images=coalesce((b->'covers')::json,p.images), colors=coalesce((b->'colors')::json,p.colors),
      color_images=coalesce(b->'mapped',p.color_images),sizes=coalesce((b->'sizes')::json,p.sizes),
      price=case when reset_price then coalesce(old_usd,new_usd) else p.price end,
      sale_price=case when reset_price and old_usd is not null then new_usd end,
      sale_start=null,sale_end=case when reset_price and old_usd is not null then expires end
     where code=p.code;
   insert into burando_import.last_offer values(p.code,d,new_yen,case when deal then old_yen else new_yen end,deal,
       case when reset_price then new_usd else p.price end,old_usd,expires)
     on conflict(code) do update set day=d,yen=new_yen,regular=excluded.regular,promo=deal,retail=excluded.retail,prev=excluded.prev,deadline=expires;
   if auto_hidden then delete from burando_import.suspended where code=rec.code; end if;
   update burando_import.sweep set stage=case when deal then 'sale' else 'listed' end,done=now() where day=d and code=rec.code;
   i:=i+1;
  exception when others then
   update burando_import.sweep set stage='hold_'||sqlstate where code=rec.code and day=d;
  end;
 end loop;
 return i;
end $pub$;
revoke all on function burando_import.publish(int),burando_import.retail(text,int,numeric,numeric) from public,anon,authenticated;
notify pgrst,'reload schema';
