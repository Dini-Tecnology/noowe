-- Auditoria do reteste (30/11): E2-5, O6-6 e C1-4.

-- E2-5: a recusa vale sempre que o restaurante tem algum serviço em que a fila não é a porta principal (o Fine).
-- Antes, ligar "fila como porta principal" no Casual desligava a regra também para o Fine.
select private.patch_function_text('private.waitlist_has_free_table(uuid,integer)'::regprocedure, array[
  $q$select not exists (select 1 from public.restaurant_model_policies mp where mp.restaurant_id = p_restaurant and mp.queue_as_primary_entry)$q$,
  $q$select exists (select 1 from public.restaurant_model_policies mp where mp.restaurant_id = p_restaurant and mp.queue_enabled and not mp.queue_as_primary_entry)$q$
]);

-- O6-6: mesa livre chama sozinha o próximo grupo que cabe nela; o maître recebe a tarefa de conduzir.
select private.patch_function_text('private.engine_on_table()'::regprocedure, array[
  $q$    if new.status = 'available' and (private.next_compatible_waitlist(new.restaurant_id, new.id)).id is not null then
      perform private.emit_event_safe(new.restaurant_id, 'table.released', 'table.released:' || new.id || ':' || clock_timestamp(),
        'table', new.id, jsonb_build_object('title', v_label || ' livre: chame ' || coalesce((private.next_compatible_waitlist(new.restaurant_id, new.id)).customer_name, 'o próximo')
          || ' (' || (private.next_compatible_waitlist(new.restaurant_id, new.id)).party_size || ' pessoas)', 'tableId', new.id,
          'dedupeKey', 'table.released:' || new.id));
    end if;$q$,
  $q$    if new.status = 'available' then
      -- Uma chamada por mesa liberada: a linha escolhida sai de "waiting" e não é chamada de novo.
      with proximo as (
        update public.waitlist_entries set status = 'called', called_at = now(), updated_at = now()
          where id = (private.next_compatible_waitlist(new.restaurant_id, new.id)).id and status::text = 'waiting'
          returning customer_name, party_size)
      select v_label || ' livre: ' || coalesce(customer_name, 'o próximo') || ' (' || party_size || ' pessoas) foi chamado'
        into v_called from proximo;
      if v_called is not null then
        perform private.emit_event_safe(new.restaurant_id, 'table.released', 'table.released:' || new.id || ':' || clock_timestamp(),
          'table', new.id, jsonb_build_object('title', v_called, 'tableId', new.id, 'dedupeKey', 'table.released:' || new.id));
      end if;
    end if;$q$,
  $q$declare v_label text := coalesce(private.table_label(new.id), 'Mesa');$q$,
  $q$declare v_label text := coalesce(private.table_label(new.id), 'Mesa'); v_called text;$q$
]);

-- C1-4: quem sai da mesa também invalida a divisão igual em aberto (a entrada já invalidava).
create or replace function private.resplit_on_participant_left()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.bill_shares set status = 'superseded', updated_at = now()
    where table_session_id = old.table_session_id and status = 'open' and mode = 'equal';
  return null;
end $$;
revoke all on function private.resplit_on_participant_left() from public, anon, authenticated;
drop trigger if exists trg_resplit_on_participant_left on public.table_session_participants;
create trigger trg_resplit_on_participant_left after delete on public.table_session_participants
  for each row execute function private.resplit_on_participant_left();
