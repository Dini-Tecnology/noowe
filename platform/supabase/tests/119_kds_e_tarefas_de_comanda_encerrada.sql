-- Reteste de 27/11, OP-KDS / OP-04 / Q1-2: comanda encerrada não deixa item no KDS nem gera "Item atrasado".
begin;
select plan(5);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; owner_id uuid := 'c1000000-0000-4000-8000-000000000001';
  a uuid := gen_random_uuid(); dish uuid; tbl jsonb; sid uuid; o uuid; i uuid;
begin
  insert into auth.users(id, email) values (a, a || '@kds119.test');
  insert into public.menu_items(restaurant_id, name, price) values (r, 'Prato 119 ' || a, 40) returning id into dish;
  perform pg_temp.act(owner_id);
  tbl := public.restaurant_create_table(r, 'test-119-' || a, 4);
  perform pg_temp.act(a);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  insert into public.orders(restaurant_id, customer_id, table_session_id, table_id, status) values (r, a, sid, (tbl->>'id')::uuid, 'confirmed') returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents, status, created_at)
    values (o, dish, 1, 40, 40, 4000, 4000, 'preparing', now() - interval '3 hours') returning id into i;
  insert into public.bill_shares(restaurant_id, table_session_id, participant_id, round_no, mode, base_cents, service_fee_cents, amount_cents, tip_cents, status)
    select r, sid, p.id, 1, 'by_owner', 4000, 0, 4000, 0, 'open' from public.table_session_participants p where p.table_session_id = sid limit 1;
  -- O salão acertou a conta inteira; a parcela que o cliente gerou no app ficou aberta.
  insert into public.bill_shares(restaurant_id, table_session_id, round_no, mode, base_cents, service_fee_cents, amount_cents, tip_cents, status, paid_at, idempotency_key)
    values (r, sid, 1, 'fixed_amount', 4000, 0, 4000, 0, 'paid', now(), gen_random_uuid());
  insert into _ctx values ('r', r), ('owner', owner_id), ('sid', sid), ('o', o), ('i', i), ('a', a);
end $$;

-- Encerra a comanda (a conta foi acertada no salão).
do $$ begin
  perform set_config('noowe.allow_session_close', 'on', true);
  update public.table_sessions set status = 'ended', ended_at = now(), updated_at = now() where id = pg_temp.ctx('sid');
end $$;

select is((select status::text from public.order_items where id = pg_temp.ctx('i')), 'delivered', 'item da comanda encerrada sai da produção');
select ok(not exists (select 1 from public.bill_shares where table_session_id = pg_temp.ctx('sid') and status = 'open'),
  'parcela aberta não sobrevive ao fechamento da comanda');
select pg_temp.act(pg_temp.ctx('a'));
select is((public.customer_leave_table_session(pg_temp.ctx('sid'))->>'alreadyEnded')::boolean, true,
  'cliente sai sem erro da mesa que a equipe já encerrou');
select pg_temp.act(pg_temp.ctx('owner'));
select ok(not exists (select 1 from jsonb_array_elements(public.restaurant_get_kds_queue(pg_temp.ctx('r'))) e
  where (e->>'order_id')::uuid = pg_temp.ctx('o')), 'KDS não mostra pedido de comanda encerrada');
select private.engine_time_rules();
select ok(not exists (select 1 from public.staff_tasks where order_id = pg_temp.ctx('o') and status = 'open'),
  'sem "Item atrasado" depois do fechamento');

select * from finish();
rollback;
