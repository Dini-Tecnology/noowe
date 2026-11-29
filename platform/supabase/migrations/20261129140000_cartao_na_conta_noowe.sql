-- Reteste de 27/11, PAG-02b (decisão do Pedro em 28/11): o cartão salvo é do perfil do cliente e vale em qualquer
-- restaurante. O token fica na conta Asaas da NOOWE (raiz) e o cartão é cobrado lá, com split da parte do restaurante
-- para a carteira da subconta dele. Pix continua na subconta. O extrato do Dono não muda: tarifa e parte da NOOWE
-- seguem em noowe_pay_transaction_fees; o restaurante recebe o líquido menos a parte da NOOWE.

-- Chave única do comportamento (parâmetro NOOWE): desligada, volta o cartão por subconta.
alter table private.noowe_billing_settings add column if not exists card_on_platform boolean not null default true;
create or replace function private.card_on_platform()
returns boolean language sql stable security definer set search_path = private, pg_temp as $$
  select coalesce((select card_on_platform from private.noowe_billing_settings limit 1), false) $$;
revoke all on function private.card_on_platform() from public, anon, authenticated;
create or replace function public.service_card_on_platform()
returns boolean language sql stable security definer set search_path = private, pg_temp as $$ select private.card_on_platform() $$;
revoke all on function public.service_card_on_platform() from public, anon, authenticated;
grant execute on function public.service_card_on_platform() to service_role;

create table if not exists private.platform_card_customers (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  provider_customer_id text not null,
  created_at timestamptz not null default now()
);
create table if not exists private.platform_card_tokens (
  payment_method_id uuid primary key references public.payment_methods(id) on delete cascade,
  token text not null,
  created_at timestamptz not null default now()
);
alter table private.platform_card_customers enable row level security;
alter table private.platform_card_tokens enable row level security;
revoke all on private.platform_card_customers from public, anon, authenticated, service_role;
revoke all on private.platform_card_tokens from public, anon, authenticated, service_role;

create or replace function public.service_platform_card_customer(p_user_id uuid)
returns jsonb language sql stable security definer set search_path = public, private, pg_temp as $$
  select jsonb_build_object('providerCustomerId', c.provider_customer_id, 'name', p.full_name, 'email', p.email, 'phone', p.phone,
    'hasTaxDocument', exists (select 1 from private.customer_tax_documents d where d.user_id = p.id))
  from public.profiles p left join private.platform_card_customers c on c.user_id = p.id
  where p.id = p_user_id $$;

create or replace function public.service_platform_save_customer(p_user_id uuid, p_provider_customer_id text)
returns void language sql security definer set search_path = public, private, pg_temp as $$
  insert into private.platform_card_customers(user_id, provider_customer_id) values (p_user_id, btrim(p_provider_customer_id))
  on conflict (user_id) do update set provider_customer_id = excluded.provider_customer_id $$;

create or replace function public.service_platform_add_card(p_user_id uuid, p_token text, p_brand text, p_last4 text, p_exp_month integer, p_exp_year integer)
returns jsonb language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_pm uuid; v public.payment_methods;
begin
  if p_user_id is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_token is null or length(btrim(p_token)) < 8 or p_last4 is null or p_last4 !~ '^\d{4}$'
     or p_exp_month not between 1 and 12 or p_exp_year < 2000 then
    raise exception 'Cartão inválido' using errcode = '22023';
  end if;
  select pm.id into v_pm from public.payment_methods pm
    where pm.user_id = p_user_id and pm.method_type = 'credit_card' and pm.is_active
      and pm.card_last_four = p_last4 and lower(coalesce(pm.card_brand, '')) = lower(coalesce(nullif(btrim(p_brand), ''), ''))
    order by pm.created_at desc limit 1;
  if v_pm is null then
    insert into public.payment_methods(user_id, method_type, card_last_four, card_brand, card_exp_month, card_exp_year, is_default)
    values (p_user_id, 'credit_card', p_last4, nullif(btrim(p_brand), ''), p_exp_month, p_exp_year,
      not exists (select 1 from public.payment_methods d where d.user_id = p_user_id and d.is_active and d.is_default))
    returning id into v_pm;
  else
    update public.payment_methods set card_exp_month = p_exp_month, card_exp_year = p_exp_year, updated_at = now() where id = v_pm;
  end if;
  insert into private.platform_card_tokens(payment_method_id, token) values (v_pm, btrim(p_token))
    on conflict (payment_method_id) do update set token = excluded.token, created_at = now();
  select * into v from public.payment_methods where id = v_pm;
  return jsonb_build_object('id', v.id, 'brand', v.card_brand, 'last4', v.card_last_four,
    'expMonth', v.card_exp_month, 'expYear', v.card_exp_year, 'isDefault', v.is_default);
