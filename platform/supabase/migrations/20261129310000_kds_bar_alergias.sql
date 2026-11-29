-- N1-3 / C1-1 (validação de 29/11): o ticket do bar não mostrava alérgenos nem a alergia de quem vai beber,
-- só a cozinha mostrava. A fila do bar passa a devolver os mesmos campos da fila da cozinha.
do $mig$
declare v_def text; v_old text := $q$'special_instructions', oi.special_instructions,$q$;
begin
  v_def := pg_get_functiondef('public.restaurant_get_bar_queue(uuid)'::regprocedure);
  if position('dinerAllergies' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'restaurant_get_bar_queue mudou'; end if;
  execute replace(v_def, v_old, v_old || $q$
      'allergens', mi.allergens,
      'dinerAllergies', nullif(concat_ws(' · ',
        (select nullif(btrim(d.kid_allergies), '') from public.table_session_participants d where d.id = oi.diner_id),
        (select nullif(btrim(array_to_string(pr.dietary_restrictions, ', ')), '') from public.profiles pr
          where pr.id = coalesce((select d.user_id from public.table_session_participants d where d.id = oi.diner_id), o.customer_id))), ''),$q$);
end $mig$;
