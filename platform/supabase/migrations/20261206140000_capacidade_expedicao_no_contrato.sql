-- F06 (reteste 01/12): o app do garçom precisa saber se a expedição está ligada para não oferecer "Retirar" antes da liberação.
select private.patch_function_text('public.get_restaurant_model_capabilities_v2_base(uuid,noowe_service_model)'::regprocedure, array[
  $q$      'pickupCode', p_service_model = 'quick_service',$q$,
  $q$      'pickupCode', p_service_model = 'quick_service',
      'expedition', coalesce((select m.expedition_enabled from public.restaurant_model_policies m
        where m.restaurant_id = p_restaurant_id and m.service_model = p_service_model), false),$q$
]);
