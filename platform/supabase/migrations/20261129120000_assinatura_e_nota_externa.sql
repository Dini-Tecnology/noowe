-- Reteste de 27/11 (QA 28–29/11): MX-10 (assinatura) e MX-11 (nota pendente para sempre).

-- MX-10: o Dono desfaz o cancelamento enquanto o período ainda vale.
create or replace function public.restaurant_undo_cancel_subscription(p_restaurant_id uuid)
returns jsonb language plpgsql security definer set search_path = public, private, pg_temp as $$
declare s public.restaurant_subscriptions;
begin
  perform private.require_restaurant_role(p_restaurant_id, array['owner']::public.user_roles_role_enum[]);
  update public.restaurant_subscriptions set cancel_requested_at = null, cancel_reason = null, updated_at = now()
    where restaurant_id = p_restaurant_id and status <> 'canceled' and cancel_requested_at is not null returning * into s;
  if s.restaurant_id is null then raise exception 'Não há cancelamento para desfazer' using errcode = 'P0001'; end if;
  perform private.log_audit(p_restaurant_id, 'plan.cancel_undone', 'restaurant_subscription', p_restaurant_id, 'Cancelamento desfeito pelo Dono', null, null);
  return public.restaurant_get_plan_summary(p_restaurant_id);
end $$;
revoke all on function public.restaurant_undo_cancel_subscription(uuid) from public, anon;
grant execute on function public.restaurant_undo_cancel_subscription(uuid) to authenticated, service_role;

-- MX-10: plano encerrado ou suspenso não trava a comanda aberta. O pedido da mesa nasce só com table_id
-- (place_order grava a sessão depois), então a isenção olha a sessão ativa daquela mesa em que quem pede está.
create or replace function private.billing_block_new_order()
returns trigger language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if new.table_session_id is null
    and coalesce((select f.orders_suspended from private.restaurant_billing_flags f where f.restaurant_id = new.restaurant_id), false)
    and not (new.table_id is not null and exists (select 1 from public.table_sessions ts
      join public.table_session_participants tsp on tsp.table_session_id = ts.id
      where ts.table_id = new.table_id and ts.status = 'active' and tsp.user_id = new.customer_id)) then
    raise exception 'Este restaurante não está recebendo pedidos pelo app agora' using errcode = 'P0015';
  end if;
  return new;
end $$;

