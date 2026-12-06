-- F02 (reteste 01/12): estorno parcial de cartão ficava "pending" para sempre.
-- O Asaas recusava, o app adiava para o dia seguinte, devolvia a tentativa e repetia sem fim; o corpo da recusa nunca era guardado.
-- Agora: o corpo da recusa fica no estorno, cada adiamento é contado e, passado o prazo (parâmetro), vira falha com aviso à gerência.

alter table public.payment_refunds
  add column provider_error jsonb,
  add column deferrals integer not null default 0;

alter table private.noowe_billing_settings
  add column refund_deferral_max_days integer not null default 3 check (refund_deferral_max_days > 0);

-- Guarda a resposta crua da recusa (sem dados de cartão: só o corpo de erro do Asaas).
create or replace function public.service_refund_note_provider_error(p_refund_id uuid, p_error jsonb)
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.payment_refunds set provider_error = p_error, updated_at = now() where id = p_refund_id
$$;
revoke all on function public.service_refund_note_provider_error(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.service_refund_note_provider_error(uuid, jsonb) to service_role;

select private.patch_function_text('public.service_refund_record(uuid, text, text)'::regprocedure, array[
  $q$  if p_outcome = 'deferred' then
    update public.payment_refunds set status = 'pending', attempts = greatest(attempts - 1, 0), error_message = p_error, updated_at = now(),$q$,
  $q$  if p_outcome = 'deferred' and r.created_at < now() - make_interval(days => (select refund_deferral_max_days from private.noowe_billing_settings)) then
    p_outcome := 'failed';
    p_error := 'O Asaas não aceitou o estorno parcial no prazo: ' || coalesce(p_error, 'adiado');
  end if;
  if p_outcome = 'deferred' then
    update public.payment_refunds set status = 'pending', attempts = greatest(attempts - 1, 0), error_message = p_error, updated_at = now(),
        deferrals = deferrals + 1,$q$
]);

-- A conferência "já foi estornado no provedor" só rodava com attempt > 1, e o adiamento devolve a tentativa.
select private.patch_function_text('public.service_refund_claim(uuid)'::regprocedure, array[
  $q$'paymentMethod', g.payment_method,$q$,
  $q$'paymentMethod', g.payment_method, 'deferrals', r.deferrals,$q$
]);
