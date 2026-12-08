-- Auditoria de 30/11: fila do bar (MX-33, OP-KDS, O6-7), vínculo com a comanda (MX-04), serviço do item (MX-06),
-- estação na gravação direta (N1-2), item indisponível (N2-6), estimativa (Q1-2) e aviso de atraso (Q1-10).
begin;
select plan(12);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;
grant all on _ctx to authenticated;
create function pg_temp.bar(p_order text) returns jsonb language sql as $$
  select e from jsonb_array_elements(public.restaurant_get_bar_queue(pg_temp.ctx('r'))) e
  where (e->>'order_id')::uuid = pg_temp.ctx(p_order) limit 1 $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; owner_id uuid := 'c1000000-0000-4000-8000-000000000001';
  c uuid := gen_random_uuid(); out_ uuid := gen_random_uuid(); t uuid; s uuid; o uuid; w uuid; st uuid;
  drink uuid; fine uuid; v_before integer;
begin
  insert into auth.users(id, email) select u, u || '@t130.test' from unnest(array[c, out_]) u;
  insert into public.tables(restaurant_id, table_number, seats, status) values (r, 'T130-' || left(c::text, 6), 4, 'occupied') returning id into t;
  insert into public.table_sessions(restaurant_id, table_id, status, guest_count, service_model) values (r, t, 'active', 1, 'casual_dining') returning id into s;
  insert into public.table_session_participants(table_session_id, user_id) values (s, c);
  insert into public.menu_items(restaurant_id, name, price_cents, course) values (r, 'Drinque 130', 2000, 'drink') returning id into drink;
  insert into public.menu_items(restaurant_id, name, price_cents, course, metadata)
    values (r, 'Só Fine 130', 9000, 'drink', '{"service_models":["fine_dining"]}') returning id into fine;
  insert into public.cook_stations(restaurant_id, name, type) values (r, 'Grelha 130', 'kitchen') returning id into st;
  perform pg_temp.act(c);
  o := (public.place_order(r, 'dine_in', jsonb_build_array(jsonb_build_object('menu_item_id', drink, 'quantity', 1)), t)->>'id')::uuid;
  perform pg_temp.act(out_);
  w := (public.place_order(r, 'dine_in', jsonb_build_array(jsonb_build_object('menu_item_id', drink, 'quantity', 1)), t)->>'id')::uuid;
  insert into _ctx values ('r', r), ('owner', owner_id), ('c', c), ('t', t), ('s', s), ('o', o), ('w', w), ('drink', drink), ('fine', fine);
end $$;

select ok((select table_session_id = pg_temp.ctx('s') and service_model = 'casual_dining' from public.orders where id = pg_temp.ctx('o')),
  'MX-04: pedido pelo cardápio de quem está na mesa entra na comanda, com o modelo dela');
select ok((select table_session_id is null from public.orders where id = pg_temp.ctx('w')),
  'quem não está na comanda não lança consumo nela');
select pg_temp.act(pg_temp.ctx('c'));
select is(pg_temp.state_of(format($q$select public.place_order(%L, 'dine_in', '[{"menu_item_id":"%s","quantity":1}]', %L)$q$,
  pg_temp.ctx('r'), pg_temp.ctx('fine'), pg_temp.ctx('t'))), '22023', 'MX-06: item de outro serviço é recusado pelo servidor');

-- N1-2: gravação direta, como o app faria pela RLS.
select pg_temp.act(pg_temp.ctx('owner'));
set local role authenticated;
select is(pg_temp.state_of(format($q$insert into public.menu_items(restaurant_id, name, price_cents, course, is_available) values (%L, 'Sem estação 130', 1000, 'main', true)$q$,
  pg_temp.ctx('r'))), '23514', 'N1-2: publicar direto na tabela sem estação é recusado');
reset role;

-- Fila do bar.
select ok(pg_temp.bar('o') is not null, 'o drinque da comanda aberta está na fila do bar');
update public.orders set pickup_slot_start = now() + interval '5 hours' where id = pg_temp.ctx('w');
select ok(pg_temp.bar('w') is null, 'MX-33: bebida de pedido agendado espera o horário também no bar');
do $$
declare e uuid;
begin
  insert into public.waitlist_entries(restaurant_id, customer_id, party_size, status, customer_name, position)
    values (pg_temp.ctx('r'), pg_temp.ctx('c'), 2, 'waiting', 'Fila 130', 1) returning id into e;
  update public.orders set pickup_slot_start = null, table_id = null, waitlist_entry_id = e where id = pg_temp.ctx('w');
end $$;
select is(pg_temp.bar('w')->>'fromWaitlist', 'true', 'O6-7: o bar sabe que o pedido é da área de espera');

-- N2-6: item em preparo que fica indisponível avisa o cliente.
update public.menu_items set is_available = false where id = pg_temp.ctx('drink');
select ok(exists (select 1 from public.notifications where user_id = pg_temp.ctx('c')
  and metadata->>'kind' = 'item_unavailable'), 'N2-6: o cliente com o item em preparo é avisado');

update public.table_sessions set status = 'closed' where id = pg_temp.ctx('s');
select ok(pg_temp.bar('o') is null, 'OP-KDS: comanda encerrada sai da fila do bar');

-- Q1-2: pedido Quick parado há dias não conta na estimativa.
do $$
declare r uuid := pg_temp.ctx('r');
begin
  update public.restaurant_model_configs set service_models = array['casual_dining','quick_service']::public.noowe_service_model[]
    where restaurant_id = r;
  create temp table _eta as select private.quick_estimated_prep_minutes(r) as base;
  insert into public.orders(restaurant_id, customer_id, status, service_model, payment_status, fulfillment_status, created_at)
    values (r, pg_temp.ctx('c'), 'confirmed', 'quick_service', 'confirmed', 'preparing', now() - interval '3 days');
end $$;
select is(private.quick_estimated_prep_minutes(pg_temp.ctx('r')), (select base from _eta), 'Q1-2: pedido parado não infla a estimativa');

-- Q1-10: a regra de tempo avisa o cliente do item atrasado, de ponta a ponta.
do $$
declare r uuid := pg_temp.ctx('r'); o uuid;
begin
  insert into public.orders(restaurant_id, customer_id, status, payment_status)
    values (r, pg_temp.ctx('c'), 'preparing', 'confirmed') returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price_cents, total_price_cents, status, expected_ready_at)
    values (o, pg_temp.ctx('fine'), 1, 100, 100, 'preparing', now() - interval '30 minutes');
  update public.order_items set status = 'preparing', expected_ready_at = now() - interval '30 minutes' where order_id = o;
  insert into _ctx values ('late', o);
  perform private.engine_time_rules();
end $$;
select ok(exists (select 1 from public.notifications where user_id = pg_temp.ctx('c') and metadata->>'order_id' = pg_temp.ctx('late')::text),
  'Q1-10: o cliente é avisado do atraso pela regra de tempo');
select ok((select count(*) from public.orders where table_session_id is not null and service_model is null
  and created_at > now() - interval '1 hour') = 0, 'MX-04: nenhum pedido de comanda sem modelo');
select * from finish();
rollback;
