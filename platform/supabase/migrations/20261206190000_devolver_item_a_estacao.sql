-- F24 (reteste 01/12): item que saiu "pronto" por engano volta para a estação. Só Chef, Gerente e Dono, e fica registrado.
select private.patch_function_text('public.restaurant_update_order_item_status(uuid,text,text)'::regprocedure, array[
  $q$    or (v_current = 'ready' and v_next = 'delivered')$q$,
  $q$    or (v_current = 'ready' and v_next = 'delivered')
    or (v_current = 'ready' and v_next = 'preparing'
        and private.user_has_role(v_order.restaurant_id, auth.uid(), array['owner','manager','chef']::public.user_roles_role_enum[]))$q$,
  $q$  if v_next = 'cancelled' and v_current <> 'cancelled' then
    perform private.log_audit(v_order.restaurant_id, 'order_item.cancelled'$q$,
  $q$  if v_current = 'ready' and v_next = 'preparing' then
    perform private.log_audit(v_order.restaurant_id, 'order_item.returned_to_station', 'order_item', v_item.id, v_reason,
      jsonb_build_object('status', 'ready'), jsonb_build_object('status', 'preparing', 'orderId', v_order.id));
  end if;
  if v_next = 'cancelled' and v_current <> 'cancelled' then
    perform private.log_audit(v_order.restaurant_id, 'order_item.cancelled'$q$
]);
