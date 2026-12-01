-- O6-6: chamado vencido passa a vez. Para cada chamado que venceu, chama outro grupo que caiba numa mesa livre.
-- Quem acabou de perder a vez não é chamado de novo na mesma passada.
create or replace function private.queue_call_replacements(p_restaurant uuid, p_count integer, p_skip uuid[])
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_table record; v_called record; v_left integer := p_count; v_title text;
begin
  for v_table in
    select t.id, coalesce(private.table_label(t.id), 'Mesa') as label, private.table_effective_seats(t.id) as seats
    from public.tables t where t.restaurant_id = p_restaurant and t.status::text = 'available' and t.merged_into_id is null
    order by private.table_effective_seats(t.id), t.table_number
  loop
    exit when v_left <= 0;
    v_called := null;
    update public.waitlist_entries set status = 'called', called_at = now(), updated_at = now()
      where id = (select w.id from public.waitlist_entries w
        where w.restaurant_id = p_restaurant and w.status::text = 'waiting' and w.created_at >= private.restaurant_day_start()
          and w.party_size <= v_table.seats and w.id <> all (p_skip)
        order by w.position nulls last, w.created_at limit 1 for update skip locked)
      returning customer_name, party_size into v_called;
    if v_called.party_size is not null then
      v_left := v_left - 1;
      -- A tarefa anterior ainda mostra quem perdeu a vez; com a mesma chave, o aviso novo seria descartado.
      perform private.close_task(p_restaurant, 'table.released:' || v_table.id);
      v_title := v_table.label || ' livre: ' || coalesce(v_called.customer_name, 'o próximo') || ' (' || v_called.party_size || ' pessoas) foi chamado';
      perform private.emit_event_safe(p_restaurant, 'table.released', 'table.released:' || v_table.id || ':' || clock_timestamp(),
        'table', v_table.id, jsonb_build_object('title', v_title, 'tableId', v_table.id, 'dedupeKey', 'table.released:' || v_table.id));
    end if;
  end loop;
end $$;
revoke all on function private.queue_call_replacements(uuid, integer, uuid[]) from public, anon, authenticated;

select private.patch_function_text('private.queue_expire_sweep(uuid,uuid)'::regprocedure, array[
  $q$declare v_count integer := 0; v_entry record; v_next record;$q$,
  $q$declare v_count integer := 0; v_entry record; v_next record; v_expired uuid[] := '{}'; v_by record;$q$,
  $q$    v_count := v_count + 1;
  end loop;$q$,
  $q$    v_count := v_count + 1;
    v_expired := v_expired || v_entry.id;
  end loop;
  for v_by in select w.restaurant_id, count(*)::int as n from public.waitlist_entries w
    where w.id = any (v_expired) group by w.restaurant_id loop
    perform private.queue_call_replacements(v_by.restaurant_id, v_by.n, v_expired);
  end loop;$q$
]);
