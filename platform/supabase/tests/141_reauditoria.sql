-- Reauditoria de 30/11: os furos achados nas próprias correções.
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
  host uuid := gen_random_uuid(); veg uuid := gen_random_uuid(); t uuid; s uuid; quick uuid; fine uuid; i_ready uuid; i_held uuid; m uuid; res jsonb;
begin
  insert into auth.users(id, email) select u, u || '@t141.test' from unnest(array[host, veg]) u;
  insert into public.profiles(id, full_name, dietary_restrictions) values (veg, 'Veg 141', array['vegano'])
    on conflict (id) do update set dietary_restrictions = array['vegano'];
  update public.restaurant_model_configs set service_models = array['casual_dining','quick_service']::public.noowe_service_model[] where restaurant_id = r;
  insert into public.tables(restaurant_id, table_number, seats, status) values (r, 'T141', 2, 'occupied') returning id into t;
  insert into public.table_sessions(restaurant_id, table_id, status, guest_count, service_model) values (r, t, 'active', 2, 'casual_dining') returning id into s;
  insert into public.table_session_participants(table_session_id, user_id, is_host) values (s, host, true), (s, veg, false);
  select id into m from public.menu_items where restaurant_id = r and is_available limit 1;

  perform pg_temp.act(owner_id);
  res := public.restaurant_place_table_order(t, jsonb_build_array(jsonb_build_object('menu_item_id', m, 'quantity', 1)), gen_random_uuid());
  insert into _ctx values ('staff', (res->>'id')::uuid);

  insert into public.orders(restaurant_id, customer_id, table_id, table_session_id, service_model, status) values (r, host, t, s, 'casual_dining', 'preparing') returning id into fine;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price_cents, total_price_cents) values (fine, m, 1, 100, 100) returning id into i_ready;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price_cents, total_price_cents) values (fine, m, 1, 100, 100) returning id into i_held;
  update public.order_items set status = 'on_hold' where id = i_held;
  update public.order_items set status = 'ready', prepared_at = now() where id = i_ready;

  insert into public.orders(restaurant_id, customer_id, service_model, order_type, status, payment_status, fulfillment_status)
    values (r, host, 'quick_service', 'pickup', 'preparing', 'confirmed', 'checking') returning id into quick;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price_cents, total_price_cents, status) values (quick, m, 1, 100, 100, 'ready');
  insert into _ctx values ('r', r), ('owner', owner_id), ('host', host), ('s', s), ('t', t), ('fine', fine), ('quick', quick), ('held', i_held), ('ready', i_ready);
end $$;

select ok(not exists (select 1 from public.order_items where order_id = pg_temp.ctx('staff') and diner_id is not null),
  'pedido da equipe é da mesa, não do titular');
select pg_temp.act(pg_temp.ctx('owner'));
select is(pg_temp.state_of(format('select public.restaurant_release_order(%L)', pg_temp.ctx('quick'))), '23514',
  'a expedição não entrega pedido de retirada');
select ok(not exists (select 1 from jsonb_array_elements(public.restaurant_get_expedition(pg_temp.ctx('r'))) e
  where (e->>'orderId')::uuid = pg_temp.ctx('quick')), 'nem o lista');
select is(pg_temp.state_of(format('select public.restaurant_update_order_status(%L, %L)', pg_temp.ctx('fine'), 'delivered')), 'ok',
  'a entrada pronta sai com o principal em espera (e vegano na mesa não trava)');
select ok((select status::text from public.order_items where id = pg_temp.ctx('ready')) = 'delivered'
  and (select status::text from public.order_items where id = pg_temp.ctx('held')) = 'on_hold', 'o principal continua em espera');

select pg_temp.act(pg_temp.ctx('host'));
select is(pg_temp.state_of(format($q$select public.customer_add_lap_child(%L, 'Adulto', 17::smallint)$q$, pg_temp.ctx('s'))), '22023',
  'invariante 7: adulto não entra "no colo"');
select is(pg_temp.state_of(format($q$select public.customer_add_lap_child(%L, 'Bebê', 1::smallint)$q$, pg_temp.ctx('s'))), 'ok',
  'bebê entra no colo');
select ok(exists (select 1 from public.audit_logs where entity_id = pg_temp.ctx('s') and action = 'capacity.lap_child'), 'com rastro');

-- C1-4: quem sai com parcela (walkout) também refaz a divisão.
do $$
declare share uuid; p uuid;
begin
  select id into p from public.table_session_participants where table_session_id = pg_temp.ctx('s') and user_id = pg_temp.ctx('host');
  insert into public.bill_shares(restaurant_id, table_session_id, participant_id, round_no, mode, base_cents, service_fee_cents, amount_cents, tip_cents, status)
    values (pg_temp.ctx('r'), pg_temp.ctx('s'), p, 9, 'equal', 100, 0, 100, 0, 'open') returning id into share;
  update public.table_session_participants set walkout_at = now() where id = p;
  insert into _ctx values ('share', share);
end $$;
select is((select status::text from public.bill_shares where id = pg_temp.ctx('share')), 'superseded', 'saída sem apagar a linha refaz a divisão');
select * from finish();
rollback;
