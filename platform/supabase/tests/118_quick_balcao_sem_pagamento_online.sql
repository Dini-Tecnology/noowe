-- Reteste de 27/11, RV-05: sem pagamento online, qualquer valor vira "Pague no balcão"; com pagamento online, só abaixo do mínimo.
begin;
select plan(3);
do $$ begin update private.dev_flags set enabled = false where key = 'simulate_order_payment'; end $$;
create temp table _r as select gen_random_uuid() as id;
-- O teste cria a própria conta ativa: no banco do CI não existe nenhuma (só no de dev).
create temp table _pay as select 'c1000000-0000-4000-8000-000000000002'::uuid as id;
update public.restaurant_payment_accounts set status = 'disabled' where restaurant_id = (select id from _pay) and status <> 'disabled';
insert into public.restaurant_payment_accounts(restaurant_id, provider, status) values ((select id from _pay), 'asaas', 'active');
select ok(private.quick_counter_allowed(jsonb_populate_record(null::public.orders,
  jsonb_build_object('restaurant_id', (select id from _r), 'total_cents', 4290))), 'sem pagamento online, R$ 42,90 vai ao balcão');
select ok(private.quick_counter_allowed(jsonb_populate_record(null::public.orders,
  jsonb_build_object('restaurant_id', (select id from _pay), 'total_cents', 300))),
  'com pagamento online, abaixo do mínimo ainda vai ao balcão');
select ok(not private.quick_counter_allowed(jsonb_populate_record(null::public.orders,
  jsonb_build_object('restaurant_id', (select id from _pay), 'total_cents', 4290))),
  'com pagamento online, acima do mínimo paga pelo app');
select * from finish();
rollback;
