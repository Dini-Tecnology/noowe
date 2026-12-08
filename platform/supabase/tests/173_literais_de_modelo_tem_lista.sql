-- F22: nenhuma função nova pode comparar com o nome do modelo de serviço. A regra lê capability da política.
-- A lista abaixo é o que sobrou de propósito, em três grupos:
--   a) fonte das capabilities e defaults de cada modelo (onde o nome do modelo é a chave);
--   b) busca da linha de política/config pela chave do modelo;
--   c) guarda sobre o modelo gravado no próprio pedido. Não troca por origin_type='counter' porque o caminho
--      legado customer_place_order ainda pode gravar pedido Quick sem origin_type.
-- O grupo (d) foi zerado em 08/12: combo, código de retirada e conferência são colunas de política, e o fluxo de
-- balcão segue prepaid_required. customer_resolve_service_qr ficou em (b): escolhe o modelo padrão da mesa pela chave.
begin;
select plan(1);
select is(
  array(select n.nspname || '.' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'private') and p.prosrc ~ '''(quick_service|casual_dining|fine_dining)'''
          and n.nspname || '.' || p.proname <> all (array[
  -- a) fonte e defaults
  'private.default_profile_amenities', 'private.default_service_config', 'private.ensure_restaurant_model_config',
  'private.noowe_models_from_restaurant', 'private.placeholder_average_ticket', 'private.placeholder_opening_hours',
  'private.sync_restaurant_model_policies', 'public.create_my_restaurant', 'public.get_restaurant_model_capabilities_v2',
  'public.get_restaurant_model_capabilities_v2_base', 'public.restaurant_upsert_service_configs',
  -- b) busca da política pela chave
  'private.default_table_session_service_model', 'private.engine_tick', 'private.guard_room_entry_model',
  'private.quick_order_notify', 'private.quick_orders_accepting', 'public.restaurant_generate_counter_qr',
  'public.restaurant_get_casual_dining_config', 'public.restaurant_get_quick_service_config',
  'public.restaurant_set_quick_orders_paused', 'public.restaurant_update_casual_dining_config',
  'public.restaurant_update_quick_service_config', 'public.restaurant_update_quick_service_policy',
  'public.customer_resolve_service_qr',
  -- c) guarda sobre o modelo do próprio pedido
  'private.apply_payment_event', 'private.coupon_order_set', 'private.notify_customer_state_change',
  'private.quick_accept_after_payment', 'private.quick_estimated_prep_minutes', 'private.quick_service_sweep',
  'public.customer_quick_pay_at_counter', 'public.customer_quick_service_status', 'public.restaurant_accept_quick_order',
  'public.restaurant_cancel_quick_order', 'public.restaurant_complete_quality_check', 'public.restaurant_confirm_pickup',
  'public.restaurant_confirm_pickup_by_code', 'public.restaurant_get_quick_panel', 'public.restaurant_recall_pickup',
  'public.restaurant_record_payment', 'public.restaurant_refund_unavailable_item'])
        order by 1),
  array[]::text[],
  'nenhuma função fora da lista compara com o nome do modelo');
select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
