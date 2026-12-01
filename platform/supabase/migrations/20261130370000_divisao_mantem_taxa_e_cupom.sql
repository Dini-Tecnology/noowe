-- C1-4: quando a divisão é refeita (alguém entrou ou saiu), a taxa retirada e o cupom continuam com a pessoa.
-- Vale a última parcela dela, aberta ou substituída; depois de paga, nada é herdado.
create or replace function private.carried_share(p_session uuid, p_participant uuid)
returns public.bill_shares language sql stable security definer set search_path = public, pg_temp as $$
  select * from (
    select * from public.bill_shares s where s.table_session_id = p_session and s.participant_id = p_participant
    order by s.round_no desc, (s.status = 'open') desc, s.created_at desc limit 1) last
  where last.status in ('open', 'superseded') $$;
revoke all on function private.carried_share(uuid, uuid) from public, anon, authenticated;

select private.patch_function_text('private.commit_split(uuid,uuid,noowe_split_mode,jsonb,text,uuid)'::regprocedure, array[
  $q$    select * into v_prev from public.bill_shares s
      where s.table_session_id = p_session and s.participant_id = v_part and s.status = 'open';$q$,
  $q$    select * into v_prev from private.carried_share(p_session, v_part);$q$
]);
select private.patch_function_text((select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'compute_split')::regprocedure, array[
  $q$  select coalesce(array_agg(s.participant_id), '{}') into v_waived from public.bill_shares s
    where s.table_session_id = p_session and s.status = 'open' and s.fee_waived_at is not null;$q$,
  $q$  select coalesce(array_agg(p.id), '{}') into v_waived from public.table_session_participants p
    where p.table_session_id = p_session and (private.carried_share(p_session, p.id)).fee_waived_at is not null;$q$
]);
