-- Auditoria de 30/11: rastro (invariante 8), MX-10, MX-27, S1-4 e O0-4.
begin;
select plan(9);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; owner_id uuid := 'c1000000-0000-4000-8000-000000000001';
  c uuid := gen_random_uuid(); t uuid; s uuid; o uuid; m uuid;
begin
  insert into auth.users(id, email) select u, u || '@t131.test' from unnest(array[c]) u;
  insert into public.profiles(id, full_name) values (c, 'Ana 131') on conflict (id) do nothing;
  insert into public.tables(restaurant_id, table_number, seats, status) values (r, 'Mesa T131' || left(c::text, 4), 4, 'occupied') returning id into t;
  insert into public.table_sessions(restaurant_id, table_id, status, guest_count, service_model) values (r, t, 'active', 1, 'casual_dining') returning id into s;
  select id into m from public.menu_items where restaurant_id = r and is_available limit 1;
  insert into public.orders(restaurant_id, customer_id, status) values (r, c, 'pending') returning id into o;
  insert into _ctx values ('r', r), ('owner', owner_id), ('c', c), ('t', t), ('s', s), ('o', o), ('m', m);
end $$;

-- Invariante 8: cancelamento pelo cliente deixa rastro.
select pg_temp.act(pg_temp.ctx('c'));
select public.customer_cancel_order(pg_temp.ctx('o'), 'Mudei de ideia');
select ok(exists (select 1 from public.audit_logs where entity_id = pg_temp.ctx('o') and action = 'order.cancelled'),
  'invariante 8: cancelamento pelo cliente grava audit_log');

-- MX-27: conta sem convite aceito não entra na equipe.
select pg_temp.act(pg_temp.ctx('owner'));
select is(pg_temp.state_of(format($q$select public.restaurant_set_staff_roles(%L, %L, array['waiter'], 'waiter')$q$,
  pg_temp.ctx('r'), pg_temp.ctx('c'))), '42501', 'MX-27: conta sem convite aceito não entra na equipe');

-- S1-4: mesmo pedido da equipe, mesma chave.
do $$
declare k uuid := gen_random_uuid(); a jsonb; b jsonb;
begin
  a := public.restaurant_place_table_order(pg_temp.ctx('t'), jsonb_build_array(jsonb_build_object('menu_item_id', pg_temp.ctx('m'), 'quantity', 1)), k);
  b := public.restaurant_place_table_order(pg_temp.ctx('t'), jsonb_build_array(jsonb_build_object('menu_item_id', pg_temp.ctx('m'), 'quantity', 1)), k);
  insert into _ctx values ('first', (a->>'id')::uuid), ('second', (b->>'id')::uuid), ('key', k);
end $$;
select is(pg_temp.ctx('second'), pg_temp.ctx('first'), 'S1-4: o reenvio devolve o mesmo pedido');
select is(pg_temp.state_of(format($q$insert into public.orders(restaurant_id, customer_id, table_session_id, service_model, metadata) values (%L, %L, %L, 'casual_dining', jsonb_build_object('staff_request_id', %L::text))$q$,
  pg_temp.ctx('r'), pg_temp.ctx('c'), (select table_session_id from public.orders where id = pg_temp.ctx('first')), pg_temp.ctx('key'))), '23505', 'S1-4: o banco recusa um segundo pedido com a mesma chave');

-- MX-10: com os pedidos suspensos, a equipe segue lançando na comanda aberta de clientes sem conta.
insert into private.restaurant_billing_flags(restaurant_id, orders_suspended) values (pg_temp.ctx('r'), true)
  on conflict (restaurant_id) do update set orders_suspended = true;
select is(pg_temp.state_of(format($q$select public.restaurant_place_table_order(%L, '[{"menu_item_id":"%s","quantity":1}]', %L)$q$,
  pg_temp.ctx('t'), pg_temp.ctx('m'), gen_random_uuid())), 'ok', 'MX-10: comanda aberta nunca trava para a equipe');
update private.restaurant_billing_flags set orders_suspended = false where restaurant_id = pg_temp.ctx('r');

-- MX-10: cancelamento pedido e o mesmo plano escolhido de novo.
do $$
declare r uuid := pg_temp.ctx('r');
begin
  delete from public.restaurant_subscriptions where restaurant_id = r;
  perform public.restaurant_choose_plan(r, (select code from private.noowe_plans where is_active and not is_contract order by sort_order limit 1));
  update public.restaurant_subscriptions set cancel_requested_at = now(), cancel_reason = 'teste' where restaurant_id = r;
end $$;
select is(pg_temp.state_of(format($q$select public.restaurant_choose_plan(%L, %L)$q$, pg_temp.ctx('r'),
  (select plan_code from public.restaurant_subscriptions where restaurant_id = pg_temp.ctx('r')))), 'ok',
  'MX-10: escolher o mesmo plano com cancelamento pedido não dá 409');
select ok((select cancel_requested_at is null from public.restaurant_subscriptions where restaurant_id = pg_temp.ctx('r')),
  'MX-10: e desfaz o cancelamento');

-- O0-4
select is(private.table_name('Mesa 4') || ' / ' || private.table_name('4'), 'Mesa 4 / Mesa 4', 'O0-4: um "Mesa" só');
select ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.proname not in ('table_name', 'table_label', 'assert_single_active_session')
    and p.prosrc ~ '[Mm]esa ''\s*\|\|'), 'O0-4: nenhuma função cola "Mesa " à mão');
select * from finish();
rollback;
