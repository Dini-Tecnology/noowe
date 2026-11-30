-- Auditoria do reteste (30/11): filas do KDS, vínculo do pedido com a comanda, cardápio por serviço e estação.

-- MX-04 / OP-KDS: pedido feito pelo cardápio por quem está sentado entra na comanda (e herda o modelo dela).
-- Só participante: ninguém joga consumo na conta de uma mesa em que não está.
create or replace function private.order_service_model_from_session()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' and new.table_session_id is null and new.table_id is not null then
    select ts.id into new.table_session_id from public.table_sessions ts
      join public.table_session_participants p on p.table_session_id = ts.id and p.user_id = new.customer_id
      where ts.table_id = new.table_id and ts.status = 'active' order by ts.created_at desc limit 1;
  end if;
  if new.service_model is null and new.table_session_id is not null then
    select ts.service_model into new.service_model from public.table_sessions ts where ts.id = new.table_session_id;
  end if;
  return new;
end $$;
alter table public.orders drop constraint if exists orders_comanda_com_modelo;
alter table public.orders add constraint orders_comanda_com_modelo
  check (table_session_id is null or service_model is not null) not valid;

-- MX-06 / O6-8: o servidor também recusa item que o cardápio marcou para outros serviços.
create or replace function private.assert_item_in_service(p_menu_item_id uuid, p_model text)
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_name text;
begin
  select name into v_name from public.menu_items
    where id = p_menu_item_id and p_model is not null
      and jsonb_typeof(metadata->'service_models') = 'array' and jsonb_array_length(metadata->'service_models') > 0
      and not (metadata->'service_models' ? p_model);
  if v_name is not null then
    raise exception 'O item "%" não é servido neste tipo de atendimento', v_name using errcode = '22023';
  end if;
end $$;
revoke all on function private.assert_item_in_service(uuid, text) from public, anon, authenticated;

create or replace function private.order_item_in_service()
returns trigger language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.assert_item_in_service(new.menu_item_id, (select service_model::text from public.orders where id = new.order_id));
  return new;
end $$;
revoke all on function private.order_item_in_service() from public, anon, authenticated;
drop trigger if exists order_items_in_service on public.order_items;
create trigger order_items_in_service before insert on public.order_items
  for each row execute function private.order_item_in_service();

-- Pedido sem comanda (Quick, fila) só ganha o modelo depois dos itens: confere na criação.
select private.patch_function_text(
  'public.customer_create_order_v2(uuid,noowe_service_model,jsonb,uuid,uuid,uuid,timestamp with time zone,text,text,boolean)'::regprocedure,
  array[
    $q$  if p_service_model = 'quick_service' then
    if p_table_session_id is not null$q$,
    $q$  perform private.assert_item_in_service((item->>'menu_item_id')::uuid, p_service_model::text)
    from jsonb_array_elements(p_items) item;

  if p_service_model = 'quick_service' then
    if p_table_session_id is not null$q$
  ]);

-- N1-2: a regra da estação vale também para a gravação direta na tabela (a RLS deixa Dono e Gerente escreverem).
-- Pelas RPCs ela já é conferida por private.assert_menu_item_station.
create or replace function private.menu_item_direct_write_station()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if current_user = 'authenticated' and new.is_available and new.station_id is null and coalesce(new.course, '') <> 'drink'
     and exists (select 1 from public.cook_stations cs where cs.restaurant_id = new.restaurant_id) then
    raise exception 'Escolha a estação (cozinha ou bar) antes de publicar o item' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists menu_items_direct_write_station on public.menu_items;
create trigger menu_items_direct_write_station before insert or update of is_available, station_id, course on public.menu_items
  for each row execute function private.menu_item_direct_write_station();

-- OP-KDS / MX-33 / O7-7 / O6-7: a fila do bar segue as mesmas regras da cozinha.
select private.patch_function_text('public.restaurant_get_bar_queue(uuid)'::regprocedure, array[
  $q$'special_instructions', oi.special_instructions,$q$,
  $q$'special_instructions', oi.special_instructions,
      'fromWaitlist', (o.waitlist_entry_id is not null and o.table_session_id is null),$q$,
  $q$    and oi.status::text in ('pending','preparing','ready')$q$,
  $q$    and oi.status::text in ('pending','preparing','ready')
    and private.quick_order_may_enter_production(o) and private.order_in_open_session(o) and private.order_slot_due(o)$q$
]);

-- N2-6 / O7-5 / Q1-8: o aviso alcança também o item já em preparo (no salão ele entra direto na estação).
-- A troca ou o estorno são da equipe (no Quick, "estornar item" no painel).
select private.patch_function_text('private.menu_item_unavailable_notify()'::regprocedure, array[
  $q$oi.status::text in ('pending', 'on_hold', 'awaiting_payment')$q$,
  $q$oi.status::text in ('pending', 'on_hold', 'awaiting_payment', 'fired', 'preparing')$q$
]);

-- Q1-2: pedido parado há mais que o prazo do restaurante não infla a estimativa.
select private.patch_function_text('private.quick_estimated_prep_minutes(uuid)'::regprocedure, array[
  $q$and o.fulfillment_status in ('accepted', 'preparing', 'checking')$q$,
  $q$and o.fulfillment_status in ('accepted', 'preparing', 'checking')
      and greatest(o.created_at, coalesce(o.pickup_slot_start, o.created_at)) > now() - make_interval(hours => p.stale_order_hours)$q$
]);
