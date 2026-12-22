-- Only private, curated official links are accepted. No user-controlled URLs.
create schema if not exists burando_import;
revoke all on schema burando_import from public,anon,authenticated;
create table burando_import.links(
 code text primary key, vendor text not null, sku text not null, url text not null,
 check ((vendor='on' and url like 'https://www.on.com/ja-jp/products/%')
     or (vendor='tiger' and url like 'https://www.onitsukatiger.com/jp/ja-jp/product/%')
     or (vendor='nike' and url like 'https://www.nike.com/jp/t/%')
     or (vendor='adidas' and url like 'https://www.adidas.jp/%.html')),
 check(code ~ '^BD-[0-9]{6,12}$' and sku ~ '^[A-Za-z0-9_-]+$')
);
insert into burando_import.links values
('BD-000442','on','3MG30084804','https://www.on.com/ja-jp/products/cloud-x-5-m-3mg3008/mens/ivory-desert-shoes-3MG30084804'),
('BD-000452','on','3MF10075185','https://www.on.com/ja-jp/products/cloud-6-m-3mf1007/mens/agave-larch-shoes-3MF10075185'),
('BD-000445','on','3MG30335104','https://www.on.com/ja-jp/products/cloudtilt-arc-m-3mg3033/mens/ox-pebble-shoes-3MG30335104'),
('BD-000424','on','3MF30646045','https://www.on.com/ja-jp/products/the-roger-advantage-m-3mf3064/mens/sand-grain-shoes-3MF30646045'),
('BD-000435','on','3MF31190106','https://www.on.com/ja-jp/products/cloudzone-99-m-3mf3119/mens/black-eclipse-shoes-3MF31190106'),
('BD-000456','on','3MG10051430','https://www.on.com/ja-jp/products/cloudmonster-3-m-3mg1005/mens/black-ivory-shoes-3MG10051430'),
('BD-000432','on','3MF10546048','https://www.on.com/ja-jp/products/the-roger-clubhouse-3mf1054/mens/dew-urchin-shoes-3MF10546048'),
('BD-000410','on','3MG31102257','https://www.on.com/ja-jp/products/cloudmuse-m-3mg3110/mens/white-dew-shoes-3MG31102257'),
('BD-000438','on','3MG10701043','https://www.on.com/ja-jp/products/cloudmonster-1-wp-m-3mg1070/mens/black-black-shoes-3MG10701043'),
('BD-000417','on','3MF30676053','https://www.on.com/ja-jp/products/cloudtilt-moon-m-3mf3067/mens/nickel-nickel-shoes-3MF30676053'),
('BD-000449','on','3MG10075244','https://www.on.com/ja-jp/products/cloudrunner-3-m-3mg1007/mens/platinum-squash-shoes-3MG10075244'),
('BD-000399','on','3MF10065033','https://www.on.com/ja-jp/products/cloud-6-wp-3mf1006/mens/espresso-black-shoes-3MF10065033'),
('BD-000413','on','3MG10422535','https://www.on.com/ja-jp/products/cloud-6-geo-wp-m-3mg1042/mens/black-lima-shoes-3MG10422535'),
('BD-000403','on','3MF10161043','https://www.on.com/ja-jp/products/cloudrock-mid-wp-3mf1016/mens/black-black-shoes-3MF10161043'),
('BD-000421','on','3MG10271392','https://www.on.com/ja-jp/products/cloudtilt-remix-m-3mg1027/mens/glacier-storm-shoes-3MG10271392'),
('BD-000392','on','3MG31214574','https://www.on.com/ja-jp/products/the-roger-wildcard-lc-m-3mg3121/mens/white-robin-shoes-3MG31214574'),
('BD-000396','on','3UG30055076','https://www.on.com/ja-jp/products/cloudboom-strike-2-u-3ug3005/unisex/white-camellia-shoes-3UG30055076'),
('BD-000428','on','3MG10106044','https://www.on.com/ja-jp/products/cloudrunner-3-wp-m-3mg1010/mens/pollen-haze-shoes-3MG10106044'),
('BD-000406','on','3MF30326007','https://www.on.com/ja-jp/products/cloudpulse-pro-m-3mf3032/mens/alloy-storm-shoes-3MF30326007'),
('BD-000389','on','3MH10335109','https://www.on.com/ja-jp/products/cloud-x-tempo-pro-m-3mh1033/mens/white-celeste-shoes-3MH10335109'),
('BD-000457','tiger','1183A872_101','https://www.onitsukatiger.com/jp/ja-jp/product/mexico-66-sd/1183a872_101.html'),
('BD-000446','tiger','1183C123_002','https://www.onitsukatiger.com/jp/ja-jp/product/mexico-66-sabot/1183c123_002.html'),
('BD-000395','tiger','1183A360_002','https://www.onitsukatiger.com/jp/ja-jp/product/mexico-66-slip-on/1183a360_002.html'),
('BD-000429','tiger','1182A705_001','https://www.onitsukatiger.com/jp/ja-jp/product/mexico-66-tgrs/1182a705_001.html'),
('BD-000448','tiger','1183A353_127','https://www.onitsukatiger.com/jp/ja-jp/product/gsm/1183a353_127.html'),
('BD-000391','tiger','1183C555_250','https://www.onitsukatiger.com/jp/ja-jp/product/tiger-corsair/1183c555_250.html'),
('BD-000453','tiger','1183C197_001','https://www.onitsukatiger.com/jp/ja-jp/product/serrano/1183c197_001.html'),
('BD-000419','tiger','1183B411_102','https://www.onitsukatiger.com/jp/ja-jp/product/edr-78/1183b411_102.html'),
('BD-000390','tiger','1183B575_100','https://www.onitsukatiger.com/jp/ja-jp/product/tiger-ally/1183b575_100.html'),
('BD-000418','tiger','1183B510_101','https://www.onitsukatiger.com/jp/ja-jp/product/ultimate-81-ex/1183b510_101.html'),
('BD-000388','tiger','1183A796_020','https://www.onitsukatiger.com/jp/ja-jp/product/dentigre-ll/1183a796_020.html'),
('BD-000444','tiger','1183B421_001','https://www.onitsukatiger.com/jp/ja-jp/product/dentigre-ls/1183b421_001.html'),
('BD-000405','tiger','1183B514_001','https://www.onitsukatiger.com/jp/ja-jp/product/mexico-rinkan/1183b514_001.html'),
('BD-000412','tiger','1183A568_100','https://www.onitsukatiger.com/jp/ja-jp/product/lawnship-3-0/1183a568_100.html'),
('BD-000440','tiger','1183C764_001','https://www.onitsukatiger.com/jp/ja-jp/product/hmr-peak/1183c764_001.html'),
('BD-000433','tiger','1183A585_001','https://www.onitsukatiger.com/jp/ja-jp/product/delegation-chunk/1183a585_001.html'),
('BD-000400','tiger','1183A809_001','https://www.onitsukatiger.com/jp/ja-jp/product/hmr-peak-g-tx/1183a809_001.html'),
('BD-000402','tiger','1183A355_002','https://www.onitsukatiger.com/jp/ja-jp/product/california-78-ex/1183a355_002.html'),
('BD-000397','tiger','1183B555_022','https://www.onitsukatiger.com/jp/ja-jp/product/moage-co/1183b555_022.html'),
('BD-000427','tiger','1183C681_201','https://www.onitsukatiger.com/jp/ja-jp/product/mexico-66-paraty/1183c681_201.html'),
('BD-000422','tiger','1183A711_100','https://www.onitsukatiger.com/jp/ja-jp/product/mexico-66-sd-slip-on/1183a711_100.html'),
('BD-000436','tiger','1183C015_205','https://www.onitsukatiger.com/jp/ja-jp/product/mexico-66-sd-vin/1183c015_205.html'),
('BD-000451','tiger','1182A744_001','https://www.onitsukatiger.com/jp/ja-jp/product/mudelle/1182a744_001.html'),
('BD-000393','tiger','1183C528_001','https://www.onitsukatiger.com/jp/ja-jp/product/hmr-peak-lo-g-tx/1183c528_001.html'),
('BD-000408','tiger','1181A459_001','https://www.onitsukatiger.com/jp/ja-jp/product/tiger-corsair-deluxe/1181a459_001.html'),
('BD-000411','tiger','1183A803_001','https://www.onitsukatiger.com/jp/ja-jp/product/gsm-sd/1183a803_001.html'),
('BD-000439','tiger','1183B969_001','https://www.onitsukatiger.com/jp/ja-jp/product/sclaw/1183b969_001.html'),
('BD-000425','tiger','1183C154_001','https://www.onitsukatiger.com/jp/ja-jp/product/sclaw-mt/1183c154_001.html'),
('BD-000404','tiger','1181A181_001','https://www.onitsukatiger.com/jp/ja-jp/product/tiger-slip-on-deluxe/1181a181_001.html'),
('BD-000415','tiger','1182A207_007','https://www.onitsukatiger.com/jp/ja-jp/product/delegation-chunk-w/1182a207_007.html'),
('BD-000454','nike','IV6425-060','https://www.nike.com/jp/t/%E3%83%8A%E3%82%A4%E3%82%AD-%E3%82%A8%E3%82%A2-%E3%83%9E%E3%83%83%E3%82%AF%E3%82%B9-95-%E3%83%93%E3%83%83%E3%82%B0%E3%83%90%E3%83%96%E3%83%AB-%E3%83%97%E3%83%AC%E3%83%9F%E3%82%A2%E3%83%A0-%E3%83%A1%E3%83%B3%E3%82%BA%E3%82%B7%E3%83%A5%E3%83%BC%E3%82%BA-RLsmNyhi/IV6425-060'),
('BD-000443','nike','IM9605-002','https://www.nike.com/jp/t/%E3%83%8A%E3%82%A4%E3%82%AD-%E3%82%A8%E3%82%A2-%E3%83%9E%E3%83%83%E3%82%AF%E3%82%B9-95-%E3%83%93%E3%83%83%E3%82%B0%E3%83%90%E3%83%96%E3%83%AB-%E3%83%A1%E3%83%B3%E3%82%BA%E3%82%B7%E3%83%A5%E3%83%BC%E3%82%BA-S4QXJPYi/IM9605-002'),
('BD-000434','nike','IW1241-100','https://www.nike.com/jp/t/%E3%83%8A%E3%82%A4%E3%82%AD-%E3%82%A8%E3%82%A2-%E3%83%9E%E3%83%83%E3%82%AF%E3%82%B9-95-%E3%83%93%E3%83%83%E3%82%B0-%E3%83%90%E3%83%96%E3%83%AB-se-%E3%83%A1%E3%83%B3%E3%82%BA%E3%82%B7%E3%83%A5%E3%83%BC%E3%82%BA-DlqKpCOY/IW1241-100'),
('BD-000447','nike','IQ9438-001','https://www.nike.com/jp/t/%E3%83%8A%E3%82%A4%E3%82%AD-%E3%82%A8%E3%82%A2-%E3%83%9E%E3%83%83%E3%82%AF%E3%82%B9-90-%E3%83%97%E3%83%AC%E3%83%9F%E3%82%A2%E3%83%A0-scorpion-%E3%83%A1%E3%83%B3%E3%82%BA%E3%82%B7%E3%83%A5%E3%83%BC%E3%82%BA-dRq4V8lX/IQ9438-001'),
('BD-000416','nike','IM9624-001','https://www.nike.com/jp/t/%E3%83%8A%E3%82%A4%E3%82%AD-%E3%82%A8%E3%82%A2-%E3%83%9E%E3%83%83%E3%82%AF%E3%82%B9-%E3%83%97%E3%83%A9%E3%82%B9-%E3%83%97%E3%83%AC%E3%83%9F%E3%82%A2%E3%83%A0-scorpion-%E3%83%A1%E3%83%B3%E3%82%BA%E3%82%B7%E3%83%A5%E3%83%BC%E3%82%BA-oFqtq4sD/IM9624-001'),
('BD-000409','nike','IQ7635-003','https://www.nike.com/jp/t/%E3%82%A8%E3%82%A2-%E3%83%AA%E3%82%AD%E3%83%83%E3%83%89-%E3%83%9E%E3%83%83%E3%82%AF%E3%82%B9-%E3%83%A1%E3%83%B3%E3%82%BA%E3%82%B7%E3%83%A5%E3%83%BC%E3%82%BA-GMtFcOPr/IQ7635-003'),
('BD-000430','nike','604133-050','https://www.nike.com/jp/t/%E3%83%8A%E3%82%A4%E3%82%AD-%E3%82%A8%E3%82%A2-%E3%83%9E%E3%83%83%E3%82%AF%E3%82%B9-%E3%83%97%E3%83%A9%E3%82%B9-%E3%83%A1%E3%83%B3%E3%82%BA%E3%82%B7%E3%83%A5%E3%83%BC%E3%82%BA-XMTNj9/604133-050'),
('BD-000401','nike','DH8010-001','https://www.nike.com/jp/t/%E3%83%8A%E3%82%A4%E3%82%AD-%E3%82%A8%E3%82%A2-%E3%83%9E%E3%83%83%E3%82%AF%E3%82%B9-90-%E3%82%A6%E3%82%A3%E3%83%A1%E3%83%B3%E3%82%BA%E3%82%B7%E3%83%A5%E3%83%BC%E3%82%BA-Dx8WCH/DH8010-001'),
('BD-000394','nike','IH4119-013','https://www.nike.com/jp/t/%E3%83%8A%E3%82%A4%E3%82%AD-%E3%82%A8%E3%82%A2-%E3%83%9E%E3%83%83%E3%82%AF%E3%82%B9-dn8-%E3%83%A1%E3%83%B3%E3%82%BA%E3%82%B7%E3%83%A5%E3%83%BC%E3%82%BA-ptI7Jzcc/IH4119-013'),
('BD-000423','nike','IO3037-100','https://www.nike.com/jp/t/%E3%83%8A%E3%82%A4%E3%82%AD-%E3%82%A8%E3%82%A2-%E3%83%9E%E3%83%83%E3%82%AF%E3%82%B9-tl-2-5-%E3%83%A1%E3%83%B3%E3%82%BA%E3%82%B7%E3%83%A5%E3%83%BC%E3%82%BA-fj1xzq9t/IO3037-100'),
('BD-000455','adidas','B75806','https://www.adidas.jp/%E3%82%B5%E3%83%B3%E3%83%90-og-samba-og/B75806.html'),
('BD-000426','adidas','JP9651','https://www.adidas.jp/%E3%82%BF%E3%83%90%E3%82%B3-tobacco/JP9651.html'),
('BD-000441','adidas','IE5897','https://www.adidas.jp/%E3%83%8F%E3%83%B3%E3%83%89%E3%83%9C%E3%83%BC%E3%83%AB-%E3%82%B9%E3%83%9A%E3%83%84%E3%82%A3%E3%82%A2%E3%83%AB-handball-spezial/IE5897.html'),
('BD-000407','adidas','KJ0641','https://www.adidas.jp/%E3%83%8F%E3%83%B3%E3%83%89%E3%83%9C%E3%83%BC%E3%83%AB-%E3%82%B9%E3%83%9A%E3%83%84%E3%82%A3%E3%82%A2%E3%83%AB-%E3%83%AD%E3%83%BC%E3%83%95%E3%82%A1%E3%83%BC--handball-spezial-loafer/KJ0641.html'),
('BD-000450','adidas','IE7002','https://www.adidas.jp/%E3%82%AC%E3%82%BC%E3%83%AB-%E3%82%A4%E3%83%B3%E3%83%89%E3%82%A2-gazelle-indoor/IE7002.html'),
('BD-000414','adidas','JI1349','https://www.adidas.jp/sambae-w/JI1349.html'),
('BD-000437','adidas','CQ2809','https://www.adidas.jp/%E3%82%AA%E3%83%AA%E3%82%B8%E3%83%8A%E3%83%AB%E3%82%B9-%E3%82%AC%E3%82%BC%E3%83%AB-%EF%BC%BBgazelle%EF%BC%BD/CQ2809.html'),
('BD-000431','adidas','IE0876','https://www.adidas.jp/%E3%82%AC%E3%82%BC%E3%83%AB%E3%83%9C%E3%83%BC%E3%83%AB%E3%83%89-gazelle-bold/IE0876.html'),
('BD-000398','adidas','KI0011','https://www.adidas.jp/japan-for-japan/KI0011.html'),
('BD-000420','adidas','JQ0597','https://www.adidas.jp/%E3%83%88%E3%83%BC%E3%82%AD%E3%83%A7%E3%83%BC--tokyo/JQ0597.html'),
('BD-000333','on','3MG30045153','https://www.on.com/ja-jp/products/cloudvista-3-m-3mg3004/mens/ivory-wash-shoes-3MG30045153'),
('BD-000001','tiger','1183C102_105','https://www.onitsukatiger.com/jp/ja-jp/product/mexico-66/1183c102_105.html');
create table burando_import.day_run(
 day date primary key, started timestamptz not null default now(), fx bigint,
 usd numeric, jpy numeric, fx_date date, finished timestamptz
);
create table burando_import.sweep(
 day date not null references burando_import.day_run(day),code text not null,
 vendor text not null,sku text,url text, req bigint, inventory bigint,
 requested timestamptz, stage text not null default 'queued',observed jsonb,
 done timestamptz, primary key(day,code)
);
create index sweep_ready on burando_import.sweep(day,stage,code);
create table burando_import.suspended(code text primary key, since date, reason text);
revoke all on all tables in schema burando_import from public,anon,authenticated;
alter table burando_import.links enable row level security;
alter table burando_import.day_run enable row level security;
alter table burando_import.sweep enable row level security;
alter table burando_import.suspended enable row level security;