create or replace function private.subscription_tick()
returns integer language plpgsql security definer set search_path = public, private, pg_temp as $$
declare s public.restaurant_subscriptions; b private.noowe_billing_settings; i public.subscription_invoices; v_n integer := 0; v_used bigint; v_over bigint; v_month timestamptz; v_id uuid;
begin
  select * into b from private.noowe_billing_settings;
  for s in select * from public.restaurant_subscriptions where status <> 'canceled' loop
    begin
      if s.status = 'trial' and not s.trial_notified and s.trial_ends_at - make_interval(days => b.trial_notice_days) <= now() then
        perform private.notify_owner(s.restaurant_id, 'Seu teste está acabando', 'Em breve começa a cobrança do plano. Escolha a forma de pagamento em Módulos e plano.', 'plan_trial_ending');
        update public.restaurant_subscriptions set trial_notified = true where restaurant_id = s.restaurant_id;
      end if;
      -- No anual, excedente e módulos seguem mensais.
      if s.status <> 'trial' and s.billing_cycle = 'annual' then
        v_month := coalesce(s.last_overage_billed_at, s.current_period_start);
        if v_month + interval '1 month' <= now() then
          v_used := private.plan_orders_used(s.restaurant_id, v_month, v_month + interval '1 month');
          v_over := private.plan_overage_cents(s.restaurant_id, s.plan_code, v_used);
          update public.restaurant_subscriptions set last_overage_billed_at = v_month + interval '1 month' where restaurant_id = s.restaurant_id;
          if v_over > 0 and not exists (select 1 from public.subscription_invoices x where x.restaurant_id = s.restaurant_id and x.kind = 'overage' and x.period_start = v_month) then
            perform private.invoice_create(s.restaurant_id, 'overage', v_month, v_month + interval '1 month', 0, null, v_over, 'Pedidos acima da franquia');
          end if;
        end if;
      end if;
      if s.status <> 'trial' and s.current_period_end - make_interval(days => b.renewal_notice_days) <= now() and s.renewal_notified_for is distinct from s.current_period_end and s.cancel_requested_at is null then
        perform private.notify_owner(s.restaurant_id, 'Renovação do plano', 'Seu plano renova em breve, no preço de tabela vigente.', 'plan_renewal_notice');
        update public.restaurant_subscriptions set renewal_notified_for = s.current_period_end where restaurant_id = s.restaurant_id;
      end if;
      -- A fatura do próximo período sai antes, com vencimento no aniversário (resposta 66).
      if s.cancel_requested_at is null and s.current_period_end > now() and s.renewal_invoiced_for is distinct from s.current_period_end
         and s.current_period_end - make_interval(days => b.invoice_lead_days) <= now() then
        perform private.subscription_invoice_next(s.restaurant_id);
      end if;
      if s.current_period_end <= now() then
        select * into s from public.restaurant_subscriptions where restaurant_id = s.restaurant_id;
        -- Cancelar com o próximo período já pago: o serviço segue até o fim dele (patch de 20261105239000, mantido).
        if s.cancel_requested_at is not null and not exists (select 1 from public.subscription_invoices x
          where x.restaurant_id = s.restaurant_id and x.kind = 'renewal' and x.period_start = s.current_period_end and x.status = 'paid') then
          -- O último mês também tem excedente, se houve.
          if s.billing_cycle = 'monthly' and s.status <> 'trial' then
            v_over := private.plan_overage_cents(s.restaurant_id, s.plan_code, private.plan_orders_used(s.restaurant_id, s.current_period_start, s.current_period_end));
            if v_over > 0 and not exists (select 1 from public.subscription_invoices x where x.restaurant_id = s.restaurant_id and x.kind = 'overage' and x.period_start = s.current_period_start) then
              perform private.invoice_create(s.restaurant_id, 'overage', s.current_period_start, s.current_period_end, 0, null, v_over, 'Pedidos acima da franquia');
            end if;
          end if;
          update public.restaurant_subscriptions set status = 'canceled', canceled_at = now(), updated_at = now() where restaurant_id = s.restaurant_id;
          perform private.subscription_on_canceled(s.restaurant_id);
        else
          perform private.subscription_renew(s);
        end if;
        v_n := v_n + 1;
      end if;
    exception when others then
      raise warning 'assinatura %: %', s.restaurant_id, sqlerrm;
    end;
  end loop;
  -- MX-10: fatura vencida vence mesmo sem ter chegado ao Asaas (sem CNPJ, por exemplo); o aviso diz o que falta.
  for i in select * from public.subscription_invoices where status = 'open' and due_at < now() loop
    update public.subscription_invoices set status = 'overdue' where id = i.id;
    perform private.notify_owner(i.restaurant_id, 'Fatura em atraso',
      case when i.provider_ref is null
        then 'A cobrança não foi gerada: confira o CNPJ e os dados de cobrança em Módulos e plano. Comandas abertas continuam normalmente.'
        else 'Regularize para seguir aparecendo no app. Comandas abertas continuam normalmente.' end,
      'plan_invoice_overdue', i.id);
  end loop;
  for v_id in select distinct restaurant_id from public.subscription_invoices where status = 'overdue'
      union select restaurant_id from private.restaurant_billing_flags where billing_hidden or orders_suspended
      union select r.id from public.restaurants r where r.plan_prompted_at is not null and not exists (select 1 from public.restaurant_subscriptions x where x.restaurant_id = r.id) loop
    perform private.subscription_apply_overdue(v_id);
  end loop;
  -- Fatura que ainda não chegou ao Asaas.
  -- Depois das primeiras tentativas, uma por dia: corrigir o CNPJ dias depois ainda gera a cobrança.
  for v_id in select id from public.subscription_invoices where status in ('open', 'overdue') and provider_ref is null
      and (claimed_at is null or claimed_at < now() - case when attempts < 6 then interval '10 minutes' else interval '1 day' end) limit 50 loop
    perform private.invoice_post(v_id);
  end loop;
  return v_n;
end $$;

-- RV-08 / MX-10: o FUNDADOR vale de verdade, e os 90 dias contam a partir de agora (antes estava desligado com o prazo correndo).
do $$
begin
  perform set_config('noowe.param_author', 'migration: reteste de 27/11 (MX-10, FUNDADOR)', true);
  update private.noowe_promo_codes set is_active = true, valid_from = now(), valid_until = null where code = 'FUNDADOR';
end $$;

create or replace function private.fiscal_customer_json(p_doc public.fiscal_documents, p_settled boolean)
returns jsonb language sql stable as $$
  select case
    when p_doc.id is null then jsonb_build_object('status', case when p_settled then 'delayed' else 'awaiting_close' end)
    when p_doc.status = 'authorized' then jsonb_build_object('status', 'authorized',
      'number', p_doc.number, 'series', p_doc.series, 'accessKey', p_doc.access_key,
      'qrCodeUrl', p_doc.qr_code_url, 'danfeUrl', p_doc.danfe_url, 'consultUrl', p_doc.consult_url,
      'authorizedAt', p_doc.authorized_at, 'contingency', p_doc.contingency,
      'homologation', p_doc.environment = 'homologation')
    -- MX-11: restaurante sem configuração fiscal não emite pelo app; o cliente pede a nota a ele, como no plano sem NFC-e.
    when p_doc.status = 'external' or (p_doc.status = 'blocked' and p_doc.error_code = 'fiscal_config_missing')
      then jsonb_build_object('status', 'external')
    when p_doc.status in ('pending', 'processing') then jsonb_build_object('status', 'issuing')
    else jsonb_build_object('status', 'delayed')
  end
$$;
