-- C1-2: a retirada por código também confere a alergia. A conferência do Quick passa a exigir a confirmação
-- e grava no audit_log. ATENÇÃO: o app anterior a esta versão não envia a confirmação e é recusado.
select private.patch_function_text('public.restaurant_complete_quality_check(uuid,boolean,jsonb,text,uuid[])'::regprocedure, array[
  $q$declare v_order public.orders; v_tolerance integer; v_returned integer := 0;$q$,
  $q$declare v_order public.orders; v_tolerance integer; v_returned integer := 0; v_allergy text;$q$,
  $q$  if not p_passed and nullif(trim(p_reason),'') is null then raise exception 'Motivo obrigatório' using errcode='22023'; end if;$q$,
  $q$  if not p_passed and nullif(trim(p_reason),'') is null then raise exception 'Motivo obrigatório' using errcode='22023'; end if;
  v_allergy := case when p_passed then private.order_allergy_note(v_order) end;
  if v_allergy is not null then
    if coalesce(p_checklist->>'allergy', '') <> 'true' then
      raise exception 'Alergia (%): confira e confirme antes de aprovar', v_allergy using errcode = '22023'; end if;
    perform private.log_audit(v_order.restaurant_id, 'order.allergy_confirmed', 'order', v_order.id,
      'Alergia conferida na retirada: ' || v_allergy, null, null);
  end if;$q$
]);
select private.patch_function_text('public.restaurant_get_quick_panel(uuid)'::regprocedure, array[
  $q$'items', private.order_items_json(o.id)$q$,
  $q$'items', private.order_items_json(o.id), 'allergyNote', private.order_allergy_note(o)$q$
]);
