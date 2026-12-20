-- Keep the rate observed at import. Work from yen and compare before rounding.
-- Only listings whose price still follows the previous import are repriced.
create or replace function burando_import.uniqlo_usd(yen numeric, jpy_uzs numeric, usd_uzs numeric)
returns numeric language sql immutable strict parallel safe set search_path = '' as $calc$
  select ceil(
    (yen * jpy_uzs * case
       when yen * jpy_uzs < 11 * usd_uzs then 2.00
       when yen * jpy_uzs <= 30 * usd_uzs then 1.75
       else 1.50 end) / usd_uzs)::numeric(12,2)
$calc$;
revoke all on function burando_import.uniqlo_usd(numeric,numeric,numeric) from public, anon, authenticated;

do $test$
begin
  if burando_import.uniqlo_usd(1000,1,100) <> 20
    or burando_import.uniqlo_usd(1001,1,100) <> 21
    or burando_import.uniqlo_usd(1099,1,100) <> 22
    or burando_import.uniqlo_usd(1100,1,100) <> 20
    or burando_import.uniqlo_usd(1200,1,100) <> 21
    or burando_import.uniqlo_usd(3000,1,100) <> 53
    or burando_import.uniqlo_usd(3001,1,100) <> 46
    or burando_import.uniqlo_usd(1,1,100) <> 1 then
    raise exception 'Unexpected UNIQLO tier or rounding';
  end if;
end
$test$;

alter table burando_import.uniqlo alter column retail_usd set expression as
  (burando_import.uniqlo_usd(yen, jpy_uzs, usd_uzs));

update public.products as p
   set price = u.retail_usd
  from burando_import.uniqlo as u
 where p.active and p.uniqlo->>'ref' = u.ref
   and p.price_uzs is null and p.sale_price is null and p.sale_price_uzs is null
   and p.price = round(u.yen*u.jpy_uzs * (case when u.yen*u.jpy_uzs <= 10*u.usd_uzs then 2 else 1.5 end) / u.usd_uzs, 2)
   and p.price is distinct from u.retail_usd;
