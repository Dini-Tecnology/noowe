-- F02: resposta do Asaas (08/12) — estorno de cobrança só confirmada não pede saldo; depois de recebida, pede.
-- Esperar o crédito do cartão (D+30 em produção) jogava o estorno justo para quando ele passa a exigir saldo.
-- Agora o "próximo dia" tenta de novo no dia seguinte, e o prazo de adiamento conta só do começo da espera.
select private.patch_function_text('public.service_refund_record(uuid, text, text)'::regprocedure, array[
  $q$  v_credit := private.refund_credit_date(r.gateway_transaction_id);
  if p_outcome = 'deferred' and greatest(coalesce(r.waiting_since, now()),
      coalesce(((v_credit + 1)::timestamp + interval '6 hours') at time zone 'America/Sao_Paulo', '-infinity'::timestamptz))
      < now() - make_interval(days => (select refund_deferral_max_days from private.noowe_billing_settings)) then$q$,
  $q$  if p_outcome = 'deferred' and coalesce(r.waiting_since, now())
      < now() - make_interval(days => (select refund_deferral_max_days from private.noowe_billing_settings)) then$q$,

  $q$        next_attempt_at = ((greatest((now() at time zone 'America/Sao_Paulo')::date, coalesce(v_credit, '-infinity'::date)) + 1)::timestamp
          + interval '6 hours') at time zone 'America/Sao_Paulo'$q$,
  $q$        next_attempt_at = (((now() at time zone 'America/Sao_Paulo')::date + 1)::timestamp + interval '6 hours') at time zone 'America/Sao_Paulo'$q$
]);
