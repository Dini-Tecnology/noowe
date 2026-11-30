-- ADR-036 (29/11): pedido Quick parado não fica "em andamento" para sempre.
-- A varredura já cancelava cobrança expirada, aceite sem resposta e restaurante fechado antes do preparo. Faltavam:
--   5. sem pagamento e sem validade da cobrança (balcão, por exemplo): cancela no prazo, sem dinheiro envolvido;
--   6. pago e não finalizado pela cozinha no prazo: cancela e estorna, como as regras 2 e 3. No Quick a entrega só
--      existe com a conferência e o código de retirada, então o sistema não marca como entregue sem prova.
-- O prazo é do restaurante (restaurant_model_policies.stale_order_hours); o gerente recebe uma tarefa.

alter table public.restaurant_model_policies
  add column if not exists stale_order_hours integer not null default 12
  check (stale_order_hours between 1 and 168);
comment on column public.restaurant_model_policies.stale_order_hours is
  'Horas sem pagamento (desde o pedido) ou sem finalizar (desde o pagamento) até o Quick cancelar o pedido; pago é estornado.';

insert into private.event_catalog(event_type, task_type, primary_roles, manager_joins, push_policy, priority, completion)
values ('quick_order.stale_refund', 'notice', '{manager}', true, 'always', 1, 'manual')
on conflict (event_type) do nothing;

do $mig$
declare v_def text; v_old text := $q$  return v_count;
end $q$;
begin
  v_def := pg_get_functiondef('private.quick_service_sweep(uuid)'::regprocedure);
  if position('quick_order.stale_refund' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'quick_service_sweep mudou'; end if;
  execute replace(v_def, v_old, $q$  -- 5. Sem pagamento e sem validade da cobrança: cancela no prazo (nada a estornar).
  for v_order in
    select * from public.orders
    where restaurant_id = p_restaurant_id and service_model = 'quick_service'
      and payment_status = 'pending' and fulfillment_status = 'received' and payment_expires_at is null
      and created_at + make_interval(hours => v_policy.stale_order_hours) < now()
    for update skip locked
  loop
    perform private.quick_cancel_order(v_order.id, 'Pedido sem pagamento no prazo', null, 'quick_order.unpaid_expired');
    v_count := v_count + 1;
  end loop;

  -- 6. Pago e não finalizado no prazo: cancela e estorna. Agendado conta a partir do horário marcado.
  for v_order in
    select * from public.orders
    where restaurant_id = p_restaurant_id and service_model = 'quick_service'
      and payment_status = 'confirmed' and fulfillment_status in ('received', 'accepted', 'preparing', 'checking')
      and greatest(paid_at, coalesce(pickup_slot_start, paid_at)) + make_interval(hours => v_policy.stale_order_hours) < now()
    for update skip locked
  loop
    perform private.quick_cancel_order(v_order.id, 'Pedido pago não finalizado pela cozinha no prazo; valor estornado',
      null, 'quick_order.stale_refund');
    perform private.emit_event_safe(v_order.restaurant_id, 'quick_order.stale_refund', 'quick_order.stale_refund:' || v_order.id,
      'order', v_order.id, jsonb_build_object(
        'title', 'Pedido estornado por falta de baixa',
        'detail', 'O pedido ' || coalesce(v_order.pickup_code, v_order.order_number::text, '') || ' ficou '
          || v_policy.stale_order_hours || ' h sem ser finalizado e o valor voltou ao cliente.',
        'orderId', v_order.id));
    v_count := v_count + 1;
  end loop;

  return v_count;
end $q$);
end $mig$;
