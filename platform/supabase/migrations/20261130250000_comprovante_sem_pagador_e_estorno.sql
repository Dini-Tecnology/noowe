-- COMPROVANTES (reteste de 27/11): pagamento no salão sem pagador escolhido também gera comprovante, visível a quem
-- está na comanda; o histórico mostra o estorno também da parcela paga.
alter table public.casual_dining_receipts alter column customer_id drop not null;

select private.patch_function_text('private.receipt_on_payment()'::regprocedure, array[
  $q$if new.status <> 'completed' or new.customer_id is null or$q$,
  $q$if new.status <> 'completed' or (new.customer_id is null and new.bill_share_id is null) or$q$
]);
select private.patch_function_text('private.write_share_receipt(uuid)'::regprocedure, array[
  $q$if s.id is null or tx.customer_id is null then return; end if;$q$,
  $q$if s.id is null then return; end if;$q$
]);

-- Comprovante sem dono é da comanda: quem participou dela pode abrir.
create or replace function private.receipt_is_mine(p_receipt public.casual_dining_receipts)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(p_receipt.customer_id = auth.uid(), false)
    or (p_receipt.customer_id is null and exists (select 1 from public.table_session_participants p
      where p.table_session_id = p_receipt.table_session_id and p.user_id = auth.uid())) $$;
revoke all on function private.receipt_is_mine(public.casual_dining_receipts) from public, anon, authenticated;

select private.patch_function_text('public.customer_get_receipt(uuid)'::regprocedure, array[
  $q$select * into v_receipt from public.casual_dining_receipts where id = p_receipt_id and customer_id = auth.uid();$q$,
  $q$select * into v_receipt from public.casual_dining_receipts c where c.id = p_receipt_id and private.receipt_is_mine(c);$q$
]);
select private.patch_function_text('public.customer_receipt_for_order(uuid)'::regprocedure, array[
  $q$where r.customer_id = auth.uid()
    and ($q$,
  $q$where private.receipt_is_mine(r)
    and ($q$
]);

create or replace function public.customer_refunded_sessions()
returns setof uuid language sql stable security definer set search_path = public, pg_temp as $$
  select distinct g.table_session_id from public.gateway_transactions g
  where g.table_session_id is not null and coalesce(g.refunded_amount_cents, 0) > 0
    and (g.customer_id = auth.uid() or (g.customer_id is null and exists (select 1 from public.table_session_participants p
      where p.table_session_id = g.table_session_id and p.user_id = auth.uid()))) $$;
revoke all on function public.customer_refunded_sessions() from public, anon;
grant execute on function public.customer_refunded_sessions() to authenticated;
