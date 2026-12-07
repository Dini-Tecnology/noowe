-- F34 (reteste 01/12): quem sai sem dever nada é apagado da mesa, e o Realtime não entrega DELETE para
-- assinatura filtrada. Regravar as linhas de quem ficou gera o UPDATE que os apps já assinam, com RLS.
create or replace function private.resplit_on_participant_left()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  update public.bill_shares set status = 'superseded', updated_at = now()
    where table_session_id = old.table_session_id and status = 'open' and mode = 'equal';
  update public.table_session_participants set is_host = is_host
    where table_session_id = old.table_session_id;
  return null;
end $$;
