-- Men’s Cloudtilt, selected by the store owner.
insert into burando_import.links values ('BD-000385','on','3ME10105217','https://www.on.com/ja-jp/products/cloudtilt-m-3me1010/mens/grain-white-shoes-3ME10105217') on conflict (code) do nothing;
update public.products set description=replace(description,'ayollar','erkaklar'),
 description_uz=replace(description_uz,'ayollar','erkaklar'),
 description_ru=replace(description_ru,'женские','мужские')
 where code='BD-000385' and name='On Cloudtilt';
-- This job starts once at 12:00 JST. The short-lived workers drain the
-- queue and stop. Daily audit state prevents a second sweep on retries.
create function burando_import.finish_batch() returns void language plpgsql security invoker set search_path='' as $$
declare d date:=(now() at time zone 'Asia/Tokyo')::date;
begin
 if not pg_try_advisory_xact_lock(785981010019) then return; end if;
 perform burando_import.read_batch(55);
 update burando_import.sweep s set stage='confirmed_missing' where s.day=d and s.stage='missing'
   and exists (select from burando_import.sweep prev where prev.day=d-1 and prev.code=s.code and prev.sku=s.sku
       and prev.stage in ('missing','hidden','confirmed_missing') and prev.observed->>'state'='missing');
 perform burando_import.publish(80);
 if not exists(select from burando_import.sweep where day=d and stage in('queued','sent','ready','out','confirmed_missing'))
   or exists(select from burando_import.day_run where day=d and now()-started>interval '3 hours') then
    update burando_import.day_run set finished=now() where day=d;
    if exists(select from cron.job where jobname='burando-finish') then perform cron.unschedule('burando-finish'); end if;
 end if;
end $$;
create function burando_import.noon() returns void language plpgsql security invoker set search_path='' as $$
begin
 if burando_import.start_day() then
   perform cron.schedule('burando-finish','15 seconds','select burando_import.finish_batch()');
 end if;
end $$;
revoke all on function burando_import.finish_batch(),burando_import.noon() from public,anon,authenticated;
select cron.schedule('burando-japan-noon','0 3 * * *','select burando_import.noon()');
