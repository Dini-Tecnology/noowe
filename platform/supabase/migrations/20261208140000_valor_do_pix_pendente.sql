-- Reteste 08/12: no detalhe do pedido Quick com Pix pendente, o "Total" mostrava o consumo (R$ 32,00), não o Pix com a gorjeta.
-- O valor cobrado só existe na cobrança pendente; o cliente não lê gateway_transactions, então lê por aqui (só o próprio pedido).
create or replace function public.customer_order_pending_charge(p_order_id uuid)
returns bigint language sql stable security definer set search_path = public, pg_temp as $$
  select g.amount_cents from public.gateway_transactions g
    join public.orders o on o.id = g.order_id
    where g.order_id = p_order_id and o.customer_id = auth.uid() and g.status = 'pending'
    order by g.created_at desc limit 1
$$;
revoke all on function public.customer_order_pending_charge(uuid) from public, anon;
grant execute on function public.customer_order_pending_charge(uuid) to authenticated;
