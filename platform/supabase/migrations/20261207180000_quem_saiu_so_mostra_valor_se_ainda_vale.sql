-- F35 (reteste ao vivo 07/12): "Inclui a parte de X" mostrava a parte abandonada mesmo depois de uma divisão nova
-- refazer a conta, e somava duas vezes (Bruno R$ 9 + Carla R$ 9 dentro dos R$ 18 da titular, que eram o item dela).
-- O valor só vale enquanto a parcela criada pela mudança (mesma transação) segue sendo a do titular.
select private.patch_function_text('public.customer_bill_summary(uuid)'::regprocedure, array[
$o$where b.participant_id = p.id and b.status = 'abandoned'), 0)$o$,
$n$where b.participant_id = p.id and b.status = 'abandoned'
            and exists (select 1 from public.bill_shares h
              where h.table_session_id = b.table_session_id and h.participant_id <> b.participant_id
                and h.created_at = b.updated_at and h.status in ('open', 'pending_payment', 'paid'))), 0)$n$]);