create function burando_import.pickup() returns void language plpgsql security invoker set search_path='' as $job$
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
   if j.vendor='uq' then
     if j.sku !~ '^E[0-9]{6}-[0-9]{3}/[0-9]{2}$' then raise exception 'Invalid ref'; end if;
     remote:='https://www.uniqlo.com/jp/api/commerce/v5/ja/products/'||replace(j.sku,'/','/price-groups/');
   end if;
   update burando_import.sweep set req=net.http_get(remote||case when vendor='uq' then '?httpFailure=true' else '' end,timeout_milliseconds:=18000),
   inventory=case when vendor='uq' then net.http_get(remote||'/l2s?withPrices=true&withStocks=true&includePreviousPrice=true&httpFailure=true',timeout_milliseconds:=18000) end,
   requested=clock_timestamp(),stage='sent' where day=d and code=j.code;
 end loop;
end $job$;
create function burando_import.start_day() returns boolean language plpgsql security invoker set search_path='' as $job$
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
      when l.vendor='adidas' then 'manual_source' when l.vendor is not null then 'queued' else 'unlinked' end
 from public.products p left join burando_import.links l using(code)
 where p.active or exists(select from burando_import.suspended s where s.code=p.code);
 perform cron.schedule('burando-fetch','3 seconds','select burando_import.pickup()');
 perform burando_import.pickup();
 return true;
end $job$;
revoke all on all functions in schema burando_import from public,anon,authenticated;
