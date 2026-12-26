alter table burando_import.links drop constraint links_check;
alter table burando_import.links add constraint links_check CHECK ((((vendor = 'on'::text) AND (url ~~ 'https://www.on.com/ja-jp/products/%'::text)) OR ((vendor = 'tiger'::text) AND (url ~~ 'https://www.onitsukatiger.com/jp/ja-jp/product/%'::text)) OR ((vendor = 'nike'::text) AND (url ~~ 'https://www.nike.com/jp/t/%'::text)) OR ((vendor = 'adidas'::text) AND (url ~~ 'https://www.adidas.jp/%.html'::text)))
 or (vendor='asics' and url ~ '^https://www[.]asics[.]com/jp/ja-jp/[a-z0-9.-]+/p/[A-Za-z0-9-]+[.]html$')
 or (vendor='nb' and url ~ '^https://shop[.]newbalance[.]jp/pd/[A-Za-z0-9_-]+[.]html$')
 or (vendor='ugg' and url ~ '^https://www[.]ugg[.]com/jp/[a-z0-9-]+/[A-Za-z0-9_-]+[.]html([?]dwvar_[A-Za-z0-9_]+=[A-Za-z0-9]+)?$')
 or (vendor='salomon' and url='https://salomon.jp/products/'||lower(sku))
 or (vendor='gu' and sku ~ '^E[0-9]{6}-[0-9]{3}$' and url='https://www.gu-global.com/jp/ja/products/'||sku||'/00'));
CREATE OR REPLACE FUNCTION burando_import.retail(kind text, yen integer, jpy numeric, usd numeric)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE STRICT
 SET search_path TO ''
AS $function$
 select case when kind in ('uq','gu') then burando_import.uniqlo_usd(yen,jpy,usd) else ceil((yen*jpy/ usd +60)/5)*5 end;
$function$
;
CREATE OR REPLACE FUNCTION burando_import.gu_item(sku text, info jsonb, stock jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE STRICT
 SET search_path TO ''
AS $function$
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
    and sz<>'' and label<>'' and col~'^[0-9]{2}$' and pic like 'https://image.uniqlo.com/GU/ST3/%'
 ), grouped as (
   select col, label, pic, min(ord) seq, array_agg(sz order by ord) sizes, min(yen) sale, max(yen) maxsale
   from rows group by col,label,pic
 ), choices as (
   select col, case when count(*) over(partition by label)>1 then label||' '||col else label end as name,
    pic||'?width=980' image, sizes, seq from grouped
 ), unique_sizes as (select sz, min(ord) as n from rows group by sz),
 extra as (
   select im->>'image' src,ord from jsonb_array_elements(info#>'{images,sub}') with ordinality a(im,ord)
   where im->>'image' like 'https://image.uniqlo.com/GU/ST3/%'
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
         and info->'images'->'main'->(v->>'displayCode')->>'image' like 'https://image.uniqlo.com/GU/ST3/%'),'[]'::jsonb))
 end into result from variants;
 return result;
end $function$
;
revoke all on function burando_import.gu_item(text,jsonb,jsonb) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION burando_import.sal_item(k text,html text) returns jsonb language plpgsql immutable strict set search_path='' as $f$
declare v jsonb; ss jsonb; pics jsonb; col text; cost int; prev int; cover text;
begin
 v:=split_part(split_part(html,'_BISConfig.product = ',2),E';\n',1)::jsonb;
 if (v->>'handle'=lower(k) and v->>'price_varies'='false' and v->>'compare_at_price_varies'='false' and jsonb_array_length(v->'variants')>0) is not true then return null;end if;
 if v->>'available'='false' and not exists(select from jsonb_array_elements(v->'variants') t where t->>'available' is distinct from 'false') then return '{"state":"out"}';end if;
 select jsonb_agg(t->>'option2' order by n),min(t->>'option1') into ss,col from jsonb_array_elements(v->'variants') with ordinality x(t,n)
 where t->>'available'='true' and t->>'option2' ~ '^[0-9]{2}([.]5)?$' and t->>'price'=v->>'price' having count(distinct t->>'option1')=1;
 select jsonb_agg('https:'||pic order by n) into pics from jsonb_array_elements_text(v->'images') with ordinality a(pic,n) where pic like '//salomon.jp/cdn/shop/files/%' and upper(pic) like '%/'||upper(right(k,7))||'%';
 cover:=pics->>0;cost:=(v->>'price')::int/100; prev:=(v->>'compare_at_price')::int/100;
 if ss is null or cover is null or col is null or cost is null then return null;end if;
 return jsonb_build_object('state','ok','yen',cost,'was',prev,'promo',coalesce(prev>cost,false),'colors',jsonb_build_array(col),'sizes',ss,'matrix',jsonb_build_object(col,ss),'covers',jsonb_build_array(cover),'mapped',jsonb_build_object(col,cover),'extra',pics-0,'options','[]'::jsonb);
