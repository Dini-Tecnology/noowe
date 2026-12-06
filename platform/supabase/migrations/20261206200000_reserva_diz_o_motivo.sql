-- F38 (reteste 01/12): a reserva recusada diz o motivo em português (grupo, antecedência, dias à frente, fora da grade), com o mesmo código de erro.
select private.patch_function_text('public.customer_create_reservation(uuid,timestamp with time zone,integer,text)'::regprocedure, array[
  $q$  if p_party_size < 1 or p_party_size > coalesce((select c.reservation_max_party from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id), 20)
    or p_reservation_time < now() + make_interval(mins => coalesce((select c.reservation_min_lead_min from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id), 30))
    or p_reservation_time > now() + make_interval(days => coalesce((select c.reservation_max_lead_days from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id), 60))
  then raise exception 'Invalid reservation request' using errcode = '22023'; end if;$q$,
  $q$  if p_party_size < 1 or p_party_size > coalesce((select c.reservation_max_party from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id), 20)
  then raise exception 'Este restaurante reserva para até % pessoas.', coalesce((select c.reservation_max_party from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id), 20) using errcode = '22023'; end if;
  if p_reservation_time < now() + make_interval(mins => coalesce((select c.reservation_min_lead_min from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id), 30))
  then raise exception 'Reserve com mais antecedência: o mínimo é de % minutos.', coalesce((select c.reservation_min_lead_min from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id), 30) using errcode = '22023'; end if;
  if p_reservation_time > now() + make_interval(days => coalesce((select c.reservation_max_lead_days from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id), 60))
  then raise exception 'Só dá para reservar com até % dias de antecedência.', coalesce((select c.reservation_max_lead_days from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id), 60) using errcode = '22023'; end if;$q$,
  $q$  if not private.reservation_slot_allowed(p_restaurant_id, p_reservation_time)
  then raise exception 'Invalid reservation request' using errcode = '22023'; end if;$q$,
  $q$  if not private.reservation_slot_allowed(p_restaurant_id, p_reservation_time)
  then raise exception 'Este horário não está disponível para reserva.' using errcode = '22023'; end if;$q$
]);
