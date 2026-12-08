-- Auditoria de 30/11: o status do pedido inteiro não fura estação (OP-01), aprovação (MX-24), alergia (C1-2)
-- nem espera de curso (O7-2); e o pedido pelo cardápio grava o curso do item.
begin;
select plan(13);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;
create function pg_temp.st(p text) returns text language sql as $$ select status::text from public.order_items where id = pg_temp.ctx(p) $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; t uuid; s uuid; o uuid; res jsonb;
  c uuid := gen_random_uuid(); allergic uuid := gen_random_uuid(); barman uuid := gen_random_uuid(); waiter uuid := gen_random_uuid();
  starter uuid; main uuid; drink uuid;
begin
  insert into auth.users(id, email) select u, u || '@t129.test' from unnest(array[c, allergic, barman, waiter]) u;
  insert into public.profiles(id, full_name, dietary_restrictions) values (allergic, 'Bia 129', array['amendoim'])
    on conflict (id) do update set dietary_restrictions = array['amendoim'];
  insert into public.user_roles(user_id, restaurant_id, role, is_active)
    values (barman, r, 'barman', true), (waiter, r, 'waiter', true);
  update public.restaurant_model_policies set hold_later_courses = true where restaurant_id = r;
  insert into public.tables(restaurant_id, table_number, seats, status) values (r, 'T129-' || left(c::text, 6), 4, 'occupied') returning id into t;
  insert into public.table_sessions(restaurant_id, table_id, status, guest_count, service_model) values (r, t, 'active', 2, 'casual_dining') returning id into s;
  insert into public.table_session_participants(table_session_id, user_id) values (s, c), (s, waiter), (s, allergic);
  insert into public.menu_items(restaurant_id, name, price_cents, course) values (r, 'Entrada 129', 3000, 'starter') returning id into starter;
  insert into public.menu_items(restaurant_id, name, price_cents, course) values (r, 'Principal 129', 9000, 'main') returning id into main;
  insert into public.menu_items(restaurant_id, name, price_cents, course) values (r, 'Drinque 129', 2000, 'drink') returning id into drink;
  -- Pedido pelo cardápio, com o principal antes da entrada no carrinho.
  perform pg_temp.act(c);
  res := public.place_order(r, 'dine_in', jsonb_build_array(
    jsonb_build_object('menu_item_id', main, 'quantity', 1), jsonb_build_object('menu_item_id', starter, 'quantity', 1),
    jsonb_build_object('menu_item_id', drink, 'quantity', 1)), t);
  o := (res->>'id')::uuid;
  update public.orders set table_session_id = s, service_model = 'casual_dining' where id = o;
  insert into _ctx values ('r', r), ('o', o), ('barman', barman), ('waiter', waiter), ('owner', 'c1000000-0000-4000-8000-000000000001');
  insert into _ctx select case menu_item_id when starter then 'starter' when main then 'main' else 'drink' end, id
    from public.order_items where order_id = o;
end $$;

select is((select course from public.order_items where id = pg_temp.ctx('main')), 'main', 'O7-2: o item grava o curso do cardápio');
select is(pg_temp.st('main'), 'on_hold', 'O7-2: o principal espera a entrada mesmo vindo antes no carrinho');
select pg_temp.act(pg_temp.ctx('owner'));
select is(pg_temp.state_of(format('select public.restaurant_update_order_item_status(%L, %L)', pg_temp.ctx('main'), 'ready')),
  '23514', 'item em espera não é marcado pronto');

-- OP-01 pelo pedido inteiro.
-- No salão o item entra direto em preparo; volta a pendente sem os gatilhos para ver quem consegue avançar.
alter table public.order_items disable trigger order_items_derive_order_status;
update public.order_items set status = 'pending' where id in (pg_temp.ctx('starter'), pg_temp.ctx('drink'));
alter table public.order_items enable trigger order_items_derive_order_status;
select pg_temp.act(pg_temp.ctx('barman'));
select public.restaurant_update_order_status(pg_temp.ctx('o'), 'preparing');
select ok(pg_temp.st('drink') = 'preparing' and pg_temp.st('starter') = 'pending' and pg_temp.st('main') = 'on_hold',
  'OP-01: barman avança só o bar, e a espera continua');

-- MX-24 pelo pedido inteiro.
select pg_temp.act(pg_temp.ctx('waiter'));
select is(pg_temp.state_of(format('select public.restaurant_update_order_status(%L, %L)', pg_temp.ctx('o'), 'cancelled')),
  '22023', 'cancelar o pedido exige motivo');
select ok((public.restaurant_update_order_status(pg_temp.ctx('o'), 'cancelled', null, 'Desisti') ->> 'pendingApproval')::boolean
  and not exists (select 1 from public.order_items where order_id = pg_temp.ctx('o') and status::text = 'cancelled'),
  'MX-24: funcionário na comanda pede aprovação para cancelar o pedido inteiro');
select ok(exists (select 1 from public.audit_logs where entity_id = pg_temp.ctx('o') and action = 'order.cancel_requested'),
  'o pedido de cancelamento deixa rastro');

-- Disparo do curso e tudo pronto.
select pg_temp.act(pg_temp.ctx('owner'));
select is((public.restaurant_fire_course(pg_temp.ctx('o'), 'main') ->> 'items_fired')::int, 1, 'O7-2: disparar solta o principal');
update public.order_items set status = 'ready' where order_id = pg_temp.ctx('o');

-- C1-2: alergia de quem está na comanda, mesmo sem ter feito o pedido.
select pg_temp.act(pg_temp.ctx('waiter'));
select is(pg_temp.state_of(format('select public.restaurant_update_order_status(%L, %L)', pg_temp.ctx('o'), 'delivered')),
  '22023', 'C1-2: "Retirar" não entrega pedido com alergia sem conferência');
select is(pg_temp.state_of(format('select public.restaurant_update_order_item_status(%L, %L)', pg_temp.ctx('drink'), 'delivered')),
  '22023', 'C1-2: nem item a item');
select is(pg_temp.state_of(format('select public.restaurant_release_order(%L, true)', pg_temp.ctx('o'))),
  '42501', 'O7-3: garçom não libera a expedição');
select pg_temp.act(pg_temp.ctx('owner'));
select is(pg_temp.state_of(format('select public.restaurant_release_order(%L)', pg_temp.ctx('o'))), '22023',
  'C1-2: a expedição pede a confirmação da alergia');
select public.restaurant_release_order(pg_temp.ctx('o'), true);
select ok(not exists (select 1 from public.order_items where order_id = pg_temp.ctx('o') and status::text <> 'delivered'),
  'conferida a alergia, o pedido sai');
select * from finish();
rollback;
