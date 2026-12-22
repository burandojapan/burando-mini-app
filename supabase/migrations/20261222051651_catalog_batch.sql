-- Network responses are read only for request IDs belonging to this run.
-- The queue holds normalized offers only, never HTML or customer data.
create or replace function burando_import.read_batch(batch int default 32)
returns integer language plpgsql security invoker set search_path='' as $fn$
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
      if t.vendor='uq' then
        if t.ic=200 and (t.detail::jsonb->>'status'='ok') and (t.stock::jsonb->>'status'='ok') then
           b:=burando_import.uq_item(t.sku,t.detail::jsonb->'result',t.stock::jsonb->'result');
        end if;
      else b:=burando_import.shoe_item(t.vendor,t.sku,t.detail); end if;
    elsif t.hc in (404,410) and (t.vendor<>'uq' or t.ic in (404,410)) then
      -- Require corroboration before removing a missing, moved or localized page.
      b:=jsonb_build_object('state','missing');
    end if;
    update burando_import.sweep set observed=b,stage=case when b->>'state'='ok' then 'ready'
      when b->>'state'='out' then 'out'
      when b->>'state'='missing' then 'missing'
      when b->>'state'='mixed' then 'mixed'
      when t.hc=200 and (t.vendor<>'uq' or t.ic=200) then 'unverified' else 'transport' end where day=d and code=t.code;
   exception when others then
    update burando_import.sweep set stage='unverified' where day=d and code=t.code;
   end;
   k:=k+1;
 end loop;
 return k;
end $fn$;
revoke all on function burando_import.read_batch(integer) from public,anon,authenticated;
-- Restrict the scheduled HTTP client to the database owner, not storefront roles.
revoke usage on schema net from public,anon,authenticated;
create function burando_import.collect() returns void language plpgsql security invoker set search_path='' as $f$
begin
  perform burando_import.read_batch();
  if not exists(select from burando_import.sweep where day=(now() at time zone 'Asia/Tokyo')::date and stage in ('sent','queued'))
  and exists(select from cron.job where jobname='burando-collect') then
    perform cron.unschedule('burando-collect');
  end if;
end $f$;
revoke all on function burando_import.collect() from public, anon, authenticated;
select cron.schedule('burando-collect','10 seconds','select burando_import.collect()');