end $f$;
revoke all on function burando_import.sal_item(text,text) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION burando_import.pickup()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare d date:=(now() at time zone 'Asia/Tokyo')::date; j record; remote text; batch integer; bad int;
begin
 if not pg_try_advisory_xact_lock(785981010014) then return; end if;
 if not exists(select from burando_import.sweep where day=d and stage='queued') then
   if exists(select from cron.job where jobname='burando-fetch') then perform cron.unschedule('burando-fetch'); end if;
   return;
 end if;
 -- Stop polling a supplier on repeated denials or rate limiting. Never interpret these as missing stock.
 for j in select vendor, count(*) filter(where status_code in (403,429)) denied from
   (select distinct on (q.vendor, q.code) vendor,q.code,r.status_code from burando_import.sweep q
    join net._http_response r on r.id=q.req where q.day=d and q.requested>now()-interval '40 seconds') e
   group by vendor having count(*) filter(where status_code in (403,429)) >= 2 loop
   update burando_import.sweep set stage='blocked' where vendor=j.vendor and day=d and stage='queued';
 end loop;
 for j in select * from burando_import.sweep where day=d and stage='queued'
   order by (vendor='uq'),code desc limit 4 for update skip locked loop
   remote:=j.url;
   if j.vendor='gu' then
     if j.sku !~ '^E[0-9]{6}-[0-9]{3}$'
 then raise exception 'Bad GU ref';end if;
     remote:='https://www.gu-global.com/jp/api/commerce/v5/ja/products/'||j.sku||'/price-groups/00';
   elsif j.vendor='uq' then
     if j.sku !~ '^E[0-9]{6}-[0-9]{3}/[0-9]{2}$' then raise exception 'Invalid ref'; end if;
     remote:='https://www.uniqlo.com/jp/api/commerce/v5/ja/products/'||replace(j.sku,'/','/price-groups/');
   end if;
   update burando_import.sweep set req=net.http_get(remote||case when vendor in ('uq','gu') then '?httpFailure=true' else '' end,timeout_milliseconds:=18000),
   inventory=case when vendor in ('uq','gu') then net.http_get(remote||'/l2s?withPrices=true&withStocks=true&includePreviousPrice=true&httpFailure=true',timeout_milliseconds:=18000) end,
   requested=clock_timestamp(),stage='sent' where day=d and code=j.code;
 end loop;
