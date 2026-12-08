-- N2-5 e O7-3: cancelamento depois de confirmado vira aprovação; com expedição ligada, só ela entrega.
begin;
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;
select plan(6);
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; w uuid := gen_random_uuid(); m uuid := gen_random_uuid();
  c uuid := gen_random_uuid(); o uuid; i uuid; menu uuid; t uuid; n int;
begin
  insert into auth.users(id, email) select u, u || '@t150.test' from unnest(array[w, m, c]) u;
  insert into public.profiles(id) values (w), (m), (c) on conflict do nothing;
  insert into public.user_roles(user_id, restaurant_id, role, is_active) values (w, r, 'waiter', true), (m, r, 'manager', true);
  update public.restaurant_model_policies set expedition_enabled = true where restaurant_id = r and service_model = 'casual_dining';
  select id into menu from public.menu_items where restaurant_id = r limit 1;
  insert into public.tables(restaurant_id, table_number, seats, status) values (r, 'T150', 2, 'occupied') returning id into t;
  insert into _ctx values ('r', r), ('w', w), ('m', m);
  for n in 1..3 loop
    insert into public.orders(restaurant_id, customer_id, table_id, service_model) values (r, c, t, 'casual_dining') returning id into o;
    insert into public.order_items(order_id, menu_item_id, quantity, unit_price_cents, total_price_cents) values (o, menu, 1, 1000, 1000) returning id into i;
    insert into _ctx values ('o' || n, o), ('i' || n, i);
  end loop;
  update public.order_items set status = 'preparing' where id in (pg_temp.ctx('i1'), pg_temp.ctx('i2'));
  update public.order_items set status = 'ready' where id = pg_temp.ctx('i3');
end $$;
select pg_temp.act(pg_temp.ctx('w'));
select is((public.restaurant_update_order_item_status(pg_temp.ctx('i1'), 'cancelled', 'cliente desistiu')->>'pendingApproval'), 'true',
  'N2-5: garçom, item já confirmado: vai à aprovação');
select is((public.restaurant_update_order_status(pg_temp.ctx('o2'), 'cancelled', null, 'erro')->>'pendingApproval'), 'true',
  'N2-5: o pedido inteiro também');
select is(pg_temp.state_of(format('select public.restaurant_update_order_status(%L, ''delivered'')', pg_temp.ctx('o3'))), '22023',
  'O7-3: com expedição ligada, o garçom não entrega o pedido');
select is(pg_temp.state_of(format('select public.restaurant_update_order_item_status(%L, ''delivered'')', pg_temp.ctx('i3'))), '22023',
  'O7-3: nem o item');
select pg_temp.act(pg_temp.ctx('m'));
select is((public.restaurant_update_order_item_status(pg_temp.ctx('i1'), 'cancelled', 'gerente decidiu')->>'status'), 'cancelled',
  'N2-5: o Gerente cancela direto');
select is(pg_temp.state_of(format('select public.restaurant_release_order(%L)', pg_temp.ctx('o3'))), 'ok', 'O7-3: a expedição libera');
select * from finish();
rollback;
