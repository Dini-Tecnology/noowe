-- Reteste de 27/11, RV-05 (decisão provisória de 29/11): no Quick de restaurante sem pagamento online, qualquer
-- valor vira "Pague no balcão" (antes só abaixo de R$ 5; acima, o checkout travava). Continua sem entrar em
-- produção até o caixa confirmar (invariante 6).
create or replace function private.quick_counter_allowed(p_order public.orders)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select coalesce(p_order.total_cents, 0) < private.online_minimum_cents()
    or private.payment_mode(p_order.restaurant_id, 'simulate_order_payment') = 'unavailable'
$$;
revoke all on function private.quick_counter_allowed(public.orders) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.customer_quick_pay_at_counter(p_order_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare o public.orders;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into o from public.orders where id = p_order_id and customer_id = auth.uid() for update;
  if o.id is null or o.service_model is distinct from 'quick_service' then raise exception 'Pedido não encontrado' using errcode = 'P0002'; end if;
  if o.payment_status <> 'pending' or o.fulfillment_status in ('cancelled', 'not_picked_up') then
    raise exception 'Este pedido não aguarda pagamento' using errcode = 'P0001'; end if;
  if not private.quick_counter_allowed(o) then
    raise exception 'Este pedido pode ser pago pelo app' using errcode = 'P0001'; end if;
  update public.orders set metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('pay_at_counter', true),
    payment_expires_at = null, updated_at = now() where id = o.id;
  return jsonb_build_object('orderId', o.id, 'orderNumber', coalesce(o.pickup_code, o.order_number), 'totalCents', o.total_cents, 'payAtCounter', true);
end $function$;
