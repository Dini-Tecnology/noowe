-- Auditoria do reteste (30/11): rastro que faltava (invariante 8), assinatura (MX-10), idempotência e rótulos.

-- Invariante 8: cupom aplicado pela equipe no salão.
select private.patch_function_text(
  'public.restaurant_record_bill_payment(uuid,text,uuid,bigint,boolean,bigint,text,text,text,uuid)'::regprocedure, array[
  $q$    update public.promotions set first_used_at = coalesce(first_used_at, now()) where id = v_coupon.id;$q$,
  $q$    update public.promotions set first_used_at = coalesce(first_used_at, now()) where id = v_coupon.id;
    perform private.log_audit(v_session.restaurant_id, 'bill.coupon_applied', 'bill_share', v_share,
      'Cupom ' || v_coupon.code || ' aplicado no salão', null, jsonb_build_object('discountCents', v_discount, 'baseCents', v_base));$q$
]);

-- Invariante 8: cancelamento do pedido de mesa feito pelo cliente. O caminho do Quick é decidido por capacidade.
select private.patch_function_text('public.customer_cancel_order(uuid,text)'::regprocedure, array[
  $q$if v_order.service_model = 'quick_service' then$q$,
  $q$if private.order_requires_quality_check(v_order) then$q$,
  $q$  update public.order_items set status = 'cancelled', updated_at = now()
  where order_id = v_order.id and status::text <> 'cancelled';$q$,
  $q$  update public.order_items set status = 'cancelled', updated_at = now()
  where order_id = v_order.id and status::text <> 'cancelled';
  perform private.log_audit(v_order.restaurant_id, 'order.cancelled', 'order', v_order.id,
    coalesce(nullif(trim(p_reason), ''), 'Cancelado pelo cliente'),
    jsonb_build_object('status', v_order.status), jsonb_build_object('status', 'cancelled'));$q$
]);

-- MX-10: escolher plano com cancelamento pedido desfaz o cancelamento (em vez de 409); trocar de plano ou de ciclo também.
select private.patch_function_text('public.restaurant_choose_plan(uuid,text,text)'::regprocedure, array[
  $q$  if s.restaurant_id is not null and s.status <> 'canceled' then raise exception 'Este restaurante já tem plano' using errcode = '23505'; end if;$q$,
  $q$  if s.restaurant_id is not null and s.status <> 'canceled' then
    if s.cancel_requested_at is null then raise exception 'Este restaurante já tem plano' using errcode = '23505'; end if;
    if p_plan_code = s.plan_code and p_cycle = s.billing_cycle then
      perform public.restaurant_undo_cancel_subscription(p_restaurant_id);
      return public.restaurant_get_plan_summary(p_restaurant_id);
    end if;
    return public.restaurant_change_plan(p_restaurant_id, p_plan_code, p_cycle);
  end if;$q$
]);
select private.patch_function_text('public.restaurant_change_plan(uuid,text,text)'::regprocedure, array[
  $q$  v_cycle := coalesce(p_cycle, s.billing_cycle);$q$,
  $q$  if s.cancel_requested_at is not null then perform public.restaurant_undo_cancel_subscription(p_restaurant_id); end if;
  v_cycle := coalesce(p_cycle, s.billing_cycle);$q$
]);

-- MX-10: pedido lançado pela equipe numa comanda aberta (mesmo de clientes sem conta) não é "pedido novo de fora".
select private.patch_function_text('private.billing_block_new_order()'::regprocedure, array[
  $q$join public.table_session_participants tsp on tsp.table_session_id = ts.id
      where ts.table_id = new.table_id and ts.status = 'active' and tsp.user_id = new.customer_id)) then$q$,
  $q$left join public.table_session_participants tsp on tsp.table_session_id = ts.id and tsp.user_id = new.customer_id
      where ts.table_id = new.table_id and ts.status = 'active'
        and (tsp.user_id is not null or private.has_restaurant_role(new.restaurant_id,
          array['owner','manager','waiter','maitre']::public.user_roles_role_enum[])))) then$q$
]);

-- MX-26: o aviso de desativação não é "sessão parada".
select private.patch_function_text('public.restaurant_deactivate_staff(uuid,text)'::regprocedure, array[
  $q$'staff_session_idle', v_role.restaurant_id$q$, $q$'system', v_role.restaurant_id$q$
]);

-- S1-4 / invariante 10: o reenvio do mesmo pedido da equipe espera o primeiro e devolve o mesmo.
create unique index if not exists uq_orders_staff_request
  on public.orders (table_session_id, (metadata->>'staff_request_id')) where metadata->>'staff_request_id' is not null;
select private.patch_function_text('public.restaurant_place_table_order(uuid,jsonb,uuid)'::regprocedure, array[
  $q$  select * into v_table from public.tables where id = p_table_id;$q$,
  $q$  perform pg_advisory_xact_lock(hashtextextended('staff-order:' || p_idempotency_key::text, 0));
  select * into v_table from public.tables where id = p_table_id;$q$
]);

-- Escala: a semana padrão começa no dia de Brasília (aos domingos à noite mostrava a semana seguinte).
select private.patch_function_text('public.restaurant_get_shifts(uuid,timestamp with time zone,timestamp with time zone)'::regprocedure, array[
  $q$date_trunc('week', current_date)::date);
  v_to$q$,
  $q$date_trunc('week', (now() at time zone 'America/Sao_Paulo'))::date);
  v_to$q$,
  $q$(date_trunc('week', current_date) + interval '7 days')::date);$q$,
  $q$(date_trunc('week', (now() at time zone 'America/Sao_Paulo')) + interval '7 days')::date);$q$
]);

-- O0-4: nenhum "Mesa Mesa 4". Todo rótulo montado à mão passa pelo mesmo ajuste.
create or replace function private.table_name(p_number text)
returns text language sql immutable set search_path = pg_temp as $$
  select case when p_number ~* '^\s*mesa' then p_number else 'Mesa ' || coalesce(p_number, '') end $$;
do $$
declare f record; v_def text; v_new text;
begin
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prokind = 'f'
      and p.proname not in ('table_name', 'table_label', 'assert_single_active_session')
      and p.prosrc ~ '[Mm]esa ''\s*\|\|' loop
    v_def := pg_get_functiondef(f.oid);
    v_new := regexp_replace(v_def, '[Mm]esa ''(\s*)\|\|\s*(coalesce\([a-z_.]+, ''''\)|[a-z_]+(\.[a-z_]+)?)',
      '''\1|| private.table_name(\2)', 'g');
    if v_new <> v_def then execute v_new; end if;
  end loop;
end $$;
