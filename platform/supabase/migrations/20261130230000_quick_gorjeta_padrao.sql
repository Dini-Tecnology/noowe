-- PADRONIZAÇÃO (reteste de 27/11, decisão nº 9 de 29/11): a gorjeta que já vem marcada no Quick segue a mesma regra
-- da mesa em modo gorjeta, e Dono ou Gerente pode escolher "Nenhuma". Revoga o "Quick sem nada marcado" do aditivo G5.
select private.patch_function_text('public.restaurant_update_charge_policy(uuid,noowe_service_model,text,integer,integer[],integer,noowe_split_mode[])'::regprocedure, array[
  $q$      -- O Quick nunca vem com gorjeta marcada.
      tip_default_bps = case when prepaid_required then null else p_tip_default_bps end,$q$,
  $q$      tip_default_bps = p_tip_default_bps,$q$
]);
select private.patch_function_text('private.sync_restaurant_model_policies()'::regprocedure, array[
  $q$case when model='casual_dining' then new.tip_presets_bps[1] end$q$,
  $q$case when model<>'fine_dining' then new.tip_presets_bps[1] end$q$,
  $q$ O Quick não vem com gorjeta marcada.$q$, $q$ A primeira sugestão vem marcada onde há gorjeta.$q$
]);
update public.restaurant_model_policies set tip_default_bps = tip_presets_bps[1], updated_at = now()
  where prepaid_required and fee_or_tip_mode = 'tip' and tip_default_bps is null;
