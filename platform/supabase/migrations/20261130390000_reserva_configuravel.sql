-- F3-6: intervalo entre horários e permanência mínima da reserva são do restaurante; o app lê junto o tamanho máximo do grupo.
alter table public.restaurant_model_configs
  add column if not exists reservation_slot_interval_min integer not null default 30 check (reservation_slot_interval_min between 5 and 240),
  add column if not exists reservation_min_stay_min integer not null default 60 check (reservation_min_stay_min between 0 and 480);

select private.patch_function_text('public.get_restaurant_model_capabilities_v2_base(uuid,public.noowe_service_model)'::regprocedure, array[
  $q$      'reservationMinLeadMin', v_config.reservation_min_lead_min, 'reservationMaxLeadDays', v_config.reservation_max_lead_days,$q$,
  $q$      'reservationMinLeadMin', v_config.reservation_min_lead_min, 'reservationMaxLeadDays', v_config.reservation_max_lead_days,
      'reservationSlotIntervalMin', v_config.reservation_slot_interval_min, 'reservationMinStayMin', v_config.reservation_min_stay_min,
      'reservationMaxParty', v_config.reservation_max_party,$q$
]);
