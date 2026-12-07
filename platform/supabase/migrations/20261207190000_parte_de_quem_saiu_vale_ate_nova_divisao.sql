-- F35 (reteste ao vivo 07/12, Mesa 3): com duas saídas seguidas, o resumo só mostrava a parte da última.
-- A regra de 20261207180000 exigia que a parcela criada na saída ainda estivesse ativa, mas a segunda saída
-- troca de novo a parcela do titular, levando junto a parte da primeira.
-- Regra: a parte de quem saiu vale até alguém refazer a divisão. Parcelas criadas por uma saída (mesmo instante
-- em que outra parcela foi abandonada) não contam como divisão nova.
select private.patch_function_text('public.customer_bill_summary(uuid)'::regprocedure, array[
$o$            and exists (select 1 from public.bill_shares h
              where h.table_session_id = b.table_session_id and h.participant_id <> b.participant_id
                and h.created_at = b.updated_at and h.status in ('open', 'pending_payment', 'paid'))), 0)$o$,
$n$            and not exists (select 1 from public.bill_shares s
              where s.table_session_id = b.table_session_id and s.created_at >= b.updated_at and s.status <> 'abandoned'
                and not exists (select 1 from public.bill_shares a
                  where a.table_session_id = s.table_session_id and a.status = 'abandoned' and a.updated_at = s.created_at))), 0)$n$]);
