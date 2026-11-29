-- Reteste de 27/11, Jornadas (falhas de 23–27/11 que não tinham ido ao dev): parte de servidor.

-- Tarefas novas do motor (catálogo de eventos).
insert into private.event_catalog(event_type, task_type, primary_roles, manager_joins, push_policy, priority, completion) values
  ('waitlist.seated', 'action', '{maitre}', false, 'always', 1, 'manual'),
  ('reservation.join_tables', 'action', '{maitre}', true, 'always', 1, 'manual')
on conflict (event_type) do nothing;

-- C1-4: entrou alguém na mesa, a divisão igual que ainda não foi paga é refeita (ninguém fica com R$ 0).
-- A versão da conta passa a mudar com qualquer entrada, então uma prévia antiga não é confirmada.
create or replace function private.split_version(p_session uuid)
returns text language sql stable security definer set search_path = public, private, pg_temp as $$
  select md5(
    coalesce((select string_agg(b.order_item_id::text || ':' || b.remaining_cents, ',' order by b.order_item_id)
      from private.session_balances(p_session) b), '') || '|' ||
    coalesce((select string_agg(s.id::text || ':' || s.status::text || ':' || s.amount_cents, ',' order by s.id)
      from public.bill_shares s where s.table_session_id = p_session
        and s.status in ('open', 'pending_payment', 'paid')), '') || '|' ||
    coalesce((select string_agg(p.id::text || ':' || (p.walkout_at is not null)::text, ',' order by p.id) from public.table_session_participants p
      where p.table_session_id = p_session), ''))
$$;
create or replace function private.resplit_on_new_participant()
returns trigger language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if new.seat_count > 0 then
    update public.bill_shares set status = 'superseded', updated_at = now()
      where table_session_id = new.table_session_id and status = 'open' and mode = 'equal';
  end if;
  return null;
end $$;
revoke all on function private.resplit_on_new_participant() from public, anon, authenticated;
drop trigger if exists trg_resplit_on_new_participant on public.table_session_participants;
create trigger trg_resplit_on_new_participant after insert on public.table_session_participants
  for each row execute function private.resplit_on_new_participant();

-- E2-5: com mesa livre que cabe o grupo, a fila não é o caminho: o cliente faz o check-in pela mesa. Não vale onde a fila é
-- a porta principal (queue_as_primary_entry): lá o maître distribui as mesas pela fila.
create or replace function private.waitlist_has_free_table(p_restaurant uuid, p_party integer)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select not exists (select 1 from public.restaurant_model_policies mp where mp.restaurant_id = p_restaurant and mp.queue_as_primary_entry)
    and exists (select 1 from public.tables t where t.restaurant_id = p_restaurant and t.status = 'available'
    and coalesce(t.seats, 0) >= p_party
    and not exists (select 1 from public.table_sessions s where s.table_id = t.id and s.status = 'active')) $$;
