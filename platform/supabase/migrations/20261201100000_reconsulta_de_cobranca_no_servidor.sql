-- Webhook do Asaas atrasado (validação de 29/11: mais de 7 minutos): além do app, o servidor reconsulta sozinho as
-- cobranças paradas em `pending`, mesmo com o app fechado. Mesmo caminho do app (payments-sync), chamado pelo banco
-- com a service role. Repetir é inofensivo: o evento aplicado tem id `sync:<pagamento>:<status>`.
create or replace function private.payments_sync_post(p_payment uuid)
returns boolean language plpgsql security definer set search_path = public, private, vault, net, pg_temp as $$
declare v_url text; v_key text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url' limit 1;
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'service_role_key' limit 1;
  if v_url is null or v_key is null then return false; end if;
  perform net.http_post(url := rtrim(v_url, '/') || '/functions/v1/payments-sync',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key),
    body := jsonb_build_object('paymentId', p_payment));
  return true;
exception when others then
  raise warning 'Reconsulta de cobrança falhou para %: %', p_payment, sqlerrm;
  return false;
end $$;
revoke all on function private.payments_sync_post(uuid) from public, anon, authenticated;

-- shortcut: 2 min de carência, 2 dias de janela e 50 por rodada são operacionais (não regra de negócio); vão para
-- parâmetro se a fila de cobranças pendentes crescer.
create or replace function private.payments_sync_tick()
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare p record;
begin
  for p in select id from public.gateway_transactions
    where provider = 'asaas' and provider_ref is not null and status in ('creating', 'pending')
      and created_at < now() - interval '2 minutes' and created_at > now() - interval '2 days'
    order by created_at limit 50 loop
    perform private.payments_sync_post(p.id);
  end loop;
end $$;
revoke all on function private.payments_sync_tick() from public, anon, authenticated;

select cron.schedule('payments-sync-sweep', '* * * * *', 'select private.payments_sync_tick()');
