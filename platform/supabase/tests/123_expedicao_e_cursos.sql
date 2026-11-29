-- Reteste de 27/11, Jornadas: O7-2 (Fine segura o principal com entrada pendente), N3-5 (expedição só com tudo pronto)
-- e C1-2 (alergia confirmada para liberar).
begin;
select plan(6);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; a uuid := gen_random_uuid(); t uuid; s uuid; o uuid;
  starter uuid; main uuid; i_starter uuid; i_main uuid;
begin
  insert into auth.users(id, email) values (a, a || '@exp123.test');
  insert into public.profiles(id, full_name, dietary_restrictions) values (a, 'Ana 123', array['camarão']) on conflict (id) do update set dietary_restrictions = array['camarão'];
  -- O restaurante de teste só tem a política Casual; liga a regra nela (no Fine ela já vem ligada pela migração).
  update public.restaurant_model_policies set hold_later_courses = true where restaurant_id = r;
  insert into public.tables(restaurant_id, table_number, seats, status) values (r, 'E123-' || left(a::text, 6), 4, 'occupied') returning id into t;
  insert into public.table_sessions(restaurant_id, table_id, status, guest_count, service_model) values (r, t, 'active', 1, 'casual_dining') returning id into s;
  insert into public.orders(restaurant_id, table_id, table_session_id, customer_id, status, payment_status, service_model)
    values (r, t, s, a, 'confirmed', 'pending', 'casual_dining') returning id into o;
  insert into public.menu_items(restaurant_id, name, price, course) values (r, 'Entrada 123', 30, 'starter') returning id into starter;
  insert into public.menu_items(restaurant_id, name, price, course) values (r, 'Principal 123', 90, 'main') returning id into main;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents, course)
    values (o, starter, 1, 30, 30, 3000, 3000, 'starter') returning id into i_starter;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents, course)
    values (o, main, 1, 90, 90, 9000, 9000, 'main') returning id into i_main;
  insert into _ctx values ('r', r), ('owner', 'c1000000-0000-4000-8000-000000000001'), ('o', o), ('starter', i_starter), ('main', i_main);
end $$;

-- 1. O7-2: com entrada pendente, o principal nasce segurado; a entrada vai direto.
select ok((select status::text from public.order_items where id = pg_temp.ctx('main')) = 'on_hold'
  and (select status::text from public.order_items where id = pg_temp.ctx('starter')) <> 'on_hold', 'com a regra ligada, o principal espera a entrada');
-- 2. A expedição mostra o curso segurado para disparar.
select pg_temp.act(pg_temp.ctx('owner'));
select ok(exists (select 1 from jsonb_array_elements(public.restaurant_get_expedition(pg_temp.ctx('r'))) e
  where (e->>'orderId')::uuid = pg_temp.ctx('o') and e->'heldCourses' ? 'main'), 'expedição mostra o curso a disparar');
-- 3. N3-5: com item segurado/em preparo, não libera.
select is(pg_temp.state_of(format('select public.restaurant_release_order(%L, true)', pg_temp.ctx('o'))), '23514', 'não libera pedido incompleto');
-- 4-6. Dispara, tudo pronto, e com alergia só libera confirmando.
select public.restaurant_fire_course(pg_temp.ctx('o'), 'main');
update public.order_items set status = 'ready' where order_id = pg_temp.ctx('o');
select is(pg_temp.state_of(format('select public.restaurant_release_order(%L)', pg_temp.ctx('o'))), '22023', 'alergia exige confirmação');
select public.restaurant_release_order(pg_temp.ctx('o'), true);
select ok(not exists (select 1 from public.order_items where order_id = pg_temp.ctx('o') and status::text <> 'delivered'), 'liberado: tudo entregue');
select ok(exists (select 1 from public.audit_logs where entity_id = pg_temp.ctx('o') and action = 'order.allergy_confirmed'), 'confirmação da alergia registrada');
select * from finish();
rollback;
