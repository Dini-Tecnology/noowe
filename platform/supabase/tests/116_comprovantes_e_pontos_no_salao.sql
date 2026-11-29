-- Reteste de 27/11: COMPROVANTES (balcão, Quick e salão geram comprovante; estorno aparece nele) e
-- P1-1 (quem paga no salão, identificado pelo garçom, ganha os pontos).
begin;
select plan(7);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare
  r uuid := 'c1000000-0000-4000-8000-000000000002'; owner_id uuid := 'c1000000-0000-4000-8000-000000000001';
  a uuid := gen_random_uuid(); dish uuid; o uuid; tx uuid; tbl jsonb; sid uuid; o2 uuid; part uuid;
begin
  insert into auth.users(id, email) values (a, a || '@rc.test');
  insert into public.profiles(id, full_name) values (a, 'Ana Recibo') on conflict (id) do nothing;
  insert into public.menu_items(restaurant_id, name, price) values (r, 'Hambúrguer RC ' || a, 42.90) returning id into dish;
  -- Pedido Quick pago no balcão.
  insert into public.orders(restaurant_id, customer_id, status, subtotal_cents, total_cents) values (r, a, 'confirmed', 4290, 4290) returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents)
    values (o, dish, 1, 42.90, 42.90, 4290, 4290);
  insert into public.gateway_transactions(restaurant_id, order_id, customer_id, provider, payment_method, amount_cents, status, idempotency_key, purpose, created_at, updated_at)
    values (r, o, a, 'manual', 'cash', 4290, 'completed', 'rc-' || a, 'order', now(), now()) returning id into tx;
  -- Mesa com a Ana; o garçom registra o pagamento no salão.
  perform pg_temp.act(owner_id);
  tbl := public.restaurant_create_table(r, 'test-rc-' || a, 4);
  perform pg_temp.act(a);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  select id into part from public.table_session_participants where table_session_id = sid and user_id = a;
  insert into public.orders(restaurant_id, customer_id, table_session_id, table_id, status) values (r, a, sid, (tbl->>'id')::uuid, 'confirmed') returning id into o2;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents, status)
    values (o2, dish, 1, 42.90, 42.90, 4290, 4290, 'delivered');
  update public.orders set subtotal_cents = 4290, total_cents = 4290 where id = o2;
  perform pg_temp.act(owner_id);
  perform public.restaurant_upsert_loyalty_config(r, '{"points_enabled": true, "points_per_real": 1, "points_redemption_rate": 0.05, "min_points_for_redemption": 100, "cashback_enabled": false, "cashback_percentage": 0}');
  insert into _ctx values ('r', r), ('owner', owner_id), ('a', a), ('o', o), ('tx', tx), ('sid', sid), ('o2', o2), ('part', part);
end $$;

-- 1-3. Balcão: comprovante com número, itens e canal; aparece pelo link do pedido.
select ok(exists (select 1 from public.casual_dining_receipts where gateway_transaction_id = pg_temp.ctx('tx') and order_id = pg_temp.ctx('o')
  and number is not null and jsonb_array_length(items) = 1), 'pagamento no balcão gera comprovante com itens');
select pg_temp.act(pg_temp.ctx('a'));
select is(public.customer_get_receipt(public.customer_receipt_for_order(pg_temp.ctx('o'))) ->> 'channel', 'counter', 'comprovante diz "pago no balcão"');
select ok((public.customer_get_receipt(public.customer_receipt_for_order(pg_temp.ctx('o'))) ->> 'receiptNumber') ~ '^\d{8}$',
  'número do comprovante sequencial, sem zeros de enchimento do id');

-- 4. Estorno aparece no comprovante.
update public.gateway_transactions set refunded_amount_cents = 4290 where id = pg_temp.ctx('tx');
select is(public.customer_get_receipt(public.customer_receipt_for_order(pg_temp.ctx('o'))) ->> 'refundStatus', 'refunded', 'estorno visível no comprovante');

-- 5-7. Salão: o garçom diz quem pagou; a Ana ganha comprovante e pontos.
select pg_temp.act(pg_temp.ctx('owner'));
select public.restaurant_record_bill_payment(pg_temp.ctx('sid'), 'cash', gen_random_uuid(), null, true, 0, null, null, null, pg_temp.ctx('part'));
select ok(exists (select 1 from public.gateway_transactions where table_session_id = pg_temp.ctx('sid') and customer_id = pg_temp.ctx('a') and provider = 'manual'),
  'pagamento do salão fica com quem pagou');
select pg_temp.act(pg_temp.ctx('a'));
select is(public.customer_get_receipt(public.customer_receipt_for_order(pg_temp.ctx('o2'))) ->> 'channel', 'salon', 'comprovante "pago no salão"');
select ok(exists (select 1 from private.loyalty_payment_credits c join public.gateway_transactions g on g.id = c.gateway_transaction_id
  where g.table_session_id = pg_temp.ctx('sid') and c.user_id = pg_temp.ctx('a') and c.points > 0), 'quem pagou no salão ganha pontos');

select * from finish();
rollback;
