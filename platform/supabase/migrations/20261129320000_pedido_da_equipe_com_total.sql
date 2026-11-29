-- S1-4 (validação de 29/11): o pedido lançado pela equipe ficava com subtotal_cents/total_cents nulos, porque
-- place_order só grava os campos antigos em reais. Pedido de mesa leva o total dos itens; a taxa vai na conta.
create or replace function public.restaurant_place_table_order(p_table_id uuid, p_items jsonb, p_idempotency_key uuid)
returns jsonb language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_table public.tables; v_session public.table_sessions; v_customer uuid; v_order jsonb; v_existing uuid;
begin
  if p_idempotency_key is null then raise exception 'Idempotency key required' using errcode = '22023'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Escolha ao menos um item' using errcode = '22023'; end if;
  select * into v_table from public.tables where id = p_table_id;
  if v_table.id is null then raise exception 'Mesa não encontrada' using errcode = 'P0002'; end if;
  perform private.require_restaurant_role(v_table.restaurant_id, array['owner','manager','waiter','maitre']::public.user_roles_role_enum[]);
  select * into v_session from public.table_sessions where table_id = p_table_id and status = 'active' order by created_at desc limit 1;
  if v_session.id is null then raise exception 'Abra a mesa antes de lançar o pedido' using errcode = 'P0001'; end if;
  -- Reenvio com a mesma chave devolve o mesmo pedido (invariante 10).
  select id into v_existing from public.orders where table_session_id = v_session.id and metadata->>'staff_request_id' = p_idempotency_key::text;
  if v_existing is not null then return jsonb_build_object('id', v_existing, 'idempotentReplay', true); end if;
  select tsp.user_id into v_customer from public.table_session_participants tsp
    where tsp.table_session_id = v_session.id and tsp.user_id is not null order by tsp.is_host desc, tsp.joined_at limit 1;
  v_order := public.place_order(v_table.restaurant_id, 'dine_in', p_items, p_table_id, null, null, v_customer);
  update public.orders o set table_session_id = v_session.id,
      metadata = coalesce(o.metadata, '{}'::jsonb) || jsonb_build_object('staff_request_id', p_idempotency_key, 'placed_by_staff', auth.uid()),
      subtotal_cents = t.cents, total_cents = t.cents,
      service_fee_cents = coalesce(o.service_fee_cents, 0), discount_cents = coalesce(o.discount_cents, 0), tip_cents = coalesce(o.tip_cents, 0),
      updated_at = now()
    from (select coalesce(sum(oi.total_price_cents), 0)::bigint as cents from public.order_items oi
          where oi.order_id = (v_order->>'id')::uuid and oi.status::text <> 'cancelled') t
    where o.id = (v_order->>'id')::uuid;
  perform private.log_audit(v_table.restaurant_id, 'order.placed_by_staff', 'order', (v_order->>'id')::uuid, 'Pedido lançado pela equipe', null, null);
  return v_order || jsonb_build_object('idempotentReplay', false);
end $$;
revoke all on function public.restaurant_place_table_order(uuid, jsonb, uuid) from public, anon;
grant execute on function public.restaurant_place_table_order(uuid, jsonb, uuid) to authenticated, service_role;

-- Pedidos da equipe já lançados sem total.
update public.orders o set subtotal_cents = t.cents, total_cents = t.cents,
    service_fee_cents = coalesce(o.service_fee_cents, 0), discount_cents = coalesce(o.discount_cents, 0), tip_cents = coalesce(o.tip_cents, 0)
  from (select oi.order_id, coalesce(sum(oi.total_price_cents) filter (where oi.status::text <> 'cancelled'), 0)::bigint as cents
        from public.order_items oi group by oi.order_id) t
  where t.order_id = o.id and o.total_cents is null and o.metadata ? 'placed_by_staff';
