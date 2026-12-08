-- F02 (reteste em Release 08/12): os dois estornos do pedido dbf4a894 viraram "failed" na primeira resposta do Asaas.
-- Os prazos de espera ("próximo dia" e "sem saldo") contavam da criação do estorno (02/12), não do começo da espera.
-- E o Asaas só aceita estorno parcial de cartão depois do crédito (creditDate, D+30 em produção): esperar 3 dias falharia sempre.
-- Agora: a espera conta de quando começou; o adiamento vai para o dia seguinte ao crédito; e a gerência pode reenviar um estorno que falhou.

alter table public.payment_refunds add column waiting_since timestamptz;

-- Data de crédito da cobrança no provedor, lida do último evento do webhook que a traz.
create or replace function private.refund_credit_date(p_tx uuid)
returns date language sql stable security definer set search_path = public, pg_temp as $$
  select (e.payload->'payment'->>'creditDate')::date
  from public.gateway_transactions g
  join public.payment_provider_events e
    on e.gateway_transaction_id = g.id or (g.provider_ref is not null and e.payload->'payment'->>'id' = g.provider_ref)
  where g.id = p_tx and e.payload->'payment'->>'creditDate' is not null
  order by e.received_at desc limit 1
$$;

select private.patch_function_text('public.service_refund_record(uuid, text, text)'::regprocedure, array[
  $q$  if p_outcome = 'no_balance' and r.created_at < now() - make_interval(hours => (select refund_balance_max_hours from private.noowe_billing_settings)) then$q$,
  $q$  if p_outcome = 'no_balance' and coalesce(r.waiting_since, now()) < now() - make_interval(hours => (select refund_balance_max_hours from private.noowe_billing_settings)) then$q$,

  $q$    update public.payment_refunds set status = 'awaiting_balance', attempts = greatest(attempts - 1, 0), error_message = p_error,$q$,
  $q$    update public.payment_refunds set status = 'awaiting_balance', attempts = greatest(attempts - 1, 0), error_message = p_error,
        waiting_since = coalesce(waiting_since, now()),$q$,

  $q$  if p_outcome = 'deferred' and r.created_at < now() - make_interval(days => (select refund_deferral_max_days from private.noowe_billing_settings)) then$q$,
  $q$  v_credit := private.refund_credit_date(r.gateway_transaction_id);
  if p_outcome = 'deferred' and greatest(coalesce(r.waiting_since, now()),
      coalesce(((v_credit + 1)::timestamp + interval '6 hours') at time zone 'America/Sao_Paulo', '-infinity'::timestamptz))
      < now() - make_interval(days => (select refund_deferral_max_days from private.noowe_billing_settings)) then$q$,

  $q$        deferrals = deferrals + 1,
        next_attempt_at = (((now() at time zone 'America/Sao_Paulo')::date + 1)::timestamp + interval '6 hours') at time zone 'America/Sao_Paulo'$q$,
  $q$        deferrals = deferrals + 1, waiting_since = coalesce(waiting_since, now()),
        next_attempt_at = ((greatest((now() at time zone 'America/Sao_Paulo')::date, coalesce(v_credit, '-infinity'::date)) + 1)::timestamp
          + interval '6 hours') at time zone 'America/Sao_Paulo'$q$,

  $q$declare r public.payment_refunds; g public.gateway_transactions; p record; v_failed boolean; v_wait integer;$q$,
  $q$declare r public.payment_refunds; g public.gateway_transactions; p record; v_failed boolean; v_wait integer; v_credit date;$q$
]);

-- Reenviar um estorno que falhou: o mesmo estorno volta à fila (sem criar outro), com rastro.
create or replace function public.restaurant_retry_refund(p_refund_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r public.payment_refunds; g public.gateway_transactions; v_available bigint; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select * into r from public.payment_refunds where id = p_refund_id for update;
  if r.id is null then raise exception 'Estorno não encontrado' using errcode = 'P0002'; end if;
  perform private.require_restaurant_role(r.restaurant_id, array['owner','manager']::public.user_roles_role_enum[]);
  if v_reason is null then raise exception 'Motivo obrigatório' using errcode = '22023'; end if;
  if r.status <> 'failed' then raise exception 'Só um estorno que falhou pode ser reenviado' using errcode = 'P0001'; end if;
  select * into g from public.gateway_transactions where id = r.gateway_transaction_id for update;
  v_available := private.refund_available_cents(g.id);
  if r.amount_cents > v_available then raise exception 'Valor acima do que ainda pode ser estornado' using errcode = '23514'; end if;

  update public.payment_refunds set status = 'pending', attempts = 0, next_attempt_at = now(), claimed_at = null,
      error_message = null, waiting_since = null, balance_alerted_at = null, stuck_alerted_at = null, updated_at = now()
    where id = r.id returning * into r;
  -- Refaz a reserva que a falha desfez (mesma regra de private.enqueue_refund e do item estornado).
  if r.order_item_id is not null then
    update public.orders o set refunded_cents = o.refunded_cents + r.amount_cents, updated_at = now() where o.id = g.order_id;
  end if;
  if r.amount_cents = v_available then
    update public.gateway_transactions set status = 'refund_pending', updated_at = now() where id = g.id and status = 'completed';
  end if;
  perform private.log_audit(r.restaurant_id, 'payment.refund_retried', 'payment', g.id, v_reason,
    jsonb_build_object('status', 'failed'), jsonb_build_object('refundId', r.id, 'amountCents', r.amount_cents));
  perform private.refund_post(r.id);
  return jsonb_build_object('id', r.id, 'status', r.status, 'amountCents', r.amount_cents);
end $$;
revoke all on function public.restaurant_retry_refund(uuid, text) from public, anon;
grant execute on function public.restaurant_retry_refund(uuid, text) to authenticated;
