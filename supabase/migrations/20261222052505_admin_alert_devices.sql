-- Private device registrations and sender identity. Only the backend can access them.
create table public.admin_alert_sender (
 id int primary key check(id=1), signing_key text not null
);
create table public.admin_alert_devices (
 endpoint_id text primary key, device jsonb not null, expires timestamptz not null default now()+interval '60 days'
);
alter table public.admin_alert_devices enable row level security;
alter table public.admin_alert_sender enable row level security;
revoke all on public.admin_alert_devices,public.admin_alert_sender from public,anon,authenticated;
grant select,insert on public.admin_alert_sender to service_role;
grant select,insert,delete,update on public.admin_alert_devices to service_role;
create function public.queue_review_notice() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.state='pending' then
   insert into public.notification_outbox(order_id,audience,message)
   select new.order_id,'admin','BURANDO · '||o.order_code||E'\nYangi izoh · '||new.sku||' · '||new.stars||E'/5\n'||new.id
   from public.orders o where o.id=new.order_id and o.order_status='delivered' and o.payment_status='paid';
 end if;
 return new;
end $$;
revoke all on function public.queue_review_notice() from public,anon,authenticated;
create trigger burando_review_alert after insert on public.burando_feedback for each row execute function public.queue_review_notice();
notify pgrst,'reload schema';
