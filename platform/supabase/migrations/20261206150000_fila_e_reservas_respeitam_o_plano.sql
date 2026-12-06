-- F31 (reteste 01/12): ligar Reservas Online ou Fila em um plano que não os inclui é recusado no servidor (P0014), não só escondido no app.
select private.patch_function_text('public.restaurant_update_profile(uuid,jsonb)'::regprocedure, array[
  $q$  -- Métodos de pagamento aceitos mudam o que o cliente pode usar: só o Dono decide, e fica registrado.$q$,
  $q$  -- Recurso de plano: ligar o que o plano não inclui é recusado; desligar sempre pode.
  if p_patch #>> '{settings,customer_experience,onlineReservations}' = 'true'
     and coalesce(((select settings from public.restaurants where id = p_restaurant_id) #>> '{customer_experience,onlineReservations}'), 'false') <> 'true' then
    perform private.assert_plan_allows(p_restaurant_id, 'reservations');
  end if;
  if p_patch #>> '{settings,customer_experience,waitlist}' = 'true'
     and coalesce(((select settings from public.restaurants where id = p_restaurant_id) #>> '{customer_experience,waitlist}'), 'false') <> 'true' then
    perform private.assert_plan_allows(p_restaurant_id, 'waitlist');
  end if;

  -- Métodos de pagamento aceitos mudam o que o cliente pode usar: só o Dono decide, e fica registrado.$q$
]);
