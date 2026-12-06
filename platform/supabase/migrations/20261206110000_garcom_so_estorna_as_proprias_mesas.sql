-- F03 (reteste 01/12): o garçom via os pagamentos da casa inteira e o servidor aceitava estorno e reabertura de qualquer mesa.
-- "Mesa do garçom" = mesa atribuída a ele (tables.assigned_waiter_id) ou, enquanto a mesa não tem garçom atribuído, a comanda
-- em que ele lançou pedido (orders.waiter_id). Pagamento sem comanda (balcão, QR) é da gerência: o garçom não o vê nem mexe. Dono, Gerente, Maître e Caixa seguem vendo tudo (invariante 9).

create or replace function private.waiter_serves_session(p_session uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.table_sessions ts
    left join public.tables t on t.id = ts.table_id
    where ts.id = p_session
      and (t.assigned_waiter_id = p_user
        or (t.assigned_waiter_id is null and exists (select 1 from public.orders o where o.table_session_id = ts.id and o.waiter_id = p_user)))) $$;
revoke all on function private.waiter_serves_session(uuid, uuid) from public, anon, authenticated;

create or replace function private.waiter_may_see_payment(g public.gateway_transactions, p_user uuid) returns boolean
language sql stable security definer set search_path = public, private, pg_temp as $$
  select private.user_has_role(g.restaurant_id, p_user, array['owner','manager','maitre','cashier']::public.user_roles_role_enum[])
    or private.waiter_serves_session(coalesce(g.table_session_id, (select o.table_session_id from public.orders o where o.id = g.order_id)), p_user) $$;

select private.patch_function_text('public.restaurant_request_refund(uuid, text, bigint)'::regprocedure, array[
  $q$  if g.status <> 'completed' then raise exception 'Este pagamento não pode ser estornado agora' using errcode = 'P0001'; end if;$q$,
  $q$  if not private.waiter_may_see_payment(g, auth.uid()) then raise exception 'Este pagamento é de outra mesa' using errcode = '42501'; end if;
  if g.status <> 'completed' then raise exception 'Este pagamento não pode ser estornado agora' using errcode = 'P0001'; end if;$q$
]);

select private.patch_function_text('public.restaurant_request_bill_reopen(uuid, text)'::regprocedure, array[
  $q$  perform private.assert_session_reopenable(s);$q$,
  $q$  if not private.user_has_role(s.restaurant_id, auth.uid(), array['owner','manager','maitre']::public.user_roles_role_enum[])
     and not private.waiter_serves_session(s.id, auth.uid()) then
    raise exception 'Esta mesa é de outro garçom' using errcode = '42501'; end if;
  perform private.assert_session_reopenable(s);$q$
]);
