DO $migration$
DECLARE
  c text := (select pg_get_constraintdef(oid) from pg_constraint where conrelid='public.orders'::regclass and conname='split_payment_snapshot_valid');
  f text := pg_get_functiondef('public.burando_create_order(jsonb,jsonb)'::regprocedure);
  old_check text := $a$exchange_source = 'CBU'::text$a$;
  old_guard text := $a$p_order->>'exchange_source' is distinct from 'CBU'$a$;
BEGIN
  if c is null or strpos(c,old_check)=0 or strpos(f,old_guard)=0 then raise exception 'Review FX rules before migrating'; end if;
  execute replace(f,old_guard,$a$(p_order->>'exchange_source' is distinct from 'CBU' and (p_order->>'exchange_source' is distinct from 'BURANDO' or (p_order->>'exchange_rate')::numeric is distinct from 12000))$a$);
  execute 'alter table public.orders drop constraint split_payment_snapshot_valid, add constraint split_payment_snapshot_valid ' || replace(c,old_check,$a$(exchange_source = 'CBU'::text OR (exchange_source = 'BURANDO' AND exchange_rate = 12000))$a$);
END $migration$;
