-- Reteste de 27/11, S1-4: garçom lança pedido pela mesa, com preço do servidor e sem duplicar no reenvio.
begin;
select plan(5);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; owner_id uuid := 'c1000000-0000-4000-8000-000000000001';
  a uuid := gen_random_uuid(); w uuid := gen_random_uuid(); tbl jsonb; sid uuid; dish uuid; k uuid := gen_random_uuid();
begin
  insert into auth.users(id, email) values (a, a || '@s14.test'), (w, w || '@s14.test');
  insert into public.user_roles(user_id, restaurant_id, role, is_active) values (w, r, 'waiter', true);
  perform pg_temp.act(owner_id);
  tbl := public.restaurant_create_table(r, 'test-124-' || a, 4);
  perform pg_temp.act(a);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  select id into dish from public.menu_items where restaurant_id = r and is_available limit 1;
  insert into _ctx values ('w', w), ('a', a), ('table', (tbl->>'id')::uuid), ('sid', sid), ('dish', dish), ('key', k);
end $$;
select pg_temp.act(pg_temp.ctx('w'));
select public.restaurant_place_table_order(pg_temp.ctx('table'), jsonb_build_array(jsonb_build_object('menu_item_id', pg_temp.ctx('dish'), 'quantity', 2)), pg_temp.ctx('key'));
select ok(exists (select 1 from public.orders where table_session_id = pg_temp.ctx('sid') and customer_id = pg_temp.ctx('a')
  and metadata->>'placed_by_staff' = pg_temp.ctx('w')::text), 'pedido na comanda, em nome do titular, marcado como da equipe');
select is((select oi.unit_price_cents from public.order_items oi join public.orders o on o.id = oi.order_id where o.table_session_id = pg_temp.ctx('sid') limit 1),
  (select round(price * 100)::bigint from public.menu_items where id = pg_temp.ctx('dish')), 'preço vem do servidor');
-- Validação de 29/11: o pedido da equipe ficava sem total em centavos (place_order só grava os campos antigos).
select is((select o.total_cents from public.orders o where o.table_session_id = pg_temp.ctx('sid')),
  (select sum(oi.total_price_cents)::bigint from public.order_items oi join public.orders o on o.id = oi.order_id where o.table_session_id = pg_temp.ctx('sid')),
  'total do pedido em centavos, igual à soma dos itens');
select public.restaurant_place_table_order(pg_temp.ctx('table'), jsonb_build_array(jsonb_build_object('menu_item_id', pg_temp.ctx('dish'), 'quantity', 2)), pg_temp.ctx('key'));
select is((select count(*) from public.orders where table_session_id = pg_temp.ctx('sid')), 1::bigint, 'reenvio não duplica');
select pg_temp.act(pg_temp.ctx('a'));
select is(pg_temp.state_of(format('select public.restaurant_place_table_order(%L, %L, %L)', pg_temp.ctx('table'),
  jsonb_build_array(jsonb_build_object('menu_item_id', pg_temp.ctx('dish'), 'quantity', 1)), gen_random_uuid())), '42501', 'cliente não usa a rota da equipe');
select * from finish();
rollback;
