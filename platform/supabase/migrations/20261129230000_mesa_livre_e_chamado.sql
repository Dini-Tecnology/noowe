-- Reteste de 27/11, Jornadas: O6-6 (mesa livre chama o próximo compatível) e S1-2 (chamado com previsão).

-- O6-6: mesa liberada aponta quem da fila cabe nela (pela ordem), não "o próximo" qualquer.
create or replace function private.next_compatible_waitlist(p_restaurant uuid, p_table uuid)
returns public.waitlist_entries language sql stable security definer set search_path = public, private, pg_temp as $$
  select w.* from public.waitlist_entries w
  where w.restaurant_id = p_restaurant and w.status::text = 'waiting'
    and w.party_size <= coalesce(private.table_effective_seats(p_table), 0)
  order by w.position nulls last, w.created_at limit 1 $$;
revoke all on function private.next_compatible_waitlist(uuid, uuid) from public, anon, authenticated;
do $$
declare v_def text;
  v_old text := $q$    if new.status = 'available' and exists (select 1 from public.waitlist_entries w
        where w.restaurant_id = new.restaurant_id and w.status::text = 'waiting') then
      perform private.emit_event_safe(new.restaurant_id, 'table.released', 'table.released:' || new.id || ':' || clock_timestamp(),
        'table', new.id, jsonb_build_object('title', v_label || ' livre: chame o próximo da fila', 'tableId', new.id,$q$;
  v_new text := $q$    if new.status = 'available' and (private.next_compatible_waitlist(new.restaurant_id, new.id)).id is not null then
      perform private.emit_event_safe(new.restaurant_id, 'table.released', 'table.released:' || new.id || ':' || clock_timestamp(),
        'table', new.id, jsonb_build_object('title', v_label || ' livre: chame ' || coalesce((private.next_compatible_waitlist(new.restaurant_id, new.id)).customer_name, 'o próximo')
          || ' (' || (private.next_compatible_waitlist(new.restaurant_id, new.id)).party_size || ' pessoas)', 'tableId', new.id,$q$;
begin
  v_def := pg_get_functiondef('private.engine_on_table()'::regprocedure);
  if position('next_compatible_waitlist' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'engine_on_table mudou'; end if;
  execute replace(v_def, v_old, v_new);
end $$;

-- S1-2: o cliente vê a previsão do chamado. Parâmetro do restaurante (padrão 5 min).
alter table public.restaurant_model_configs add column if not exists call_eta_min integer not null default 5 check (call_eta_min between 1 and 60);
do $$
declare v_def text; v_old text := $q$  return to_jsonb(v_call);$q$;
begin
  v_def := pg_get_functiondef('public.customer_call_waiter(uuid, uuid, text, text)'::regprocedure);
  if position('etaMin' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'customer_call_waiter mudou'; end if;
  execute replace(v_def, v_old, $q$  return to_jsonb(v_call) || jsonb_build_object('etaMin',
    coalesce((select c.call_eta_min from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id), 5));$q$);
end $$;
