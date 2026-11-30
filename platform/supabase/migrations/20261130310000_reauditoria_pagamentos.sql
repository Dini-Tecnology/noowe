-- Reauditoria de 30/11 (pagamentos e comprovantes).

-- A cobrança liberada deixa a chave de idempotência: a nova tentativa é outra transação, não reencontra a que falhou.
select private.patch_function_text('public.service_payment_release_failed(uuid,uuid,text)'::regprocedure, array[
  $q$  update public.gateway_transactions set last_error = left(p_reason, 500), error_message = left(p_reason, 500), updated_at = now()$q$,
  $q$  update public.gateway_transactions set idempotency_key = idempotency_key || ':released:' || id,
      last_error = left(p_reason, 500), error_message = left(p_reason, 500), updated_at = now()$q$
]);

-- "Estornado" no histórico só quando tudo o que a pessoa pagou naquela comanda voltou (estorno parcial não esconde o status).
create or replace function public.customer_refunded_sessions()
returns setof uuid language sql stable security definer set search_path = public, pg_temp as $$
  select g.table_session_id from public.gateway_transactions g
  where g.table_session_id is not null and g.status in ('completed', 'refund_pending', 'refunded')
    and (g.customer_id = auth.uid() or (g.customer_id is null and exists (select 1 from public.table_session_participants p
      where p.table_session_id = g.table_session_id and p.user_id = auth.uid())))
  group by g.table_session_id
  having sum(coalesce(g.refunded_amount_cents, 0)) > 0 and sum(coalesce(g.refunded_amount_cents, 0)) >= sum(g.amount_cents) $$;

-- O comprovante da própria pessoa vem antes do comprovante sem dono da mesma comanda.
select private.patch_function_text('public.customer_receipt_for_order(uuid)'::regprocedure, array[
  $q$order by r.created_at desc limit 1$q$,
  $q$order by (r.customer_id = auth.uid()) desc nulls last, r.created_at desc limit 1$q$
]);

-- Parcela sem itens marcados: o comprovante diz "Consumo da mesa" (decisão 10 de 29/11).
select private.patch_function_text('private.write_share_receipt(uuid)'::regprocedure, array[
  $q$v_items := jsonb_build_array(jsonb_build_object('name', 'Consumo', 'quantity', 1,$q$,
  $q$v_items := jsonb_build_array(jsonb_build_object('name', 'Consumo da mesa', 'quantity', 1,$q$
]);

-- RV-18: a marca de ambiente do restaurante vale mesmo com a conta ainda pendente ou desativada.
create or replace function public.service_restaurant_payment_environment(p_restaurant_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('accountId', a.id, 'environment', a.environment)
  from public.restaurant_payment_accounts a where a.restaurant_id = p_restaurant_id
  order by a.updated_at desc limit 1 $$;
revoke all on function public.service_restaurant_payment_environment(uuid) from public, anon, authenticated;
grant execute on function public.service_restaurant_payment_environment(uuid) to service_role;
