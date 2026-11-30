-- Decisão de 29/11 (ADR-036): pedido Quick parado não fica "em andamento" para sempre.
-- Pago e não finalizado no prazo: cancela e estorna, como as regras de aceite e de restaurante fechado.
-- Sem pagamento no prazo (balcão ou cobrança sem validade): cancela, sem dinheiro envolvido.
begin;
select plan(9);
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; a uuid := gen_random_uuid(); dish uuid;
  paid uuid; fresh uuid; unpaid uuid; tx uuid; counter uuid;
begin
  insert into auth.users(id, email) values (a, a || '@t127.test');
  update public.restaurant_model_configs set service_models = array['casual_dining','quick_service']::public.noowe_service_model[]
    where restaurant_id = r;
  -- Aberto o dia todo e aceite automático: as regras de restaurante fechado e de aceite não entram neste teste.
  update public.restaurants set opening_hours = (
    select jsonb_object_agg(d, jsonb_build_object('closed', false, 'shifts', jsonb_build_array(jsonb_build_object('open','00:00','close','23:59'),jsonb_build_object('open','23:59','close','00:00'))))
    from unnest(array['sunday','monday','tuesday','wednesday','thursday','friday','saturday']) d) where id = r;
  update public.restaurant_model_policies set accept_mode = 'auto', stale_order_hours = 12
    where restaurant_id = r and service_model = 'quick_service';
  select id into dish from public.menu_items where restaurant_id = r and is_available limit 1;
  -- Pago há 13 h e parado em preparo.
  insert into public.orders(restaurant_id, customer_id, service_model, order_type, status, payment_status, fulfillment_status,
      paid_at, accepted_at, total_cents, subtotal_cents)
    values (r, a, 'quick_service', 'pickup', 'preparing', 'confirmed', 'preparing', now() - interval '13 hours', now() - interval '13 hours', 4000, 4000)
    returning id into paid;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents, status)
    values (paid, dish, 1, 40, 40, 4000, 4000, 'preparing');
  insert into public.gateway_transactions(restaurant_id, order_id, provider, payment_method, amount_cents, status, idempotency_key, purpose, confirmed_at, created_at, updated_at, customer_id)
    values (r, paid, 'simulated', 'pix', 4000, 'completed', 't127-' || gen_random_uuid(), 'order', now(), now(), now(), a) returning id into tx;
  -- Pago há 1 h: ainda no prazo.
  insert into public.orders(restaurant_id, customer_id, service_model, order_type, status, payment_status, fulfillment_status,
      paid_at, accepted_at, total_cents, subtotal_cents)
    values (r, a, 'quick_service', 'pickup', 'preparing', 'confirmed', 'preparing', now() - interval '1 hour', now() - interval '1 hour', 4000, 4000)
    returning id into fresh;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents, status)
    values (fresh, dish, 1, 40, 40, 4000, 4000, 'preparing');
  -- Sem pagamento e sem validade, criado há 13 h.
  insert into public.orders(restaurant_id, customer_id, service_model, order_type, status, payment_status, fulfillment_status,
      created_at, total_cents, subtotal_cents)
    values (r, a, 'quick_service', 'pickup', 'pending', 'pending', 'received', now() - interval '13 hours', 4000, 4000)
    returning id into unpaid;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents, status)
    values (unpaid, dish, 1, 40, 40, 4000, 4000, 'pending');
  -- Pago no balcão há 13 h e parado: o sistema não devolve dinheiro físico.
  insert into public.orders(restaurant_id, customer_id, service_model, order_type, status, payment_status, fulfillment_status,
      paid_at, accepted_at, total_cents, subtotal_cents)
    values (r, a, 'quick_service', 'pickup', 'preparing', 'confirmed', 'preparing', now() - interval '13 hours', now() - interval '13 hours', 4000, 4000)
    returning id into counter;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, unit_price_cents, total_price_cents, status)
    values (counter, dish, 1, 40, 40, 4000, 4000, 'preparing');
  insert into public.gateway_transactions(restaurant_id, order_id, provider, payment_method, amount_cents, status, idempotency_key, purpose, confirmed_at, created_at, updated_at, customer_id)
    values (r, counter, 'manual', 'cash', 4000, 'completed', 't127c-' || gen_random_uuid(), 'order', now(), now(), now(), a);
  insert into _ctx values ('r', r), ('a', a), ('paid', paid), ('fresh', fresh), ('unpaid', unpaid), ('tx', tx), ('counter', counter);
  perform private.quick_service_sweep(r);
end $$;

select is((select fulfillment_status::text from public.orders where id = pg_temp.ctx('paid')), 'cancelled',
  'pago e parado além do prazo: cancelado');
select is((select payment_status::text from public.orders where id = pg_temp.ctx('paid')), 'refunded',
  'pago e parado além do prazo: estornado');
select ok(exists (select 1 from public.audit_logs where entity_id = pg_temp.ctx('paid') and action = 'quick_order.stale_refund'),
  'o estorno automático fica na auditoria');
select ok(exists (select 1 from public.staff_tasks where entity_id = pg_temp.ctx('paid') and kind = 'quick_order.stale_refund'),
  'o gerente recebe a tarefa');
select is((select fulfillment_status::text from public.orders where id = pg_temp.ctx('fresh')), 'preparing',
  'pedido dentro do prazo não muda');
select is((select fulfillment_status::text from public.orders where id = pg_temp.ctx('unpaid')), 'cancelled',
  'sem pagamento no prazo: cancelado');
select ok(exists (select 1 from public.audit_logs where entity_id = pg_temp.ctx('unpaid') and action = 'quick_order.unpaid_expired'),
  'o cancelamento sem pagamento fica na auditoria');
select is((select payment_status::text from public.orders where id = pg_temp.ctx('counter')), 'confirmed',
  'pago no balcão: não estorna sozinho (o sistema não devolve dinheiro físico)');
select ok(exists (select 1 from public.staff_tasks where entity_id = pg_temp.ctx('counter') and kind = 'quick_order.stale_counter'),
  'pago no balcão: o gerente recebe a tarefa de confirmar ou devolver');
select * from finish();
rollback;
