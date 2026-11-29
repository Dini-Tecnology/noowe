-- PAG-04 (reteste de 27/11): quando o Asaas cria o Pix mas não devolve o QR, a cobrança é cancelada lá e aqui fica
-- `failed` com o motivo; a parcela da conta volta a ficar aberta na hora. Antes ficava `creating` e o cliente
-- preso em "Gerando cobrança...".
create or replace function public.service_payment_release_failed(p_payment_id uuid, p_user_id uuid, p_reason text)
returns boolean
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare v public.gateway_transactions;
begin
  select * into v from public.gateway_transactions
    where id = p_payment_id and customer_id = p_user_id and status in ('creating', 'pending')
    for update;
  if v.id is null then return false; end if;
  if v.purpose = 'bill_share' then
    perform private.apply_payment_event(v.id, v.provider, 'provider_failed:' || v.id, 'PROVIDER_FAILED', 'failed', null,
      jsonb_build_object('reason', left(p_reason, 300)), 'failed');
  else
    perform set_config('noowe.status_actor', 'system', true);
    update public.gateway_transactions set status = 'failed', updated_at = now() where id = v.id;
    perform set_config('noowe.status_actor', '', true);
  end if;
  update public.gateway_transactions set last_error = left(p_reason, 500), error_message = left(p_reason, 500), updated_at = now()
    where id = v.id;
  return true;
end;
$$;
revoke all on function public.service_payment_release_failed(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.service_payment_release_failed(uuid, uuid, text) to service_role;
