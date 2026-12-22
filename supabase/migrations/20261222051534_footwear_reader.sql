create or replace function burando_import.shoe_item(brand text, key_sku text, html text)
returns jsonb language plpgsql immutable strict set search_path='' as $read$
declare src jsonb; product jsonb; offer jsonb; alts jsonb:='[]'; pics jsonb:='[]'; attrs jsonb; 
 price_now int; before int; discounted bool:=false; av text; part text; title text; maxpics int;
begin
 if length(html)>4200000 or length(html)<6000 or key_sku !~ '^[A-Z0-9_-]+$' then return null; end if;
 if brand='tiger' then
   select x into product from (select split_part(v,'</script>',1)::jsonb x from
     unnest(string_to_array(html,'<script type="application/ld+json">')) v where left(trim(v),1)='{') a
     where x->>'sku'=key_sku and x->>'@type'='Product' limit 1;
   if product is null then return null; end if;
   offer:=product->'offers';title:=product->>'color';
   select jsonb_agg(pic||'?wid=1150&hei=863&fmt=jpg' order by seq) into pics from
      (select m[1] pic,min(n) seq from regexp_matches(html,'(https://asics\.scene7\.com/is/image/asics/'||key_sku||'_[A-Z0-9_-]+)','g')
       with ordinality set1(m,n) group by m[1]) u;
   begin
    part:=split_part(split_part(html,'const color_json = ''',2),'''',1);
    if part<>'' then
      attrs:=(('"'||part||'"')::jsonb#>>'{}')::jsonb;
      select jsonb_agg(jsonb_build_object('name',v->>'color','sku',k,'image',
             'https://asics.scene7.com/is/image/asics/'||(v->>'image')||'?wid=1150&hei=863&fmt=jpg') order by k) into alts
      from jsonb_each(attrs) a(k,v) where k<>key_sku and k ~ '^[0-9]{4}[A-Z][0-9]{3}_[0-9]{3}$'
        and v->>'sku'=k and v->>'image' ~ ('^'||k||'_[A-Z0-9_-]+$') and length(v->>'color') between 1 and 120;
    end if;
   exception when others then alts:='[]'; end;
   part:=substring(html,'class="old-price"[^>]*>(.{0,245})');
   before:=replace(substring(part,'[￥¥]([0-9,]+)'),',','')::int;
 elsif brand='on' then
   src:=split_part(split_part(html,'<script id="json-ld" type="application/ld+json">',2),'</script>',1)::jsonb;
   select v into product from jsonb_array_elements(src->'@graph') g cross join lateral jsonb_array_elements(g->'hasVariant') v
      where v->>'sku'=key_sku limit 1;
   if product is null then return null; end if;
   offer:=product->'offers';title:=product->>'color';
   select jsonb_agg(jsonb_build_object('name',v->>'color','sku',v->>'sku','image',(v->>'image')||'?fm=webp&w=1060',
     'out', coalesce(v#>>'{offers,availability}'='https://schema.org/OutOfStock',false))) into alts
     from jsonb_array_elements(src->'@graph') g cross join lateral jsonb_array_elements(g->'hasVariant') v
     where v->>'sku'<>key_sku and v->>'image' like 'https://images.ctfassets.net/hnk2vsx53n6l/%'
       and v->>'sku' ~ '^[A-Za-z0-9-]+$' and length(v->>'color') between 1 and 120;
   part:=split_part(split_part(html,'data-wk-name="pdpGallery"',2),'data-test-id="purchasePod',1);
   maxpics:=least(60,coalesce(substring(part,'製品画像 ([0-9]+)枚')::int,12));
   select jsonb_agg(src1||'?fm=webp&w=1100' order by n) into pics from (
     select m[1] src1,min(ix) n from regexp_matches(part,'(https://images\.ctfassets\.net/hnk2vsx53n6l/[^" ?<>]+\.(?:png|jpg|webp))','g')
     with ordinality a(m,ix)
     where not exists(select 1 from jsonb_array_elements(alts) z where split_part(z->>'image','?',1)=m[1])
     group by m[1] order by 2 limit maxpics) f;
   before:=replace(substring(html,'<del[^>]*>[^<]{0,20}[￥¥]([0-9,]+)'),',','')::int;
 elsif brand='nike' then
   src:=split_part(split_part(html,'<script id="__NEXT_DATA__" type="application/json">',2),'</script>',1)::jsonb->'props'->'pageProps';
   product:=src->'selectedProduct';
   if product->>'styleColor' is distinct from key_sku or product#>>'{prices,currency}' is distinct from 'JPY' then return null; end if;
   price_now:=(product#>>'{prices,currentPrice}')::numeric;before:=(product#>>'{prices,initialPrice}')::numeric;
   av:=product->>'statusModifier';title:=product->>'colorDescription';
   if av='SOLD_OUT' then return '{"state":"out"}'; end if;
   if coalesce(av,'') not like 'BUYABLE%' then return null; end if;
   select jsonb_agg(url order by num) into pics
     from (select c#>>'{properties,portrait,url}' url,idx num from jsonb_array_elements(product->'contentImages') with ordinality a(c,idx)
       where c->>'cardType'='image' and c#>>'{properties,portrait,url}' like 'https://static.nike.com/a/images/%') i;
   select jsonb_agg(jsonb_build_object('name',v->>'colorDescription','sku',v->>'styleColor','image',v->>'portraitImg','out',v->>'statusModifier'='SOLD_OUT')) into alts
     from jsonb_array_elements(src->'colorwayImages') v where v->>'styleColor'<>key_sku
      and v->>'portraitImg' like 'https://static.nike.com/a/images/%' and length(v->>'colorDescription') between 1 and 120;
 else return null; end if;
 if brand<>'nike' then
   if offer->>'priceCurrency' is distinct from 'JPY' then return null; end if;
   if offer->>'availability'='https://schema.org/OutOfStock' then return '{"state":"out"}'::jsonb; end if;
   if offer->>'availability' is distinct from 'https://schema.org/InStock' then return null; end if;
   price_now:=(offer->>'price')::numeric;
 end if;
 if price_now is null or price_now<100 or price_now>1000000 then return null; end if;
 return jsonb_build_object('state','ok','yen',price_now,'was',case when before>price_now then before end,
 'promo',coalesce(before>price_now,false),'extra',coalesce(pics,'[]'),'options',coalesce(alts,'[]'),'label',title);
end $read$;
revoke all on function burando_import.shoe_item(text,text,text) from public,anon,authenticated;