revoke all on function private.waitlist_has_free_table(uuid, integer) from public, anon, authenticated;
do $$
declare v_def text; v_old text := $q$  if exists(select 1 from public.waitlist_entries where customer_id = auth.uid()$q$;
begin
  v_def := pg_get_functiondef('public.customer_join_waitlist(uuid, integer, text, boolean)'::regprocedure);
  if position('waitlist_has_free_table' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'customer_join_waitlist mudou'; end if;
  execute replace(v_def, v_old, $q$  if private.waitlist_has_free_table(p_restaurant_id, p_party_size) then
    raise exception 'Há mesa livre para o seu grupo: leia o QR da mesa ou fale com a recepção' using errcode = 'P0001';
  end if;
$q$ || v_old);
end $$;

-- O0-6: a lista de clientes inclui quem pagou a parte ou esteve na mesa, não só quem fez o pedido.
do $$
declare v_def text; v_old text := $q$    union select lp.user_id from public.loyalty_programs lp$q$;
begin
  v_def := pg_get_functiondef('public.restaurant_get_customers(uuid, integer)'::regprocedure);
  if position('g_paid_share' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'restaurant_get_customers mudou'; end if;
  execute replace(v_def, v_old, $q$    union select g_paid_share.customer_id from public.gateway_transactions g_paid_share
      where g_paid_share.restaurant_id = p_restaurant_id and g_paid_share.status = 'completed' and g_paid_share.customer_id is not null
    union select tsp.user_id from public.table_session_participants tsp join public.table_sessions ts on ts.id = tsp.table_session_id
      where ts.restaurant_id = p_restaurant_id and tsp.user_id is not null
$q$ || v_old);
end $$;

-- O6-4: quem sai da fila para a mesa leva as alergias informadas na fila, e o maître recebe "Conduzir à Mesa X".
do $$
declare v_def text; v_old text := $q$    update public.waitlist_entries set status='seated',seated_at=now(),updated_at=now() where id=v_waitlist_id;$q$;
begin
  v_def := pg_get_functiondef('private.table_check_in(text, public.noowe_service_model, boolean, integer)'::regprocedure);
  if position('waitlist.seated' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'table_check_in mudou'; end if;
  execute replace(v_def, v_old, v_old || $q$
    update public.table_session_participants set kid_allergies = coalesce(kid_allergies,
        (select nullif(btrim(w.kids_allergies), '') from public.waitlist_entries w where w.id = v_waitlist_id))
      where table_session_id = v_session_id and user_id = auth.uid();
    perform private.emit_event_safe(v_qr.restaurant_id, 'waitlist.seated', 'waitlist.seated:' || v_waitlist_id, 'table', v_root,
      jsonb_build_object('title', 'Conduzir à ' || coalesce(private.table_label(v_root), 'mesa'),
        'detail', (select coalesce(w.customer_name, 'Cliente da fila') || coalesce(' · alergia: ' || nullif(btrim(w.kids_allergies), ''), '')
          from public.waitlist_entries w where w.id = v_waitlist_id), 'tableId', v_root));$q$);
end $$;

-- E1-1: reserva que chega com grupo maior que a mesa avisa o maître para juntar mesas.
create or replace function private.reservation_arrival_needs_join()
returns trigger language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_seats integer;
begin
  select private.table_effective_seats(new.table_id) into v_seats;
  if new.table_id is null or coalesce(new.party_size, 0) > coalesce(v_seats, 0) then
    perform private.emit_event_safe(new.restaurant_id, 'reservation.join_tables', 'reservation.join_tables:' || new.id, 'reservation', new.id,
      jsonb_build_object('title', 'Juntar mesas: reserva de ' || new.party_size || ' pessoas',
        'detail', coalesce(private.table_label(new.table_id) || ' tem ' || v_seats || ' lugares', 'Sem mesa definida'), 'tableId', new.table_id));
  end if;
  return null;
end $$;
revoke all on function private.reservation_arrival_needs_join() from public, anon, authenticated;
drop trigger if exists trg_reservation_arrival_needs_join on public.reservations;
create trigger trg_reservation_arrival_needs_join after update of checked_in_at on public.reservations
  for each row when (old.checked_in_at is null and new.checked_in_at is not null) execute function private.reservation_arrival_needs_join();

-- Q1-10: o primeiro atraso de um item avisa também o cliente, uma vez por pedido.
create or replace function private.notify_customer_order_late(p_order_id uuid)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order_id;
  if o.customer_id is null or coalesce(o.metadata->>'late_notified', '') = 'true' then return; end if;
  update public.orders set metadata = coalesce(metadata, '{}'::jsonb) || '{"late_notified": true}'::jsonb where id = o.id;
  perform private.create_notification(o.customer_id, 'Seu pedido está demorando um pouco',
    'A cozinha já está cuidando dele. Se precisar, chame a equipe pelo app.', 'order_confirmed', o.id, null,
    jsonb_build_object('kind', 'order_late', 'order_id', o.id));
end $$;
revoke all on function private.notify_customer_order_late(uuid) from public, anon, authenticated;
do $$
declare v_def text; v_old text := $q$    perform private.emit_event_safe(r.restaurant_id, 'item.late', 'item.late:' || r.id, 'order', r.order_id,$q$;
begin
  v_def := pg_get_functiondef('private.engine_time_rules()'::regprocedure);
  if position('notify_customer_order_late' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'engine_time_rules mudou'; end if;
  execute replace(v_def, v_old, $q$    perform private.notify_customer_order_late(r.order_id);
$q$ || v_old);
end $$;

-- N1-3 / C1-1 / O7-4: o ticket do KDS traz os alérgenos do item e as alergias de quem vai comer.
do $$
declare v_def text; v_old text := $q$'special_instructions',oi.special_instructions,$q$;
begin
  v_def := pg_get_functiondef('public.restaurant_get_kds_queue(uuid, uuid, text)'::regprocedure);
  if position('dinerAllergies' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'restaurant_get_kds_queue mudou'; end if;
  execute replace(v_def, v_old, v_old || $q$'allergens',mi.allergens,
    'dinerAllergies',nullif(concat_ws(' · ',
      (select nullif(btrim(d.kid_allergies), '') from public.table_session_participants d where d.id = oi.diner_id),
      (select nullif(btrim(array_to_string(pr.dietary_restrictions, ', ')), '') from public.profiles pr
        where pr.id = coalesce((select d.user_id from public.table_session_participants d where d.id = oi.diner_id), o.customer_id))), ''),$q$);
end $$;
