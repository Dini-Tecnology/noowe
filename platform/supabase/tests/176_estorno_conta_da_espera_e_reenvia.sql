-- F02 (reteste em Release 08/12): a espera conta de quando começou, respeita o crédito do cartão,
-- e a gerência reenvia um estorno que falhou, com rastro.
begin;
select plan(9);

create temp table _ctx(k text primary key, v uuid);
grant all on _ctx to authenticated;
create function pg_temp.refund(p_age interval, p_credit date default null) returns uuid language plpgsql as $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; t uuid := gen_random_uuid(); rid uuid;
begin
  insert into public.gateway_transactions(id, restaurant_id, provider, provider_ref, payment_method, amount_cents, status, idempotency_key, created_at, updated_at)
    values (t, r, 'asaas', 'pay_qa_' || t, 'credit_card', 4015, 'completed', 'f02b-' || t, now() - p_age, now() - p_age);
  if p_credit is not null then
    insert into public.payment_provider_events(provider, provider_event_id, gateway_transaction_id, outcome, event_type, payload, received_at)
      values ('asaas', 'evt_' || t, t, 'confirmed', 'PAYMENT_CONFIRMED', jsonb_build_object('payment', jsonb_build_object('id', 'pay_qa_' || t, 'creditDate', p_credit)), now());
  end if;
  insert into public.payment_refunds(restaurant_id, gateway_transaction_id, amount_cents, reason, status, attempts, created_at)
    values (r, t, 450, 'QA parcial', 'processing', 1, now() - p_age) returning id into rid;
  return rid;
end $$;

-- 1. Criado há 6 dias, primeiro "próximo dia": continua adiado (antes virava falha na hora).
do $$ declare rid uuid := pg_temp.refund('6 days'); begin
  perform public.service_refund_record(rid, 'deferred', 'próximo dia');
  insert into _ctx values ('antigo', rid);
end $$;
select is((select status || ':' || deferrals || ':' || (waiting_since is not null) from public.payment_refunds where id = (select v from _ctx where k = 'antigo')),
  'pending:1:true', 'estorno antigo no primeiro adiamento continua na fila e marca o começo da espera');

-- 2. Espera além do prazo, contada do começo da espera: falha.
do $$ declare rid uuid := (select v from _ctx where k = 'antigo'); begin
  update public.payment_refunds set status = 'processing', waiting_since = now() - interval '4 days' where id = rid;
  perform public.service_refund_record(rid, 'deferred', 'próximo dia');
end $$;
select is((select status from public.payment_refunds where id = (select v from _ctx where k = 'antigo')), 'failed', 'passado o prazo desde o começo da espera, falha');

-- 3. Cartão com crédito daqui a 30 dias: adia para o dia seguinte ao crédito e não falha antes dele.
do $$ declare rid uuid := pg_temp.refund('1 hour', (now() at time zone 'America/Sao_Paulo')::date + 30); begin
  update public.payment_refunds set waiting_since = now() - interval '10 days' where id = rid;
  perform public.service_refund_record(rid, 'deferred', 'próximo dia');
  insert into _ctx values ('d30', rid);
end $$;
select is((select status from public.payment_refunds where id = (select v from _ctx where k = 'd30')), 'pending', 'crédito futuro: não falha antes do crédito');
select is((select (next_attempt_at at time zone 'America/Sao_Paulo')::date from public.payment_refunds where id = (select v from _ctx where k = 'd30')),
  (now() at time zone 'America/Sao_Paulo')::date + 31, 'tenta de novo no dia seguinte ao crédito');

-- 4. Sem saldo: a espera também conta do começo, não da criação.
do $$ declare rid uuid := pg_temp.refund('6 days'); begin
  perform public.service_refund_record(rid, 'no_balance', 'Saldo insuficiente');
  insert into _ctx values ('saldo', rid);
end $$;
select is((select status from public.payment_refunds where id = (select v from _ctx where k = 'saldo')), 'awaiting_balance', 'sem saldo num estorno antigo: espera, não falha');

-- 5. Reenvio: só dono ou gerente.
insert into _ctx values ('dono', 'c1000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok($$ select public.restaurant_retry_refund((select v from _ctx where k = 'antigo'), 'QA') $$, '42501', null, 'quem não é da gerência não reenvia');
reset role;

-- 6. O dono reenvia: o mesmo estorno volta à fila, reserva o valor e deixa rastro.
select set_config('request.jwt.claims', json_build_object('sub', (select v from _ctx where k = 'dono'), 'role', 'authenticated')::text, true);
set local role authenticated;
select lives_ok($$ select public.restaurant_retry_refund((select v from _ctx where k = 'antigo'), 'Saldo reposto no sandbox') $$, 'o dono reenvia');
reset role;
select is((select status || ':' || attempts || ':' || (waiting_since is null) from public.payment_refunds where id = (select v from _ctx where k = 'antigo')),
  'pending:0:true', 'volta pendente, tentativas e espera zeradas');
select is((select count(*)::int from public.audit_logs where action = 'payment.refund_retried'
  and entity_id = (select gateway_transaction_id from public.payment_refunds where id = (select v from _ctx where k = 'antigo'))), 1, 'o reenvio grava audit_log');

select * from finish();
rollback;
