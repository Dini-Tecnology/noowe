-- Reteste de 27/11, F3-6: regras numéricas que estavam no código viram parâmetros do restaurante.
alter table public.restaurant_model_configs
  add column if not exists reservation_max_party integer not null default 20 check (reservation_max_party between 1 and 200),
  add column if not exists reservation_min_lead_min integer not null default 30 check (reservation_min_lead_min between 0 and 1440),
  add column if not exists pickup_slot_step_min integer not null default 15 check (pickup_slot_step_min between 5 and 120),
  add column if not exists pickup_slot_lead_min integer not null default 5 check (pickup_slot_lead_min between 0 and 240),
  add column if not exists pickup_slot_count integer not null default 4 check (pickup_slot_count between 1 and 24);

do $$
declare v_def text; v_old text := $q$p_party_size > 20 or p_reservation_time < now() + interval '30 minutes'$q$;
begin
  v_def := pg_get_functiondef('public.customer_create_reservation(uuid, timestamptz, integer, text)'::regprocedure);
  if position('reservation_max_party' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'customer_create_reservation mudou'; end if;
  execute replace(v_def, v_old, $q$p_party_size > coalesce((select c.reservation_max_party from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id), 20)
    or p_reservation_time < now() + make_interval(mins => coalesce((select c.reservation_min_lead_min from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id), 30))$q$);
end $$;

do $$
declare v_def text; v_old text := $q$      'reservationNoShowMin', case when v_policy.reservation_enabled then v_config.reservation_no_show_min else null end,$q$;
begin
  v_def := pg_get_functiondef('public.get_restaurant_model_capabilities_v2_base(uuid, public.noowe_service_model)'::regprocedure);
  if position('pickupSlotStepMin' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'get_restaurant_model_capabilities_v2_base mudou'; end if;
  execute replace(v_def, v_old, v_old || $q$
      'pickupSlotStepMin', v_config.pickup_slot_step_min, 'pickupSlotLeadMin', v_config.pickup_slot_lead_min,
      'pickupSlotCount', v_config.pickup_slot_count,$q$);
end $$;
