-- Reteste em Release (08/12), achado do F03/F07: o pedido lançado pela equipe gravava quem lançou só em
-- metadata.placed_by_staff e deixava orders.waiter_id nulo. A regra do F03 ("mesa sem garçom atribuído é de quem lançou
-- pedido nela") e a nota por garçom (F37) leem orders.waiter_id, então o garçom não via a conta da mesa que ele mesmo atendeu.
select private.patch_function_text('public.restaurant_place_table_order(uuid,jsonb,uuid)'::regprocedure, array[
  $q$  update public.orders o set table_session_id = v_session.id,$q$,
  $q$  update public.orders o set table_session_id = v_session.id, waiter_id = coalesce(o.waiter_id, auth.uid()),$q$
]);

-- Pedidos já lançados pela equipe ganham o mesmo vínculo.
update public.orders o set waiter_id = (o.metadata->>'placed_by_staff')::uuid
where o.waiter_id is null and o.metadata ? 'placed_by_staff'
  and exists (select 1 from auth.users u where u.id = (o.metadata->>'placed_by_staff')::uuid);
