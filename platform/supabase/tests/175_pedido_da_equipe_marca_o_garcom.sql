-- Reteste em Release (08/12): o pedido lançado pelo garçom grava orders.waiter_id, e a mesa sem garçom atribuído passa a
-- ser dele para ver, estornar e reabrir a conta (F03). Outro garçom continua de fora.
begin;
select plan(3);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; owner_id uuid := 'c1000000-0000-4000-8000-000000000001';
  a uuid := gen_random_uuid(); w uuid := gen_random_uuid(); w2 uuid := gen_random_uuid(); tbl jsonb; sid uuid; dish uuid;
begin
  insert into auth.users(id, email) values (a, a || '@s175.test'), (w, w || '@s175.test'), (w2, w2 || '@s175.test');
  insert into public.user_roles(user_id, restaurant_id, role, is_active) values (w, r, 'waiter', true), (w2, r, 'waiter', true);
  perform pg_temp.act(owner_id);
  tbl := public.restaurant_create_table(r, 'test-175-' || a, 4);
  perform pg_temp.act(a);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  select id into dish from public.menu_items where restaurant_id = r and is_available limit 1;
  insert into _ctx values ('w', w), ('w2', w2), ('table', (tbl->>'id')::uuid), ('sid', sid), ('dish', dish);
end $$;
select pg_temp.act(pg_temp.ctx('w'));
select public.restaurant_place_table_order(pg_temp.ctx('table'), jsonb_build_array(jsonb_build_object('menu_item_id', pg_temp.ctx('dish'), 'quantity', 1)), gen_random_uuid());
select is((select waiter_id from public.orders where table_session_id = pg_temp.ctx('sid')), pg_temp.ctx('w'), 'pedido da equipe grava o garçom que lançou');
select ok(private.waiter_serves_session(pg_temp.ctx('sid'), pg_temp.ctx('w')), 'mesa sem garçom atribuído é de quem lançou o pedido');
select ok(not private.waiter_serves_session(pg_temp.ctx('sid'), pg_temp.ctx('w2')), 'outro garçom segue sem acesso');
select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
