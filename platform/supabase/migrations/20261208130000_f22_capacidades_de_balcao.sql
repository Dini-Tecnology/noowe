-- F22 (reteste 01/12): as 7 funções que ainda comparavam com 'quick_service' passam a ler a política.
-- Montar combo, código de retirada e conferência viram colunas de política (padrão: ligadas no Quick, como era).
-- O fluxo de balcão (sem mesa, pago antes, código de retirada) segue prepaid_required, que só o Quick tem.

alter table public.restaurant_model_policies
  add column if not exists combo_builder_enabled boolean not null default false,
  add column if not exists pickup_code_enabled boolean not null default false,
  add column if not exists quality_check_enabled boolean not null default false;

update public.restaurant_model_policies
  set combo_builder_enabled = true, pickup_code_enabled = true, quality_check_enabled = true
  where service_model = 'quick_service';

-- Restaurante novo nasce com os mesmos padrões (fonte dos defaults, grupo a do teste 173).
select private.patch_function_text('private.sync_restaurant_model_policies()'::regprocedure, array[
  $q$fee_or_tip_mode,tip_default_bps,pix_expiry_min
    ) values($q$,
  $q$fee_or_tip_mode,tip_default_bps,pix_expiry_min,
      combo_builder_enabled,pickup_code_enabled,quality_check_enabled
    ) values($q$,
  $q$case when model='quick_service' then 15 else 10 end
    ) on conflict$q$,
  $q$case when model='quick_service' then 15 else 10 end,
      model='quick_service',model='quick_service',model='quick_service'
    ) on conflict$q$
]);

select private.patch_function_text('public.get_restaurant_model_capabilities_v2_base(uuid,public.noowe_service_model)'::regprocedure, array[
  $q$'comboBuilder', p_service_model = 'quick_service',$q$, $q$'comboBuilder', coalesce(v_policy.combo_builder_enabled, false),$q$,
  $q$'pickupCode', p_service_model = 'quick_service',$q$, $q$'pickupCode', coalesce(v_policy.pickup_code_enabled, false),$q$,
  $q$'qualityCheck', p_service_model = 'quick_service',$q$, $q$'qualityCheck', coalesce(v_policy.quality_check_enabled, false),$q$
]);

create or replace function private.order_requires_quality_check(p_order public.orders)
returns boolean language sql stable set search_path = public, pg_temp as $$
  select coalesce((select p.quality_check_enabled from public.restaurant_model_policies p
    where p.restaurant_id = p_order.restaurant_id and p.service_model = p_order.service_model), false)
$$;

-- Pedido de balcão: o modelo do próprio pedido exige pagar antes (invariante 6).
create or replace function private.order_is_prepaid(p_order public.orders)
returns boolean language sql stable set search_path = public, pg_temp as $$
  select coalesce((select p.prepaid_required from public.restaurant_model_policies p
    where p.restaurant_id = p_order.restaurant_id and p.service_model = p_order.service_model), false)
$$;
revoke all on function private.order_is_prepaid(public.orders) from public, anon, authenticated;

select private.patch_function_text('public.customer_dev_skip_prep(uuid)'::regprocedure, array[
  $q$if v_order.service_model = 'quick_service' then$q$,
  $q$if private.order_requires_quality_check(v_order) then$q$
]);

select private.patch_function_text('public.customer_order_custom_combo(uuid,uuid,uuid,uuid)'::regprocedure, array[
  $q$    select 1 from public.restaurants r
    where r.id = p_restaurant_id and r.is_active and r.service_type = 'quick_service'$q$,
  $q$    select 1 from public.restaurants r join public.restaurant_model_policies p on p.restaurant_id = r.id
    where r.id = p_restaurant_id and r.is_active and p.combo_builder_enabled$q$,
  $q$where p.restaurant_id = p_restaurant_id and p.service_model = 'quick_service';$q$,
  $q$where p.restaurant_id = p_restaurant_id and p.combo_builder_enabled order by p.service_model limit 1;$q$
]);

select private.patch_function_text('public.customer_create_order_v2(uuid,public.noowe_service_model,jsonb,uuid,uuid,uuid,timestamp with time zone,text,text,boolean)'::regprocedure, array[
  $q$if p_service_model = 'quick_service' then$q$, $q$if v_policy.prepaid_required then$q$,
  $q$and service_model = 'quick_service'$q$, $q$and service_model = p_service_model$q$,
  $q$case when p_service_model = 'quick_service' then 'counter'$q$, $q$case when v_policy.prepaid_required then 'counter'$q$,
  $q$case when p_service_model = 'quick_service' then now() end$q$, $q$case when v_policy.prepaid_required then now() end$q$
]);

select private.patch_function_text('public.customer_place_order(uuid,uuid,jsonb,uuid)'::regprocedure, array[
  $q$and r.service_type in ('fine_dining', 'casual_dining', 'quick_service')$q$,
  $q$and exists (select 1 from public.restaurant_model_policies p where p.restaurant_id = r.id)$q$,
  $q$and r.service_type in ('fine_dining', 'casual_dining')$q$,
  $q$and exists (select 1 from public.restaurant_model_policies p
        where p.restaurant_id = r.id and p.service_model = s.service_model and p.table_check_in_enabled)$q$,
  $q$where r.id = p_restaurant_id and r.is_active and r.service_type = 'quick_service'$q$,
  $q$where r.id = p_restaurant_id and r.is_active
        and exists (select 1 from public.restaurant_model_policies p where p.restaurant_id = r.id and p.prepaid_required)$q$
]);

select private.patch_function_text('public.customer_resolve_service_qr(text)'::regprocedure, array[
  $q$'serviceModel','quick_service','counterLabel'$q$,
  $q$'serviceModel',(select p.service_model from public.restaurant_model_policies p
        where p.restaurant_id = v_counter.restaurant_id and p.counter_qr_enabled order by p.service_model limit 1),'counterLabel'$q$,
  $q$select 1 from unnest(v_models) m where m <> 'quick_service'::public.noowe_service_model$q$,
  $q$select 1 from public.restaurant_model_policies p where p.restaurant_id = v_table.restaurant_id and p.table_check_in_enabled$q$,
  $q$to_jsonb(array_remove(v_models, 'quick_service'::public.noowe_service_model))$q$,
  $q$coalesce((select to_jsonb(array_agg(m order by o)) from unnest(v_models) with ordinality u(m, o)
        where exists (select 1 from public.restaurant_model_policies p
          where p.restaurant_id = v_table.restaurant_id and p.service_model = u.m and p.table_check_in_enabled)), '[]'::jsonb)$q$
]);

select private.patch_function_text('public.customer_start_payment_simulated(uuid,text,uuid,integer,bigint)'::regprocedure, array[
  $q$if v_order.service_model = 'quick_service' then$q$,
  $q$if private.order_is_prepaid(v_order) then$q$,
  $q$v_async := v_order.service_model = 'quick_service' and p_payment_method = 'pix';$q$,
  $q$v_async := private.order_is_prepaid(v_order) and p_payment_method = 'pix';$q$,
  $q$where restaurant_id = v_order.restaurant_id and service_model = 'quick_service';$q$,
  $q$where restaurant_id = v_order.restaurant_id and service_model = v_order.service_model;$q$
]);
