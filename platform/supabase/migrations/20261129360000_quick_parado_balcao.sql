-- ADR-036, ajuste de 29/11: pedido pago no balcão (dinheiro ou maquininha, provider 'manual') não é estornado sozinho.
-- O estorno automático de um pagamento presencial registra saída da gaveta sem que ninguém devolva o dinheiro, e o
-- caixa fecha faltando. Nesse caso o gerente recebe a tarefa de confirmar a entrega ou cancelar e devolver o valor.

insert into private.event_catalog(event_type, task_type, primary_roles, manager_joins, push_policy, priority, completion)
values ('quick_order.stale_counter', 'action', '{manager}', true, 'always', 1, 'manual')
on conflict (event_type) do nothing;

do $mig$
declare v_def text;
  v_old text := $q$      and greatest(paid_at, coalesce(pickup_slot_start, paid_at)) + make_interval(hours => v_policy.stale_order_hours) < now()
    for update skip locked
  loop
    perform private.quick_cancel_order(v_order.id, 'Pedido pago não finalizado pela cozinha no prazo; valor estornado',$q$;
  v_new text := $q$      and greatest(paid_at, coalesce(pickup_slot_start, paid_at)) + make_interval(hours => v_policy.stale_order_hours) < now()
    for update skip locked
  loop
    -- Pago no balcão: o sistema não devolve dinheiro físico. O gerente confirma a entrega ou cancela e devolve.
    if exists (select 1 from public.gateway_transactions g
        where g.order_id = v_order.id and g.provider = 'manual' and g.status = 'completed') then
      perform private.emit_event_safe(v_order.restaurant_id, 'quick_order.stale_counter', 'quick_order.stale_counter:' || v_order.id,
        'order', v_order.id, jsonb_build_object(
          'title', 'Pedido pago no balcão sem baixa',
          'detail', 'O pedido ' || coalesce(v_order.pickup_code, v_order.order_number::text, '') || ' está há mais de '
            || v_policy.stale_order_hours || ' h sem ser finalizado. Confirme a entrega ou cancele e devolva o valor.',
          'orderId', v_order.id));
      continue;
    end if;
    perform private.quick_cancel_order(v_order.id, 'Pedido pago não finalizado pela cozinha no prazo; valor estornado',$q$;
begin
  v_def := pg_get_functiondef('private.quick_service_sweep(uuid)'::regprocedure);
  if position('quick_order.stale_counter' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'quick_service_sweep mudou'; end if;
  execute replace(v_def, v_old, v_new);
end $mig$;
