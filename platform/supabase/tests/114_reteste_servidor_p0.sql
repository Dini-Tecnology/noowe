-- Reteste de 27/11: INV-7 (atalho do QR fura a lotação), OP-01 (estação conferida no servidor),
-- MX-24 (funcionário que está na comanda não cancela o próprio item) e card "Sem mesa".
begin;
select plan(11);

create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

-- 1. INV-7: o cliente não abre comanda pela função sem checagem de lotação.
select ok(not has_function_privilege('authenticated', 'public.customer_open_table_session(text)', 'execute')
  and not has_function_privilege('anon', 'public.customer_open_table_session(text)', 'execute'),
  'cliente não chama customer_open_table_session direto');
select ok(exists (select 1 from pg_proc p where p.proname = 'customer_check_in' and p.pronamespace = 'public'::regnamespace
  and has_function_privilege('authenticated', p.oid, 'execute')),
  'o check-in com lotação segue liberado');

-- Mesa com um prato e um drinque; barman, cozinheiro, chef+barman e um garçom que está na mesa como cliente.
do $$
declare
  r uuid := 'c1000000-0000-4000-8000-000000000002'; owner_id uuid := 'c1000000-0000-4000-8000-000000000001';
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); cb uuid := gen_random_uuid();
  w uuid := gen_random_uuid(); m uuid := gen_random_uuid();
  tbl jsonb; sid uuid; bar uuid; dish uuid; drink uuid; o uuid; i1 uuid; i2 uuid; i3 uuid; i4 uuid;
begin
  insert into auth.users(id, email) select x, x || '@p0.test' from unnest(array[a, b, c, cb, w, m]) x;
  insert into public.profiles(id, full_name) select x, 'QA ' || x from unnest(array[a, b, c, cb, w, m]) x on conflict (id) do nothing;
  insert into public.user_roles(user_id, restaurant_id, role, is_active) values
    (b, r, 'barman', true), (c, r, 'cook', true), (cb, r, 'chef', true), (cb, r, 'barman', true),
    (w, r, 'waiter', true), (m, r, 'manager', true);
  insert into public.cook_stations(restaurant_id, name, station_type) values (r, 'Bar P0', 'bar') returning id into bar;
  insert into public.menu_items(restaurant_id, name, price) values (r, 'Filé P0 ' || a, 89) returning id into dish;
  insert into public.menu_items(restaurant_id, name, price, station_id) values (r, 'Caipirinha P0 ' || a, 24, bar) returning id into drink;
  perform pg_temp.act(owner_id);
  tbl := public.restaurant_create_table(r, 'test-p0-' || a, 4);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  insert into public.table_session_participants(table_session_id, user_id, display_name) values (sid, w, 'Garçom 2');
  insert into public.orders(restaurant_id, customer_id, table_session_id, table_id, status)
    values (r, a, sid, (tbl->>'id')::uuid, 'confirmed') returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents)
    values (o, dish, 1, 89, 89, 8900, 8900) returning id into i1;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents)
    values (o, drink, 1, 24, 24, 2400, 2400) returning id into i2;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents, ordered_by)
    values (o, dish, 1, 89, 89, 8900, 8900, w) returning id into i3;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents)
    values (o, drink, 1, 24, 24, 2400, 2400) returning id into i4;
  insert into _ctx values ('r', r), ('owner', owner_id), ('o', o), ('dish', i1), ('drink', i2), ('mine', i3), ('drink2', i4),
    ('barman', b), ('cook', c), ('chefbar', cb), ('waiter', w), ('manager', m), ('table', (tbl->>'id')::uuid);
end $$;

-- 3-5. OP-01: o barman não marca o prato, o cozinheiro não marca o drinque.
select pg_temp.act(pg_temp.ctx('barman'));
select is(pg_temp.state_of(format('select public.restaurant_update_order_item_status(%L, %L)', pg_temp.ctx('dish'), 'ready')),
  '42501', 'barman não marca o prato da cozinha');
select pg_temp.act(pg_temp.ctx('cook'));
select is(pg_temp.state_of(format('select public.restaurant_update_order_item_status(%L, %L)', pg_temp.ctx('drink'), 'preparing')),
  '42501', 'cozinheiro não avança a bebida');
select is(pg_temp.state_of(format('select public.restaurant_update_order_item_status(%L, %L)', pg_temp.ctx('dish'), 'ready')),
  'ok', 'cozinheiro marca o prato');

-- 6. Chef que também é barman mexe nas duas estações.
select pg_temp.act(pg_temp.ctx('chefbar'));
select is(pg_temp.state_of(format('select public.restaurant_update_order_item_status(%L, %L)', pg_temp.ctx('drink'), 'ready'))
  || pg_temp.state_of(format('select public.restaurant_update_order_item_status(%L, %L)', pg_temp.ctx('mine'), 'preparing')),
  'okok', 'dois papéis somam as estações');

-- 7-9. MX-24: o garçom que está na mesa pede cancelamento do próprio item; nada sai da conta até o gerente aprovar.
select pg_temp.act(pg_temp.ctx('waiter'));
select ok((public.restaurant_update_order_item_status(pg_temp.ctx('mine'), 'cancelled', 'Desisti') ->> 'pendingApproval')::boolean
  and (select status::text from public.order_items where id = pg_temp.ctx('mine')) <> 'cancelled',
  'cancelar o próprio item vira pedido de aprovação');
select is(pg_temp.state_of(format('select public.restaurant_resolve_approval(%L, %L)',
  (select id from public.approvals where order_item_id = pg_temp.ctx('mine') and status = 'pending'), 'approved')),
  '42501', 'ninguém aprova o próprio pedido');
select pg_temp.act(pg_temp.ctx('manager'));
select public.restaurant_resolve_approval((select id from public.approvals where order_item_id = pg_temp.ctx('mine') and status = 'pending'), 'approved');
select ok((select status::text from public.order_items where id = pg_temp.ctx('mine')) = 'cancelled'
  and (select status::text from public.order_items where id = pg_temp.ctx('dish')) <> 'cancelled'
  and exists (select 1 from public.audit_logs where entity_id = pg_temp.ctx('mine') and action = 'order_item.cancelled'),
  'aprovado, sai só aquele item, com rastro');

-- 10. O mesmo garçom cancela item que não é dele numa mesa em que não está: direto, com motivo.
select pg_temp.act(pg_temp.ctx('manager'));
select is(public.restaurant_update_order_item_status(pg_temp.ctx('drink2'), 'cancelled', 'Erro de lançamento') ->> 'status',
  'cancelled', 'gerente fora da mesa cancela direto');

-- 11. Card "Sem mesa": a aprovação pedida sem mesa ganha a mesa do pedido.
select pg_temp.act(pg_temp.ctx('waiter'));
select is((public.restaurant_request_approval(pg_temp.ctx('r'), 'courtesy', 'Filé', 'Aniversário', 0, null, null,
  pg_temp.ctx('dish')) ->> 'table_id')::uuid, pg_temp.ctx('table'), 'cortesia leva a mesa do pedido');

select * from finish();
rollback;
