-- Reauditoria de 30/11: expedição, cursos, pedido da equipe, alergia, colo, fila e divisão.

-- Pedido que exige conferência e código (retirada) não passa pela expedição.
select private.patch_function_text('public.restaurant_release_order(uuid,boolean)'::regprocedure, array[
  $q$  if exists (select 1 from public.order_items x where x.order_id = o.id and x.status::text not in ('ready', 'delivered', 'cancelled')) then$q$,
  $q$  if private.order_requires_quality_check(o) then
    raise exception 'Use a conferência e a retirada com código' using errcode = '23514';
  end if;
  -- Curso em espera não segura o que já está pronto (a entrada sai antes do principal).
  if exists (select 1 from public.order_items x where x.order_id = o.id and x.status::text not in ('ready', 'delivered', 'cancelled', 'on_hold'))
     or not exists (select 1 from public.order_items x where x.order_id = o.id and x.status::text = 'ready') then$q$
]);
select private.patch_function_text('public.restaurant_get_expedition(uuid)'::regprocedure, array[
  $q$x.status::text not in ('ready', 'delivered', 'cancelled'))
        and exists$q$,
  $q$x.status::text not in ('ready', 'delivered', 'cancelled', 'on_hold'))
        and exists$q$,
  $q$      and private.order_in_open_session(o)$q$,
  $q$      and private.order_in_open_session(o) and not private.order_requires_quality_check(o)$q$
]);
select private.patch_function_text('public.restaurant_update_order_status(uuid,text,integer,text)'::regprocedure, array[
  $q$    if o.status::text not in ('ready', 'delivered', 'completed') then$q$,
  $q$    if o.status::text not in ('ready', 'delivered', 'completed') and not (
        exists (select 1 from public.order_items where order_id = o.id and status::text = 'ready')
        and not exists (select 1 from public.order_items where order_id = o.id and status::text not in ('ready', 'delivered', 'cancelled', 'on_hold'))) then$q$,
  $q$    if o.status::text = 'ready' then perform private.require_allergy_checked(o); end if;$q$,
  $q$    if exists (select 1 from public.order_items where order_id = o.id and status::text = 'ready') then perform private.require_allergy_checked(o); end if;$q$
]);

-- Alergia: preferência alimentar (vegano, vegetariano) não trava a mesa; e cada leva pronta é conferida de novo.
select private.patch_function_text('private.order_allergy_note(orders)'::regprocedure, array[
  $q$from public.profiles pr, unnest(pr.dietary_restrictions) x
      where pr.id = p_order.customer_id$q$,
  $q$from public.profiles pr, unnest(pr.dietary_restrictions) x
      where x !~* '^\s*(vegan|vegetar)' and (pr.id = p_order.customer_id$q$,
  $q$where t.table_session_id = p_order.table_session_id))), '') $q$,
  $q$where t.table_session_id = p_order.table_session_id)))), '') $q$
]);
select private.patch_function_text('private.require_allergy_checked(orders)'::regprocedure, array[
  $q$where entity_id = p_order.id and action = 'order.allergy_confirmed')$q$,
  $q$where entity_id = p_order.id and action = 'order.allergy_confirmed'
      and created_at >= coalesce((select max(prepared_at) from public.order_items
        where order_id = p_order.id and status::text = 'ready'), created_at))$q$
]);

