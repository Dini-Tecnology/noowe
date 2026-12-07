-- F34 (reteste 01/12): quem saiu e ficou registrado (tinha parcela) segue na comanda, mas não ocupa cadeira.
-- E quem volta passa pela lotação de novo: antes o registro antigo fazia a pessoa entrar sem conferência (invariante 7).
create or replace function private.table_session_occupied_seats(p_table_session_id uuid)
returns integer
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select coalesce(sum(seat_count), 0)::integer
  from public.table_session_participants
  where table_session_id = p_table_session_id and walkout_at is null;
$$;

-- As três somas copiadas passam a usar a função acima.
select private.patch_function_text('private.table_check_in(text,public.noowe_service_model,boolean,integer)'::regprocedure, array[
$o$if not private.is_table_session_participant(v_active_session.id) then
      if not p_skip_entry_gates$o$,
$n$if not exists (select 1 from public.table_session_participants
        where table_session_id=v_active_session.id and user_id=auth.uid() and walkout_at is null) then
      if not private.is_table_session_participant(v_active_session.id) and not p_skip_entry_gates$n$,
$o$select coalesce(sum(seat_count),0)::integer into v_occupied from public.table_session_participants
          where table_session_id=v_active_session.id;$o$,
$n$v_occupied := private.table_session_occupied_seats(v_active_session.id);$n$
]);

select private.patch_function_text('private.join_by_invite(uuid,uuid)'::regprocedure, array[
$o$and not v_is_participant then
    select coalesce(sum(seat_count), 0)::integer into v_occupied from public.table_session_participants where table_session_id = v_session.id;$o$,
$n$and not exists (select 1 from public.table_session_participants
      where table_session_id = v_session.id and user_id = p_user and walkout_at is null) then
    v_occupied := private.table_session_occupied_seats(v_session.id);$n$
]);

select private.patch_function_text('public.customer_add_table_companion(uuid,text,boolean,smallint,text)'::regprocedure, array[
$o$select coalesce(sum(seat_count),0)::integer into v_occupied from public.table_session_participants
    where table_session_id=v_session.id;$o$,
$n$v_occupied := private.table_session_occupied_seats(v_session.id);$n$
]);
