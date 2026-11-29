-- Reteste de 27/11, PAG-02b: o cartão salvo é do perfil e aparece em qualquer restaurante; a cobrança na conta da
-- NOOWE fica marcada; o estorno acima do split do restaurante vira ajuste na fatura dele.
begin;
select plan(5);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare a uuid := gen_random_uuid(); card jsonb; tx uuid;
begin
  insert into auth.users(id, email) values (a, a || '@card.test');
  insert into public.profiles(id, full_name) values (a, 'Ana Cartão') on conflict (id) do nothing;
  card := public.service_platform_add_card(a, 'tok_noowe_123456', 'VISA', '4242', 12, 2030);
  insert into public.gateway_transactions(restaurant_id, customer_id, provider, payment_method, amount_cents, status, idempotency_key, purpose, created_at, updated_at)
    values ('c1000000-0000-4000-8000-000000000002', a, 'asaas', 'credit_card', 5000, 'completed', 'card-' || a, 'order', now(), now()) returning id into tx;
  insert into _ctx values ('a', a), ('card', (card->>'id')::uuid), ('tx', tx);
end $$;

-- 1-2. O cartão aparece em qualquer restaurante (e sem restaurante).
select pg_temp.act(pg_temp.ctx('a'));
select is(jsonb_array_length(public.customer_list_saved_cards('c1000000-0000-4000-8000-000000000002')), 1, 'cartão no restaurante onde foi salvo');
select is(jsonb_array_length(public.customer_list_saved_cards(gen_random_uuid())), 1, 'e em qualquer outro restaurante');

-- 3. O token só sai para o dono do cartão.
select ok(public.service_platform_card_token(pg_temp.ctx('a'), pg_temp.ctx('card')) = 'tok_noowe_123456'
  and public.service_platform_card_token(gen_random_uuid(), pg_temp.ctx('card')) is null, 'token só do dono');

-- 4. Cobrança na conta da NOOWE fica marcada para o webhook e o estorno.
select public.service_payment_mark_platform(pg_temp.ctx('tx'));
select is(public.service_payment_get(pg_temp.ctx('tx')) ->> 'chargeAccount', 'platform', 'cobrança marcada como da conta da NOOWE');

-- 5. Estorno acima do split vira ajuste em aberto na fatura do restaurante, somando partes.
select public.service_refund_platform_excess(pg_temp.ctx('tx'), 300);
select public.service_refund_platform_excess(pg_temp.ctx('tx'), 49);
select is((select amount_cents from private.noowe_pay_compensations where gateway_transaction_id = pg_temp.ctx('tx') and kind = 'card_refund_over_split' and status = 'open'),
  349::bigint, 'ajuste do estorno na fatura');

select * from finish();
rollback;