end $function$
;
CREATE OR REPLACE FUNCTION burando_import.read_batch(batch integer DEFAULT 32)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare d date:=(now() at time zone 'Asia/Tokyo')::date; t record; b jsonb; k int:=0; forex jsonb;
begin
 if not pg_try_advisory_xact_lock(785981010015) then return 0; end if;
 if exists(select from burando_import.day_run where day=d and usd is null) then
  begin
    select content::jsonb into forex from net._http_response a join burando_import.day_run u on a.id=u.fx where u.day=d and a.status_code=200;
    if forex is not null then
      with curr as (
        select v->>'Ccy' ccy,(v->>'Rate')::numeric/(v->>'Nominal')::numeric rate,to_date(v->>'Date','DD.MM.YYYY') t
        from jsonb_array_elements(forex) v where v->>'Ccy' in ('USD','JPY'))
      update burando_import.day_run set usd=a.rate,jpy=b.rate,fx_date=a.t
      from curr a,curr b where day=d and a.ccy='USD' and b.ccy='JPY' and a.t=b.t and a.t between d-7 and d
       and a.rate>0 and b.rate>0 and a.rate/b.rate between 65 and 300;
    end if;
  exception when others then null; end;
 end if;
 for t in
   select q.code,q.sku,q.vendor,q.requested,h.status_code hc,i.status_code ic,h.content detail,i.content stock,h.error_msg err,i.error_msg ierr
   from burando_import.sweep q left join net._http_response h on h.id=q.req left join net._http_response i on i.id=q.inventory
   where day=d and q.stage='sent' and (h.id is not null and (q.inventory is null or i.id is not null) or q.requested<now()-interval '5 minutes')
   order by q.code desc limit least(batch,250) for update of q skip locked
 loop
   begin
    b:=null;
    if t.hc=200 and t.err is null and t.ierr is null then
      if t.vendor='gu' then
        if t.ic=200 and t.detail::jsonb->>'status'='ok' and t.stock::jsonb->>'status'='ok' then b:=burando_import.gu_item(t.sku||'/00',t.detail::jsonb->'result',t.stock::jsonb->'result');end if;
      elsif t.vendor='salomon' then b:=burando_import.sal_item(t.sku,t.detail);
      elsif t.vendor='uq' then
        if t.ic=200 and (t.detail::jsonb->>'status'='ok') and (t.stock::jsonb->>'status'='ok') then
           b:=burando_import.uq_item(t.sku,t.detail::jsonb->'result',t.stock::jsonb->'result');
        end if;
      else b:=burando_import.shoe_item(t.vendor,t.sku,t.detail); end if;
    elsif t.hc in (404,410) and (t.vendor not in ('uq','gu') or t.ic in (404,410)) then
      -- Require corroboration before removing a missing, moved or localized page.
      b:=jsonb_build_object('state','missing');
    end if;
    update burando_import.sweep set observed=b,stage=case when b->>'state'='ok' then 'ready'
      when b->>'state'='out' then 'out'
      when b->>'state'='missing' then 'missing'
      when b->>'state'='mixed' then 'mixed'
      when t.hc=200 and (t.vendor not in ('uq','gu') or t.ic=200) then 'unverified' else 'transport' end where day=d and code=t.code;
   exception when others then
    update burando_import.sweep set stage='unverified' where day=d and code=t.code;
   end;
   k:=k+1;
 end loop;
 return k;
end $function$
;
CREATE OR REPLACE FUNCTION burando_import.start_day()
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare d date:=(now() at time zone 'Asia/Tokyo')::date;
begin
 if (now() at time zone 'Asia/Tokyo')::time < time '12:00' then return false; end if;
 insert into burando_import.day_run(day) values(d) on conflict do nothing;
 if not found then return false; end if;
 update burando_import.day_run set fx=net.http_get('https://cbu.uz/uz/arkhiv-kursov-valyut/json/',timeout_milliseconds:=15000) where day=d;
 insert into burando_import.sweep(day,code,vendor,sku,url,stage)
 select d,p.code,case when p.uniqlo is not null then 'uq' else coalesce(l.vendor,'unlinked') end,
 coalesce(p.uniqlo->>'ref',l.sku),l.url,
 case when p.uniqlo->>'ref' ~ '^E[0-9]{6}-[0-9]{3}/[0-9]{2}$' then 'queued'
      when l.vendor in ('adidas','asics','nb','ugg') then 'manual_source' when l.vendor is not null then 'queued' else 'unlinked' end
 from public.products p left join burando_import.links l using(code)
 where p.active or exists(select from burando_import.suspended s where s.code=p.code);
 perform cron.schedule('burando-fetch','3 seconds','select burando_import.pickup()');
 perform burando_import.pickup();
 return true;
