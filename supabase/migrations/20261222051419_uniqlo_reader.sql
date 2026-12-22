-- Stock is tied to a specific listing, colour and size. No missing page
-- or transport failure is enough to suspend an item.
create or replace function burando_import.uq_item(sku text, info jsonb, stock jsonb)
returns jsonb language plpgsql immutable strict set search_path='' as $uq$
declare names jsonb; result jsonb;
begin
 if (info->>'productId')||'/'||(info->>'priceGroup') is distinct from sku
    or coalesce(jsonb_array_length(info->'l2s'),0)=0 or not (stock ?& array['prices','stocks','l2s']) then return null; end if;
 with cells as materialized (
   select v->>'l2Id' ident, v#>>'{color,displayCode}' col,
    v#>>'{color,name}' label, v#>>'{size,name}' sz, ord, v->>'sales' can_buy,
    stock->'stocks'->(v->>'l2Id')->>'statusCode' st,
    stock->'prices'->(v->>'l2Id') pr,
    info->'images'->'main'->(v#>>'{color,displayCode}')->>'image' pic,
    (select f from jsonb_array_elements(v#>'{flags,priceFlags}') f where f->>'code' in('limitedOffer','discount') limit 1) flag
   from jsonb_array_elements(info->'l2s') with ordinality t(v,ord)
 ), rows as materialized (
   select *,coalesce(pr#>>'{promo,value}',pr#>>'{base,value}')::integer yen,
     (pr#>>'{base,value}')::integer old, (flag->'effectiveTime'->>'end')::bigint endstamp
   from cells where st in ('IN_STOCK','LOW_STOCK') and can_buy='true' and pr#>>'{base,currency,code}'='JPY'
    and coalesce(pr#>>'{promo,currency,code}','JPY')='JPY'
    and sz<>'' and label<>'' and col~'^[0-9]{2}$' and pic like 'https://image.uniqlo.com/UQ/ST3/%'
 ), grouped as (
   select col, label, pic, min(ord) seq, array_agg(sz order by ord) sizes, min(yen) sale, max(yen) maxsale
   from rows group by col,label,pic
 ), choices as (
   select col, case when count(*) over(partition by label)>1 then label||' '||col else label end as name,
    pic||'?width=980' image, sizes, seq from grouped
 ), unique_sizes as (select sz, min(ord) as n from rows group by sz),
 extra as (
   select im->>'image' src,ord from jsonb_array_elements(info#>'{images,sub}') with ordinality a(im,ord)
   where im->>'image' like 'https://image.uniqlo.com/UQ/ST3/%'
 ), variants as (
   select jsonb_agg(name order by seq) colors, jsonb_agg(image order by seq) covers, jsonb_object_agg(name, image) mapped,
          jsonb_object_agg(name,sizes) matrix from choices
 )
 select case
  when (select bool_and(coalesce(st='STOCK_OUT',false)) from cells)
     and (select count(*) from cells)=jsonb_array_length(stock->'l2s') then '{"state":"out"}'::jsonb
  when not exists(select from rows) then null
  when (select min(yen)<>max(yen) from rows) then '{"state":"mixed"}'::jsonb
  else jsonb_build_object(
    'state','ok','yen',(select min(yen) from rows),'was',(select case when min(old)=max(old) and min(old)>min(yen) then min(old) end from rows),
    'promo',(select bool_and(flag is not null or old>yen) from rows),
    'deadline',(select min(endstamp) filter(where endstamp>0) from rows),
    'colors',colors,'covers',covers,'mapped',mapped,'matrix',matrix,
    'sizes',(select jsonb_agg(sz order by n) from unique_sizes),
    'extra',coalesce((select jsonb_agg(src||'?width=1100' order by n) from (select src,min(ord) n from extra group by src) e),'[]'::jsonb),
    'options',coalesce((select jsonb_agg(jsonb_build_object('name',v->>'name','image', (info->'images'->'main'->(v->>'displayCode')->>'image')||'?width=980','out',true))
      from jsonb_array_elements(info->'colors') v where not exists(select from choices where col=v->>'displayCode')
         and info->'images'->'main'->(v->>'displayCode')->>'image' like 'https://image.uniqlo.com/UQ/ST3/%'),'[]'::jsonb))
 end into result from variants;
 return result;
end $uq$;
revoke all on function burando_import.uq_item(text,jsonb,jsonb) from public,anon,authenticated;
