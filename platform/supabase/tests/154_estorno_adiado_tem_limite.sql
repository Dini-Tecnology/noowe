-- F02 (reteste 01/12): estorno parcial adiado não fica "pending" para sempre.
begin;
select plan(7);

create temp table _ctx(k text primary key, v uuid);
create function pg_temp.refund(p_age interval) returns uuid language plpgsql as $$
declare r uuid; t uuid := gen_random_uuid(); rid uuid;
begin
  select id into r from public.restaurants limit 1;
  insert into public.gateway_transactions(id, restaurant_id, provider, payment_method, amount_cents, status, idempotency_key, created_at, updated_at)
    values (t, r, 'asaas', 'credit_card', 4015, 'completed', 'f02-' || t, now() - p_age, now() - p_age);
  -- A espera conta de quando começou (waiting_since), não da criação (reteste em Release 08/12).
  insert into public.payment_refunds(restaurant_id, gateway_transaction_id, amount_cents, reason, status, attempts, created_at, waiting_since)
    values (r, t, 450, 'QA parcial', 'processing', 1, now() - p_age, now() - p_age) returning id into rid;
  return rid;
end $$;

-- 1. Dentro do prazo: continua pendente, sem gastar tentativa, e conta o adiamento.
do $$ declare rid uuid := pg_temp.refund('1 hour'); begin
  perform public.service_refund_record(rid, 'deferred', 'amanhã');
  insert into _ctx values ('novo', rid);
end $$;
select is((select status || ':' || attempts || ':' || deferrals from public.payment_refunds where id = (select v from _ctx where k = 'novo')),
  'pending:0:1', 'adiamento dentro do prazo: pendente, tentativa devolvida, um adiamento contado');

-- 2. A recusa crua do Asaas fica guardada.
select public.service_refund_note_provider_error((select v from _ctx where k = 'novo'), '{"status":400,"body":{"errors":[{"code":"invalid_action"}]}}'::jsonb);
select is((select provider_error #>> '{body,errors,0,code}' from public.payment_refunds where id = (select v from _ctx where k = 'novo')),
  'invalid_action', 'a recusa do provedor é guardada');

-- 3. Passado o prazo (parâmetro), vira falha, com o motivo, sem pendência eterna.
do $$ declare rid uuid := pg_temp.refund('5 days'); begin
  perform public.service_refund_record(rid, 'deferred', 'amanhã');
  insert into _ctx values ('velho', rid);
end $$;
select is((select status from public.payment_refunds where id = (select v from _ctx where k = 'velho')), 'failed', 'adiado além do prazo vira falha');
select ok((select error_message from public.payment_refunds where id = (select v from _ctx where k = 'velho')) like '%no prazo%', 'a falha diz que o prazo acabou');

-- 4. A falha deixa rastro e avisa a gerência.
select is((select count(*)::int from public.audit_logs where action = 'payment.refund_failed' and entity_id = (select gateway_transaction_id from public.payment_refunds where id = (select v from _ctx where k = 'velho'))),
  1, 'a falha grava audit_log');

-- 5. O prazo vem do parâmetro, não do código.
select is((select refund_deferral_max_days from private.noowe_billing_settings limit 1), 3, 'prazo padrão de 3 dias na configuração');

-- 6. Estorno que falha libera o valor para ser devolvido de novo (nada fica reservado).
select is(private.refund_available_cents((select gateway_transaction_id from public.payment_refunds where id = (select v from _ctx where k = 'velho'))),
  4015::bigint, 'estorno falho não reserva o valor');

select * from finish();
rollback;
