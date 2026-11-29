-- Reteste de 27/11, RV-05: sem pagamento online, qualquer valor vira "Pague no balcão"; com pagamento online, só abaixo do mínimo.
begin;
select plan(3);
do $$ begin update private.dev_flags set enabled = false where key = 'simulate_order_payment'; end $$;
create temp table _r as select gen_random_uuid() as id;
select ok(private.quick_counter_allowed(jsonb_populate_record(null::public.orders,
  jsonb_build_object('restaurant_id', (select id from _r), 'total_cents', 4290))), 'sem pagamento online, R$ 42,90 vai ao balcão');
select ok(private.quick_counter_allowed(jsonb_populate_record(null::public.orders,
  jsonb_build_object('restaurant_id', (select restaurant_id from public.restaurant_payment_accounts where status = 'active' limit 1), 'total_cents', 300))),
  'com pagamento online, abaixo do mínimo ainda vai ao balcão');
select ok(not private.quick_counter_allowed(jsonb_populate_record(null::public.orders,
  jsonb_build_object('restaurant_id', (select restaurant_id from public.restaurant_payment_accounts where status = 'active' limit 1), 'total_cents', 4290))),
  'com pagamento online, acima do mínimo paga pelo app');
select * from finish();
rollback;
