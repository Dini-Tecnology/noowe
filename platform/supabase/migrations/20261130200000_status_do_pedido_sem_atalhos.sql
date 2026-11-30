-- Auditoria do reteste (30/11): mudar o status do pedido inteiro não pode furar as regras que valem item a item.
--  OP-01: cada papel avança só a própria estação.  MX-24: quem está na comanda não cancela o próprio consumo.
--  C1-2: pedido com alergia só sai conferido na expedição.  O7-2: curso em espera só sai pelo disparo.
--  N3-5/O7-3: a expedição é liberada por Chef, Gerente ou Dono.

-- C1-2: a nota considera todos que estão na comanda, não só quem fez o pedido.
create or replace function private.order_allergy_note(p_order public.orders)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select nullif(concat_ws(' · ',
    (select string_agg(distinct btrim(d.kid_allergies), ', ') from public.table_session_participants d
      where nullif(btrim(d.kid_allergies), '') is not null
        and (d.table_session_id = p_order.table_session_id
          or d.id in (select oi.diner_id from public.order_items oi where oi.order_id = p_order.id))),
    (select string_agg(distinct x, ', ') from public.profiles pr, unnest(pr.dietary_restrictions) x
      where pr.id = p_order.customer_id
        or pr.id in (select t.user_id from public.table_session_participants t where t.table_session_id = p_order.table_session_id))), '') $$;

create or replace function private.require_allergy_checked(p_order public.orders)
returns void language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare v_allergy text := private.order_allergy_note(p_order);
begin
  if v_allergy is not null and not exists (select 1 from public.audit_logs
      where entity_id = p_order.id and action = 'order.allergy_confirmed') then
    raise exception 'Alergia (%): a expedição precisa conferir e liberar este pedido', v_allergy using errcode = '22023';
  end if;
end $$;
revoke all on function private.require_allergy_checked(public.orders) from public, anon, authenticated;

