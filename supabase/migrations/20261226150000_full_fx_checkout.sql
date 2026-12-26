CREATE OR REPLACE FUNCTION public.burando_create_order(p_order jsonb, p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare saved public.orders; existing public.orders; item jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_order->>'idempotency_key',0));
 select * into existing from public.orders where idempotency_key=p_order->>'idempotency_key';
 if found then
   if existing.request_hash is distinct from p_order->>'request_hash' or existing.lookup_token_hash is distinct from p_order->>'lookup_token_hash' then
     raise exception 'Idempotency conflict';
   end if;
   return jsonb_build_object('order_code',existing.order_code,'total',existing.total,'total_uzs',existing.total_uzs,'payment_status',existing.payment_status,'order_status',existing.order_status,'payment_plan',existing.payment_plan,'deposit_uzs',existing.deposit_uzs,'balance_uzs',existing.balance_uzs);
 end if;
 if jsonb_array_length(p_items)=0 then raise exception 'Empty cart'; end if;
 if p_order->>'payment_plan'='full' and p_order->>'exchange_rate' is not null then
  if (p_order->>'exchange_rate')::numeric <= 0 or (p_order->>'exchange_date')::date is null
   or p_order->>'exchange_source' is distinct from 'CBU'
   or (p_order->>'total_uzs')::numeric is distinct from round((p_order->>'total')::numeric*(p_order->>'exchange_rate')::numeric)
   or p_order->>'deposit_uzs' is not null or p_order->>'balance_uzs' is not null
  then raise exception 'Full total mismatch'; end if;
 elsif coalesce(p_order->>'payment_plan','full') <> 'split_50' and (p_order->>'total_uzs')::numeric is distinct from
   (select case when bool_and(value->>'unit_price_uzs' is not null) then sum((value->>'line_total_uzs')::numeric) else null end from jsonb_array_elements(p_items))
 then raise exception 'UZS total mismatch'; end if;
 if coalesce(p_order->>'payment_plan','full')='split_50' then
  if (p_order->>'total_uzs')::numeric is distinct from round((p_order->>'total')::numeric*(p_order->>'exchange_rate')::numeric)
   or (p_order->>'deposit_uzs')::numeric is distinct from round((p_order->>'total_uzs')::numeric/2)
   or (p_order->>'balance_uzs')::numeric is distinct from (p_order->>'total_uzs')::numeric-(p_order->>'deposit_uzs')::numeric
   or (select sum((value->>'line_total')::numeric) from jsonb_array_elements(p_items)) is distinct from (p_order->>'total')::numeric
  then raise exception 'Split total mismatch'; end if;
 end if;
 insert into public.orders(payment_plan,exchange_rate,exchange_date,exchange_source,deposit_uzs,balance_uzs,order_code,telegram_user_id,telegram_username,telegram_verified,customer_language,customer_name,phone,backup_phone,address,comment,total,total_uzs,currency,payment_method,payment_status,order_status,lookup_token_hash,idempotency_key,request_hash)
 values(coalesce(p_order->>'payment_plan','full'),(p_order->>'exchange_rate')::numeric,(p_order->>'exchange_date')::date,p_order->>'exchange_source',(p_order->>'deposit_uzs')::numeric,(p_order->>'balance_uzs')::numeric,p_order->>'order_code',p_order->>'telegram_user_id',p_order->>'telegram_username',(p_order->>'telegram_verified')::boolean,coalesce(p_order->>'customer_language','uz'),p_order->>'customer_name',p_order->>'phone',p_order->>'backup_phone',p_order->>'address',p_order->>'comment',(p_order->>'total')::numeric,(p_order->>'total_uzs')::numeric,'USD','manual','awaiting_payment','awaiting_payment',p_order->>'lookup_token_hash',p_order->>'idempotency_key',p_order->>'request_hash') returning * into saved;
 for item in select * from jsonb_array_elements(p_items) loop
 insert into public.order_items(order_id,product_code,title,image,size,color,qty,unit_price,line_total,unit_price_uzs,line_total_uzs)
 values(saved.id,item->>'product_code',item->>'title',item->>'image',item->>'size',item->>'color',(item->>'qty')::integer,(item->>'unit_price')::numeric,(item->>'line_total')::numeric,(item->>'unit_price_uzs')::numeric,(item->>'line_total_uzs')::numeric);
 end loop;
 return jsonb_build_object('order_code',saved.order_code,'total',saved.total,'total_uzs',saved.total_uzs,'payment_status',saved.payment_status,'order_status',saved.order_status,'payment_plan',saved.payment_plan,'deposit_uzs',saved.deposit_uzs,'balance_uzs',saved.balance_uzs);
end $function$;
