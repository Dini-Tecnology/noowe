-- MX-11 sem documento e extrato com a compensação do ADR-031.
begin;
select plan(3);
create temp table _ctx(k text primary key, v uuid);
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; tx uuid;
begin
  delete from public.fiscal_configs where restaurant_id = r;
  insert into public.gateway_transactions(restaurant_id, provider, payment_method, amount_cents, status, idempotency_key, confirmed_at, created_at, updated_at)
    values (r, 'asaas', 'pix', 1000, 'completed', gen_random_uuid()::text, now(), now(), now()) returning id into tx;
  insert into private.noowe_pay_compensations(restaurant_id, gateway_transaction_id, kind, amount_cents) values (r, tx, 'tariff_over_fee', 74);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', 'c1000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
end $$;
select is(private.fiscal_customer_json_for(null, true, 'c1000000-0000-4000-8000-000000000002')->>'status', 'external',
  'MX-11: sem configuração fiscal, o cliente pede a nota ao restaurante');
select is(private.fiscal_customer_json_for(null, false, 'c1000000-0000-4000-8000-000000000002')->>'status', 'awaiting_close',
  'com a conta aberta, segue aguardando o fechamento');
select ok((public.restaurant_get_payment_statement('c1000000-0000-4000-8000-000000000002')->>'compensationCents')::bigint >= 74,
  'ADR-031: o extrato mostra a compensação');
select * from finish();
rollback;
