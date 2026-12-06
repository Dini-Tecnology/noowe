-- F34/F35 (reteste 01/12): quem sai da mesa de verdade (walkout_at) também desfaz as partes abertas da divisão por igual,
-- e quem sai sem pagar devolve a parte ao titular, cuja parte aberta é refeita sobre o saldo novo (nunca um valor velho).

create or replace function private.resplit_on_participant_walkout() returns trigger
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  update public.bill_shares set status = 'superseded', updated_at = now()
    where table_session_id = new.table_session_id and status = 'open' and mode = 'equal';
  return null;
end $$;
revoke all on function private.resplit_on_participant_walkout() from public, anon, authenticated;

drop trigger if exists trg_resplit_on_participant_walkout on public.table_session_participants;
create trigger trg_resplit_on_participant_walkout after update of walkout_at on public.table_session_participants
  for each row when (old.walkout_at is null and new.walkout_at is not null) execute function private.resplit_on_participant_walkout();

-- F35: a parte abandonada passa ao titular; a parte aberta dele (se ainda não está em pagamento) sai para ser refeita com o saldo atual.
select private.patch_function_text('private.leave_table_session_as(uuid,uuid,boolean)'::regprocedure, array[
  $q$    perform private.notify_part_left_to_host(p_table_session_id, v_part.id);$q$,
  $q$    update public.bill_shares set status = 'superseded', updated_at = now()
      where table_session_id = p_table_session_id and status = 'open' and participant_id <> v_part.id
        and participant_id in (select id from public.table_session_participants where table_session_id = p_table_session_id and is_host);
    perform private.notify_part_left_to_host(p_table_session_id, v_part.id);$q$
]);

-- F34: o app acompanha entrada e saída em tempo real (o RLS da tabela já limita ao próprio grupo).
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'table_session_participants') then
    alter publication supabase_realtime add table public.table_session_participants;
  end if;
end $$;
