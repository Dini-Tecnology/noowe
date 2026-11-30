-- F3-6: o que restava de regra numérica de reserva e fila no código vira parâmetro do restaurante.
alter table public.restaurant_model_configs
  add column if not exists reservation_slot_block_min integer not null default 90 check (reservation_slot_block_min between 15 and 480),
  add column if not exists reservation_max_lead_days integer not null default 60 check (reservation_max_lead_days between 1 and 365),
  add column if not exists queue_max_party integer not null default 20 check (queue_max_party between 1 and 200);

create or replace function private.reservation_slot_block(p_restaurant_id uuid)
returns interval language sql stable security definer set search_path = public, pg_temp as $$
  select make_interval(mins => coalesce((select c.reservation_slot_block_min from public.restaurant_model_configs c
    where c.restaurant_id = p_restaurant_id), 90)) $$;
revoke all on function private.reservation_slot_block(uuid) from public, anon, authenticated;

select private.patch_function_text('public.customer_create_reservation(uuid,timestamp with time zone,integer,text)'::regprocedure, array[
  $q$between p_reservation_time - interval '90 minutes' and p_reservation_time + interval '90 minutes';$q$,
  $q$between p_reservation_time - private.reservation_slot_block(p_restaurant_id) and p_reservation_time + private.reservation_slot_block(p_restaurant_id);$q$,
  $q$  then raise exception 'Invalid reservation request' using errcode = '22023'; end if;$q$,
  $q$    or p_reservation_time > now() + make_interval(days => coalesce((select c.reservation_max_lead_days from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id), 60))
  then raise exception 'Invalid reservation request' using errcode = '22023'; end if;$q$
]);
select private.patch_function_text('public.customer_reservation_availability(uuid,timestamp with time zone[])'::regprocedure, array[
  $q$between v_slot - interval '90 minutes'
                                  and v_slot + interval '90 minutes';$q$,
  $q$between v_slot - private.reservation_slot_block(p_restaurant_id)
                                  and v_slot + private.reservation_slot_block(p_restaurant_id);$q$
]);
select private.patch_function_text('public.customer_join_waitlist(uuid,integer,text,boolean)'::regprocedure, array[
  $q$p_party_size > 20 then$q$,
  $q$p_party_size > coalesce((select c.queue_max_party from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id), 20) then$q$
]);
-- O app lê a antecedência mínima e o horizonte do servidor.
select private.patch_function_text('public.get_restaurant_model_capabilities_v2_base(uuid,public.noowe_service_model)'::regprocedure, array[
  $q$      'pickupSlotCount', v_config.pickup_slot_count,$q$,
  $q$      'pickupSlotCount', v_config.pickup_slot_count,
      'reservationMinLeadMin', v_config.reservation_min_lead_min, 'reservationMaxLeadDays', v_config.reservation_max_lead_days,$q$
]);
