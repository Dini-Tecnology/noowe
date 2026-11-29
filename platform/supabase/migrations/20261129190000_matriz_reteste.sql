-- Reteste de 27/11, Matriz real (falhas não enviadas antes) e jornadas ligadas a elas.

-- MX-04: pedido de comanda sem service_model (64 de 72 no QA). Vem da sessão.
create or replace function private.order_service_model_from_session()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.service_model is null and new.table_session_id is not null then
    select ts.service_model into new.service_model from public.table_sessions ts where ts.id = new.table_session_id;
  end if;
  return new;
end $$;
revoke all on function private.order_service_model_from_session() from public, anon, authenticated;
drop trigger if exists orders_service_model_from_session on public.orders;
create trigger orders_service_model_from_session before insert or update of table_session_id, service_model on public.orders
  for each row execute function private.order_service_model_from_session();
update public.orders o set service_model = ts.service_model
  from public.table_sessions ts where ts.id = o.table_session_id and o.service_model is null and ts.service_model is not null;

-- MX-05 / F3-5 (ADR-003): o modelo é decidido na abertura. Quem entra numa sessão aberta não a troca de Casual para Fine.
do $$
declare v_def text; v_old text := $q$update public.table_sessions set service_model=p_service_model,$q$;
begin
  v_def := pg_get_functiondef('private.table_check_in(text, public.noowe_service_model, boolean, integer)'::regprocedure);
  if position('when v_had_session then service_model' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'table_check_in mudou'; end if;
  execute replace(v_def, v_old, $q$update public.table_sessions set service_model=case when v_had_session then service_model else p_service_model end,$q$);
end $$;

-- MX-20: dono de vários restaurantes sabe de qual unidade é o aviso; toda notificação de equipe leva restaurant_id.
-- O0-4: "Comanda parada" usa o rótulo da mesa (sem "mesa Mesa 4").
create or replace function private.notify_restaurant_staff(p_restaurant_id uuid, p_roles public.user_roles_role_enum[], p_title text, p_message text,
  p_type text, p_related_id uuid default null, p_related_type text default null, p_metadata jsonb default null, p_exclude_user uuid default null)
returns integer language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_user uuid; v_count integer := 0; v_name text; v_title text;
begin
  select name into v_name from public.restaurants where id = p_restaurant_id;
  for v_user in
    select ur.user_id from public.user_roles ur
      where ur.restaurant_id = p_restaurant_id and ur.is_active and ur.role = any(p_roles)
    union
    select pr.user_id from public.profile_roles pr
      where pr.restaurant_id = p_restaurant_id and pr.is_active and pr.role_key = any(p_roles::text[])
  loop
    continue when p_exclude_user is not null and v_user = p_exclude_user;
    -- Quem trabalha em mais de uma unidade vê o nome dela no título.
    v_title := case when v_name is not null and (select count(distinct x.restaurant_id) from (
        select ur.restaurant_id from public.user_roles ur where ur.user_id = v_user and ur.is_active
        union select r.id from public.restaurants r where r.owner_id = v_user) x) > 1
      then p_title || ' · ' || v_name else p_title end;
    perform private.create_notification(v_user, v_title, p_message, p_type, p_related_id, p_related_type,
      coalesce(p_metadata, '{}'::jsonb) || jsonb_build_object('restaurant_id', p_restaurant_id, 'restaurant_name', v_name));
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;
revoke all on function private.notify_restaurant_staff(uuid, public.user_roles_role_enum[], text, text, text, uuid, text, jsonb, uuid) from public, anon, authenticated;

do $$
declare v_def text; v_old text := $q$'Comanda parada — mesa ' || coalesce(v_number, ''),$q$;
begin
  v_def := pg_get_functiondef('private.session_idle_sweep(uuid)'::regprocedure);
  if position('private.table_label(v_s.table_id)' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'session_idle_sweep mudou'; end if;
  execute replace(v_def, v_old, $q$'Comanda parada — ' || coalesce(private.table_label(v_s.table_id), 'mesa'),$q$);
end $$;

-- MX-33 / O7-7: pedido agendado só aparece no KDS a partir do horário de retirada menos o tempo de preparo
-- (parâmetro do restaurante, padrão 15 min). Antes entrava assim que pago.
alter table public.restaurant_model_configs
  add column if not exists quick_slot_lead_min integer not null default 15 check (quick_slot_lead_min between 0 and 180);
create or replace function private.order_slot_due(p_order public.orders)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select p_order.pickup_slot_start is null or p_order.pickup_slot_start - make_interval(mins => coalesce((select c.quick_slot_lead_min
    from public.restaurant_model_configs c where c.restaurant_id = p_order.restaurant_id), 15)) <= now() $$;
revoke all on function private.order_slot_due(public.orders) from public, anon, authenticated;
do $$
declare v_def text; v_old text := $q$and private.order_in_open_session(o)$q$;
begin
  v_def := pg_get_functiondef('public.restaurant_get_kds_queue(uuid, uuid, text)'::regprocedure);
  if position(v_old in v_def) = 0 then raise exception 'restaurant_get_kds_queue mudou'; end if;
  if position('order_slot_due' in v_def) = 0 then
    execute replace(v_def, v_old, v_old || $q$ and private.order_slot_due(o)$q$);
  end if;
end $$;

-- G2-5: item pedido pelo cardápio da página vai para quem pediu (participante), e o diner_id que vier do app
-- precisa ser desta mesa.
create or replace function private.order_item_diner(p_table_id uuid, p_given uuid, p_customer uuid)
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_session uuid;
begin
  if p_table_id is null then return p_given; end if;
  select ts.id into v_session from public.table_sessions ts where ts.table_id = p_table_id and ts.status = 'active'
    order by ts.created_at desc limit 1;
  if v_session is null then return p_given; end if;
  if p_given is not null then
    if not exists (select 1 from public.table_session_participants where id = p_given and table_session_id = v_session) then
      raise exception 'Pessoa da comanda inválida' using errcode = '22023';
    end if;
    return p_given;
  end if;
  return (select id from public.table_session_participants where table_session_id = v_session and user_id = p_customer limit 1);
end $$;
revoke all on function private.order_item_diner(uuid, uuid, uuid) from public, anon, authenticated;
do $$
declare v_def text; v_old text := $q$      nullif(v_item->>'diner_id', '')::uuid
    );$q$;
begin
  v_def := pg_get_functiondef('public.place_order(uuid, text, jsonb, uuid, jsonb, text, uuid)'::regprocedure);
  if position('order_item_diner' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'place_order mudou'; end if;
  execute replace(v_def, v_old, $q$      private.order_item_diner(p_table_id, nullif(v_item->>'diner_id', '')::uuid, v_customer_id)
    );$q$);
end $$;

-- N1-2: item publicado pelo app precisa de estação, quando o restaurante tem estações cadastradas. A regra vale nas RPCs
-- do cardápio (criar, editar, publicar), não na tabela: importações e carga inicial seguem livres.
create or replace function private.assert_menu_item_station(p_item_id uuid)
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
declare i public.menu_items;
begin
  select * into i from public.menu_items where id = p_item_id;
  if i.is_available and i.station_id is null and coalesce(i.course, '') <> 'drink'
     and exists (select 1 from public.cook_stations cs where cs.restaurant_id = i.restaurant_id) then
    raise exception 'Escolha a estação (cozinha ou bar) antes de publicar o item' using errcode = '23514';
  end if;
end $$;
revoke all on function private.assert_menu_item_station(uuid) from public, anon, authenticated;
do $$
declare v_def text; f text; v_var text;
begin
  foreach f in array array['public.restaurant_create_menu_item(uuid, uuid, text, text, numeric, numeric, text, boolean, boolean, text[], text[], integer, text, uuid, integer, integer, jsonb)',
    'public.restaurant_update_menu_item(uuid, text, text, numeric, numeric, text, boolean, boolean, text[], text[], integer, text, uuid, integer, integer, uuid, jsonb)',
    'public.restaurant_toggle_menu_item(uuid, boolean)'] loop
    v_def := pg_get_functiondef(f::regprocedure);
    continue when position('assert_menu_item_station' in v_def) > 0;
    v_var := case when f like '%create%' then 'v_item' else 'v_updated' end;
    if position('  return to_jsonb(' || v_var || ');' in v_def) = 0 then raise exception '% mudou', f; end if;
    execute replace(v_def, '  return to_jsonb(' || v_var || ');',
      '  perform private.assert_menu_item_station(' || v_var || '.id);' || chr(10) || '  return to_jsonb(' || v_var || ');');
  end loop;
end $$;

-- C1-6 / MX-31: criança de colo não ocupa lugar (seat_count 0) nem pede liberação de lugar.
create or replace function public.customer_add_lap_child(p_table_session_id uuid, p_name text, p_kid_age smallint default null, p_kid_allergies text default null)
returns jsonb language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_session public.table_sessions; v_name text := nullif(btrim(coalesce(p_name, '')), ''); v_diner public.table_session_participants;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if v_name is null or length(v_name) > 40 then raise exception 'Informe o nome da criança' using errcode = '22023'; end if;
  if p_kid_age is not null and (p_kid_age < 0 or p_kid_age > 17) then raise exception 'Idade inválida' using errcode = '22023'; end if;
  select * into v_session from public.table_sessions where id = p_table_session_id and status = 'active' for update;
  if v_session.id is null or not private.is_table_session_participant(v_session.id) then
    raise exception 'Table session not accessible' using errcode = 'P0001'; end if;
  insert into public.table_session_participants(table_session_id, user_id, display_name, is_host, is_kid, added_by, kid_age, kid_allergies, seat_count)
    values (p_table_session_id, null, v_name, false, true, auth.uid(), p_kid_age, nullif(btrim(coalesce(p_kid_allergies, '')), ''), 0)
    returning * into v_diner;
  update public.table_sessions set last_activity = now(), updated_at = now() where id = p_table_session_id;
  return jsonb_build_object('id', v_diner.id, 'userId', null, 'displayName', v_diner.display_name, 'isHost', false, 'isKid', true,
    'isMe', false, 'isCompanion', true, 'kidAge', v_diner.kid_age, 'kidAllergies', v_diner.kid_allergies, 'onLap', true);
end $$;
revoke all on function public.customer_add_lap_child(uuid, text, smallint, text) from public, anon;
grant execute on function public.customer_add_lap_child(uuid, text, smallint, text) to authenticated;