end $function$
;
CREATE OR REPLACE FUNCTION burando_import.add_verified(x jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 d date:=(now() at time zone 'Asia/Tokyo')::date;
 f burando_import.day_run; v text:=x->>'vendor'; k text:=x->>'sku'; link text:=x->>'url';
 b jsonb:=x->'observed'; meta jsonb; sizes jsonb; cols jsonb; covers jsonb; m jsonb;
 c text; cost numeric; label text; cat text; uz text:=trim(x->>'uz'); ru text:=trim(x->>'ru');
begin
 if not pg_try_advisory_xact_lock(785981010016) then raise exception 'Busy';end if;
 select * into f from burando_import.day_run where day=d and finished is not null;
 if f.usd is null or f.jpy is null or f.fx_date not between d-7 and d then raise exception 'Wait for daily check'; end if;
 if (v in ('uq','tiger','on','nike','adidas','asics','nb','ugg','salomon','gu') and length(k) between 4 and 60 and
 length(uz) between 25 and 2000 and length(ru) between 25 and 2000 and length(trim(x->>'name')) between 5 and 160
 and x->>'checked'=d::text and b->>'state'='ok' and (b->>'yen')::int between 100 and 1000000
 and jsonb_typeof(b->'promo')='boolean' and jsonb_typeof(b->'extra')='array' and jsonb_typeof(b->'options')='array') is not true then raise exception 'Incomplete item';end if;
 if exists(select from burando_import.links l where l.vendor=v and (upper(l.sku)=upper(k) or l.url=link))
 or exists(select from public.products p where p.uniqlo->>'ref'=k or position(upper(k) in upper(concat_ws(' ',p.description,p.description_ru,p.description_uz,p.images::text)))>0)
 then return null;end if;
 if exists(select from burando_import.sweep where day=d and stage in ('ready','out','confirmed_missing')) then raise exception 'Pending catalog job'; end if;
 if v='gu' then
  cat:=x->>'category';
  if (cat in ('clothing','kids','accessories') and link='https://www.gu-global.com/jp/ja/products/'||k||'/00') is not true then raise exception 'Bad GU category or link';end if;
 elsif v='uq' then
  meta:=x->'uniqlo';
  if (k~'^E[0-9]{6}-[0-9]{3}/[0-9]{2}$' and meta->>'ref'=k and meta->>'who' in ('men','women','kids','baby','unisex') and meta ?& array['uz','ru','kind','name'] and link='https://www.uniqlo.com/jp/ja/products/'||k) is not true then raise exception 'Invalid reference';end if;
  if exists(select from public.products p where left(p.uniqlo->>'ref',7)=left(k,7) or p.images::text like '%/'||substring(k,2,6)||'/%' or p.description like '%'||left(k,7)||'%') then return null;end if;
  cat:=x->>'category';
  if (cat in ('clothing','accessories','kids','shoes')) is not true then raise exception 'Category';end if;
 else
  if (k~'^[A-Za-z0-9_-]+$' and position(lower(k) in lower(link))>0 and length(x->>'color') between 2 and 160) is not true then raise exception 'Invalid source';end if;
  cat:='shoes'; label:=x->>'color';
  b:=b||jsonb_build_object('colors',jsonb_build_array(label),'sizes',x->'sizes','matrix',jsonb_build_object(label,x->'sizes'),'covers',jsonb_build_array(x->>'cover'),'mapped',jsonb_build_object(label,x->>'cover'));
 end if;
 sizes:=b->'sizes';cols:=b->'colors';covers:=b->'covers';m:=b->'mapped';
 if (jsonb_array_length(sizes)>0 and jsonb_array_length(cols)>0 and jsonb_array_length(cols)=jsonb_array_length(covers) and jsonb_typeof(b->'matrix')='object') is not true
 or exists(select from jsonb_array_elements_text(cols) a(h) where coalesce(jsonb_array_length(b->'matrix'->h),0)=0 or not coalesce(covers ? (m->>h),false) or not (sizes @> (b->'matrix'->h)))
 or exists(select from jsonb_array_elements_text(sizes) a(z) where z is null or length(trim(z)) not between 1 and 50)
 or exists(select from jsonb_array_elements_text(covers||(b->'extra')) a(pic) where pic is null or pic !~ '^https://(image[.]uniqlo[.]com|asics[.]scene7[.]com|images[.]asics[.]com|images[.]ctfassets[.]net|static[.]nike[.]com|assets[.]adidas[.]com|salomon[.]jp|nb[.]scene7[.]com|www[.]ugg[.]com|dms[.]deckers[.]com)/') then raise exception 'Check media or size matrix'; end if;
 cost:=burando_import.retail(v,(b->>'yen')::int,f.jpy,f.usd);
 insert into public.products(name,price,category,description,description_uz,description_ru,images,sizes,colors,color_images,uniqlo,active)
 values(trim(x->>'name'),cost,cat,uz,uz,ru,covers::json,sizes::json,cols::json,m,meta,true) returning code into c;
 if v<>'uq' then insert into burando_import.links(code,vendor,sku,url) values(c,v,k,link);end if;
 insert into burando_import.sweep(day,code,vendor,sku,url,stage,observed,requested) values(d,c,v,k,link,'ready',b,now());
 if burando_import.publish(1)<>1 then raise exception 'Status %',(select stage from burando_import.sweep where code=c and day=d);end if;
 if not exists(select from public.product_gallery where code=c and day=d) then raise exception 'Publication failed';end if;
 return c;
end $function$
;
