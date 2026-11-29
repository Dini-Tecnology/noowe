-- Reteste de 27/11, Jornadas (servidor): C1-4, E2-5, Q1-10, N1-3, O0-6, E1-1.
begin;
select plan(7);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; owner_id uuid := 'c1000000-0000-4000-8000-000000000001';
  a uuid := gen_random_uuid(); tbl jsonb; sid uuid; part uuid; dish uuid; o uuid; share uuid;
begin
  insert into auth.users(id, email) values (a, a || '@j122.test');
  insert into public.profiles(id, full_name, dietary_restrictions) values (a, 'Ana 122', array['amendoim']) on conflict (id) do update set dietary_restrictions = array['amendoim'];
  perform pg_temp.act(owner_id);
  tbl := public.restaurant_create_table(r, 'test-122-' || a, 2);
  perform pg_temp.act(a);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  select id into part from public.table_session_participants where table_session_id = sid and user_id = a;
  select id into dish from public.menu_items where restaurant_id = r and is_available limit 1;
  insert into public.orders(restaurant_id, customer_id, table_session_id, table_id, status) values (r, a, sid, (tbl->>'id')::uuid, 'confirmed') returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents, diner_id, status)
    values (o, dish, 1, 40, 40, 4000, 4000, part, 'preparing');
  insert into public.bill_shares(restaurant_id, table_session_id, participant_id, round_no, mode, base_cents, service_fee_cents, amount_cents, tip_cents, status)
    values (r, sid, part, 1, 'equal', 4000, 0, 4000, 0, 'open') returning id into share;
  insert into _ctx values ('r', r), ('owner', owner_id), ('a', a), ('sid', sid), ('o', o), ('share', share), ('table', (tbl->>'id')::uuid);
end $$;

-- 1. C1-4: entrou alguém, a divisão igual em aberto é refeita.
insert into public.table_session_participants(table_session_id, display_name) values (pg_temp.ctx('sid'), 'Bruno');
select is((select status::text from public.bill_shares where id = pg_temp.ctx('share')), 'superseded', 'divisão igual refeita quando entra alguém');
-- 2. E2-5: com mesa livre que cabe o grupo, a fila recusa.
select ok(private.waitlist_has_free_table(pg_temp.ctx('r'), 1) = (not exists (select 1 from public.restaurant_model_policies mp
  where mp.restaurant_id = pg_temp.ctx('r') and mp.queue_as_primary_entry) and exists (select 1 from public.tables t where t.restaurant_id = pg_temp.ctx('r')
  and t.status = 'available' and t.seats >= 1 and not exists (select 1 from public.table_sessions s where s.table_id = t.id and s.status = 'active'))),
  'fila sabe quando há mesa livre compatível');
-- 3. Q1-10: o cliente é avisado do atraso uma vez só.
select private.notify_customer_order_late(pg_temp.ctx('o'));
select private.notify_customer_order_late(pg_temp.ctx('o'));
select is((select count(*) from public.notifications where user_id = pg_temp.ctx('a') and metadata->>'kind' = 'order_late'), 1::bigint, 'aviso de atraso ao cliente, uma vez');
-- 4. N1-3: o KDS mostra a alergia de quem vai comer.
select pg_temp.act(pg_temp.ctx('owner'));
select ok(exists (select 1 from jsonb_array_elements(public.restaurant_get_kds_queue(pg_temp.ctx('r'))) e
  where (e->>'order_id')::uuid = pg_temp.ctx('o') and e->>'dinerAllergies' like '%amendoim%'), 'alergia no ticket do KDS');
-- 4b. N1-3: o bar também mostra a alergia e os alérgenos (validação de 29/11).
insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents, diner_id, status, course)
  select pg_temp.ctx('o'), oi.menu_item_id, 1, 10, 10, 1000, 1000, oi.diner_id, 'preparing', 'drink' from public.order_items oi where oi.order_id = pg_temp.ctx('o') limit 1;
select ok(exists (select 1 from jsonb_array_elements(public.restaurant_get_bar_queue(pg_temp.ctx('r'))) e
  where (e->>'order_id')::uuid = pg_temp.ctx('o') and e->>'dinerAllergies' like '%amendoim%' and e ? 'allergens'), 'alergia e alérgenos no ticket do bar');
-- 5. O0-6: quem esteve na mesa entra na lista de clientes.
select ok(public.restaurant_get_customers(pg_temp.ctx('r'), 500)::text like '%' || pg_temp.ctx('a') || '%', 'participante aparece nos clientes');
-- 6. E1-1: reserva de 6 numa mesa de 2 pede junção de mesas na chegada.
do $$
declare res uuid;
begin
  insert into public.reservations(restaurant_id, customer_id, table_id, party_size, reservation_time, status)
    values (pg_temp.ctx('r'), pg_temp.ctx('a'), pg_temp.ctx('table'), 6, now(), 'confirmed') returning id into res;
  update public.reservations set checked_in_at = now() where id = res;
  insert into _ctx values ('res', res);
end $$;
select ok(exists (select 1 from public.staff_tasks where dedupe_key = 'reservation.join_tables:' || pg_temp.ctx('res')), 'maître avisado para juntar mesas');
select * from finish();
rollback;