end $$;

create or replace function public.service_platform_card_token(p_user_id uuid, p_payment_method_id uuid)
returns text language sql stable security definer set search_path = public, private, pg_temp as $$
  select t.token from private.platform_card_tokens t join public.payment_methods pm on pm.id = t.payment_method_id
  where pm.id = p_payment_method_id and pm.user_id = p_user_id and pm.is_active and private.card_on_platform() $$;

-- A cobrança feita na conta da NOOWE fica marcada: webhook, reconsulta e estorno usam a chave certa.
create or replace function public.service_payment_mark_platform(p_payment_id uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.gateway_transactions set metadata = coalesce(metadata, '{}'::jsonb) || '{"charge_account": "platform"}'::jsonb, updated_at = now()
  where id = p_payment_id $$;

-- No estorno, o que passar da parte que o restaurante recebeu por split vira ajuste na fatura dele, como se a
-- cobrança tivesse sido na subconta (o restaurante paga o estorno; a NOOWE devolve só a parte dela no mesmo dia).
alter table private.noowe_pay_compensations drop constraint if exists noowe_pay_compensations_kind_check;
alter table private.noowe_pay_compensations add constraint noowe_pay_compensations_kind_check
  check (kind = any (array['tariff_over_fee', 'tariff_on_refund', 'fee_kept_on_refund', 'card_refund_over_split']));
create or replace function public.service_refund_platform_excess(p_payment_id uuid, p_cents bigint)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare g public.gateway_transactions;
begin
  if coalesce(p_cents, 0) <= 0 then return; end if;
  select * into g from public.gateway_transactions where id = p_payment_id;
  if g.id is null then return; end if;
  insert into private.noowe_pay_compensations(restaurant_id, gateway_transaction_id, kind, amount_cents)
    values (g.restaurant_id, g.id, 'card_refund_over_split', p_cents)
  on conflict (gateway_transaction_id, kind) do update set amount_cents = private.noowe_pay_compensations.amount_cents + excluded.amount_cents
    where private.noowe_pay_compensations.status = 'open';
end $$;

do $$
declare f text;
begin
  foreach f in array array['service_platform_card_customer(uuid)', 'service_platform_save_customer(uuid, text)',
    'service_platform_add_card(uuid, text, text, text, integer, integer)', 'service_platform_card_token(uuid, uuid)',
    'service_payment_mark_platform(uuid)', 'service_refund_platform_excess(uuid, bigint)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

CREATE OR REPLACE FUNCTION public.service_payment_get(p_payment_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object('paymentId', id, 'orderId', order_id, 'restaurantId', restaurant_id,
    'customerId', customer_id, 'provider', provider, 'method', payment_method, 'status', status,
    'amountCents', amount_cents, 'tipCents', tip_cents, 'providerRef', provider_ref,
    'paymentAccountId', payment_account_id, 'purpose', purpose, 'expiresAt', expires_at,
    'checkoutUrl', checkout_url, 'pixPayload', pix_payload,
    'chargeAccount', coalesce(metadata->>'charge_account', 'subaccount'),
    'restaurantWalletId', (select a.wallet_id from public.restaurant_payment_accounts a where a.id = payment_account_id))
  from public.gateway_transactions where id = p_payment_id
$function$;

CREATE OR REPLACE FUNCTION public.service_refund_claim(p_refund_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare r public.payment_refunds; g public.gateway_transactions; p record; v_action text; v_total boolean;
begin
  select * into p from private.refund_retry_policy();
  select * into r from public.payment_refunds where id = p_refund_id for update;
  if r.id is null then return jsonb_build_object('claimed', false); end if;
  if r.status = 'sent' and r.next_attempt_at <= now() then v_action := 'verify';
  elsif (r.status in ('pending', 'awaiting_balance') and r.next_attempt_at <= now()) or (r.status = 'processing' and r.claimed_at < now() - p.stale_after) then v_action := 'send';
  else return jsonb_build_object('claimed', false); end if;
  select * into g from public.gateway_transactions where id = r.gateway_transaction_id;
  -- Um estorno de cada vez por pagamento: é o que permite saber a qual deles um aviso do provedor se refere.
  if v_action = 'send' and exists (select 1 from public.payment_refunds o where o.gateway_transaction_id = r.gateway_transaction_id and o.id <> r.id and o.status in ('processing', 'sent')) then
    return jsonb_build_object('claimed', false, 'waiting', true);
  end if;
  -- Aceito pelo provedor e sem confirmação há tempo demais: alguém precisa olhar.
  if v_action = 'verify' and r.stuck_alerted_at is null and r.sent_at < now() - private.refund_stuck_after() then
    update public.payment_refunds set stuck_alerted_at = now() where id = r.id;
    perform private.log_system_audit(r.restaurant_id, 'payment.refund_stuck', 'payment', r.gateway_transaction_id, 'Estorno sem confirmação do provedor', null, jsonb_build_object('refundId', r.id));
    perform private.notify_restaurant_staff(r.restaurant_id, array['owner','manager']::public.user_roles_role_enum[],
      'Estorno sem confirmação', 'O provedor aceitou um estorno de ' || private.format_brl((r.amount_cents)::bigint) || ' e ainda não confirmou. Confira com o provedor.',
      'staff_bill_refund_review', r.id, null, jsonb_build_object('kind', 'staff_refund_stuck', 'refund_id', r.id, 'payment_id', r.gateway_transaction_id));
  end if;
  v_total := r.amount_cents >= g.amount_cents - g.refunded_amount_cents;
  if v_action = 'send' then
    update public.payment_refunds set status = 'processing', claimed_at = now(), attempts = attempts + 1, updated_at = now()
      where id = r.id returning * into r;
  else
    update public.payment_refunds set next_attempt_at = now() + p.verify_after, updated_at = now() where id = r.id;
  end if;
  return jsonb_build_object('claimed', true, 'refundId', r.id, 'action', v_action, 'attempt', r.attempts, 'total', v_total,
    'paymentId', g.id, 'paymentAccountId', g.payment_account_id, 'providerRef', g.provider_ref,
    'chargeAccount', coalesce(g.metadata->>'charge_account', 'subaccount'),
    'restaurantWalletId', (select a.wallet_id from public.restaurant_payment_accounts a where a.id = g.payment_account_id),
    'amountCents', r.amount_cents, 'reason', r.reason, 'provider', g.provider, 'paymentMethod', g.payment_method,
    'returnSplitCents', private.refund_split_to_return(g.id, v_total),
    'settledCents', coalesce((select sum(o.amount_cents) from public.payment_refunds o where o.gateway_transaction_id = r.gateway_transaction_id and o.status = 'done'), 0));
end $function$;

CREATE OR REPLACE FUNCTION public.customer_list_saved_cards(p_restaurant_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', pm.id, 'brand', pm.card_brand, 'lastFour', pm.card_last_four, 'last4', pm.card_last_four,
      'expMonth', pm.card_exp_month, 'expYear', pm.card_exp_year, 'isDefault', pm.is_default)
      order by pm.is_default desc, pm.created_at desc)
    from public.payment_methods pm
    where pm.user_id = auth.uid() and pm.is_active and pm.method_type = 'credit_card'
      -- PAG-02b: o cartão é do perfil e vale em qualquer restaurante.
      and (private.card_on_platform() and exists (select 1 from private.platform_card_tokens t where t.payment_method_id = pm.id)
        or not private.card_on_platform() and exists (select 1 from public.payment_card_tokens t
                  left join public.restaurant_payment_accounts a on a.id = t.payment_account_id
                  where t.payment_method_id = pm.id and (p_restaurant_id is null or a.restaurant_id = p_restaurant_id)))
  ), '[]'::jsonb);
end;
$function$;

-- Os cartões salvos por subconta não valem na conta da NOOWE: saem da lista e o cliente cadastra de novo (uma vez).
update public.payment_methods pm set is_active = false, is_default = false, updated_at = now()
where private.card_on_platform() and pm.method_type = 'credit_card' and pm.is_active
  and not exists (select 1 from private.platform_card_tokens t where t.payment_method_id = pm.id);