-- Pedido lançado pela equipe: é da mesa (rateado), não do titular; e respeita o serviço da comanda.
select private.patch_function_text('public.restaurant_place_table_order(uuid,jsonb,uuid)'::regprocedure, array[
  $q$  v_order := public.place_order(v_table.restaurant_id, 'dine_in', p_items, p_table_id, null, null, v_customer);$q$,
  $q$  perform private.assert_item_in_service((i->>'menu_item_id')::uuid, v_session.service_model::text) from jsonb_array_elements(p_items) i;
  v_order := public.place_order(v_table.restaurant_id, 'dine_in', p_items, p_table_id, null, null, v_customer);
  update public.order_items set diner_id = null where order_id = (v_order->>'id')::uuid
    and not exists (select 1 from jsonb_array_elements(p_items) i where nullif(i->>'diner_id', '') is not null);$q$
]);
-- Quem lançou para uma mesa sem cliente identificado não vira "cliente que cancela o próprio consumo".
select private.patch_function_text('private.item_cancel_needs_approval(order_items,orders)'::regprocedure, array[
  $q$and (p_order.customer_id = auth.uid() or$q$,
  $q$and ((p_order.customer_id = auth.uid() and coalesce(p_order.metadata->>'placed_by_staff', '') <> auth.uid()::text) or$q$
]);
-- O estorno de item não sai se o cancelamento do item vai ficar esperando aprovação.
select private.patch_function_text('public.restaurant_refund_unavailable_item(uuid,text)'::regprocedure, array[
  $q$  v_cents := coalesce(v_item.total_price_cents, round(v_item.total_price * 100)::bigint);$q$,
  $q$  if private.item_cancel_needs_approval(v_item, v_order) then
    raise exception 'Você está neste pedido: peça a outra pessoa para estornar' using errcode = '42501';
  end if;
  v_cents := coalesce(v_item.total_price_cents, round(v_item.total_price * 100)::bigint);$q$
]);

-- Invariante 7: "no colo" só até a idade do restaurante, com rastro.
alter table public.restaurant_model_configs
  add column if not exists lap_child_max_age integer not null default 2 check (lap_child_max_age between 0 and 12);
select private.patch_function_text('public.customer_add_lap_child(uuid,text,smallint,text)'::regprocedure, array[
  $q$    raise exception 'Table session not accessible' using errcode = 'P0001'; end if;$q$,
  $q$    raise exception 'Table session not accessible' using errcode = 'P0001'; end if;
  if p_kid_age is null or p_kid_age > coalesce((select c.lap_child_max_age from public.restaurant_model_configs c
      where c.restaurant_id = v_session.restaurant_id), 2) then
    raise exception 'No colo só para criança pequena: informe a idade, ou adicione como acompanhante' using errcode = '22023';
  end if;
  perform private.log_audit(v_session.restaurant_id, 'capacity.lap_child', 'table_session', v_session.id,
    'Criança de ' || p_kid_age || ' ano(s) no colo', null, null);$q$
]);

-- O check-in responde o modelo da sessão (F3-5), não o pedido por quem chamou.
select private.patch_function_text('private.table_check_in(text,noowe_service_model,boolean,integer)'::regprocedure, array[
  $q$'serviceModel',p_service_model$q$,
  $q$'serviceModel',coalesce((select s0.service_model from public.table_sessions s0 where s0.table_id=v_root and s0.status='active' limit 1),p_service_model)$q$
]);

-- E1-1: reserva sem mesa definida só pede junção se o grupo não cabe em nenhuma mesa.
select private.patch_function_text('private.reservation_arrival_needs_join()'::regprocedure, array[
  $q$if new.table_id is null or coalesce(new.party_size, 0) > coalesce(v_seats, 0) then$q$,
  $q$if new.table_id is null then
    select max(private.table_effective_seats(t.id)) into v_seats from public.tables t where t.restaurant_id = new.restaurant_id;
  end if;
  if coalesce(new.party_size, 0) > coalesce(v_seats, 0) then$q$
]);

-- O6-6: só quem entrou na fila no dia é chamado, e mesa liberada direto de ocupada também chama.
select private.patch_function_text('private.next_compatible_waitlist(uuid,uuid)'::regprocedure, array[
  $q$and w.status::text = 'waiting'$q$,
  $q$and w.status::text = 'waiting' and w.created_at >= private.restaurant_day_start()$q$
]);
select private.patch_function_text('private.engine_on_table()'::regprocedure, array[
  $q$elsif old.status = 'cleaning' then$q$,
  $q$elsif old.status = 'cleaning' or (old.status = 'occupied' and new.status = 'available') then$q$
]);

-- C1-4: sair com parcela e voltar também refazem a divisão igual em aberto (a linha não é apagada).
drop trigger if exists trg_resplit_on_participant_walkout on public.table_session_participants;
create trigger trg_resplit_on_participant_walkout after update of walkout_at on public.table_session_participants
  for each row when (old.walkout_at is distinct from new.walkout_at) execute function private.resplit_on_participant_left();