create or replace function public.restaurant_update_order_status(p_order_id uuid, p_status text,
  p_estimated_time integer default null, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public, private, pg_temp as $$
declare o public.orders; v_next text := lower(trim(p_status)); v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_count integer; v_approval uuid;
begin
  select * into o from public.orders where id = p_order_id for update;
  if o.id is null then raise exception 'Order not found' using errcode = 'P0002'; end if;
  perform private.require_restaurant_role(o.restaurant_id);
  v_next := case v_next when 'new' then 'pending' when 'picked_up' then 'delivered' when 'completed' then 'delivered' else v_next end;
  if not private.is_valid_order_status(v_next) then
    raise exception 'Invalid order status: %', p_status using errcode = '22023';
  end if;

  if private.order_requires_quality_check(o) then
    if v_next in ('confirmed', 'preparing') and not private.order_may_enter_production(o) then
      raise exception 'Pedido Quick ainda não está pago e aceito' using errcode = '23514'; end if;
    if v_next = 'ready' then raise exception 'Quick Service exige conferência antes de ficar pronto' using errcode = '23514'; end if;
    if v_next = 'delivered' then raise exception 'Use a confirmação de retirada com código' using errcode = '23514'; end if;
    if v_next = 'cancelled' then raise exception 'Use o cancelamento com motivo' using errcode = '23514'; end if;
  end if;

  if v_next = 'preparing' then
    if o.status::text in ('ready', 'delivered', 'completed', 'cancelled') then
      raise exception 'Invalid order status transition: % -> %', o.status, v_next using errcode = '23514'; end if;
    -- Só a estação de quem chama; item em espera continua esperando o disparo.
    update public.order_items x set status = 'preparing', updated_at = now()
      where x.order_id = o.id and x.status::text in ('awaiting_payment', 'pending', 'fired')
        and private.role_may_touch_station(o.restaurant_id, private.is_bar_item(
          coalesce(x.course, (select mi.course from public.menu_items mi where mi.id = x.menu_item_id)),
          coalesce(x.station_id, (select mi.station_id from public.menu_items mi where mi.id = x.menu_item_id))));
    get diagnostics v_count = row_count;
    if v_count = 0 and exists (select 1 from public.order_items where order_id = o.id and status::text in ('awaiting_payment', 'pending', 'fired')) then
      raise exception 'Os itens deste pedido são de outra estação' using errcode = '42501'; end if;
  elsif v_next = 'ready' then
    if exists (select 1 from public.order_items where order_id = o.id and status::text not in ('ready', 'delivered', 'cancelled')) then
      raise exception 'O pedido só fica pronto quando todos os itens terminarem' using errcode = '23514'; end if;
  elsif v_next = 'delivered' then
    if o.status::text not in ('ready', 'delivered', 'completed') then
      raise exception 'Invalid order status transition: % -> %', o.status, v_next using errcode = '23514'; end if;
    if o.status::text = 'ready' then perform private.require_allergy_checked(o); end if;
    update public.order_items set status = 'delivered', updated_at = now()
      where order_id = o.id and status::text = 'ready';
    -- Só pedido sem comanda mexe na mesa: a comanda paga já levou a mesa a Limpeza, e o garçom pode tê-la liberado.
    if o.table_id is not null and o.table_session_id is null then
      -- Prato entregue não libera a mesa: com comanda aberta ela segue ocupada até a conta fechar.
      update public.tables set status = 'cleaning', updated_at = now()
        where id = o.table_id and restaurant_id = o.restaurant_id
          and not exists (select 1 from public.table_sessions ts where ts.table_id = o.table_id and ts.status = 'active');
    end if;
  elsif v_next = 'cancelled' then
    if o.status::text in ('ready', 'delivered', 'completed', 'cancelled') then
      raise exception 'Invalid order status transition: % -> %', o.status, v_next using errcode = '23514'; end if;
    if v_reason is null then raise exception 'Motivo obrigatório para cancelar o pedido' using errcode = '22023'; end if;
    if exists (select 1 from public.order_items x where x.order_id = o.id and x.status::text <> 'cancelled'
        and private.item_cancel_needs_approval(x, o)) then
      if exists (select 1 from public.approvals where order_id = o.id and order_item_id is null
          and type = 'cancellation' and status = 'pending') then
        raise exception 'Já existe um pedido de cancelamento para este pedido' using errcode = '23505'; end if;
      insert into public.approvals(restaurant_id, type, item_name, table_id, table_session_id, requester_id, reason, amount,
        status, order_id, created_at, updated_at)
      values (o.restaurant_id, 'cancellation', 'Pedido inteiro', o.table_id, o.table_session_id, auth.uid(), v_reason,
        coalesce(o.total_cents, 0) / 100.0, 'pending', o.id, now(), now())
      returning id into v_approval;
      perform private.log_audit(o.restaurant_id, 'order.cancel_requested', 'order', o.id, v_reason,
        jsonb_build_object('status', o.status), jsonb_build_object('approvalId', v_approval));
      return jsonb_build_object('id', o.id, 'status', o.status, 'pendingApproval', true, 'approvalId', v_approval);
    end if;
    update public.orders set cancellation_reason = v_reason, updated_at = now() where id = o.id;
    update public.order_items set status = 'cancelled', updated_at = now()
      where order_id = o.id and status::text not in ('cancelled', 'delivered');
    perform private.log_audit(o.restaurant_id, 'order.cancelled', 'order', o.id, v_reason,
      jsonb_build_object('status', o.status), jsonb_build_object('status', 'cancelled'));
  end if;

  update public.orders set estimated_time = coalesce(p_estimated_time, estimated_time),
      estimated_ready_at = case when p_estimated_time is not null then now() + make_interval(mins => p_estimated_time)
        else estimated_ready_at end,
      updated_at = now()
    where id = o.id returning * into o;
  return jsonb_build_object('id', o.id, 'restaurant_id', o.restaurant_id, 'customer_id', o.customer_id,
    'order_type', o.order_type, 'table_id', o.table_id, 'status', o.status, 'estimated_time', o.estimated_time,
    'estimated_ready_at', o.estimated_ready_at, 'actual_ready_at', o.actual_ready_at, 'completed_at', o.completed_at,
    'updated_at', o.updated_at, 'order_items', private.order_items_json(o.id),
    'payment_status', o.payment_status, 'fulfillment_status', o.fulfillment_status);
end $$;

-- Item a item: espera só sai pelo disparo, e entrega de pedido com alergia exige a conferência.
select private.patch_function_text('public.restaurant_update_order_item_status(uuid,text,text)'::regprocedure, array[
  $q$  v_current := case when v_item.status::text in$q$,
  $q$  if v_item.status::text = 'on_hold' and v_next <> 'cancelled' then
    raise exception 'Item em espera: dispare o curso na expedição' using errcode = '23514';
  end if;
  if v_next = 'delivered' and v_item.status::text = 'ready' then perform private.require_allergy_checked(v_order); end if;
  v_current := case when v_item.status::text in$q$
]);

create or replace function public.restaurant_release_order(p_order_id uuid, p_allergy_confirmed boolean default false)
returns jsonb language plpgsql security definer set search_path = public, private, pg_temp as $$
declare o public.orders; v_allergy text;
begin
  select * into o from public.orders where id = p_order_id for update;
  if o.id is null then raise exception 'Pedido não encontrado' using errcode = 'P0002'; end if;
  perform private.require_restaurant_role(o.restaurant_id, array['owner','manager','chef']::public.user_roles_role_enum[]);
  if exists (select 1 from public.order_items x where x.order_id = o.id and x.status::text not in ('ready', 'delivered', 'cancelled')) then
    raise exception 'Ainda há itens em preparo neste pedido' using errcode = '23514';
  end if;
  v_allergy := private.order_allergy_note(o);
  if v_allergy is not null and not coalesce(p_allergy_confirmed, false) then
    raise exception 'Confirme a alergia antes de liberar: %', v_allergy using errcode = '22023';
  end if;
  update public.order_items set status = 'delivered', updated_at = now() where order_id = o.id and status::text = 'ready';
  if v_allergy is not null then
    perform private.log_audit(o.restaurant_id, 'order.allergy_confirmed', 'order', o.id, 'Alergia conferida na expedição: ' || v_allergy, null, null);
  end if;
  return jsonb_build_object('orderId', o.id, 'released', true);
end $$;

-- O7-2: o item leva o curso do cardápio (sem ele, "Disparar" não achava nada).
create or replace function private.order_items_fill_station()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.menu_item_id is not null and (new.station_id is null or new.course is null) then
    select coalesce(new.station_id, mi.station_id), coalesce(new.course, mi.course) into new.station_id, new.course
      from public.menu_items mi where mi.id = new.menu_item_id;
  end if;
  return new;
end $$;

update public.order_items x set course = mi.course
  from public.menu_items mi
  where mi.id = x.menu_item_id and x.course is null and x.status::text not in ('delivered', 'cancelled');

-- A entrada é gravada antes do principal, qualquer que seja a ordem do carrinho: a espera olha o que já está no pedido.
select private.patch_function_text('public.place_order(uuid,text,jsonb,uuid,jsonb,text,uuid)'::regprocedure, array[
  $q$for v_item in select * from jsonb_array_elements(p_items)
  loop$q$,
  $q$for v_item in select e.item from jsonb_array_elements(p_items) with ordinality as e(item, n)
      left join public.menu_items m on m.id = (e.item->>'menu_item_id')::uuid
      order by case m.course when 'starter' then 0 when 'dessert' then 2 else 1 end, e.n
  loop$q$
]);
