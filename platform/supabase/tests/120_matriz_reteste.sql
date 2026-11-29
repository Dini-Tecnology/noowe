-- Reteste de 27/11, Matriz: MX-04, G2-5, N1-2, C1-6/MX-31, MX-33, MX-20.
begin;
select plan(7);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; owner_id uuid := 'c1000000-0000-4000-8000-000000000001';
  a uuid := gen_random_uuid(); dish uuid; tbl jsonb; sid uuid; res jsonb; part uuid;
begin
  insert into auth.users(id, email) values (a, a || '@mx120.test');
  insert into public.profiles(id, full_name) values (a, 'Ana 120') on conflict (id) do nothing;
  insert into public.cook_stations(restaurant_id, name, station_type) values (r, 'Cozinha 120', 'kitchen');
  perform pg_temp.act(owner_id);
  tbl := public.restaurant_create_table(r, 'test-120-' || a, 4);
  perform pg_temp.act(a);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  select id into part from public.table_session_participants where table_session_id = sid and user_id = a;
  select id into dish from public.menu_items where restaurant_id = r and is_available limit 1;
  res := public.place_order(r, 'dine_in', jsonb_build_array(jsonb_build_object('menu_item_id', dish, 'quantity', 1)), (tbl->>'id')::uuid);
  insert into _ctx values ('r', r), ('owner', owner_id), ('a', a), ('sid', sid), ('part', part), ('order', (res->>'id')::uuid), ('table', (tbl->>'id')::uuid);
end $$;

-- 1. G2-5: o item do cardápio da página vai para quem pediu.
select is((select diner_id from public.order_items where order_id = pg_temp.ctx('order') limit 1), pg_temp.ctx('part'), 'item com diner_id de quem pediu');
-- 2. MX-04: pedido de comanda com service_model da sessão.
update public.orders set table_session_id = pg_temp.ctx('sid') where id = pg_temp.ctx('order');
select is((select service_model::text from public.orders where id = pg_temp.ctx('order')),
  (select service_model::text from public.table_sessions where id = pg_temp.ctx('sid')), 'pedido herda o modelo da sessão');
-- 3. N1-2: item publicado sem estação é recusado.
select pg_temp.act(pg_temp.ctx('owner'));
select is(pg_temp.state_of(format('select public.restaurant_create_menu_item(p_restaurant_id => %L, p_category_id => %L, p_name => %L, p_price => 10, p_is_available => true)',
  pg_temp.ctx('r'), (select id from public.menu_categories where restaurant_id = pg_temp.ctx('r') limit 1), 'Sem estação 120')),
  '23514', 'item sem estação não publica');
-- 4. C1-6: criança de colo não ocupa lugar.
select pg_temp.act(pg_temp.ctx('a'));
select public.customer_add_lap_child(pg_temp.ctx('sid'), 'Bebê', 1::smallint);
select is((select seat_count from public.table_session_participants where table_session_id = pg_temp.ctx('sid') and display_name = 'Bebê'),
  0, 'criança de colo com seat_count 0');
-- 5-6. MX-33: agendado só fica pronto para o KDS perto do horário.
select ok(not private.order_slot_due(jsonb_populate_record(null::public.orders, jsonb_build_object('restaurant_id', pg_temp.ctx('r'), 'pickup_slot_start', now() + interval '2 hours'))),
  'agendado para daqui a 2 h ainda não entra no KDS');
select ok(private.order_slot_due(jsonb_populate_record(null::public.orders, jsonb_build_object('restaurant_id', pg_temp.ctx('r'), 'pickup_slot_start', now() + interval '5 minutes'))),
  'perto do horário, entra');
-- 7. MX-20: aviso da equipe leva a unidade.
select private.notify_restaurant_staff(pg_temp.ctx('r'), array['owner']::public.user_roles_role_enum[], 'Teste 120', 'x', 'staff_session_idle');
select ok(exists (select 1 from public.notifications where title like 'Teste 120%' and metadata->>'restaurant_id' = pg_temp.ctx('r')::text),
  'aviso de equipe com restaurant_id');
select * from finish();
rollback;
