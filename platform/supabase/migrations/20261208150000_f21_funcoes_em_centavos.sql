-- F21, fase B: funções leem e gravam centavos. As colunas em reais continuam (o gatilho a_money_cents_sync
-- as preenche) até a migration do drop, publicada junto dos builds 28/38. Cada chave devolvida mantém a
-- unidade de antes: os builds 27/37 seguem funcionando.

-- approvals.amount_cents era gerada a partir de amount: vira coluna comum, sincronizada como as outras.
alter table public.approvals alter column amount_cents drop expression;
drop trigger if exists a_money_cents_sync on public.approvals;
create trigger a_money_cents_sync before insert or update on public.approvals
  for each row execute function private.money_cents_sync('amount', 'amount_cents');

-- Código morto: sem chamador no banco nem nos apps.
drop function if exists private.seed_restaurant_client_simulation;
drop trigger if exists trg_gateway_tx_fill_amount on public.gateway_transactions;
drop function if exists private.gateway_tx_fill_amount();
drop function if exists private.loyalty_award_points;
drop function if exists private.order_items_fill_cents();

CREATE OR REPLACE FUNCTION private.money_reais_compat(p_row jsonb, p_table text)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  -- shortcut: devolve as chaves antigas em reais (calculadas dos centavos) às RPCs que entregam a linha inteira,
  -- porque os apps ainda leem esses nomes. Apagar quando os apps lerem só *_cents.
  select p_row || coalesce((
    select jsonb_object_agg(m.key, case when p_row->>m.value is null then 'null'::jsonb
                                        else to_jsonb(round((p_row->>m.value)::numeric / 100, 2)) end)
    from jsonb_each_text('{"orders":{"subtotal":"subtotal_cents","total_amount":"total_cents","discount_amount":"discount_cents","tip_amount":"tip_cents","tax_amount":"tax_cents"},"order_items":{"unit_price":"unit_price_cents","total_price":"total_price_cents"},"gateway_transactions":{"amount":"amount_cents"},"cash_register_movements":{"amount":"amount_cents"},"cash_register_sessions":{"opening_balance":"opening_cents","expected_balance":"expected_cents","actual_balance":"counted_cents","difference":"difference_cents"},"promotions":{"min_order_value":"min_order_cents"},"menu_items":{"price":"price_cents","original_price":"original_price_cents"},"table_sessions":{"total_amount":"total_amount_cents","total_spent":"total_spent_cents"},"customer_profiles":{"total_spent":"total_spent_cents","avg_ticket":"avg_ticket_cents"},"loyalty_programs":{"total_spent":"total_spent_cents"},"wallets":{"balance":"balance_cents","daily_limit":"daily_limit_cents","max_balance":"max_balance_cents","monthly_limit":"monthly_limit_cents"},"wallet_transactions":{"amount":"amount_cents","balance_before":"balance_before_cents","balance_after":"balance_after_cents"},"casual_dining_receipts":{"subtotal":"subtotal_cents","service_fee":"service_fee_cents","discount":"discount_cents","tip":"tip_cents","total":"total_cents","cashback":"cashback_cents"},"receipts":{"subtotal":"subtotal_cents","service_fee":"service_fee_cents","tip":"tip_cents","total":"total_cents"},"bills":{"amount":"amount_cents"},"tips":{"amount":"amount_cents"},"financial_transactions":{"amount":"amount_cents"},"payment_splits":{"amount_due":"amount_due_cents","amount_paid":"amount_paid_cents","custom_amount":"custom_amount_cents","service_charge":"service_charge_cents","tip_amount":"tip_amount_cents"},"order_guests":{"amount_due":"amount_due_cents","amount_paid":"amount_paid_cents"},"restaurant_service_configs":{"fixed_price":"fixed_price_cents","price_per_kg":"price_per_kg_cents"},"approvals":{"amount":"amount_cents"}}'::jsonb -> p_table) m
    where p_row ? m.value), '{}'::jsonb)
$function$;

CREATE OR REPLACE FUNCTION private.apply_approval_effect(p_approval approvals)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v_item public.order_items; v_cents bigint;
begin
  -- Estorno aprovado: entra na fila do provedor; nada volta ao cliente sem esta aprovação (ADR-004).
  if p_approval.type = 'refund' and p_approval.gateway_transaction_id is not null then
    perform private.enqueue_refund(p_approval.gateway_transaction_id, p_approval.reason, p_approval.amount_cents,
      p_approval.requester_id, p_approval.id);
    return;
  end if;
  if p_approval.type = 'bill_reopen' and p_approval.table_session_id is not null then
    perform private.reopen_paid_session(p_approval.table_session_id, p_approval.reason);
    return;
  end if;
  if p_approval.order_id is null then return; end if;
  -- MX-24: cancelamento de um item (pedido pelo funcionário que está na comanda) sai só aquele item.
  if p_approval.type = 'cancellation' and p_approval.order_item_id is not null then
    update public.order_items set status = 'cancelled', updated_at = now()
    where id = p_approval.order_item_id and order_id = p_approval.order_id and status::text <> 'cancelled';
    perform private.log_audit(p_approval.restaurant_id, 'order_item.cancelled', 'order_item', p_approval.order_item_id,
      p_approval.reason, null, jsonb_build_object('status', 'cancelled', 'orderId', p_approval.order_id, 'approvalId', p_approval.id));
  elsif p_approval.type in ('cancellation', 'order_cancellation') then
    update public.orders
    set cancellation_reason = coalesce(nullif(btrim(coalesce(p_approval.reason, '')), ''), 'Cancelamento aprovado'),
        updated_at = now()
    where id = p_approval.order_id and restaurant_id = p_approval.restaurant_id;
    -- Aprovado, sai tudo: também o que já foi entregue, ou o pedido não ficaria cancelado.
    update public.order_items oi set status = 'cancelled', updated_at = now()
    from public.orders o
    where o.id = oi.order_id and o.id = p_approval.order_id
      and o.restaurant_id = p_approval.restaurant_id and oi.status::text <> 'cancelled';
  elsif p_approval.type = 'discount' then
    -- discount_cents é o que a conta usa: sem ele, o desconto aprovado não chegava ao que o cliente paga.
    update public.orders
    set discount_cents = greatest(coalesce(discount_cents, 0), p_approval.amount_cents),
        total_cents = greatest(total_cents - greatest(p_approval.amount_cents - coalesce(discount_cents, 0), 0), 0),
        updated_at = now()
    where id = p_approval.order_id and restaurant_id = p_approval.restaurant_id;
  elsif p_approval.type = 'courtesy' then
    -- Cortesia zera o item na conta: a comanda lê o valor do item; o pedido perde o mesmo valor em centavos.
    -- O item escolhido vem por id; o nome só vale para aprovações antigas, sem order_item_id.
    select oi.* into v_item from public.order_items oi
      join public.orders o on o.id = oi.order_id and o.restaurant_id = p_approval.restaurant_id
      left join public.menu_items mi on mi.id = oi.menu_item_id
      where oi.order_id = p_approval.order_id and oi.status::text <> 'cancelled'
        and coalesce(oi.total_price_cents, 0) > 0
        and (case when p_approval.order_item_id is not null then oi.id = p_approval.order_item_id
             else lower(btrim(coalesce(mi.name, ''))) = lower(btrim(coalesce(p_approval.item_name, ''))) end)
      order by oi.created_at, oi.id limit 1 for update of oi;
    if v_item.id is null then
      raise exception 'Cortesia: item "%" não está no pedido', p_approval.item_name using errcode = 'P0002';
    end if;
    v_cents := coalesce(v_item.total_price_cents, 0);
    update public.order_items set total_price_cents = 0, updated_at = now() where id = v_item.id;
    update public.orders
    set subtotal_cents = greatest(coalesce(subtotal_cents, 0) - v_cents, 0),
        total_cents = greatest(coalesce(total_cents, 0) - v_cents, 0),
        updated_at = now()
    where id = p_approval.order_id and restaurant_id = p_approval.restaurant_id;
  end if;
end $function$;

CREATE OR REPLACE FUNCTION private.apply_customer_wallet_payment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_wallet_id uuid;
  v_wallet public.wallets;
  v_amount bigint := abs(coalesce(new.amount_cents, 0));
  v_cashback_percentage numeric;
  v_cashback bigint;
  v_restaurant_name text;
begin
  if new.provider = 'simulated' then return new; end if;
  if new.customer_id is null or new.status <> 'completed' or v_amount <= 0 then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'completed' then return new; end if;

  v_wallet_id := private.ensure_customer_wallet(new.customer_id);
  select * into v_wallet from public.wallets where id = v_wallet_id for update;
  select name into v_restaurant_name from public.restaurants where id = new.restaurant_id;

  if new.payment_method = 'wallet' and not exists (
    select 1 from public.wallet_transactions
    where wallet_id = v_wallet_id and idempotency_key = 'wallet-payment:' || new.id::text
  ) then
    if v_wallet.balance_cents < v_amount then
      raise exception 'Insufficient wallet balance' using errcode = 'P0001';
    end if;
    update public.wallets set balance_cents = balance_cents - v_amount, updated_at = now() where id = v_wallet_id;
    insert into public.wallet_transactions(
      wallet_id, transaction_type, amount_cents, balance_before_cents, balance_after_cents,
      description, order_id, external_transaction_id, idempotency_key, metadata
    ) values (
      v_wallet_id, 'payment', -v_amount, v_wallet.balance_cents, v_wallet.balance_cents - v_amount,
      coalesce(v_restaurant_name, 'Pagamento'), new.order_id, new.id,
      'wallet-payment:' || new.id::text, jsonb_build_object('gateway_transaction_id', new.id)
    );
    v_wallet.balance_cents := v_wallet.balance_cents - v_amount;
  end if;

  select lc.cashback_percentage into v_cashback_percentage
  from public.loyalty_configs lc
  where lc.restaurant_id = new.restaurant_id and lc.cashback_enabled
  order by lc.updated_at desc limit 1;
  v_cashback := round(private.loyalty_consumption_cents(new) * coalesce(v_cashback_percentage, 0) / 100)::bigint;

  if v_cashback > 0 and not exists (
    select 1 from public.wallet_transactions
    where wallet_id = v_wallet_id and idempotency_key = 'cashback:' || new.id::text
  ) then
    update public.wallets set balance_cents = balance_cents + v_cashback, updated_at = now() where id = v_wallet_id;
    insert into public.wallet_transactions(
      wallet_id, transaction_type, amount_cents, balance_before_cents, balance_after_cents,
      description, order_id, external_transaction_id, idempotency_key, metadata
    ) values (
      v_wallet_id, 'cashback', v_cashback, v_wallet.balance_cents, v_wallet.balance_cents + v_cashback,
      'Cashback recebido', new.order_id, new.id, 'cashback:' || new.id::text,
      jsonb_build_object('gateway_transaction_id', new.id, 'restaurant_name', v_restaurant_name)
    );
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION private.cash_attach_before_opening()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare o private.cash_outside_register; v_id uuid; v_total bigint := 0;
begin
  if new.status <> 'open' then return new; end if;
  for o in select * from private.cash_outside_register where restaurant_id = new.restaurant_id and movement_id is null
      and operational_day_id is not distinct from new.operational_day_id order by created_at for update loop
    insert into public.cash_register_movements(session_id, type, amount_cents, is_cash, description, order_id, created_by, actor_id, gateway_transaction_id, created_at, before_opening)
      values (new.id, o.type, o.amount_cents, true, coalesce(o.description || ' · ', '') || 'Lançado antes da abertura',
        o.order_id, o.created_by, o.actor_id, o.gateway_transaction_id, o.created_at, true)
      returning id into v_id;
    update private.cash_outside_register set movement_id = v_id where id = o.id;
    v_total := v_total + case o.type when 'sale' then o.amount_cents when 'reforco' then o.amount_cents else -o.amount_cents end;
  end loop;
  if v_total <> 0 then
    update public.cash_register_sessions set expected_cents = expected_cents + v_total where id = new.id;
    perform private.log_system_audit(new.restaurant_id, 'cash.before_opening_attached', 'cash_register_session', new.id, 'Dinheiro lançado antes da abertura',
      null, jsonb_build_object('netCents', v_total));
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION private.cash_record(p_restaurant uuid, p_type text, p_cents bigint, p_description text, p_tx uuid DEFAULT NULL::uuid, p_order uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v_session public.cash_register_sessions; v_delta bigint; v_id uuid; v_name text;
begin
  select * into v_session from public.cash_register_sessions where restaurant_id = p_restaurant and status = 'open' for update;
  select full_name into v_name from public.profiles where id = auth.uid();
  if v_session.id is null then
    insert into private.cash_outside_register(restaurant_id, operational_day_id, type, amount_cents, description, order_id, gateway_transaction_id, actor_id, created_by)
      values (p_restaurant, (private.operational_day_current(p_restaurant)).id, p_type, p_cents, p_description, p_order, p_tx, auth.uid(), coalesce(v_name, auth.uid()::text, 'sistema'));
    perform private.log_system_audit(p_restaurant, 'cash.outside_register', 'payment', p_tx, 'Dinheiro lançado sem caixa aberto',
      null, jsonb_build_object('type', p_type, 'amountCents', p_cents));
    return null;
  end if;
  v_delta := case p_type when 'sale' then p_cents when 'reforco' then p_cents else -p_cents end;
  insert into public.cash_register_movements(session_id, type, amount_cents, is_cash, description, order_id, created_by, actor_id, gateway_transaction_id, created_at)
    values (v_session.id, p_type, p_cents, true, p_description, p_order, coalesce(v_name, auth.uid()::text, 'sistema'), auth.uid(), p_tx, now())
    returning id into v_id;
  update public.cash_register_sessions set expected_cents = expected_cents + v_delta where id = v_session.id;
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION private.coupon_discount_cents(p promotions, p_session uuid, p_order uuid, p_base bigint, p_share uuid DEFAULT NULL::uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v_eligible bigint := p_base; v_unit bigint; v_matched bigint; v_total bigint; v_lines bigint;
begin
  if p.scope = 'bill' and p.discount_kind <> 'free_item' then
    return private.coupon_discount_from(p, p_base, p_base, null);
  end if;
  select min(oi.unit_price_cents) into v_unit
    from public.order_items oi join public.orders o on o.id = oi.order_id left join public.menu_items mi on mi.id = oi.menu_item_id
    where (o.table_session_id = p_session or o.id = p_order) and oi.status::text <> 'cancelled' and private.coupon_item_matches(p, oi.menu_item_id, mi.category_id);
  if p_share is not null then
    select count(*), sum(l.base_cents) filter (where private.coupon_item_matches(p, oi.menu_item_id, mi.category_id)) into v_lines, v_matched
      from public.bill_share_lines l join public.order_items oi on oi.id = l.order_item_id left join public.menu_items mi on mi.id = oi.menu_item_id
      where l.bill_share_id = p_share;
  end if;
  if coalesce(v_lines, 0) > 0 then
    v_eligible := coalesce(v_matched, 0);
  else
    select coalesce(sum(oi.total_price_cents) filter (where private.coupon_item_matches(p, oi.menu_item_id, mi.category_id)), 0),
        coalesce(sum(oi.total_price_cents), 0) into v_matched, v_total
      from public.order_items oi join public.orders o on o.id = oi.order_id left join public.menu_items mi on mi.id = oi.menu_item_id
      where (o.table_session_id = p_session or o.id = p_order) and oi.status::text <> 'cancelled';
    v_eligible := case when p_session is null or v_total <= 0 then v_matched else div(v_matched * least(p_base, v_total), v_total)::bigint end;
  end if;
  return private.coupon_discount_from(p, p_base, least(v_eligible, p_base), v_unit);
end $function$;

CREATE OR REPLACE FUNCTION private.coupon_order_set(p_order orders, p promotions, p_user uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v_gross bigint := p_order.total_cents + p_order.coupon_discount_cents; v_disc bigint; v_mode text; o public.orders;
begin
  v_disc := case when p.id is null then 0 else private.coupon_discount_cents(p, null, p_order.id, v_gross) end;
  update public.promotion_redemptions set status = 'cancelled', updated_at = now() where order_id = p_order.id and status = 'reserved';
  update public.orders set coupon_id = p.id, coupon_discount_cents = v_disc, total_cents = v_gross - v_disc,
      discount_cents = coalesce(discount_cents, 0) - p_order.coupon_discount_cents + v_disc,
      updated_at = now()
    where id = p_order.id returning * into o;
  if p.id is not null and v_disc > 0 then
    insert into public.promotion_redemptions(promotion_id, user_id, order_id, discount_cents, status) values (p.id, p_user, p_order.id, v_disc, 'reserved');
  end if;
  if o.total_cents = 0 and v_disc > 0 and o.payment_status is distinct from 'confirmed'
     and not exists (select 1 from public.gateway_transactions g where g.order_id = o.id and g.status in ('pending', 'completed')) then
    perform set_config('noowe.status_actor', 'system', true);
    update public.orders set payment_status = 'confirmed', updated_at = now() where id = o.id returning * into o;
    if o.service_model = 'quick_service' then
      select accept_mode into v_mode from public.restaurant_model_policies where restaurant_id = o.restaurant_id and service_model = 'quick_service';
      if v_mode = 'auto' then update public.orders set fulfillment_status = 'accepted', updated_at = now() where id = o.id; end if;
    end if;
    perform set_config('noowe.status_actor', '', true);
    perform private.log_system_audit(o.restaurant_id, 'order.paid_with_coupon', 'order', o.id, 'Pago com cupom', null, jsonb_build_object('discountCents', v_disc));
  end if;
  return v_disc;
end $function$;

CREATE OR REPLACE FUNCTION private.fiscal_enqueue_order(p_order uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare o public.orders; v_ids uuid[]; v_gross bigint[]; v_disc bigint[]; v_lines jsonb; v_payments jsonb; v_id uuid; v_total bigint;
begin
  select * into o from public.orders where id = p_order;
  if o.id is null then return null; end if;
  if exists (select 1 from public.gateway_transactions g
             where g.order_id = p_order and g.status = 'completed' and g.provider = 'simulated') then
    return null;
  end if;
  select array_agg(oi.id order by oi.created_at, oi.id),
         array_agg(oi.total_price_cents order by oi.created_at, oi.id)
    into v_ids, v_gross
  from public.order_items oi
  where oi.order_id = p_order and oi.status::text <> 'cancelled'
    and oi.total_price_cents > 0;
  if v_ids is null then return null; end if;
  select sum(x) into v_total from unnest(v_gross) x;
  v_disc := private.allocate_proportional(least(coalesce(o.discount_cents, 0), v_total), v_gross);
  v_total := v_total - least(coalesce(o.discount_cents, 0), v_total);
  select jsonb_agg(jsonb_build_object('orderItemId', oi.id, 'menuItemId', oi.menu_item_id,
           'description', coalesce(mi.name, 'Item'), 'quantity', oi.quantity,
           'grossCents', v_gross[x.ord], 'discountCents', v_disc[x.ord], 'feeCents', 0) order by x.ord)
    into v_lines
  from unnest(v_ids) with ordinality as x(id, ord)
  join public.order_items oi on oi.id = x.id
  left join public.menu_items mi on mi.id = oi.menu_item_id;
  select jsonb_agg(jsonb_build_object('method', m.method, 'weightCents', m.cents) order by m.method)
    into v_payments
  from (select g.payment_method as method, sum(g.amount_cents - g.tip_cents - g.convenience_cents)::bigint as cents
        from public.gateway_transactions g
        where g.order_id = p_order and g.status = 'completed' group by g.payment_method) m;
  insert into public.fiscal_documents(restaurant_id, order_id, external_ref, total_cents, snapshot)
  values (o.restaurant_id, p_order, 'o-' || p_order, v_total,
    jsonb_build_object('lines', v_lines, 'payments', coalesce(v_payments, '[]'::jsonb)))
  on conflict (external_ref) do update set total_cents = excluded.total_cents, snapshot = excluded.snapshot,
      status = 'pending', attempts = 0, next_attempt_at = now(), error_code = null, error_message = null, updated_at = now()
    where fiscal_documents.status = 'blocked' and fiscal_documents.error_code = 'enqueue_failed'
  returning id into v_id;
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION private.grant_quick_store_credit(p_order orders)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v_wallet_id uuid; v_wallet public.wallets; v_amount bigint := coalesce(p_order.total_cents, 0);
begin
  v_wallet_id := private.ensure_customer_wallet(p_order.customer_id);
  select * into v_wallet from public.wallets where id = v_wallet_id for update;
  if exists (select 1 from public.wallet_transactions
    where wallet_id = v_wallet_id and idempotency_key = 'quick-no-pickup:' || p_order.id::text) then return; end if;
  update public.wallets set balance_cents = balance_cents + v_amount, updated_at = now() where id = v_wallet_id;
  insert into public.wallet_transactions(wallet_id, transaction_type, amount_cents, balance_before_cents, balance_after_cents,
    description, order_id, idempotency_key, metadata)
  values (v_wallet_id, 'store_credit', v_amount, v_wallet.balance_cents, v_wallet.balance_cents + v_amount,
    'Crédito por pedido não retirado', p_order.id, 'quick-no-pickup:' || p_order.id::text,
    jsonb_build_object('order_id', p_order.id, 'reason', 'not_picked_up'));
end $function$;

CREATE OR REPLACE FUNCTION private.loyalty_on_payment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_cfg public.loyalty_configs; v_cons bigint; v_points bigint; v_credit private.loyalty_payment_credits; v_rev bigint;
begin
  if new.customer_id is null then return new; end if;

  if new.status = 'completed' and (tg_op = 'INSERT' or old.status is distinct from 'completed') then
    select * into v_cfg from public.loyalty_configs where restaurant_id = new.restaurant_id;
    if v_cfg.id is not null and v_cfg.points_enabled then
      v_cons := private.loyalty_consumption_cents(new);
      v_points := private.loyalty_points_for_cents(v_cons, v_cfg.points_per_real);
      if v_points > 0 then
        insert into private.loyalty_payment_credits(gateway_transaction_id, user_id, restaurant_id, consumption_cents, points)
          values (new.id, new.customer_id, new.restaurant_id, v_cons, v_points)
          on conflict do nothing;
        if found then
          insert into public.loyalty_programs(user_id, restaurant_id, points, total_visits, total_spent_cents, tier, last_visit,
              rewards_claimed, available_rewards, awarded_order_ids, is_active, created_at, updated_at)
            values (new.customer_id, new.restaurant_id, v_points, 1, v_cons,
              private.loyalty_tier_for(v_cons::numeric / 100, v_cfg), now(),
              '[]'::jsonb, '[]'::jsonb, new.id::text, true, now(), now())
          on conflict (user_id, restaurant_id) do update set
            points = public.loyalty_programs.points + v_points,
            total_visits = public.loyalty_programs.total_visits + 1,
            total_spent_cents = coalesce(public.loyalty_programs.total_spent_cents, 0) + v_cons,
            last_visit = now(),
            awarded_order_ids = coalesce(public.loyalty_programs.awarded_order_ids, '') || ',' || new.id::text,
            tier = private.loyalty_tier_for((coalesce(public.loyalty_programs.total_spent_cents, 0) + v_cons) / 100.0, v_cfg),
            updated_at = now();
        end if;
      end if;
    end if;
  end if;

  if coalesce(new.refunded_amount_cents, 0) > coalesce(case when tg_op = 'UPDATE' then old.refunded_amount_cents end, 0) then
    select * into v_credit from private.loyalty_payment_credits where gateway_transaction_id = new.id for update;
    if v_credit.gateway_transaction_id is not null then
      v_rev := v_credit.points - private.loyalty_points_kept(v_credit.points, new.amount_cents, new.refunded_amount_cents) - v_credit.reversed_points;
      if v_rev > 0 then
        update private.loyalty_payment_credits set reversed_points = reversed_points + v_rev, updated_at = now()
          where gateway_transaction_id = new.id;
        update public.loyalty_programs set points = greatest(points - v_rev, 0), updated_at = now()
          where user_id = v_credit.user_id and restaurant_id = v_credit.restaurant_id;
      end if;
    end if;
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION private.order_items_json(target_order_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', oi.id,
        'order_id', oi.order_id,
        'menu_item_id', oi.menu_item_id,
        'name', coalesce(mi.name, 'Item'),
        'quantity', oi.quantity,
        'unit_price', (oi.unit_price_cents / 100.0)::numeric(14,2),
        'total_price', (oi.total_price_cents / 100.0)::numeric(14,2),
        'status', oi.status,
        'station_id', oi.station_id,
        'course', oi.course,
        'special_instructions', oi.special_instructions,
        'customizations', oi.customizations,
        'prepared_at', oi.prepared_at,
        'expected_ready_at', oi.expected_ready_at,
        'created_at', oi.created_at,
        'diner_id', oi.diner_id,
        'diner_name', d.display_name,
        'diner_is_kid', coalesce(d.is_kid, false)
      )
      order by oi.created_at asc
    ),
    '[]'::jsonb
  )
  from public.order_items oi
  left join public.menu_items mi on mi.id = oi.menu_item_id
  left join public.table_session_participants d on d.id = oi.diner_id
  where oi.order_id = target_order_id;
$function$;

CREATE OR REPLACE FUNCTION private.session_lines(p_session uuid)
 RETURNS TABLE(order_item_id uuid, owner_participant uuid, open_cents bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  o record; v_ids uuid[]; v_gross bigint[]; v_diner uuid[]; v_disc bigint[]; v_legacy bigint; i integer;
begin
  for o in
    select ord.id, ord.customer_id, coalesce(ord.discount_cents, 0) as disc
    from public.orders ord
    where ord.table_session_id = p_session and ord.status::text not in ('cancelled', 'completed')
      and not exists (
        select 1 from public.gateway_transactions gt
        where gt.status = 'completed' and gt.provider <> 'simulated'
          and (gt.order_id = ord.id or gt.metadata->'order_ids' @> to_jsonb(array[ord.id])))
    order by ord.created_at, ord.id
  loop
    select array_agg(oi.id order by oi.created_at, oi.id),
           array_agg(oi.total_price_cents order by oi.created_at, oi.id),
           array_agg(oi.diner_id order by oi.created_at, oi.id)
      into v_ids, v_gross, v_diner
    from public.order_items oi where oi.order_id = o.id and oi.status::text <> 'cancelled';
    continue when v_ids is null;
    v_disc := private.allocate_proportional(least(o.disc, (select sum(x)::bigint from unnest(v_gross) x)), v_gross);
    for i in 1 .. array_length(v_ids, 1) loop
      select coalesce(sum(a.amount_cents), 0) into v_legacy
        from public.table_payment_allocations a
        join public.gateway_transactions gt on gt.id = a.gateway_transaction_id
        where a.order_item_id = v_ids[i] and gt.status = 'completed';
      order_item_id := v_ids[i];
      owner_participant := v_diner[i];
      open_cents := greatest(0, v_gross[i] - v_disc[i] - v_legacy);
      return next;
    end loop;
  end loop;
end $function$;

CREATE OR REPLACE FUNCTION private.session_spent(p_session uuid, p_legacy numeric)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(nullif((select sum(oi.total_price_cents)
      from public.order_items oi join public.orders o on o.id = oi.order_id
      where o.table_session_id = p_session and o.status::text <> 'cancelled' and oi.status::text <> 'cancelled'), 0)::numeric / 100, p_legacy)
$function$;

CREATE OR REPLACE FUNCTION private.table_unpaid_items(p_session uuid)
 RETURNS TABLE(item_id uuid, order_id uuid, customer_id uuid, remaining_cents bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
  select oi.id, o.id, o.customer_id,
    greatest(0, oi.total_price_cents - coalesce((
      select sum(a.amount_cents)::bigint from public.table_payment_allocations a
      join public.gateway_transactions gt on gt.id = a.gateway_transaction_id
      where a.order_item_id = oi.id and gt.status = 'completed'
    ), 0))
  from public.order_items oi join public.orders o on o.id = oi.order_id
  where o.table_session_id = p_session and o.status::text not in ('cancelled', 'completed')
    and not exists (
      select 1 from public.gateway_transactions gt
      where gt.status = 'completed' and gt.provider <> 'simulated'
        and (gt.order_id = o.id or gt.metadata->'order_ids' @> to_jsonb(array[o.id]))
    );
$function$;

CREATE OR REPLACE FUNCTION private.write_order_receipt(p_tx_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare tx public.gateway_transactions; o public.orders; v_items jsonb;
begin
  select * into tx from public.gateway_transactions where id = p_tx_id;
  select * into o from public.orders where id = tx.order_id;
  if o.id is null or tx.customer_id is null then return; end if;
  select coalesce(jsonb_agg(jsonb_build_object('name', coalesce(mi.name, 'Item'), 'quantity', oi.quantity,
      'unitPrice', oi.unit_price_cents::numeric / 100,
      'totalPrice', oi.total_price_cents::numeric / 100) order by oi.created_at, oi.id), '[]'::jsonb)
    into v_items
  from public.order_items oi left join public.menu_items mi on mi.id = oi.menu_item_id
  where oi.order_id = o.id and oi.status::text <> 'cancelled';
  insert into public.casual_dining_receipts(gateway_transaction_id, restaurant_id, customer_id, table_session_id, order_id,
      items, subtotal_cents, service_fee_percent, service_fee_cents, discount_cents, total_cents, tip_cents, payment_method)
  -- total sem a gorjeta, como no comprovante da parcela: a tela soma os dois.
  values (tx.id, o.restaurant_id, tx.customer_id, null, o.id, v_items,
    coalesce(o.subtotal_cents, 0), 0, 0,
    coalesce(o.discount_cents, 0), tx.amount_cents - coalesce(tx.tip_cents, 0), coalesce(tx.tip_cents, 0), tx.payment_method)
  on conflict (gateway_transaction_id) do nothing;
end $function$;

CREATE OR REPLACE FUNCTION private.write_share_receipt(p_tx_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare tx public.gateway_transactions; s public.bill_shares; v_items jsonb;
begin
  select * into tx from public.gateway_transactions where id = p_tx_id;
  select * into s from public.bill_shares where id = tx.bill_share_id;
  if s.id is null then return; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'name', coalesce(mi.name, 'Item') || case when l.base_cents < item.cents then ' (parcial)' else '' end,
      'quantity', case when l.base_cents < item.cents then 1 else oi.quantity end,
      'unitPrice', l.base_cents::numeric / 100 / (case when l.base_cents < item.cents then 1 else greatest(oi.quantity, 1) end),
      'totalPrice', l.base_cents::numeric / 100) order by oi.created_at, oi.id), '[]'::jsonb)
    into v_items
  from public.bill_share_lines l
  join public.order_items oi on oi.id = l.order_item_id
  left join public.menu_items mi on mi.id = oi.menu_item_id
  cross join lateral (select oi.total_price_cents as cents) item
  where l.bill_share_id = s.id;
  -- Valor fixo e partes iguais abatem do saldo sem marcar item.
  if jsonb_array_length(v_items) = 0 then
    v_items := jsonb_build_array(jsonb_build_object('name', 'Consumo da mesa', 'quantity', 1,
      'unitPrice', s.base_cents::numeric / 100, 'totalPrice', s.base_cents::numeric / 100));
  end if;
  -- Parcela registrada pela equipe não tem linhas por item: o comprovante mostra o consumo pago.
  if v_items = '[]'::jsonb and s.base_cents > 0 then
    v_items := jsonb_build_array(jsonb_build_object('name', 'Consumo da mesa', 'quantity', 1,
      'unitPrice', s.base_cents::numeric / 100, 'totalPrice', s.base_cents::numeric / 100));
  end if;
  insert into public.casual_dining_receipts(gateway_transaction_id, restaurant_id, customer_id, table_session_id,
      items, subtotal_cents, service_fee_percent, service_fee_cents, total_cents, tip_cents, payment_method, discount_cents, discount_reason)
  values (tx.id, s.restaurant_id, tx.customer_id, s.table_session_id, v_items,
    s.base_cents,
    case when s.service_fee_cents > 0 then private.session_fee_bps(s.table_session_id)::numeric / 100 else 0 end,
    s.service_fee_cents, s.amount_cents, tx.tip_cents, tx.payment_method,
    s.coupon_discount_cents, case when s.coupon_discount_cents > 0 then 'Cupom' end)
  on conflict (gateway_transaction_id) do nothing;
end $function$;

CREATE OR REPLACE FUNCTION public.customer_create_order_v2(p_restaurant_id uuid, p_service_model noowe_service_model, p_items jsonb, p_client_request_id uuid, p_table_session_id uuid DEFAULT NULL::uuid, p_waitlist_entry_id uuid DEFAULT NULL::uuid, p_pickup_slot_start timestamp with time zone DEFAULT NULL::timestamp with time zone, p_call_name text DEFAULT NULL::text, p_consumption_mode text DEFAULT NULL::text, p_pickup_policy_accepted boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v_policy public.restaurant_model_policies; v_session public.table_sessions; v_result jsonb; v_existing public.orders;
  v_order_id uuid; v_capacity integer; v_code text; v_discount_cents bigint := 0;
  v_state text; v_fingerprint text; v_dup uuid; v_call_name text; v_mode text; v_day date;
  v_slot_tolerance_min integer;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_client_request_id is null then raise exception 'Idempotency key required' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || ':' || p_client_request_id::text,0));
  select * into v_existing from public.orders where customer_id=auth.uid() and client_request_id=p_client_request_id;
  if v_existing.id is not null then
    return jsonb_build_object('id',v_existing.id,'restaurant_id',v_existing.restaurant_id,
      'table_id',v_existing.table_id,'table_session_id',v_existing.table_session_id,
      'service_model',v_existing.service_model,'status',v_existing.status,
      'payment_status',v_existing.payment_status,'fulfillment_status',v_existing.fulfillment_status,
      'subtotal',v_existing.subtotal_cents/100.0,'total_amount',v_existing.total_cents/100.0,
      'pickup_code',v_existing.pickup_code,'pickup_expires_at',v_existing.pickup_expires_at,
      'call_name',v_existing.call_name,'consumption_mode',v_existing.consumption_mode,
      'order_items',private.order_items_json(v_existing.id),'idempotentReplay',true);
  end if;
  select * into v_policy from public.restaurant_model_policies
    where restaurant_id = p_restaurant_id and service_model = p_service_model;
  if v_policy.restaurant_id is null then raise exception 'Modelo de serviço indisponível' using errcode = '22023'; end if;

  perform private.assert_item_in_service((item->>'menu_item_id')::uuid, p_service_model::text)
    from jsonb_array_elements(p_items) item;

  if v_policy.prepaid_required then
    if p_table_session_id is not null or p_waitlist_entry_id is not null then
      raise exception 'Quick Service não usa mesa ou fila' using errcode = '23514';
    end if;
    perform private.quick_service_sweep(p_restaurant_id);

    v_state := private.quick_orders_accepting(p_restaurant_id);
    if v_state = 'paused' then
      raise exception 'O restaurante pausou os pedidos por enquanto' using errcode = 'P0006';
    elsif v_state in ('closed', 'closing') then
      raise exception 'O restaurante não está aceitando pedidos agora' using errcode = 'P0007';
    end if;

    if not coalesce(p_pickup_policy_accepted, false) then
      raise exception 'Aceite a política de retirada para continuar' using errcode = '22023';
    end if;
    v_mode := coalesce(nullif(btrim(p_consumption_mode), ''), 'takeaway');
    if v_mode not in ('dine_here', 'takeaway') then
      raise exception 'Modo de consumo inválido' using errcode = '22023';
    end if;
    v_call_name := nullif(btrim(coalesce(p_call_name, '')), '');
    if v_call_name is null then
      select coalesce(nullif(btrim(pr.call_name), ''), nullif(split_part(btrim(coalesce(pr.full_name, '')), ' ', 1), ''))
        into v_call_name from public.profiles pr where pr.id = auth.uid();
    end if;
    if v_call_name is null then raise exception 'Informe o nome para chamada' using errcode = '22023'; end if;
    v_call_name := left(v_call_name, 40);

    select md5(coalesce(jsonb_agg(jsonb_build_object(
        'i', item->>'menu_item_id', 'q', coalesce(item->>'quantity', '1'),
        'c', coalesce(item->'customizations', 'null'::jsonb), 'g', coalesce(item->>'combo_group', ''))
      order by item->>'menu_item_id', coalesce(item->>'combo_group', ''), coalesce((item->'customizations')::text, '')
    ), '[]'::jsonb)::text) into v_fingerprint
    from jsonb_array_elements(p_items) item;
    select id into v_dup from public.orders
      where customer_id = auth.uid() and restaurant_id = p_restaurant_id and service_model = p_service_model
        and cart_fingerprint = v_fingerprint
        and fulfillment_status in ('received', 'accepted', 'preparing', 'checking', 'ready')
        and payment_status in ('pending', 'confirmed')
      order by created_at desc limit 1;
    if v_dup is not null then
      raise exception 'Você já tem um pedido igual em andamento' using errcode = 'P0005', detail = v_dup::text;
    end if;

    if p_pickup_slot_start is not null and v_policy.pickup_capacity_per_slot is not null then
      perform pg_advisory_xact_lock(hashtextextended(p_restaurant_id::text || ':' || p_pickup_slot_start::text, 0));
      select count(*) into v_capacity from public.pickup_slot_reservations
      where restaurant_id = p_restaurant_id and slot_start = p_pickup_slot_start and status = 'reserved';
      if v_capacity >= v_policy.pickup_capacity_per_slot then
        raise exception 'Horário de retirada esgotado' using errcode = 'P0004';
      end if;
    end if;
    v_result := public.place_order(p_restaurant_id, 'pickup', p_items, null, null, null, null);
  else
    if (p_table_session_id is null) = (p_waitlist_entry_id is null) then
      raise exception 'Pedido de salão exige exatamente uma origem: mesa ou fila' using errcode = '23514';
    end if;
    if p_table_session_id is not null then
      select * into v_session from public.table_sessions where id = p_table_session_id
        and restaurant_id = p_restaurant_id and status = 'active' for update;
      if v_session.id is null or not private.is_table_session_participant(v_session.id) then
        raise exception 'Sessão de mesa inválida' using errcode = 'P0001';
      end if;
      if v_session.service_model is distinct from p_service_model then
        raise exception 'Modelo da mesa incompatível' using errcode = '23514';
      end if;
    elsif not v_policy.order_while_waiting or not exists (
      select 1 from public.waitlist_entries where id = p_waitlist_entry_id
        and restaurant_id = p_restaurant_id and customer_id = auth.uid() and status::text in ('waiting','called','arrived')
    ) then raise exception 'Entrada de fila inválida para pedido' using errcode = 'P0001'; end if;
    v_result := public.place_order(p_restaurant_id, 'dine_in', p_items, v_session.table_id, null, null, null);
  end if;

  v_order_id := (v_result->>'id')::uuid;
  v_slot_tolerance_min := v_policy.pickup_expiry_min;
  if v_policy.prepaid_required then
    v_day := (now() at time zone 'America/Sao_Paulo')::date;
    v_code := private.generate_pickup_code(p_restaurant_id, v_day);
    select coalesce(round(sum(mi.price_cents * greatest(1,coalesce((item->>'quantity')::integer,1)))
      * v_policy.combo_discount_bps / 10000.0)::bigint,0)
    into v_discount_cents
    from jsonb_array_elements(p_items) item
    join public.menu_items mi on mi.id=(item->>'menu_item_id')::uuid and mi.restaurant_id=p_restaurant_id
    where nullif(item->>'combo_group','') is not null;
  end if;
  update public.orders set
    client_request_id = p_client_request_id,
    service_model = p_service_model,
    origin_type = case when v_policy.prepaid_required then 'counter'::public.noowe_order_origin
      when p_table_session_id is not null then 'table_session'::public.noowe_order_origin
      else 'waitlist'::public.noowe_order_origin end,
    table_session_id = p_table_session_id,
    waitlist_entry_id = p_waitlist_entry_id,
    payment_status = 'pending', fulfillment_status = 'received',
    discount_cents = v_discount_cents,
    total_cents = greatest(0,coalesce(total_cents,0)-v_discount_cents),
    pickup_code = v_code,
    pickup_code_day = v_day,
    pickup_expires_at = null,
    pickup_slot_start = p_pickup_slot_start,
    call_name = v_call_name,
    consumption_mode = v_mode,
    pickup_policy_accepted_at = case when v_policy.prepaid_required then now() end,
    cart_fingerprint = v_fingerprint
  where id = v_order_id;
  if p_pickup_slot_start is not null then
    insert into public.pickup_slot_reservations(restaurant_id, order_id, slot_start, expires_at)
    values (p_restaurant_id, v_order_id, p_pickup_slot_start, now() + make_interval(mins => v_slot_tolerance_min));
  end if;
  return v_result || jsonb_build_object('service_model',p_service_model,'payment_status','pending',
    'discount_amount',v_discount_cents::numeric/100,
    'total_amount',greatest(0,coalesce((v_result->>'total_cents')::bigint,0)-v_discount_cents)::numeric/100,
    'total_cents',greatest(0,coalesce((v_result->>'total_cents')::bigint,0)-v_discount_cents),'discount_cents',v_discount_cents,
    'fulfillment_status','received','pickup_code',v_code,'pickup_expires_at',null,
    'call_name',v_call_name,'consumption_mode',v_mode);
end $function$;

CREATE OR REPLACE FUNCTION public.customer_get_receipt(p_receipt_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_receipt public.casual_dining_receipts; v_restaurant public.restaurants; v_doc public.fiscal_documents;
  v_simulated boolean; v_settled boolean; v_tx public.gateway_transactions;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into v_receipt from public.casual_dining_receipts c where c.id = p_receipt_id and private.receipt_is_mine(c);
  if v_receipt.id is null then raise exception 'Receipt not found' using errcode = 'P0002'; end if;
  select * into v_restaurant from public.restaurants where id = v_receipt.restaurant_id;
  v_simulated := exists (select 1 from public.gateway_transactions where id = v_receipt.gateway_transaction_id and provider = 'simulated');
  select * into v_tx from public.gateway_transactions where id = v_receipt.gateway_transaction_id;
  -- Pedido sem mesa (Quick): a nota é a do pedido.
  if v_receipt.table_session_id is not null then
    select * into v_doc from public.fiscal_documents where table_session_id = v_receipt.table_session_id;
    select status <> 'active' into v_settled from public.table_sessions where id = v_receipt.table_session_id;
  else
    select * into v_doc from public.fiscal_documents where order_id = v_receipt.order_id;
    v_settled := true;
  end if;
  return private.money_reais_compat(to_jsonb(v_receipt), 'casual_dining_receipts') || jsonb_build_object(
    'simulated', v_simulated,
    'restaurantName', v_restaurant.name,
    'restaurantCnpj', coalesce(v_restaurant.settings->>'cnpj', null),
    -- Número do comprovante (sequencial), não chave da SEFAZ: a chave real, quando existe, vem em `fiscal`.
    'receiptNumber', lpad(v_receipt.number::text, 8, '0'),
    'accessKey', null,
    -- Onde foi pago: app, salão (garçom) ou balcão (caixa). O estorno aparece no próprio comprovante.
    'channel', case when v_tx.provider = 'manual' and v_receipt.table_session_id is not null then 'salon'
      when v_tx.provider = 'manual' then 'counter' else 'app' end,
    'refundedCents', coalesce(v_tx.refunded_amount_cents, 0),
    'chargedCents', v_tx.amount_cents,
    'refundPendingCents', coalesce((select sum(r.amount_cents) from public.payment_refunds r
      where r.gateway_transaction_id = v_tx.id and r.status = 'pending'), 0),
    'refundStatus', case when coalesce(v_tx.refunded_amount_cents, 0) <= 0 then 'none'
      when v_tx.refunded_amount_cents >= v_tx.amount_cents then 'refunded' else 'partial' end,
    'fiscal', case when v_simulated then jsonb_build_object('status', 'none')
      when coalesce(v_doc.status::text, '') not in ('authorized', 'external') and (v_tx.amount_cents > 0 and coalesce(v_tx.refunded_amount_cents, 0) >= v_tx.amount_cents
        or exists (select 1 from public.orders x where x.id = v_receipt.order_id and x.status::text = 'cancelled'))
        then jsonb_build_object('status', 'cancelled')
      else private.fiscal_customer_json_for(v_doc, coalesce(v_settled, true), v_receipt.restaurant_id) end
  );
end $function$;

CREATE OR REPLACE FUNCTION public.customer_get_table_bill(p_table_session_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_participants jsonb;
  v_items jsonb;
  v_subtotal numeric(10,2);
  v_service_fee_pct numeric;
begin
  if not private.is_table_session_participant(p_table_session_id) then
    raise exception 'Table session not accessible' using errcode = 'P0001';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'dinerId', p.id, 'userId', p.user_id, 'displayName', coalesce(p.display_name, 'Convidado'),
    'isHost', p.is_host, 'isKid', p.is_kid,
    'isMe', p.user_id is not null and p.user_id = auth.uid(),
    'isCompanion', p.user_id is null
  ) order by p.is_host desc, p.joined_at), '[]'::jsonb) into v_participants
  from public.table_session_participants p where p.table_session_id = p_table_session_id and p.walkout_at is null;

  -- Attribution falls back to whoever placed the order, so orders created
  -- before per-diner ordering existed still land on a person.
  select coalesce(jsonb_agg(jsonb_build_object(
    'orderItemId', oi.id, 'orderId', o.id, 'menuItemId', oi.menu_item_id, 'quantity', oi.quantity,
    'unitPrice', (oi.unit_price_cents / 100.0)::numeric(14,2), 'totalPrice', unpaid.remaining_cents::numeric / 100,
    'placedBy', o.customer_id, 'placedByName', coalesce(placer.display_name, 'Convidado'),
    'placedByIsMe', o.customer_id = auth.uid(),
    'dinerId', coalesce(oi.diner_id, placer.id),
    'dinerName', coalesce(diner.display_name, placer.display_name, 'Convidado'),
    'dinerIsKid', coalesce(diner.is_kid, false),
    'status', oi.status,
    'specialInstructions', oi.special_instructions,
    'imageUrl', mi.image_url,
    'description', mi.description,
    'name', mi.name
  ) order by o.created_at), '[]'::jsonb), coalesce(sum(unpaid.remaining_cents), 0)::numeric / 100
  into v_items, v_subtotal
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  join private.table_unpaid_items(p_table_session_id) unpaid on unpaid.item_id = oi.id and unpaid.remaining_cents > 0
  left join public.menu_items mi on mi.id = oi.menu_item_id
  left join public.table_session_participants placer
    on placer.table_session_id = o.table_session_id and placer.user_id = o.customer_id
  left join public.table_session_participants diner on diner.id = oi.diner_id
  where o.table_session_id = p_table_session_id
    and o.status <> 'cancelled';

  select coalesce((r.service_config->>'service_fee_percent')::numeric, 10)
    into v_service_fee_pct
  from public.table_sessions s join public.restaurants r on r.id = s.restaurant_id
  where s.id = p_table_session_id;

  return jsonb_build_object(
    'tableSessionId', p_table_session_id,
    'participants', v_participants,
    'items', v_items,
    'subtotal', v_subtotal,
    'serviceFeePercent', v_service_fee_pct,
    'serviceFee', round(v_subtotal * v_service_fee_pct / 100, 2)
  );
end $function$;

CREATE OR REPLACE FUNCTION public.customer_get_wallet_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_wallet_id uuid;
  v_wallet public.wallets;
  v_methods jsonb;
  v_transactions jsonb;
  v_points numeric;
  v_cashback numeric;
  v_credits numeric;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  v_wallet_id := private.ensure_customer_wallet(v_user_id);
  select * into v_wallet from public.wallets where id = v_wallet_id;

  select coalesce(sum(lp.points), 0) into v_points
  from public.loyalty_programs lp
  where lp.user_id = v_user_id and lp.is_active;

  select
    coalesce(sum((wt.amount_cents / 100.0)::numeric(14,2)) filter (where wt.transaction_type = 'cashback' and (wt.amount_cents / 100.0)::numeric(14,2) > 0), 0),
    coalesce(sum((wt.amount_cents / 100.0)::numeric(14,2)) filter (where wt.transaction_type in ('credit', 'bonus', 'promotion') and (wt.amount_cents / 100.0)::numeric(14,2) > 0), 0)
  into v_cashback, v_credits
  from public.wallet_transactions wt
  where wt.wallet_id = v_wallet_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', pm.id,
    'methodType', pm.method_type,
    'displayName', case
      when pm.method_type in ('credit_card', 'debit_card') then
        concat(coalesce(nullif(initcap(pm.card_brand), ''), 'Cartão'), ' •••• ', coalesce(pm.card_last_four, '—'))
      when pm.method_type = 'pix' then 'PIX'
      else initcap(replace(pm.method_type, '_', ' '))
    end,
    'detail', case
      when pm.method_type = 'credit_card' then 'Cartão de crédito'
      when pm.method_type = 'debit_card' then 'Cartão de débito'
      when pm.method_type = 'pix' then coalesce(pm.metadata->>'pix_key_type', 'Chave PIX')
      else 'Método de pagamento'
    end,
    'isDefault', pm.is_default
  ) order by pm.is_default desc, pm.created_at desc), '[]'::jsonb)
  into v_methods
  from public.payment_methods pm
  where pm.user_id = v_user_id and pm.is_active;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', tx.id,
    'kind', tx.kind,
    'amount', tx.amount,
    'description', tx.description,
    'restaurantName', tx.restaurant_name,
    'createdAt', tx.created_at,
    'cashbackAmount', tx.cashback_amount
  ) order by tx.created_at desc), '[]'::jsonb)
  into v_transactions
  from (
    select * from (
    select wt.id, wt.transaction_type as kind, (wt.amount_cents / 100.0)::numeric(14,2) as amount,
      coalesce(wt.description, initcap(replace(wt.transaction_type, '_', ' '))) as description,
      coalesce(r.name, wt.metadata->>'counterparty_name') as restaurant_name,
      wt.created_at, null::numeric as cashback_amount
    from public.wallet_transactions wt
    left join public.orders o on o.id = wt.order_id
    left join public.restaurants r on r.id = o.restaurant_id
    where wt.wallet_id = v_wallet_id and wt.transaction_type <> 'payment'

    union all

    select gt.id, 'payment'::text, abs(gt.amount_cents / 100.0)::numeric(14,2),
      coalesce(r.name, 'Pagamento') as description, r.name as restaurant_name,
      gt.created_at,
      (select (c.amount_cents / 100.0)::numeric(14,2) from public.wallet_transactions c
        where c.wallet_id = v_wallet_id
          and c.transaction_type = 'cashback'
          and c.metadata->>'gateway_transaction_id' = gt.id::text
        limit 1) as cashback_amount
    from public.gateway_transactions gt
    left join public.restaurants r on r.id = gt.restaurant_id
    where gt.customer_id = v_user_id and gt.status = 'completed'
    ) all_transactions
    where all_transactions.created_at is not null
    order by all_transactions.created_at desc
    limit 50
  ) tx
  ;

  return jsonb_build_object(
    'walletId', v_wallet.id,
    'balance', v_wallet.balance_cents / 100.0,
    'cashback', v_cashback,
    'points', v_points,
    'credits', v_credits,
    'currency', 'BRL',
    'paymentMethods', v_methods,
    'transactions', v_transactions,
    'updatedAt', v_wallet.updated_at
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.customer_loyalty_levels(p_restaurant_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
    'tier', p.tier,
    'spentCents', round(coalesce((p.total_spent_cents / 100.0)::numeric(14,2), 0) * 100)::bigint,
    'silverMinCents', c.tier_silver_min_cents, 'goldMinCents', c.tier_gold_min_cents, 'platinumMinCents', c.tier_platinum_min_cents)
  from public.loyalty_programs p
  left join public.loyalty_configs c on c.restaurant_id = p.restaurant_id
  where p.user_id = auth.uid() and p.restaurant_id = p_restaurant_id
  limit 1 $function$;

CREATE OR REPLACE FUNCTION public.customer_open_table_session(p_qr_data text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_qr public.table_qr_codes;
  v_table public.tables;
  v_session public.table_sessions;
  v_reservation public.reservations;
  v_name text;
  v_data text := btrim(p_qr_data);
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  -- Look up the code ignoring active/expiry/signature first so we can tell
  -- "never existed" apart from "existed but is no longer usable".
  select * into v_qr
  from public.table_qr_codes
  where qr_code_data = v_data
  order by created_at desc
  limit 1;

  if v_qr.id is null then
    raise exception 'QR code not recognized' using errcode = '22023';
  end if;

  if v_qr.signature is distinct from encode(sha256(v_qr.qr_code_data::bytea), 'hex') then
    raise exception 'QR code failed signature check' using errcode = '22023';
  end if;

  if not v_qr.is_active then
    raise exception 'QR code was replaced by a newer one' using errcode = 'P0006';
  end if;

  if v_qr.expires_at is not null and v_qr.expires_at <= now() then
    raise exception 'QR code has expired' using errcode = 'P0007';
  end if;

  if not exists (
    select 1 from public.restaurants r where r.id = v_qr.restaurant_id and r.is_active
  ) then
    raise exception 'Restaurant is not active' using errcode = '22023';
  end if;

  -- ADR-018: QR de mesa unida abre a sessão da mesa principal (uma sessão e uma conta por grupo).
  perform private.lock_floor(v_qr.restaurant_id, false);

  select * into v_table
  from public.tables
  where id = private.table_group_root(v_qr.table_id) and restaurant_id = v_qr.restaurant_id
  for update;

  if v_table.id is null then
    raise exception 'Table is not available for check-in' using errcode = 'P0005';
  end if;

  select * into v_session
  from public.table_sessions
  where table_id = v_table.id and status = 'active'
  order by started_at desc
  limit 1;

  -- Com a comanda aberta, "payment" e "partial_payment" não impedem ninguém de entrar.
  if v_table.status in ('blocked', 'cleaning')
     or (v_session.id is null and v_table.status in ('payment', 'partial_payment')) then
    raise exception 'Table is not available for check-in' using errcode = 'P0005';
  end if;

  -- If staff assigned this table to a confirmed reservation, the QR doubles
  -- as a secure self check-in: only the reservation owner or an accepted
  -- invited guest can occupy it. Manually reserved tables without a linked
  -- reservation keep the ordinary walk-in QR flow.
  if v_table.status = 'reserved' then
    select * into v_reservation
    from public.reservations r
    where r.table_id = v_table.id
      and r.status::text = 'confirmed'
      and private.reservation_in_check_in_window(r.restaurant_id, r.reservation_time)
    order by r.reservation_time
    limit 1
    for update;

    if v_reservation.id is not null
      and v_reservation.customer_id is distinct from auth.uid()
      and not exists (
        select 1 from public.reservation_guests g
        where g.reservation_id = v_reservation.id
          and g.guest_user_id = auth.uid()
          and g.status = 'accepted'
      )
    then
      raise exception 'This table is reserved for another customer' using errcode = 'P0005';
    end if;
  end if;

  -- ADR-021: uma comanda ativa por cliente. Quem já está em outra mesa é recusado (P0016), não movido,
  -- e nenhuma sessão é encerrada por inatividade: comanda parada só gera alerta à equipe.
  perform private.assert_single_active_session(auth.uid(), v_table.id);

  if v_session.id is null then
    insert into public.table_sessions(
      restaurant_id, table_id, qr_code_id, customer_id, primary_user_id,
      guest_user_ids, guest_count, status, started_at, last_activity,
      total_orders, total_spent_cents, created_at, updated_at
    ) values (
      v_table.restaurant_id, v_table.id, v_qr.id, auth.uid(), auth.uid(),
      '[]', 1, 'active', now(), now(), 0, 0, now(), now()
    ) returning * into v_session;
  else
    update public.table_sessions
    set qr_code_id = coalesce(qr_code_id, v_qr.id),
        customer_id = coalesce(customer_id, auth.uid()),
        primary_user_id = coalesce(primary_user_id, auth.uid()),
        last_activity = now(),
        updated_at = now()
    where id = v_session.id
    returning * into v_session;
  end if;

  select full_name into v_name from public.profiles where id = auth.uid();
  insert into public.table_session_participants(table_session_id, user_id, display_name, is_host)
  values (
    v_session.id,
    auth.uid(),
    coalesce(nullif(btrim(v_name), ''), 'Cliente'),
    v_session.customer_id = auth.uid()
  )
  on conflict (table_session_id, user_id) where user_id is not null
  -- Quem volta à mesa volta a responder pela própria parte.
  do update set display_name = excluded.display_name, walkout_at = null, left_unpaid_at = null;

  -- Os estados informativos ficam como estão: entrar na mesa não desfaz "Conta pedida".
  update public.tables
  set status = case when v_table.status in ('payment', 'partial_payment') then v_table.status else 'occupied' end,
      occupied_since = coalesce(occupied_since, now()), updated_at = now()
  where id = v_table.id;

  if v_reservation.id is not null then
    update public.reservations
    set status = 'seated', updated_at = now()
    where id = v_reservation.id;
  end if;

  return jsonb_build_object(
    'restaurantId', v_table.restaurant_id,
    'tableId', v_table.id,
    'tableSessionId', v_session.id,
    'tableNumber', v_table.table_number
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.customer_pay_table_bill_legacy_v1(p_table_session_id uuid, p_tip_percent numeric DEFAULT 0, p_payment_method text DEFAULT 'pix'::text, p_base_amount numeric DEFAULT NULL::numeric, p_split_mode text DEFAULT 'mine'::text, p_idempotency_key uuid DEFAULT NULL::uuid, p_item_ids uuid[] DEFAULT NULL::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_session public.table_sessions;
  v_key text;
  v_result jsonb;
  v_tx uuid;
  v_receipt uuid;
  v_available bigint;
  v_base bigint;
  v_remaining bigint;
  v_part bigint;
  v_fee bigint;
  v_tip bigint;
  v_fee_pct numeric;
  v_prior_base bigint;
  v_prior_fee bigint;
  v_item record;
  v_items jsonb := '[]';
  v_order uuid;
  v_released boolean;
  v_closed boolean;
  v_payers integer;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_idempotency_key is null then raise exception 'Idempotency key required' using errcode = '22023'; end if;
  v_key := 'table-checkout:' || auth.uid() || ':' || p_idempotency_key;
  perform pg_advisory_xact_lock(hashtextextended(v_key, 0));
  select gt.metadata->'result' into v_result from public.gateway_transactions gt
  where gt.idempotency_key = v_key and gt.customer_id = auth.uid();
  if v_result is not null then return v_result || jsonb_build_object('idempotentReplay', true); end if;

  select * into v_session from public.table_sessions where id = p_table_session_id for update;
  if v_session.id is null or v_session.status <> 'active'
    or not private.is_table_session_participant(p_table_session_id) then
    raise exception 'Table session not accessible' using errcode = 'P0001';
  end if;
  if p_tip_percent is null or p_tip_percent < 0 or p_tip_percent > 30
    or p_tip_percent::text = 'NaN'
    or p_payment_method is null or p_payment_method not in ('pix','credit_card','debit_card','apple_pay','google_pay','tap_to_pay','wallet')
    or p_split_mode is null or p_split_mode not in ('mine','equal','byItem','fixed') then
    raise exception 'Invalid payment options' using errcode = '22023';
  end if;
  if p_split_mode = 'byItem' and (coalesce(cardinality(p_item_ids), 0) = 0 or exists (
    select 1 from unnest(p_item_ids) id where not exists (
      select 1 from private.table_unpaid_items(p_table_session_id) u where u.item_id = id and u.remaining_cents > 0
    )
  )) then raise exception 'Selecione itens ainda não pagos desta mesa' using errcode = '22023'; end if;

  select coalesce(sum(remaining_cents), 0)::bigint into v_available
  from private.table_unpaid_items(p_table_session_id)
  where (p_split_mode <> 'mine' or customer_id = auth.uid())
    and (p_split_mode <> 'byItem' or item_id = any(p_item_ids));
  v_base := v_available;
  if p_split_mode = 'fixed' then
    if p_base_amount is null or p_base_amount::text = 'NaN' then
      raise exception 'Informe um valor válido' using errcode = '22023';
    end if;
    v_base := round(p_base_amount * 100)::bigint;
  elsif p_split_mode = 'equal' then
    -- Split the remaining cents among account holders with an outstanding share.
    select greatest(count(distinct customer_id), 1) into v_payers
    from private.table_unpaid_items(p_table_session_id) where remaining_cents > 0;
    v_base := (v_available + v_payers - 1) / v_payers;
  end if;
  if v_base <= 0 or v_base > v_available then
    raise exception 'Valor inválido ou conta já quitada. Atualize a comanda.' using errcode = '22023';
  end if;
  -- The preview amount is checked, never trusted as the price for item/equal splits.
  if p_split_mode <> 'fixed' and p_base_amount is not null
    and round(p_base_amount * 100)::bigint <> v_base then
    raise exception 'A conta mudou. Volte e confira os valores atualizados.' using errcode = '22023';
  end if;

  select coalesce((service_config->>'service_fee_percent')::numeric, 10) into v_fee_pct
  from public.restaurants where id = v_session.restaurant_id;
  select coalesce(sum(subtotal_cents), 0)::bigint, coalesce(sum(service_fee_cents), 0)::bigint
    into v_prior_base, v_prior_fee from public.casual_dining_receipts
    where table_session_id = p_table_session_id and service_fee_percent = v_fee_pct;
  v_fee := round((v_prior_base + v_base) * v_fee_pct / 100)::bigint - v_prior_fee;
  v_tip := round(v_base * p_tip_percent / 100)::bigint;
  insert into public.gateway_transactions (
    restaurant_id, customer_id, provider, payment_method, amount_cents,
    refunded_amount_cents, status, idempotency_key, metadata, created_at, updated_at
  ) values (
    v_session.restaurant_id, auth.uid(), 'simulated', p_payment_method,
    v_base + v_fee + v_tip,
    0, 'completed', v_key,
    jsonb_build_object('table_session_id', p_table_session_id, 'simulated', true, 'split_mode', p_split_mode), now(), now()
  ) returning id into v_tx;

  v_remaining := v_base;
  for v_item in
    select u.*, mi.name from private.table_unpaid_items(p_table_session_id) u
    join public.order_items oi on oi.id = u.item_id
    left join public.menu_items mi on mi.id = oi.menu_item_id
    where u.remaining_cents > 0
      and (p_split_mode <> 'mine' or u.customer_id = auth.uid())
      and (p_split_mode <> 'byItem' or u.item_id = any(p_item_ids))
    order by (u.customer_id = auth.uid()) desc, oi.created_at, u.item_id
  loop
    exit when v_remaining = 0;
    v_part := least(v_remaining, v_item.remaining_cents);
    insert into public.table_payment_allocations values (v_tx, v_item.item_id, v_part);
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'name', coalesce(v_item.name, 'Item') || case when v_part < v_item.remaining_cents then ' (parcial)' else '' end,
      'quantity', 1, 'unitPrice', v_part::numeric / 100, 'totalPrice', v_part::numeric / 100));
    v_order := v_item.order_id;
    v_remaining := v_remaining - v_part;
  end loop;
  if v_remaining <> 0 then raise exception 'A conta mudou. Tente novamente.'; end if;

  update public.orders o set payment_status = 'confirmed', payment_method = p_payment_method,
    completed_at = coalesce(completed_at, now()), updated_at = now()
  where o.table_session_id = p_table_session_id and o.status::text not in ('completed','cancelled')
    and o.payment_status <> 'confirmed'
    and not exists (select 1 from private.table_unpaid_items(p_table_session_id) u
      where u.order_id = o.id and u.remaining_cents > 0);

  insert into public.casual_dining_receipts (
    gateway_transaction_id, restaurant_id, customer_id, table_session_id,
    items, subtotal_cents, service_fee_percent, service_fee_cents, total_cents, tip_cents, payment_method
  ) values (
    v_tx, v_session.restaurant_id, auth.uid(), p_table_session_id, v_items,
    v_base, v_fee_pct, v_fee,
    v_base + v_fee, v_tip, p_payment_method
  ) returning id into v_receipt;

  v_released := not exists (select 1 from private.table_unpaid_items(p_table_session_id)
    where customer_id = auth.uid() and remaining_cents > 0);
  v_closed := not exists (select 1 from private.table_unpaid_items(p_table_session_id) where remaining_cents > 0);
  if v_closed then
    update public.table_sessions set status = 'ended', ended_at = now(), updated_at = now() where id = p_table_session_id;
    update public.tables set status = 'cleaning', occupied_since = null, updated_at = now() where id = v_session.table_id;
    update public.reservations set status = 'completed', updated_at = now()
    where table_id = v_session.table_id and status::text = 'seated';
  elsif v_released then
    perform public.customer_leave_table_session(p_table_session_id);
  end if;
  v_result := jsonb_build_object('receiptId', v_receipt, 'orderId', v_order,
    'restaurantId', v_session.restaurant_id, 'total', (v_base + v_fee)::numeric / 100,
    'tip', v_tip::numeric / 100, 'charged', (v_base + v_fee + v_tip)::numeric / 100,
    'cashback', 0, 'pointsAwarded', 0, 'simulated', true,
    'sessionReleased', v_released, 'tableClosed', v_closed);
  update public.gateway_transactions set metadata = metadata || jsonb_build_object('result', v_result)
    where id = v_tx;
  return v_result;
end $function$;

CREATE OR REPLACE FUNCTION public.customer_place_order(p_restaurant_id uuid, p_table_session_id uuid, p_items jsonb, p_client_request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_session public.table_sessions;
  v_existing public.orders;
  v_result jsonb;
  v_order_id uuid;
  v_order_type text;
  v_table_id uuid;
  v_items jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '28000'; end if;

  select * into v_existing from public.orders
  where customer_id = auth.uid() and client_request_id = p_client_request_id;
  if v_existing.id is not null then
    select jsonb_build_object(
      'id', o.id,
      'restaurant_id', o.restaurant_id,
      'table_id', o.table_id,
      'status', o.status,
      'subtotal', (o.subtotal_cents / 100.0)::numeric(14,2),
      'total_amount', (o.total_cents / 100.0)::numeric(14,2),
      'order_items', private.order_items_json(o.id)
    ) into v_result
    from public.orders o
    where o.id = v_existing.id;
    return v_result;
  end if;

  if not exists (
    select 1 from public.restaurants r
    where r.id = p_restaurant_id and r.is_active
      and exists (select 1 from public.restaurant_model_policies p where p.restaurant_id = r.id)
      and coalesce((r.service_config->'feature_overrides'->>'ordering')::boolean, true)
      and coalesce((r.settings->'customer_experience'->>'journeyOrder')::boolean, true)
  ) then raise exception 'Ordering is unavailable for this restaurant' using errcode = 'P0001'; end if;

  if p_table_session_id is not null then
    select s.* into v_session from public.table_sessions s
    join public.table_session_participants p on p.table_session_id = s.id
    join public.restaurants r on r.id = s.restaurant_id
    where s.id = p_table_session_id and s.restaurant_id = p_restaurant_id
      and p.user_id = auth.uid() and s.status = 'active'
      and exists (select 1 from public.restaurant_model_policies p
        where p.restaurant_id = r.id and p.service_model = s.service_model and p.table_check_in_enabled)
      and coalesce((r.service_config->'feature_overrides'->>'qrOrdering')::boolean, true)
      and coalesce((r.settings->'customer_experience'->>'qrOrdering')::boolean, true);
    if v_session.id is null then raise exception 'Active table session required' using errcode = 'P0001'; end if;
    v_order_type := 'dine_in';
    v_table_id := v_session.table_id;
  else
    if not exists (
      select 1 from public.restaurants r
      where r.id = p_restaurant_id and r.is_active
        and exists (select 1 from public.restaurant_model_policies p where p.restaurant_id = r.id and p.prepaid_required)
    ) then raise exception 'Active table session required' using errcode = 'P0001'; end if;
    v_order_type := 'pickup';
    v_table_id := null;
  end if;

  -- A diner is only meaningful inside the session it belongs to. Anything else
  -- (another table's roster, a stale id from a closed session) is dropped
  -- rather than rejected: the item is still ordered, just unattributed.
  select coalesce(jsonb_agg(
    case
      when item->>'diner_id' is null then item
      when v_session.id is not null and exists (
        select 1 from public.table_session_participants d
        where d.id = (item->>'diner_id')::uuid and d.table_session_id = v_session.id
      ) then item
      else item - 'diner_id'
    end
    order by ordinality
  ), '[]'::jsonb)
  into v_items
  from jsonb_array_elements(p_items) with ordinality as t(item, ordinality);

  v_result := public.place_order(p_restaurant_id, v_order_type, v_items, v_table_id, null, null, null);
  v_order_id := (v_result->>'id')::uuid;

  update public.orders
  set client_request_id = p_client_request_id,
      table_session_id = v_session.id,
      metadata = coalesce(metadata, '{}'::jsonb)
        || case when v_session.id is not null
             then jsonb_build_object('table_session_id', v_session.id)
             else '{}'::jsonb end
  where id = v_order_id;

  if v_session.id is not null then
    update public.table_sessions
    set total_orders = total_orders + 1, last_activity = now(), updated_at = now()
    where id = v_session.id;
  end if;

  return v_result;
end $function$;

CREATE OR REPLACE FUNCTION public.customer_start_payment_simulated(p_order_id uuid, p_payment_method text, p_idempotency_key uuid, p_tip_bps integer DEFAULT 0, p_tip_cents bigint DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v_order public.orders; v_tx public.gateway_transactions; v_result jsonb; v_key text;
  v_pix_min integer; v_async boolean; v_tip bigint; v_conv bigint;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_idempotency_key is null then raise exception 'Idempotency key required' using errcode = '22023'; end if;
  if p_payment_method not in ('pix','credit','credit_card','debit_card','apple','apple_pay','google','google_pay','tap','tap_to_pay','wallet') then
    raise exception 'Forma de pagamento inválida' using errcode = '22023';
  end if;
  v_key := 'order-payment:' || auth.uid() || ':' || p_idempotency_key;
  perform pg_advisory_xact_lock(hashtextextended(v_key,0));
  select * into v_tx from public.gateway_transactions where idempotency_key = v_key;
  if v_tx.id is not null then
    select * into v_order from public.orders where id = v_tx.order_id;
    return jsonb_build_object('transactionId',v_tx.id,'orderId',v_order.id,
      'paymentStatus',v_order.payment_status,'fulfillmentStatus',v_order.fulfillment_status,
      'paymentExpiresAt',v_order.payment_expires_at,
      'pixCode',case when v_tx.payment_method = 'pix' and v_order.payment_status = 'pending'
        then 'noowe-pix-' || v_tx.id::text end,
      'idempotentReplay',true);
  end if;
  select * into v_order from public.orders where id = p_order_id and customer_id = auth.uid() for update;
  if v_order.id is null then raise exception 'Pedido não encontrado' using errcode = 'P0002'; end if;
  if private.order_is_prepaid(v_order) then
    perform private.quick_service_sweep(v_order.restaurant_id);
    select * into v_order from public.orders where id = p_order_id for update;
  end if;
  if v_order.fulfillment_status in ('cancelled', 'not_picked_up') or v_order.payment_status = 'failed' then
    raise exception 'Este pedido foi cancelado e não aceita mais pagamento' using errcode = 'P0001';
  end if;
  if v_order.payment_status = 'confirmed' then
    return jsonb_build_object('orderId',v_order.id,'paymentStatus',v_order.payment_status,
      'fulfillmentStatus',v_order.fulfillment_status,'idempotentReplay',true);
  end if;
  if v_order.total_cents is null or v_order.total_cents < 0 then raise exception 'Total inválido' using errcode = '23514'; end if;

  perform private.coupon_order_auto(v_order);
  select * into v_order from public.orders where id = v_order.id;
  v_tip := private.order_tip_cents(v_order, p_tip_bps, p_tip_cents);
  v_conv := private.order_convenience_set(v_order);
  v_async := private.order_is_prepaid(v_order) and p_payment_method = 'pix';
  if v_async then
    -- Pix já gerado e ainda válido para este pedido: reaproveita.
    select * into v_tx from public.gateway_transactions
      where order_id = v_order.id and payment_method = 'pix' and status = 'pending' and amount_cents = v_order.total_cents + v_tip + v_conv
      order by created_at desc limit 1;
    if v_tx.id is not null then
      return jsonb_build_object('transactionId',v_tx.id,'orderId',v_order.id,'paymentStatus','pending',
        'fulfillmentStatus',v_order.fulfillment_status,'paymentExpiresAt',v_order.payment_expires_at,
        'pixCode','noowe-pix-' || v_tx.id::text,'simulated',true,'idempotentReplay',true);
    end if;
  end if;

  insert into public.gateway_transactions(
    restaurant_id,order_id,customer_id,provider,payment_method,amount_cents,tip_cents,convenience_cents,
    refunded_amount_cents,status,idempotency_key,metadata,created_at,updated_at
  ) values (
    v_order.restaurant_id,v_order.id,auth.uid(),'simulated',p_payment_method,
    v_order.total_cents + v_tip + v_conv,v_tip,v_conv,0,'pending',v_key,
    jsonb_build_object('service_model',v_order.service_model,'simulated',true),now(),now()
  ) returning * into v_tx;

  if v_async then
    select pix_expiry_min into v_pix_min from public.restaurant_model_policies
      where restaurant_id = v_order.restaurant_id and service_model = v_order.service_model;
    update public.orders set payment_expires_at = now() + make_interval(mins => v_pix_min), updated_at = now()
      where id = v_order.id returning * into v_order;
    return jsonb_build_object('transactionId',v_tx.id,'orderId',v_order.id,'paymentStatus','pending',
      'fulfillmentStatus',v_order.fulfillment_status,'paymentExpiresAt',v_order.payment_expires_at,
      'pixCode','noowe-pix-' || v_tx.id::text,'simulated',true,'idempotentReplay',false);
  end if;

  -- The simulated provider adapter is synchronous, but confirmation still
  -- enters through the same private, idempotent event boundary as a webhook.
  v_result := private.process_simulated_payment_event(v_tx.id,'simulated:' || v_tx.id,'confirmed');
  return v_result || jsonb_build_object('simulated',true);
end $function$;

CREATE OR REPLACE FUNCTION public.customer_transfer_wallet(p_recipient_username text, p_amount numeric, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_recipient public.profiles;
  v_source_id uuid;
  v_target_id uuid;
  v_source public.wallets;
  v_target public.wallets;
  v_transfer_id uuid := gen_random_uuid();
  v_amount bigint := round(p_amount * 100)::bigint;
  v_day_total bigint;
  v_month_total bigint;
  v_username text := private.normalize_username_input(p_recipient_username);
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_idempotency_key is null then raise exception 'Idempotency key required' using errcode = '22023'; end if;
  if p_amount is null or v_amount < 100 or v_amount > 500000 then
    raise exception 'Transfer amount must be between 1 and 5000' using errcode = '22023';
  end if;

  select * into v_recipient from public.profiles
  where username = v_username and is_active and deleted_at is null and deletion_requested_at is null
    and exists (select 1 from public.profile_roles pr
                where pr.user_id = profiles.id and pr.role_key = 'customer' and pr.is_active);
  if v_recipient.id is null or v_recipient.id = v_user_id then
    raise exception 'Usuário não encontrado' using errcode = 'P0002';
  end if;

  -- Canonical advisory-lock order prevents opposite transfers from deadlocking
  -- while either side's wallet is being lazily created.
  perform pg_advisory_xact_lock(hashtextextended(
    'wallet:' || least(v_user_id::text, v_recipient.id::text), 0
  ));
  perform pg_advisory_xact_lock(hashtextextended(
    'wallet:' || greatest(v_user_id::text, v_recipient.id::text), 0
  ));

  v_source_id := private.ensure_customer_wallet(v_user_id);
  v_target_id := private.ensure_customer_wallet(v_recipient.id);

  if exists (
    select 1 from public.wallet_transactions
    where wallet_id = v_source_id and idempotency_key = p_idempotency_key::text
  ) then
    return public.customer_get_wallet_snapshot();
  end if;

  perform 1 from public.wallets where id in (v_source_id, v_target_id) order by id for update;
  select * into v_source from public.wallets where id = v_source_id;
  select * into v_target from public.wallets where id = v_target_id;

  -- A concurrent duplicate may have completed while this request waited for
  -- the wallet locks. Return its result instead of surfacing a unique error.
  if exists (
    select 1 from public.wallet_transactions
    where wallet_id = v_source_id and idempotency_key = p_idempotency_key::text
  ) then
    return public.customer_get_wallet_snapshot();
  end if;

  select coalesce(sum(abs(amount_cents)), 0) into v_day_total
  from public.wallet_transactions
  where wallet_id = v_source_id and transaction_type = 'transfer_out'
    and created_at >= date_trunc('day', now());
  select coalesce(sum(abs(amount_cents)), 0) into v_month_total
  from public.wallet_transactions
  where wallet_id = v_source_id and transaction_type = 'transfer_out'
    and created_at >= date_trunc('month', now());

  if not v_source.is_active or v_source.balance_cents < v_amount then
    raise exception 'Insufficient wallet balance' using errcode = 'P0001';
  end if;
  if v_day_total + v_amount > v_source.daily_limit_cents or v_month_total + v_amount > v_source.monthly_limit_cents then
    raise exception 'Wallet transfer limit exceeded' using errcode = 'P0001';
  end if;
  if not v_target.is_active or v_target.balance_cents + v_amount > v_target.max_balance_cents then
    raise exception 'Recipient cannot receive this amount' using errcode = 'P0001';
  end if;

  update public.wallets set balance_cents = balance_cents - v_amount, updated_at = now() where id = v_source_id;
  insert into public.wallet_transactions(
    wallet_id, transaction_type, amount_cents, balance_before_cents, balance_after_cents,
    description, external_transaction_id, idempotency_key, metadata
  ) values (
    v_source_id, 'transfer_out', -v_amount, v_source.balance_cents, v_source.balance_cents - v_amount,
    'Transferência enviada', v_transfer_id, p_idempotency_key::text,
    jsonb_build_object('counterparty_id', v_recipient.id, 'counterparty_name', coalesce(v_recipient.full_name, 'Cliente Noowe'))
  );

  update public.wallets set balance_cents = balance_cents + v_amount, updated_at = now() where id = v_target_id;
  insert into public.wallet_transactions(
    wallet_id, transaction_type, amount_cents, balance_before_cents, balance_after_cents,
    description, external_transaction_id, idempotency_key, metadata
  ) values (
    v_target_id, 'transfer_in', v_amount, v_target.balance_cents, v_target.balance_cents + v_amount,
    'Transferência recebida', v_transfer_id, p_idempotency_key::text,
    jsonb_build_object('counterparty_id', v_user_id,
      'counterparty_name', coalesce((select full_name from public.profiles where id = v_user_id), 'Cliente Noowe'))
  );

  return public.customer_get_wallet_snapshot();
end;
$function$;

CREATE OR REPLACE FUNCTION public.export_user_data()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_user_id uuid := auth.uid();
  result jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select jsonb_build_object(
    'exported_at', now(),
    'profile', (
      select to_jsonb(p) - 'deletion_requested_at' - 'deletion_scheduled_for'
      from public.profiles p
      where p.id = v_user_id
    ),
    'orders', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', o.id,
          'restaurant_id', o.restaurant_id,
          'order_type', o.order_type,
          'status', o.status,
          'total_amount', (o.total_cents / 100.0)::numeric(14,2),
          'created_at', o.created_at,
          'items', private.order_items_json(o.id)
        )
        order by o.created_at desc
      ), '[]'::jsonb)
      from public.orders o
      where o.customer_id = v_user_id
    ),
    'reservations', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'restaurant_id', r.restaurant_id,
          'reservation_time', r.reservation_time,
          'party_size', r.party_size,
          'status', r.status
        )
        order by r.reservation_time desc
      ), '[]'::jsonb)
      from public.reservations r
      where r.customer_id = v_user_id
    ),
    'loyalty', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'restaurant_id', lp.restaurant_id,
          'points', lp.points,
          'tier', lp.tier,
          'total_visits', lp.total_visits,
          'total_spent', (lp.total_spent_cents / 100.0)::numeric(14,2)
        )
      ), '[]'::jsonb)
      from public.loyalty_programs lp
      where lp.user_id = v_user_id
    ),
    'consents', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'consent_type', c.consent_type,
          'version', c.version,
          'accepted_at', c.accepted_at,
          'revoked_at', c.revoked_at
        )
        order by c.accepted_at desc
      ), '[]'::jsonb)
      from public.user_consents c
      where c.user_id = v_user_id
    )
  )
  into result;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_loyalty(p_restaurant_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_user_id uuid := auth.uid();
  result jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select private.money_reais_compat(to_jsonb(lp), 'loyalty_programs')
  into result
  from public.loyalty_programs lp
  where lp.restaurant_id = p_restaurant_id
    and lp.user_id = v_user_id
    and lp.is_active = true
  limit 1;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_add_cash_movement(p_session_id uuid, p_type text, p_amount numeric, p_description text DEFAULT NULL::text, p_is_cash boolean DEFAULT true, p_order_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v public.cash_register_sessions; v_cents bigint := round(coalesce(p_amount, 0) * 100)::bigint; v_id uuid; v_reason text := nullif(btrim(coalesce(p_description, '')), '');
begin
  select * into v from public.cash_register_sessions where id = p_session_id and status = 'open';
  if v.id is null then raise exception 'Cash register session not found or already closed' using errcode = 'P0002'; end if;
  perform private.require_restaurant_role(v.restaurant_id, array['owner','manager','cashier']::public.user_roles_role_enum[]);
  if p_type not in ('sangria', 'reforco') then raise exception 'Invalid movement type: %', p_type using errcode = '22023'; end if;
  if v_cents <= 0 then raise exception 'Valor inválido' using errcode = '22023'; end if;
  if v_reason is null then raise exception 'Motivo obrigatório' using errcode = '22023'; end if;
  v_id := private.cash_record(v.restaurant_id, p_type, v_cents, v_reason, null, p_order_id);
  perform private.log_audit(v.restaurant_id, 'cash.' || p_type, 'cash_register_session', v.id, v_reason, null, jsonb_build_object('amountCents', v_cents, 'movementId', v_id));
  return (select private.money_reais_compat(to_jsonb(m), 'cash_register_movements') from public.cash_register_movements m where m.id = v_id);
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_check_in_reservation(p_reservation_id uuid, p_table_id uuid, p_guest_name text DEFAULT NULL::text, p_guest_count integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_reservation public.reservations%rowtype;
  v_table public.tables%rowtype;
  v_session public.table_sessions%rowtype;
  v_guest_name text;
  v_guest_count integer;
begin
  select * into v_reservation
  from public.reservations
  where id = p_reservation_id
  for update;
  if v_reservation.id is not null then perform private.assert_plan_allows(v_reservation.restaurant_id, 'reservations'); end if;

  if v_reservation.id is null then
    raise exception 'Reservation not found' using errcode = 'P0002';
  end if;

  -- ADR-018: o check-in da recepção acontece na mesa principal do grupo.
  select * into v_table from public.tables where id = p_table_id;
  if v_table.merged_into_id is not null then
    raise exception 'Mesa unida a outra: faça o check-in na mesa principal' using errcode = 'P0013';
  end if;
  perform private.lock_floor(v_table.restaurant_id, false);
  select * into v_table
  from public.tables
  where id = p_table_id
  for update;

  if v_table.id is null or v_table.restaurant_id <> v_reservation.restaurant_id then
    raise exception 'Table not found for this reservation' using errcode = 'P0002';
  end if;

  perform private.require_restaurant_role(
    v_reservation.restaurant_id,
    array['owner','manager','maitre']::public.user_roles_role_enum[]
  );

  if v_reservation.status::text <> 'confirmed' then
    raise exception 'Only confirmed reservations can check in' using errcode = '22023';
  end if;

  if v_table.status not in ('available', 'reserved') then
    raise exception 'Table is not available for check-in' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.table_sessions ts
    where ts.table_id = p_table_id and ts.status = 'active'
  ) then
    raise exception 'Table already has an active session' using errcode = '23505';
  end if;

  if v_reservation.customer_id is not null then
    perform private.assert_single_active_session(v_reservation.customer_id, p_table_id); -- ADR-021
  end if;

  v_guest_name := nullif(btrim(p_guest_name), '');
  if v_guest_name is null then
    select coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(p.email), ''), 'Cliente')
    into v_guest_name
    from public.profiles p
    where p.id = v_reservation.customer_id;
  end if;

  v_guest_count := coalesce(p_guest_count, v_reservation.party_size);
  if v_guest_count < 1 or v_guest_count > private.table_effective_seats(p_table_id) then
    raise exception 'Guest count exceeds table capacity' using errcode = '22023';
  end if;

  insert into public.table_sessions(
    table_id, restaurant_id, customer_id, reservation_id, guest_name, guest_count, guest_user_ids,
    status, started_at, last_activity, total_orders, total_spent_cents, created_at, updated_at
  )
  values(
    p_table_id, v_reservation.restaurant_id, v_reservation.customer_id, v_reservation.id,
    v_guest_name, v_guest_count, '[]'::jsonb,
    'active', now(), now(), 0, 0, now(), now()
  )
  returning * into v_session;

  -- ADR-021: o cliente da reserva passa a ser participante, para a comanda aparecer no app dele.
  if v_reservation.customer_id is not null then
    insert into public.table_session_participants(table_session_id, user_id, display_name, is_host)
    values (v_session.id, v_reservation.customer_id, coalesce(v_guest_name, 'Cliente'), true)
    on conflict (table_session_id, user_id) where user_id is not null do nothing;
  end if;

  update public.reservations
  set table_id = p_table_id, status = 'seated', updated_at = now()
  where id = p_reservation_id;

  update public.tables
  set status = 'occupied', occupied_since = now(), updated_at = now()
  where id = p_table_id;

  return jsonb_build_object(
    'reservation_id', p_reservation_id,
    'table_id', p_table_id,
    'session', private.money_reais_compat(to_jsonb(v_session), 'table_sessions')
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_close_cash_register(p_session_id uuid, p_actual_balance numeric, p_closing_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v public.cash_register_sessions; v_name text; v_counted bigint := round(p_actual_balance * 100)::bigint; v_diff bigint; s public.restaurant_cash_settings; v_over boolean;
begin
  select * into v from public.cash_register_sessions where id = p_session_id and status = 'open' for update;
  if v.id is null then raise exception 'Cash register session not found or already closed' using errcode = 'P0002'; end if;
  perform private.require_restaurant_role(v.restaurant_id, array['owner','manager']::public.user_roles_role_enum[]);
  if v_counted is null or v_counted < 0 then raise exception 'Valor contado inválido' using errcode = '22023'; end if;
  s := private.cash_settings(v.restaurant_id);
  v_diff := v_counted - v.expected_cents;
  v_over := abs(v_diff) > s.break_limit_cents;
  select full_name into v_name from public.profiles where id = auth.uid();
  update public.cash_register_sessions set status = 'closed',
      counted_cents = v_counted, difference_cents = v_diff, needs_owner_review = v_over, closed_at = now(),
      closed_by = coalesce(v_name, auth.uid()::text), closed_by_id = auth.uid(), closing_notes = p_closing_notes
    where id = p_session_id returning * into v;
  perform private.log_audit(v.restaurant_id, 'cash.closed', 'cash_register_session', v.id, coalesce(p_closing_notes, 'Fechamento de caixa'),
    jsonb_build_object('expectedCents', v.expected_cents), jsonb_build_object('countedCents', v_counted, 'differenceCents', v_diff));
  if v_over then
    perform private.emit_event_safe(v.restaurant_id, 'cash.break_over_limit', 'cash.break_over_limit:' || v.id, 'cash_register_session', v.id,
      jsonb_build_object('title', 'Quebra de caixa acima do limite', 'detail', 'Diferença de ' || private.format_brl((v_diff)::bigint) || ' no fechamento de ' || coalesce(v_name, 'alguém da equipe') || '.'));
  end if;
  if private.cash_closed_by_receiver(v.restaurant_id, v.opened_at) then
    perform private.log_audit(v.restaurant_id, 'cash.closed_by_receiver', 'cash_register_session', p_session_id,
      'Caixa fechado por quem recebeu dinheiro neste período', null, jsonb_build_object('differenceCents', v_diff));
    -- O Dono que fecha o próprio caixa não precisa ser avisado disso.
    if not private.has_restaurant_role(v.restaurant_id, array['owner']::public.user_roles_role_enum[]) then
      perform private.emit_event_safe(v.restaurant_id, 'cash.closed_by_receiver', 'cash.closed_by_receiver:' || p_session_id,
        'cash_register_session', p_session_id,
        jsonb_build_object('title', 'Caixa fechado por quem recebeu dinheiro',
          'detail', coalesce(v_name, 'Alguém da equipe') || ' lançou dinheiro e fechou este caixa'));
    end if;
  end if;
  return private.money_reais_compat(to_jsonb(v), 'cash_register_sessions');
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_close_table_session(p_session_id uuid, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_session public.table_sessions;
  v_updated public.table_sessions;
  v_user uuid;
  v_number text;
begin
  select * into v_session from public.table_sessions where id = p_session_id for update;
  if v_session.id is null then
    raise exception 'Table session not found' using errcode = 'P0002';
  end if;

  perform private.require_restaurant_role(
    v_session.restaurant_id,
    array['owner','manager','waiter','maitre']::public.user_roles_role_enum[]
  );

  if nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'Motivo obrigatório' using errcode = '22023';
  end if;
  if v_session.status <> 'active' then
    raise exception 'Sessão já encerrada' using errcode = '22023';
  end if;

  perform set_config('noowe.manual_close', '1', true);
  update public.table_sessions
  set status = 'ended', ended_at = now(), updated_at = now()
  where id = p_session_id
  returning * into v_updated;

  update public.tables
  set status = 'cleaning', occupied_since = null, updated_at = now()
  where id = v_session.table_id;
  update public.reservations set status = 'completed', updated_at = now()
  where table_id = v_session.table_id and status::text = 'seated';

  select table_number into v_number from public.tables where id = v_session.table_id;
  perform private.log_audit(v_session.restaurant_id, 'table_session.closed_manual', 'table_session',
    v_session.id, p_reason, jsonb_build_object('status', v_session.status),
    jsonb_build_object('status', 'ended', 'table_number', v_number));

  for v_user in
    select p.user_id from public.table_session_participants p
    where p.table_session_id = p_session_id and p.user_id is not null
  loop
    perform private.create_notification(v_user, 'Comanda encerrada',
      'O restaurante encerrou a comanda da ' || private.table_name(coalesce(v_number, '')) || '.',
      'table_session_closed', p_session_id, 'table_session',
      jsonb_build_object('kind', 'table_session_closed', 'table_session_id', p_session_id,
        'restaurant_id', v_session.restaurant_id));
  end loop;

  return private.money_reais_compat(to_jsonb(v_updated), 'table_sessions');
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_create_bill(p_restaurant_id uuid, p_supplier_name text, p_amount numeric, p_due_date timestamp with time zone, p_category text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_bill record;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner','manager']::public.user_roles_role_enum[]
  );

  insert into public.bills(
    restaurant_id, description, supplier, category, amount_cents, due_date, status, is_recurring, created_at, updated_at
  )
  values (
    p_restaurant_id, p_supplier_name, p_supplier_name, coalesce(p_category, 'Fornecedores'),
    round(p_amount * 100)::bigint, p_due_date, 'pending', false, now(), now()
  )
  returning * into v_bill;

  return private.money_reais_compat(to_jsonb(v_bill), 'bills');
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_create_menu_item(p_restaurant_id uuid, p_category_id uuid, p_name text, p_description text DEFAULT NULL::text, p_price numeric DEFAULT 0, p_original_price numeric DEFAULT NULL::numeric, p_image_url text DEFAULT NULL::text, p_is_available boolean DEFAULT true, p_is_featured boolean DEFAULT false, p_allergens text[] DEFAULT NULL::text[], p_dietary_info text[] DEFAULT NULL::text[], p_preparation_time integer DEFAULT NULL::integer, p_course text DEFAULT NULL::text, p_station_id uuid DEFAULT NULL::uuid, p_sort_order integer DEFAULT 0, p_calories integer DEFAULT NULL::integer, p_metadata jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_item record;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner','manager']::public.user_roles_role_enum[]
  );

  -- verify category belongs to restaurant
  if not exists (
    select 1 from public.menu_categories
    where id = p_category_id and restaurant_id = p_restaurant_id
  ) then
    raise exception 'Category not found for this restaurant' using errcode = 'P0002';
  end if;

  insert into public.menu_items(
    restaurant_id, category_id, name, description, price_cents, original_price_cents,
    image_url, is_available, is_featured, allergens, dietary_info,
    preparation_time, course, station_id, sort_order, calories, metadata,
    created_at, updated_at
  )
  values(
    p_restaurant_id, p_category_id, p_name, p_description, round(p_price * 100)::bigint, round(p_original_price * 100)::bigint,
    p_image_url, p_is_available, p_is_featured, to_jsonb(p_allergens), to_jsonb(p_dietary_info),
    p_preparation_time, coalesce(p_course, 'main'), p_station_id, p_sort_order, p_calories,
    coalesce(p_metadata, '{}'::jsonb), now(), now()
  )
  returning * into v_item;

  perform private.assert_menu_item_station(v_item.id);
  return private.money_reais_compat(to_jsonb(v_item), 'menu_items');
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_approvals(p_restaurant_id uuid, p_status text DEFAULT 'pending'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  result jsonb;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner','manager']::public.user_roles_role_enum[]
  );

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', a.id,
      'restaurant_id', a.restaurant_id,
      'type', a.type,
      'item_name', a.item_name,
      'table_id', a.table_id,
      'table_number', t.table_number,
      'requester_id', a.requester_id,
      'requester_name', coalesce(requester.full_name, requester.email, 'Equipe'),
      'resolver_id', a.resolver_id,
      'resolver_name', coalesce(resolver.full_name, resolver.email),
      'reason', a.reason,
      'resolution_note', a.resolution_note,
      'amount', (a.amount_cents / 100.0)::numeric(14,2),
      'status', a.status,
      'order_id', a.order_id,
      'created_at', a.created_at,
      'updated_at', a.updated_at,
      'resolved_at', a.resolved_at
    ) order by a.created_at asc
  ), '[]'::jsonb)
  into result
  from public.approvals a
  left join public.tables t on t.id = a.table_id and t.restaurant_id = a.restaurant_id
  left join public.profiles requester on requester.id = a.requester_id
  left join public.profiles resolver on resolver.id = a.resolver_id
  where a.restaurant_id = p_restaurant_id
    and (p_status is null or a.status = p_status);

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_bills(p_restaurant_id uuid, p_status text DEFAULT NULL::text, p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  result jsonb;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner','manager','waiter']::public.user_roles_role_enum[]
  );

  select coalesce(jsonb_agg(private.money_reais_compat(to_jsonb(b), 'bills') order by b.created_at desc), '[]'::jsonb)
  into result
  from public.bills b
  where b.restaurant_id = p_restaurant_id
    and (p_status is null or b.status = p_status)
  limit greatest(1, least(coalesce(p_limit, 50), 200));

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_cash_register_history(p_restaurant_id uuid, p_limit integer DEFAULT 20)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  result jsonb;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner','manager']::public.user_roles_role_enum[]
  );

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', s.id,
      'opening_balance', (s.opening_cents / 100.0)::numeric(14,2),
      'expected_balance', (s.expected_cents / 100.0)::numeric(14,2),
      'actual_balance', (s.counted_cents / 100.0)::numeric(14,2),
      'difference', (s.difference_cents / 100.0)::numeric(14,2),
      'status', s.status,
      'opened_at', s.opened_at,
      'closed_at', s.closed_at,
      'opened_by', s.opened_by,
      'closed_by', s.closed_by,
      'closing_notes', s.closing_notes
    ) order by s.opened_at desc
  ), '[]'::jsonb)
  into result
  from public.cash_register_sessions s
  where s.restaurant_id = p_restaurant_id
    and s.status = 'closed'
  limit greatest(1, least(coalesce(p_limit, 20), 100));

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_customer_crm(p_restaurant_id uuid, p_segment text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  result jsonb;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner','manager']::public.user_roles_role_enum[]
  );

  if p_segment is not null
     and p_segment not in ('new', 'regular', 'vip', 'dormant') then
    raise exception 'Invalid customer segment: %', p_segment
      using errcode = '22023';
  end if;

  with customer_rows as (
    select
      cp.id,
      cp.user_id,
      cp.restaurant_id,
      cp.total_visits,
      (cp.total_spent_cents / 100.0)::numeric(14,2) as total_spent,
      (cp.avg_ticket_cents / 100.0)::numeric(14,2) as avg_ticket,
      cp.last_visit_at,
      case
        when nullif(btrim(cp.favorite_items), '') is null then '[]'::jsonb
        else to_jsonb(
          regexp_split_to_array(
            cp.favorite_items,
            '[[:space:]]*[|][[:space:]]*'
          )
        )
      end as favorite_items,
      case
        when nullif(btrim(cp.dietary_preferences), '') is null then '[]'::jsonb
        else to_jsonb(
          regexp_split_to_array(
            cp.dietary_preferences,
            '[[:space:]]*[|][[:space:]]*'
          )
        )
      end as dietary_preferences,
      cp.segment,
      cp.birthday,
      cp.notes,
      cp.created_at,
      jsonb_build_object(
        'id', p.id,
        'full_name', p.full_name,
        'email', p.email,
        'phone', p.phone,
        'avatar_url', p.avatar_url
      ) as "user"
    from public.customer_profiles cp
    join public.profiles p on p.id = cp.user_id
    where cp.restaurant_id = p_restaurant_id
  ),
  all_customers as (
    select jsonb_build_object(
      'id', id,
      'user_id', user_id,
      'restaurant_id', restaurant_id,
      'total_visits', total_visits,
      'total_spent', total_spent,
      'avg_ticket', avg_ticket,
      'last_visit_at', last_visit_at,
      'favorite_items', favorite_items,
      'dietary_preferences', dietary_preferences,
      'segment', segment,
      'birthday', birthday,
      'notes', notes,
      'user', "user"
    ) as profile,
    segment,
    total_spent,
    created_at
    from customer_rows
  )
  select jsonb_build_object(
    'overview', jsonb_build_object(
      'segments', jsonb_build_object(
        'new', (select count(*) from all_customers where segment = 'new'),
        'regular', (select count(*) from all_customers where segment = 'regular'),
        'vip', (select count(*) from all_customers where segment = 'vip'),
        'dormant', (select count(*) from all_customers where segment = 'dormant')
      ),
      'total_customers', (select count(*) from all_customers),
      'top_customers', coalesce(
        (
          select jsonb_agg(profile order by total_spent desc)
          from (
            select profile, total_spent
            from all_customers
            order by total_spent desc
            limit 5
          ) top_five
        ),
        '[]'::jsonb
      )
    ),
    'customers', coalesce(
      (
        select jsonb_agg(profile order by total_spent desc, created_at desc)
        from all_customers
        where p_segment is null or segment = p_segment
      ),
      '[]'::jsonb
    )
  )
  into result;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_customers(p_restaurant_id uuid, p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  result jsonb;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner','manager']::public.user_roles_role_enum[]
  );

  with paid as (
    select o.customer_id as user_id,
           count(*) as visits,
           sum(coalesce(o.total_cents, round(coalesce((o.total_cents / 100.0)::numeric(14,2), 0) * 100)::bigint)) as spent_cents,
           min(o.created_at) as first_at,
           max(o.created_at) as last_at
    from public.orders o
    where o.restaurant_id = p_restaurant_id
      and o.customer_id is not null
      and private.counts_as_revenue(o.status::text, o.payment_status::text)
    group by o.customer_id
  ), booked as (
    select r.customer_id as user_id,
           count(*) filter (where r.status::text in ('seated', 'completed')) as visits,
           min(r.reservation_time) as first_at,
           max(r.reservation_time) filter (where r.status::text in ('seated', 'completed')) as last_at
    from public.reservations r
    where r.restaurant_id = p_restaurant_id
      and r.customer_id is not null
      and r.status::text in ('seated', 'completed', 'confirmed')
    group by r.customer_id
  ), people as (
    select user_id from paid
    union select user_id from booked
    union select g_paid_share.customer_id from public.gateway_transactions g_paid_share
      where g_paid_share.restaurant_id = p_restaurant_id and g_paid_share.status = 'completed' and g_paid_share.customer_id is not null
    union select tsp.user_id from public.table_session_participants tsp join public.table_sessions ts on ts.id = tsp.table_session_id
      where ts.restaurant_id = p_restaurant_id and tsp.user_id is not null
    union select lp.user_id from public.loyalty_programs lp
      where lp.restaurant_id = p_restaurant_id and lp.is_active = true
  ), merged as (
    select pe.user_id,
           coalesce(pd.visits, 0) + coalesce(bk.visits, 0) as total_visits,
           coalesce(pd.spent_cents, 0) as spent_cents,
           least(pd.first_at, bk.first_at, lp.created_at) as first_seen,
           greatest(pd.last_at, bk.last_at, lp.last_visit) as last_visit,
           coalesce(lp.tier::text, 'bronze') as tier
    from people pe
    left join paid pd on pd.user_id = pe.user_id
    left join booked bk on bk.user_id = pe.user_id
    left join public.loyalty_programs lp
      on lp.user_id = pe.user_id and lp.restaurant_id = p_restaurant_id and lp.is_active = true
  )
  select jsonb_build_object(
    'summary', jsonb_build_object(
      'total_customers', (select count(*) from merged),
      'new_last_30_days', (select count(*) from merged where first_seen >= now() - interval '30 days'),
      'recurrence_rate', (
        select case when count(*) = 0 then 0
          else round(100.0 * count(*) filter (where total_visits > 1) / count(*), 0) end
        from merged
      )
    ),
    'customers', (
      select coalesce(jsonb_agg(row order by spent desc), '[]'::jsonb)
      from (
        select m.spent_cents as spent,
               jsonb_build_object(
                 'user_id', m.user_id,
                 'full_name', p.full_name,
                 'avatar_url', p.avatar_url,
                 'tier', m.tier,
                 'total_visits', m.total_visits,
                 'total_spent', m.spent_cents::numeric / 100,
                 'last_visit', m.last_visit,
                 'avg_rating', (select round(avg(rv.rating), 1) from public.reviews rv
                   where rv.user_id = m.user_id and rv.restaurant_id = p_restaurant_id and rv.deleted_at is null),
                 'last_review', (select jsonb_build_object('rating', rv.rating, 'comment', rv.comment, 'at', rv.created_at)
                   from public.reviews rv where rv.user_id = m.user_id and rv.restaurant_id = p_restaurant_id and rv.deleted_at is null
                   order by rv.created_at desc limit 1)
               ) as row
        from merged m
        join public.profiles p on p.id = m.user_id
        order by m.spent_cents desc
        limit greatest(1, least(coalesce(p_limit, 50), 200))
      ) top
    )
  )
  into result;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_financial_dashboard(p_restaurant_id uuid, p_from timestamp with time zone DEFAULT NULL::timestamp with time zone, p_to timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_from timestamptz := coalesce(p_from, private.restaurant_day_start());
  v_to   timestamptz := coalesce(p_to, (private.restaurant_day_start() + interval '1 day'));
  v_prev_from timestamptz := v_from - (v_to - v_from);
  result jsonb;
begin
  perform private.require_restaurant_role(p_restaurant_id, array['owner','manager']::public.user_roles_role_enum[]);
  select jsonb_build_object(
    'period', jsonb_build_object('from', v_from, 'to', v_to),
    'gross_revenue', private.revenue_cents(p_restaurant_id, v_from, v_to)::numeric / 100,
    'coupon_discounts', private.coupon_discounts_cents(p_restaurant_id, v_from, v_to) / 100.0,
    'orders_count', count(*),
    'average_ticket', coalesce(avg((o.total_cents / 100.0)::numeric(14,2)) filter (where (o.total_cents / 100.0)::numeric(14,2) > 0), 0),
    'previous_gross_revenue', private.revenue_cents(p_restaurant_id, v_prev_from, v_from)::numeric / 100,
    -- Cost of goods sold requires a per-item cost, which menu_items does not track yet.
    'cost_of_goods_available', false,
    'revenue_composition', (
      select coalesce(jsonb_agg(jsonb_build_object('category', category_name, 'amount', total) order by total desc), '[]'::jsonb)
      from (
        select coalesce(mc.name, 'Outros') as category_name, sum((oi.total_price_cents / 100.0)::numeric(14,2)) as total
        from public.order_items oi
        join public.orders o2 on o2.id = oi.order_id
        left join public.menu_items mi on mi.id = oi.menu_item_id
        left join public.menu_categories mc on mc.id = mi.category_id
        where o2.restaurant_id = p_restaurant_id and o2.created_at >= v_from and o2.created_at < v_to
          and private.counts_as_revenue(o2.status::text, o2.payment_status::text)
        group by mc.name
      ) c
    )
  )
  into result
  from public.orders o
  where o.restaurant_id = p_restaurant_id and o.created_at >= v_from and o.created_at < v_to
    and private.counts_as_revenue(o.status::text, o.payment_status::text);
  return result;
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_financial_summary(p_restaurant_id uuid, p_from timestamp with time zone DEFAULT NULL::timestamp with time zone, p_to timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_from timestamptz := coalesce(p_from, private.restaurant_day_start());
  v_to   timestamptz := coalesce(p_to, (private.restaurant_day_start() + interval '1 day'));
  result jsonb;
begin
  perform private.require_restaurant_role(p_restaurant_id, array['owner','manager']::public.user_roles_role_enum[]);
  select jsonb_build_object(
    'period', jsonb_build_object('from', v_from, 'to', v_to),
    'total_revenue',       private.revenue_cents(p_restaurant_id, v_from, v_to)::numeric / 100,
    'total_orders',        count(*),
    'average_order_value', coalesce(avg((o.total_cents / 100.0)::numeric(14,2)) filter (where (o.total_cents / 100.0)::numeric(14,2) > 0), 0),
    'total_tips',          coalesce(sum((o.tip_cents / 100.0)::numeric(14,2)), 0),
    'total_discounts',     coalesce(sum((o.discount_cents / 100.0)::numeric(14,2)), 0) + private.coupon_discounts_cents(p_restaurant_id, v_from, v_to) / 100.0,
    'total_tax',           coalesce(sum((o.tax_cents / 100.0)::numeric(14,2)), 0),
    'payment_methods', jsonb_build_object(
      'credit_card', coalesce(sum((o.total_cents / 100.0)::numeric(14,2)) filter (where o.payment_method = 'credit_card'), 0),
      'debit_card',  coalesce(sum((o.total_cents / 100.0)::numeric(14,2)) filter (where o.payment_method = 'debit_card'), 0),
      'cash',        coalesce(sum((o.total_cents / 100.0)::numeric(14,2)) filter (where o.payment_method = 'cash'), 0),
      'pix',         coalesce(sum((o.total_cents / 100.0)::numeric(14,2)) filter (where o.payment_method = 'pix'), 0),
      'wallet',      coalesce(sum((o.total_cents / 100.0)::numeric(14,2)) filter (where o.payment_method = 'wallet'), 0),
      'other',       coalesce(sum((o.total_cents / 100.0)::numeric(14,2)) filter (where o.payment_method not in ('credit_card','debit_card','cash','pix','wallet') or o.payment_method is null), 0)
    ),
    'revenue_by_type', jsonb_build_object(
      'dine_in',  coalesce(sum((o.total_cents / 100.0)::numeric(14,2)) filter (where o.order_type = 'dine_in'), 0),
      'pickup',   coalesce(sum((o.total_cents / 100.0)::numeric(14,2)) filter (where o.order_type = 'pickup'), 0),
      'delivery', coalesce(sum((o.total_cents / 100.0)::numeric(14,2)) filter (where o.order_type = 'delivery'), 0)
    ),
    'top_selling_items', (
      select coalesce(jsonb_agg(jsonb_build_object('name', item_name, 'quantity', total_qty, 'revenue', total_rev) order by total_qty desc), '[]'::jsonb)
      from (
        select coalesce(mi.name, 'Item') as item_name, sum(oi.quantity) as total_qty, sum((oi.total_price_cents / 100.0)::numeric(14,2)) as total_rev
        from public.order_items oi
        join public.orders o2 on o2.id = oi.order_id
        left join public.menu_items mi on mi.id = oi.menu_item_id
        where o2.restaurant_id = p_restaurant_id and o2.created_at >= v_from and o2.created_at < v_to
          and private.counts_as_revenue(o2.status::text, o2.payment_status::text)
        group by mi.name order by total_qty desc limit 10
      ) t
    )
  )
  into result
  from public.orders o
  where o.restaurant_id = p_restaurant_id and o.created_at >= v_from and o.created_at < v_to
    and private.counts_as_revenue(o.status::text, o.payment_status::text);
  return result;
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_menu(p_restaurant_id uuid, p_include_unavailable boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  result jsonb;
begin
  perform private.require_restaurant_role(p_restaurant_id);

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', mc.id,
      'name', mc.name,
      'description', mc.description,
      'sort_order', mc.sort_order,
      'is_active', mc.is_active,
      'image_url', mc.image_url,
      'items', (
        select coalesce(jsonb_agg(
          jsonb_build_object(
            'id', mi.id,
            'name', mi.name,
            'description', mi.description,
            'price', (mi.price_cents / 100.0)::numeric(14,2),
            'original_price', (mi.original_price_cents / 100.0)::numeric(14,2),
            'image_url', mi.image_url,
            'is_available', mi.is_available,
            'is_featured', mi.is_featured,
            'allergens', mi.allergens,
            'dietary_info', mi.dietary_info,
            'preparation_time', mi.preparation_time,
            'course', mi.course,
            'station_id', mi.station_id,
            'sort_order', mi.sort_order,
            'calories', mi.calories,
            'metadata', mi.metadata,
            'created_at', mi.created_at,
            'updated_at', mi.updated_at
          ) order by mi.sort_order asc, mi.name asc
        ), '[]'::jsonb)
        from public.menu_items mi
        where mi.category_id = mc.id
          and (p_include_unavailable or mi.is_available = true)
      )
    ) order by mc.sort_order asc, mc.name asc
  ), '[]'::jsonb)
  into result
  from public.menu_categories mc
  where mc.restaurant_id = p_restaurant_id
    and (p_include_unavailable or mc.is_active = true);

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_my_tables(p_restaurant_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_user_id uuid := auth.uid();
  result jsonb;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner','manager','waiter','maitre']::public.user_roles_role_enum[]
  );

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', t.id,
      'table_number', t.table_number,
      'seats', t.seats,
      'section', t.section,
      'status', t.status,
      'occupied_since', t.occupied_since,
      'notes', t.notes,
      'active_session', (
        select jsonb_build_object(
          'id', ts.id,
          'guest_name', ts.guest_name,
          'guest_count', ts.guest_count,
          'total_spent', (ts.total_spent_cents / 100.0)::numeric(14,2),
          'started_at', ts.started_at
        )
        from public.table_sessions ts
        where ts.table_id = t.id and ts.status = 'active'
        limit 1
      ),
      'pending_orders', (
        select count(*)
        from public.orders o
        where o.table_id = t.id
          and o.status::text in ('pending','confirmed','preparing','ready')
      )
    ) order by t.section nulls last, t.table_number
  ), '[]'::jsonb)
  into result
  from public.tables t
  where t.restaurant_id = p_restaurant_id
    and (
      t.assigned_waiter_id = v_user_id
      or private.has_restaurant_role(p_restaurant_id, array['owner','manager','maitre']::public.user_roles_role_enum[])
    );

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_orders(p_restaurant_id uuid, p_statuses text[] DEFAULT NULL::text[], p_date date DEFAULT NULL::date, p_table_id uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 100)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  result jsonb;
begin
  perform private.require_restaurant_role(p_restaurant_id);

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'restaurant_id', o.restaurant_id,
        'customer_id', o.customer_id,
        'user_id', o.customer_id,
        'order_type', o.order_type,
        'table_id', o.table_id,
        'table_number', t.table_number,
        'status', o.status,
        'estimated_time', o.estimated_time,
        'estimated_ready_at', o.estimated_ready_at,
        'actual_ready_at', o.actual_ready_at,
        'completed_at', o.completed_at,
        'subtotal', (o.subtotal_cents / 100.0)::numeric(14,2),
        'tax_amount', (o.tax_cents / 100.0)::numeric(14,2),
        'tip_amount', (o.tip_cents / 100.0)::numeric(14,2),
        'discount_amount', (o.discount_cents / 100.0)::numeric(14,2),
        'total_amount', (o.total_cents / 100.0)::numeric(14,2),
        'party_size', o.party_size,
        'special_instructions', o.special_instructions,
        'cancellation_reason', o.cancellation_reason,
        'metadata', o.metadata,
        'created_at', o.created_at,
        'updated_at', o.updated_at,
        'customer', jsonb_build_object(
          'id', p.id,
          'full_name', p.full_name,
          'email', p.email,
          'phone', p.phone,
          'avatar_url', p.avatar_url
        ),
        'order_items', private.order_items_json(o.id)
      )
      order by o.created_at desc
    ),
    '[]'::jsonb
  )
  into result
  from (
    select *
    from public.orders o
    where o.restaurant_id = p_restaurant_id
      and (p_statuses is null or cardinality(p_statuses) = 0 or o.status::text = any(p_statuses))
      and (p_table_id is null or o.table_id = p_table_id)
      and (
        p_date is null
        or (o.created_at >= p_date::timestamptz and o.created_at < (p_date + 1)::timestamptz)
      )
    order by o.created_at desc
    limit greatest(1, least(coalesce(p_limit, 100), 250))
  ) o
  left join public.profiles p on p.id = o.customer_id
  left join public.tables t on t.id = o.table_id;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_promotions(p_restaurant_id uuid, p_status text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  result jsonb;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner', 'manager']::public.user_roles_role_enum[]
  );

  select coalesce(jsonb_agg(private.money_reais_compat(to_jsonb(p), 'promotions') order by p.valid_from desc), '[]'::jsonb)
  into result
  from public.promotions p
  where p.restaurant_id = p_restaurant_id
    and (p_status is null or p.status = p_status);

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_reports(p_restaurant_id uuid, p_from timestamp with time zone DEFAULT NULL::timestamp with time zone, p_to timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_from timestamptz := coalesce(p_from, private.restaurant_month_start());
  v_to   timestamptz := coalesce(p_to, (private.restaurant_day_start() + interval '1 day'));
  result jsonb;
begin
  perform private.require_restaurant_role(p_restaurant_id, array['owner', 'manager']::public.user_roles_role_enum[]);
  select jsonb_build_object(
    'period', jsonb_build_object('from', v_from, 'to', v_to),
    'orders', jsonb_build_object(
      'total', count(*),
      'completed', count(*) filter (where private.counts_as_revenue(status::text, payment_status::text)),
      'cancelled', count(*) filter (where status::text = 'cancelled'),
      'completion_rate', round(100.0 * count(*) filter (where private.counts_as_revenue(status::text, payment_status::text)) / nullif(count(*), 0), 1)
    ),
    'revenue', jsonb_build_object(
      'total', private.revenue_cents(p_restaurant_id, v_from, v_to)::numeric / 100,
      'average', coalesce(round(avg(total_cents) filter (where private.counts_as_revenue(status::text, payment_status::text)) / 100.0, 2), 0),
      'tips', coalesce(sum(tip_cents) filter (where private.counts_as_revenue(status::text, payment_status::text)) / 100.0, 0)
    ),
    'customers', jsonb_build_object(
      'unique_served', count(distinct customer_id) filter (where private.counts_as_revenue(status::text, payment_status::text))
    ),
    'service_time', jsonb_build_object(
      'average_minutes', round(extract(epoch from avg(completed_at - created_at)
        filter (where private.counts_as_revenue(status::text, payment_status::text) and completed_at is not null)) / 60.0, 1)
    ),
    'by_day', (
      select coalesce(jsonb_agg(jsonb_build_object('date', day, 'orders', cnt, 'revenue', rev) order by day), '[]'::jsonb)
      from (
        select date_trunc('day', o2.created_at at time zone 'America/Sao_Paulo')::date as day, count(*) as cnt, coalesce(sum((o2.total_cents / 100.0)::numeric(14,2)), 0) as rev
        from public.orders o2
        where o2.restaurant_id = p_restaurant_id and o2.created_at >= v_from and o2.created_at < v_to
          and private.counts_as_revenue(o2.status::text, o2.payment_status::text)
        group by 1
      ) d
    ),
    'by_order_type', jsonb_build_object(
      'dine_in',  coalesce(sum(total_cents) filter (where order_type = 'dine_in'  and private.counts_as_revenue(status::text, payment_status::text)) / 100.0, 0),
      'pickup',   coalesce(sum(total_cents) filter (where order_type = 'pickup'   and private.counts_as_revenue(status::text, payment_status::text)) / 100.0, 0),
      'delivery', coalesce(sum(total_cents) filter (where order_type = 'delivery' and private.counts_as_revenue(status::text, payment_status::text)) / 100.0, 0)
    )
  )
  into result
  from public.orders
  where restaurant_id = p_restaurant_id and created_at >= v_from and created_at < v_to;
  return result;
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_service_configs(p_restaurant_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  result jsonb;
begin
  perform private.require_restaurant_role(p_restaurant_id);

  select coalesce(jsonb_agg(private.money_reais_compat(to_jsonb(c), 'restaurant_service_configs') order by c.service_type), '[]'::jsonb)
  into result
  from public.restaurant_service_configs c
  where c.restaurant_id = p_restaurant_id;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_staff(p_restaurant_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  result jsonb;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner','manager']::public.user_roles_role_enum[]
  );

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'role_id', ur.id,
      'id', ur.id,
      'user_id', p.id,
      'full_name', p.full_name,
      'email', p.email,
      'phone', p.phone,
      'avatar_url', p.avatar_url,
      'role', ur.role,
      'is_primary', ur.is_primary,
      'is_receptionist', ur.role = 'maitre' and exists (select 1 from public.role_permission_overrides o
        where o.restaurant_id = ur.restaurant_id and o.user_id = ur.user_id and o.role = 'maitre' and not o.allowed),
      'is_active', ur.is_active,
      'shift', case when current_shift.id is null then null else jsonb_build_object(
        'id', current_shift.id,
        'start_time', current_shift.start_time,
        'end_time', current_shift.end_time,
        'status', current_shift.status
      ) end,
      'sales_value', coalesce(performance.sales_value, 0),
      'tips_value', coalesce(performance.tips_value, 0),
      'operational_status', case
        when not ur.is_active then 'inactive'
        when current_shift.status = 'in_progress' then 'on_shift'
        when current_shift.id is not null then 'scheduled'
        else 'active'
      end,
      'created_at', ur.created_at,
      'updated_at', ur.updated_at
    ) order by ur.is_active desc, ur.role, p.full_name
  ), '[]'::jsonb)
  into result
  from public.user_roles ur
  join public.profiles p on p.id = ur.user_id
  left join lateral (
    select s.id, s.start_time, s.end_time, s.status
    from public.shifts s
    where s.restaurant_id = p_restaurant_id
      and s.staff_id = ur.user_id
      and s.date >= (private.restaurant_day_start() at time zone private.restaurant_time_zone())::date
      and s.date < (private.restaurant_day_start() at time zone private.restaurant_time_zone())::date + 1
      and s.status not in ('cancelled', 'no_show')
    order by case when s.status = 'in_progress' then 0 else 1 end, s.start_time
    limit 1
  ) current_shift on true
  left join lateral (
    select
      (select coalesce(sum((o.total_cents / 100.0)::numeric(14,2)), 0)
       from public.orders o
       where o.restaurant_id = p_restaurant_id
         and o.waiter_id = ur.user_id
         and o.created_at >= date_trunc('day', now())
         and o.created_at < date_trunc('day', now()) + interval '1 day'
         and private.counts_as_revenue(o.status::text, o.payment_status::text)) as sales_value,
      (select coalesce(sum((tp.amount_cents / 100.0)::numeric(14,2)), 0)
       from public.tips tp
       where tp.restaurant_id = p_restaurant_id
         and tp.staff_id = ur.user_id
         and tp.created_at >= date_trunc('day', now())
         and tp.created_at < date_trunc('day', now()) + interval '1 day'
         and tp.status not in ('cancelled', 'refunded')) as tips_value
  ) performance on true
  where ur.restaurant_id = p_restaurant_id;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_table_bill(p_table_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_restaurant_id uuid;
  v_session public.table_sessions;
  v_diners jsonb;
  v_items jsonb;
  v_subtotal numeric(10,2);
  v_full boolean;
  v_with_me boolean;
begin
  select restaurant_id into v_restaurant_id from public.tables where id = p_table_id;
  if v_restaurant_id is null then raise exception 'Mesa não encontrada' using errcode = 'P0001'; end if;
  perform private.require_restaurant_role(
    v_restaurant_id,
    array['owner','manager','maitre','waiter']::public.user_roles_role_enum[]
  );

  -- Aditivo G: Garçom só abre a comanda das mesas dele. Maître vê o consumo da mesa que cobra, sem o total pago (pendências 76 e 85).
  v_with_me := private.has_restaurant_role(v_restaurant_id, array['waiter']::public.user_roles_role_enum[])
    and private.table_is_with_user(p_table_id, auth.uid());
  v_full := private.has_restaurant_role(v_restaurant_id, array['owner','manager']::public.user_roles_role_enum[]) or v_with_me;
  if not v_full and not private.has_restaurant_role(v_restaurant_id, array['maitre']::public.user_roles_role_enum[]) then
    raise exception 'Esta mesa é de outro garçom' using errcode = '42501';
  end if;

  select * into v_session from public.table_sessions
  where table_id = p_table_id and status = 'active'
  order by started_at desc limit 1;

  if v_session.id is null then
    return jsonb_build_object('tableId', p_table_id, 'tableSessionId', null,
      'diners', '[]'::jsonb, 'items', '[]'::jsonb, 'subtotal', 0);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'dinerId', p.id, 'displayName', coalesce(p.display_name, 'Convidado'),
    'isHost', p.is_host, 'isKid', p.is_kid, 'isCompanion', p.user_id is null,
    'paidCents', case when v_full then coalesce((select sum(s.amount_cents) from public.bill_shares s
      where s.table_session_id = v_session.id and s.participant_id = p.id and s.status = 'paid'), 0) end
  ) order by p.is_host desc, p.joined_at), '[]'::jsonb) into v_diners
  from public.table_session_participants p where p.table_session_id = v_session.id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'orderItemId', oi.id, 'orderId', o.id, 'name', coalesce(mi.name, 'Item'),
    'quantity', oi.quantity, 'totalPrice', (oi.total_price_cents / 100.0)::numeric(14,2), 'status', oi.status,
    'specialInstructions', oi.special_instructions,
    'dinerId', coalesce(oi.diner_id, placer.id),
    'dinerName', coalesce(diner.display_name, placer.display_name, 'Convidado'),
    'dinerIsKid', coalesce(diner.is_kid, false)
  ) order by o.created_at), '[]'::jsonb), coalesce(sum((oi.total_price_cents / 100.0)::numeric(14,2)), 0)
  into v_items, v_subtotal
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  left join public.menu_items mi on mi.id = oi.menu_item_id
  left join public.table_session_participants placer
    on placer.table_session_id = o.table_session_id and placer.user_id = o.customer_id
  left join public.table_session_participants diner on diner.id = oi.diner_id
  where o.table_session_id = v_session.id and o.status <> 'cancelled';

  return jsonb_build_object(
    'tableId', p_table_id,
    'tableSessionId', v_session.id,
    'diners', v_diners,
    'items', v_items,
    'subtotal', v_subtotal,
    -- ADR-021: quanto já foi pago na mesa, por parcelas quitadas.
    'paidCents', case when v_full then coalesce((select sum(s.amount_cents) from public.bill_shares s
      where s.table_session_id = v_session.id and s.status = 'paid'), 0) end
  );
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_table_bills(p_restaurant_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  result jsonb;
  v_manages boolean := private.has_restaurant_role(p_restaurant_id, array['owner','manager']::public.user_roles_role_enum[]);
  -- Maître acompanha o status de pagamento, sem o valor.
  v_values boolean := private.has_restaurant_role(p_restaurant_id, array['owner','manager','waiter']::public.user_roles_role_enum[]);
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner', 'manager', 'waiter', 'maitre']::public.user_roles_role_enum[]
  );
  perform private.assert_waiter_app(p_restaurant_id);

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'order_id', o.id,
      -- Comanda aberta é cobrada pelo saldo da sessão, não pelo pedido.
      'table_session_id', case when exists (select 1 from public.table_sessions ts where ts.id = o.table_session_id and ts.status = 'active') then o.table_session_id end,
      'table_id', o.table_id,
      'table_number', t.table_number,
      'total_amount', case when v_values then (o.total_cents / 100.0)::numeric(14,2) end,
      'payment_method', o.payment_method,
      'status', o.status,
      'payment_status', o.payment_status,
      'is_paid', private.order_is_paid(o),
      'created_at', o.created_at
    ) order by o.created_at desc
  ), '[]'::jsonb)
  into result
  from public.orders o
  left join public.tables t on t.id = o.table_id
  where o.restaurant_id = p_restaurant_id
    and o.table_id is not null
    and o.created_at > now() - interval '24 hours'
    -- Garçom vê as mesas dele. Quem tem outra função na casa continua vendo a casa toda.
    and (v_manages or private.has_restaurant_role(p_restaurant_id, array['maitre']::public.user_roles_role_enum[]) or t.assigned_waiter_id is null or t.assigned_waiter_id = auth.uid());

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_tables(p_restaurant_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  result jsonb;
  v_can_rearrange boolean;
  v_sees_all boolean;
  v_is_waiter boolean;
begin
  perform private.require_restaurant_role(p_restaurant_id);
  -- ADR-021: comanda parada gera alerta único à equipe; nunca encerra a sessão.
  perform private.session_idle_sweep(p_restaurant_id);
  v_can_rearrange := private.has_restaurant_role(p_restaurant_id, private.table_layout_roles(p_restaurant_id)); -- ADR-018

  -- Aditivo G: Dono e Gerente veem o consumo de todas as mesas; Garçom só o das mesas dele;
  -- Maître e demais veem o estado da mesa, sem valor. O valor da mesa que se cobra vem da própria cobrança.
  v_sees_all := private.has_restaurant_role(p_restaurant_id, array['owner','manager']::public.user_roles_role_enum[]);
  v_is_waiter := private.has_restaurant_role(p_restaurant_id, array['waiter']::public.user_roles_role_enum[]);

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', t.id,
        'restaurant_id', t.restaurant_id,
        'table_number', t.table_number,
        'seats', t.seats,
        'status', t.status,
        'section', t.section,
        'assigned_waiter_id', t.assigned_waiter_id,
        'position_x', t.position_x,
        'position_y', t.position_y,
        'shape', t.shape,
        'width', t.width,
        'height', t.height,
        'qr_code', t.qr_code,
        'occupied_since', t.occupied_since,
        'notes', t.notes,
        'merged_into_id', t.merged_into_id,
        'merged_into_number', (select m.table_number from public.tables m where m.id = t.merged_into_id),
        'effective_seats', private.table_effective_seats(t.id),
        'merged_children', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'table_number', c.table_number, 'seats', c.seats) order by c.table_number), '[]'::jsonb) from public.tables c where c.merged_into_id = t.id),
        'can_rearrange', v_can_rearrange,
        'active_session', (
          select jsonb_build_object(
            'id', ts.id,
            'guest_name', ts.guest_name,
            'guest_count', ts.guest_count,
            'started_at', ts.started_at,
            'last_activity', ts.last_activity,
            'origin', private.session_origin(ts.id),
            'origin_name', private.session_origin_name(ts.id),
            'idle_since', private.session_idle_since(ts.restaurant_id, ts.last_activity),
            'total_spent', case when v_sees_all or (v_is_waiter and private.table_is_with_user(t.id, auth.uid())) then private.session_spent(ts.id, (ts.total_spent_cents / 100.0)::numeric(14,2)) end,
            'spent_hidden', not (v_sees_all or (v_is_waiter and private.table_is_with_user(t.id, auth.uid()))),
            'remaining_cents', case when v_sees_all or (v_is_waiter and private.table_is_with_user(t.id, auth.uid())) then (select x.base_rem from private.session_totals(ts.id) x) end,
            'partial_payment', coalesce((select x.paid_sum > 0 and x.base_rem > 0 from private.session_totals(ts.id) x), false),
            'headcount', private.table_session_headcount(ts.id)
          )
          from public.table_sessions ts
          where ts.table_id = t.id
            and ts.status = 'active'
          order by ts.started_at desc
          limit 1
        ),
        'active_reservation', (
          select jsonb_build_object(
            'id', r.id,
            'customer_name', coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(p.email), ''), 'Cliente'),
            'party_size', r.party_size
          )
          from public.reservations r
          left join public.profiles p on p.id = r.customer_id
          where r.table_id = t.id
            and r.status::text = 'confirmed'
            and t.status = 'reserved'
            and r.reservation_time >= now() - interval '2 hours'
          order by r.reservation_time asc
          limit 1
        ),
        'created_at', t.created_at,
        'updated_at', t.updated_at
      )
      order by t.section nulls last, t.table_number
    ),
    '[]'::jsonb
  )
  into result
  from public.tables t
  where t.restaurant_id = p_restaurant_id;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_tips_summary(p_restaurant_id uuid, p_from timestamp with time zone DEFAULT NULL::timestamp with time zone, p_to timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_from timestamptz := coalesce(p_from, current_date::timestamptz);
  v_to   timestamptz := coalesce(p_to, (current_date + 1)::timestamptz);
  result jsonb;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner','manager']::public.user_roles_role_enum[]
  );

  select jsonb_build_object(
    'total_tips', coalesce(sum((tp.amount_cents / 100.0)::numeric(14,2)), 0),
    'tip_count', count(*),
    'average_tip', coalesce(avg((tp.amount_cents / 100.0)::numeric(14,2)), 0),
    'tips', coalesce(jsonb_agg(
      jsonb_build_object(
        'id', tp.id,
        'amount', (tp.amount_cents / 100.0)::numeric(14,2),
        'tip_type', tp.tip_type,
        'status', tp.status,
        'order_id', tp.order_id,
        'staff_id', tp.staff_id,
        'created_at', tp.created_at
      ) order by tp.created_at desc
    ), '[]'::jsonb)
  )
  into result
  from public.tips tp
  where tp.restaurant_id = p_restaurant_id
    and tp.created_at >= v_from
    and tp.created_at <  v_to;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_get_transactions(p_restaurant_id uuid, p_from timestamp with time zone DEFAULT NULL::timestamp with time zone, p_to timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_from timestamptz := coalesce(p_from, current_date::timestamptz);
  v_to   timestamptz := coalesce(p_to, (current_date + 1)::timestamptz);
  result jsonb;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner','manager']::public.user_roles_role_enum[]
  );

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', o.id,
      'type', 'order',
      'amount', (o.total_cents / 100.0)::numeric(14,2),
      'tip_amount', (o.tip_cents / 100.0)::numeric(14,2),
      'payment_method', o.payment_method,
      'order_type', o.order_type,
      'table_number', t.table_number,
      'status', o.status,
      'customer_name', p.full_name,
      'created_at', o.created_at
    ) order by o.created_at desc
  ), '[]'::jsonb)
  into result
  from public.orders o
  left join public.tables t on t.id = o.table_id
  left join public.profiles p on p.id = o.customer_id
  where o.restaurant_id = p_restaurant_id
    and o.created_at >= v_from
    and o.created_at <  v_to
    and o.status::text in ('delivered','completed','cancelled')
  limit greatest(1, least(coalesce(p_limit, 50), 200));

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_list_counter_orders(p_restaurant_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
begin
  perform private.require_restaurant_role(p_restaurant_id, array['owner','manager','maitre','barman']::public.user_roles_role_enum[]);
  return coalesce((select jsonb_agg(x.j order by x.created_at) from (
    select o.created_at, jsonb_build_object('orderId', o.id, 'orderNumber', o.order_number, 'counterCode', o.pickup_code, 'callName', o.call_name,
        'totalCents', coalesce(o.total_cents, round(coalesce((o.total_cents / 100.0)::numeric(14,2), (o.subtotal_cents / 100.0)::numeric(14,2), 0) * 100)::bigint), 'createdAt', o.created_at,
        'items', coalesce((select jsonb_agg(oi.quantity || 'x ' || coalesce(mi.name, 'Item')) from public.order_items oi
          left join public.menu_items mi on mi.id = oi.menu_item_id where oi.order_id = o.id), '[]'::jsonb)) as j
    from public.orders o
    where o.restaurant_id = p_restaurant_id and o.table_id is null and o.table_session_id is null
      and o.payment_status::text = 'pending' and o.status::text not in ('cancelled', 'completed')
      and (o.payment_expires_at is null or o.payment_expires_at > now())
      and o.created_at >= now() - interval '1 day') x), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_open_cash_register(p_restaurant_id uuid, p_opening_balance numeric DEFAULT NULL::numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v public.cash_register_sessions; v_cents bigint; v_name text; d public.operational_days; s public.restaurant_cash_settings;
begin
  perform private.require_restaurant_role(p_restaurant_id, array['owner','manager','cashier']::public.user_roles_role_enum[]);
  if exists (select 1 from public.cash_register_sessions where restaurant_id = p_restaurant_id and status = 'open') then
    raise exception 'Cash register already open' using errcode = '23505'; end if;
  s := private.cash_settings(p_restaurant_id);
  v_cents := coalesce(round(p_opening_balance * 100)::bigint, s.opening_float_cents);
  if v_cents < 0 then raise exception 'Fundo de troco inválido' using errcode = '22023'; end if;
  d := private.operational_day_current(p_restaurant_id);
  select full_name into v_name from public.profiles where id = auth.uid();
  insert into public.cash_register_sessions(restaurant_id, opened_by, opened_by_id, opening_cents, expected_cents, status, opened_at, operational_day_id)
    values (p_restaurant_id, coalesce(v_name, auth.uid()::text), auth.uid(), v_cents, v_cents, 'open', now(), d.id)
    returning * into v;
  perform private.log_audit(p_restaurant_id, 'cash.opened', 'cash_register_session', v.id, 'Abertura de caixa', null, jsonb_build_object('openingCents', v_cents));
  return jsonb_build_object('id', v.id, 'restaurant_id', v.restaurant_id, 'opening_balance', v_cents / 100.0, 'opening_cents', v_cents,
    'status', v.status, 'opened_at', v.opened_at, 'opened_by', v.opened_by, 'movements', '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_open_table_session(p_table_id uuid, p_guest_name text DEFAULT NULL::text, p_guest_count integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_table record;
  v_session record;
begin
  select * into v_table from public.tables where id = p_table_id;
  if v_table.id is null then
    raise exception 'Table not found' using errcode = 'P0002';
  end if;

  perform private.require_restaurant_role(
    v_table.restaurant_id,
    array['owner','manager','waiter','maitre']::public.user_roles_role_enum[]
  );

  if exists (select 1 from public.table_sessions where table_id = p_table_id and status = 'active') then
    raise exception 'Table already has an active session' using errcode = '23505';
  end if;

  insert into public.table_sessions(
    table_id, restaurant_id, guest_name, guest_count, guest_user_ids,
    status, started_at, last_activity, total_orders, total_spent_cents, created_at, updated_at
  )
  values(
    p_table_id, v_table.restaurant_id, p_guest_name, p_guest_count, '[]'::jsonb,
    'active', now(), now(), 0, 0, now(), now()
  )
  returning * into v_session;

  update public.tables
  set status = 'occupied', occupied_since = now(), updated_at = now()
  where id = p_table_id;

  return private.money_reais_compat(to_jsonb(v_session), 'table_sessions');
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_record_payment(p_order_id uuid, p_payment_method text, p_amount numeric, p_tip_amount numeric DEFAULT 0, p_notes text DEFAULT NULL::text, p_idempotency_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_order record;
  v_updated_order record;
  v_tx_id uuid;
  v_existing record;
  v_key text;
  v_order_open bigint;
  v_order_total bigint;
begin
  select * into v_order from public.orders where id = p_order_id;
  if v_order.id is null then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  perform private.require_restaurant_role(
    v_order.restaurant_id,
    array['owner','manager','waiter','maitre','barman']::public.user_roles_role_enum[]
  );
  -- Barman cobra no balcão (pedido sem mesa). Garçom, nas mesas dele.
  if v_order.table_id is not null and not private.has_restaurant_role(v_order.restaurant_id, array['owner','manager','waiter','maitre']::public.user_roles_role_enum[]) then
    raise exception 'Restaurant access denied' using errcode = '42501'; end if;
  if not private.has_restaurant_role(v_order.restaurant_id, array['owner','manager','maitre']::public.user_roles_role_enum[])
     and exists (select 1 from public.tables t where t.id = v_order.table_id and t.assigned_waiter_id <> auth.uid()) then
    raise exception 'Esta mesa é de outro garçom' using errcode = '42501'; end if;

  -- Pedido de comanda aberta abate do saldo único: o valor vem do servidor, não do app (G5). Versões antigas chegam por aqui.
  if v_order.table_session_id is not null and exists (
      select 1 from public.table_sessions ts where ts.id = v_order.table_session_id and ts.status = 'active') then
    select nullif(coalesce(sum(l.open_cents), 0), 0)::bigint into v_order_open from private.session_lines(v_order.table_session_id) l
      join public.order_items oi on oi.id = l.order_item_id where oi.order_id = p_order_id;
    -- Sem isto a base nula significaria "o saldo inteiro da mesa".
    if v_order_open is null then raise exception 'Este pedido não tem consumo em aberto' using errcode = '22023'; end if;
    return public.restaurant_record_bill_payment(v_order.table_session_id, p_payment_method,
      md5(p_order_id::text || ':' || coalesce(p_idempotency_key, gen_random_uuid()::text))::uuid,
      v_order_open, false, round(coalesce(p_tip_amount, 0) * 100)::bigint);
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Invalid payment amount: %', p_amount using errcode = '22023';
  end if;

  -- O servidor confere o valor (invariante 2). Pedido sem total conhecido não tem o que conferir: fica como veio.
  v_order_total := coalesce(v_order.total_cents, v_order.subtotal_cents);
  if v_order_total is not null and round(p_amount * 100)::bigint <> v_order_total then
    raise exception 'O valor não confere com o pedido' using errcode = '22023';
  end if;

  if p_payment_method not in ('cash','credit_card','debit_card','pix','wallet','voucher','other') then
    raise exception 'Invalid payment method: %', p_payment_method using errcode = '22023';
  end if;

  -- Idempotent retry: if the client already sent this exact key for this
  -- order, return the transaction that was recorded the first time instead
  -- of creating a duplicate.
  if p_idempotency_key is not null then
    select * into v_existing
    from public.gateway_transactions
    where order_id = p_order_id
      and idempotency_key = p_idempotency_key
    limit 1;

    if v_existing.id is not null then
      return jsonb_build_object(
        'transaction_id', v_existing.id,
        'order_id', p_order_id,
        'payment_method', v_existing.payment_method,
        'amount', v_existing.amount_cents / 100.0,
        'tip_amount', p_tip_amount,
        'status', v_existing.status,
        'idempotent_replay', true
      );
    end if;
  end if;

  -- Dois toques com chaves diferentes não cobram duas vezes (invariante 10).
  if v_order.payment_status::text = 'confirmed' then
    raise exception 'Este pedido já foi pago' using errcode = '23505';
  end if;

  v_key := coalesce(p_idempotency_key, gen_random_uuid()::text);

  insert into public.gateway_transactions(
    restaurant_id, order_id, customer_id, provider, payment_method,
    amount_cents, status, idempotency_key, metadata, created_at, updated_at
  )
  values(
    v_order.restaurant_id, p_order_id, v_order.customer_id,
    'manual', p_payment_method,
    round(p_amount * 100)::bigint, 'completed',
    v_key,
    jsonb_build_object('tip_amount', p_tip_amount, 'notes', p_notes),
    now(), now()
  )
  returning id into v_tx_id;
  if p_payment_method = 'cash' then
    perform private.cash_record(v_order.restaurant_id, 'sale', round(p_amount * 100)::bigint, 'Recebido no pedido', v_tx_id, p_order_id);
  end if;

  update public.orders
  set
    payment_method = p_payment_method,
    payment_status = 'confirmed',
    tip_cents      = coalesce(tip_cents, 0) + round(coalesce(p_tip_amount, 0) * 100)::bigint,
    completed_at   = case when completed_at is null then now() else completed_at end,
    updated_at     = now()
  where id = p_order_id
  returning * into v_updated_order;
  -- Quick pago no balcão (RV-05): o mesmo aceite automático do webhook, para entrar em produção.
  if v_updated_order.service_model = 'quick_service' then perform private.quick_accept_after_payment(p_order_id); end if;

  -- Pontos de fidelidade saem do pagamento confirmado (gatilho em gateway_transactions), não daqui.

  return jsonb_build_object(
    'transaction_id', v_tx_id,
    'order_id', p_order_id,
    'payment_method', p_payment_method,
    'amount', p_amount,
    'tip_amount', p_tip_amount,
    'status', 'completed'
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_refund_unavailable_item(p_order_item_id uuid, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v_item public.order_items; v_order public.orders; v_cents bigint; v_remaining bigint; v_tx_id uuid; v_refund uuid;
begin
  if nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'Motivo obrigatório' using errcode = '22023';
  end if;
  select * into v_item from public.order_items where id = p_order_item_id for update;
  if v_item.id is null then raise exception 'Item não encontrado' using errcode = 'P0002'; end if;
  select * into v_order from public.orders where id = v_item.order_id for update;
  perform private.require_restaurant_role(v_order.restaurant_id,
    array['owner','manager','chef']::public.user_roles_role_enum[]);
  if v_order.service_model <> 'quick_service' or v_order.payment_status <> 'confirmed'
    or v_order.fulfillment_status not in ('accepted', 'preparing') then
    raise exception 'Pedido não permite estorno parcial agora' using errcode = '23514';
  end if;
  if v_item.status::text in ('ready', 'delivered', 'cancelled') then
    raise exception 'Item já concluído ou cancelado' using errcode = '23514';
  end if;

  if private.item_cancel_needs_approval(v_item, v_order) then
    raise exception 'Você está neste pedido: peça a outra pessoa para estornar' using errcode = '42501';
  end if;
  v_cents := coalesce(v_item.total_price_cents, 0);
  -- Devolve o que foi pago pelo item: o desconto do pedido se distribui entre os itens.
  if coalesce(v_order.discount_cents, 0) > 0 then
    v_cents := div(v_cents * v_order.total_cents, v_order.total_cents + v_order.discount_cents)::bigint;
  end if;
  v_remaining := coalesce(v_order.total_cents, 0) - v_order.refunded_cents;
  v_cents := least(v_cents, v_remaining);
  if v_cents <= 0 then raise exception 'Nada a estornar neste item' using errcode = '23514'; end if;

  select id into v_tx_id from public.gateway_transactions where order_id = v_order.id and status = 'completed' order by created_at desc limit 1;
  if v_tx_id is null then raise exception 'Este pedido não tem pagamento a estornar' using errcode = '23514'; end if;
  update public.orders set refunded_cents = refunded_cents + v_cents, updated_at = now() where id = v_order.id;
  -- O valor do item volta pelo provedor. Simulado e pagamento presencial já saem resolvidos.
  v_refund := private.enqueue_refund(v_tx_id, btrim(p_reason), v_cents, auth.uid());
  update public.payment_refunds set order_item_id = v_item.id where id = v_refund;
  perform private.log_audit(v_order.restaurant_id, 'quick_order.partial_refund', 'order_item', v_item.id,
    btrim(p_reason),
    jsonb_build_object('refundedCents', v_order.refunded_cents),
    jsonb_build_object('refundedCents', v_order.refunded_cents + v_cents, 'itemRefundCents', v_cents,
      'orderId', v_order.id));
  perform public.restaurant_update_order_item_status(v_item.id, 'cancelled', btrim(p_reason));
  return jsonb_build_object('orderId', v_order.id, 'itemId', v_item.id, 'refundedCents', v_cents,
    'totalRefundedCents', v_order.refunded_cents + v_cents);
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_request_approval(p_restaurant_id uuid, p_type text, p_item_name text, p_reason text, p_amount numeric DEFAULT 0, p_table_id uuid DEFAULT NULL::uuid, p_order_id uuid DEFAULT NULL::uuid, p_order_item_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_type text := lower(trim(coalesce(p_type, '')));
  v_approval public.approvals%rowtype;
  v_owner boolean;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner','manager','maitre','chef','cook','barman','waiter']::public.user_roles_role_enum[]
  );

  if v_type not in ('cancellation','order_cancellation','discount','refund','courtesy','other') then
    raise exception 'Invalid approval type: %', p_type using errcode = '22023';
  end if;
  if nullif(trim(coalesce(p_item_name, '')), '') is null then
    raise exception 'Item name is required' using errcode = '22023';
  end if;
  if nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'Reason is required' using errcode = '22023';
  end if;
  if coalesce(p_amount, 0) < 0 then
    raise exception 'Amount cannot be negative' using errcode = '22023';
  end if;
  if p_table_id is not null and not exists (
    select 1 from public.tables where id = p_table_id and restaurant_id = p_restaurant_id
  ) then
    raise exception 'Table does not belong to this restaurant' using errcode = '23503';
  end if;
  if p_order_id is not null and not exists (
    select 1 from public.orders where id = p_order_id and restaurant_id = p_restaurant_id
  ) then
    raise exception 'Order does not belong to this restaurant' using errcode = '23503';
  end if;
  if p_order_item_id is not null and not exists (
    select 1 from public.order_items oi join public.orders o on o.id = oi.order_id
    where oi.id = p_order_item_id and o.restaurant_id = p_restaurant_id
      and (p_order_id is null or o.id = p_order_id)
  ) then
    raise exception 'Order item does not belong to this order' using errcode = '23503';
  end if;
  if p_order_item_id is not null and p_order_id is null then
    select order_id into p_order_id from public.order_items where id = p_order_item_id;
  end if;
  -- Card "Sem mesa": a mesa vem do pedido quando o app não manda.
  if p_table_id is null and p_order_id is not null then
    select table_id into p_table_id from public.orders where id = p_order_id;
  end if;
  -- Com item: o valor é o do item no servidor, e a pendência é por item (dois itens do mesmo pedido podem ter cortesia).
  if p_order_item_id is not null then
    select total_price_cents / 100.0 into p_amount
    from public.order_items where id = p_order_item_id;
  end if;
  if p_order_id is not null and exists (
    select 1 from public.approvals
    where restaurant_id = p_restaurant_id and order_id = p_order_id and type = v_type and status = 'pending'
      and (p_order_item_id is null or order_item_id is not distinct from p_order_item_id)
  ) then
    raise exception 'A pending approval already exists for this order' using errcode = '23505';
  end if;

  v_owner := private.has_restaurant_role(p_restaurant_id, array['owner']::public.user_roles_role_enum[]);

  -- Nasce aprovado: o gatilho do motor só abre tarefa para pedido pendente, então não há tarefa nem aviso.
  insert into public.approvals(
    restaurant_id, type, item_name, table_id, requester_id, reason,
    amount_cents, status, order_id, order_item_id, resolver_id, resolution_note, resolved_at, created_at, updated_at
  ) values (
    p_restaurant_id, v_type, trim(p_item_name), p_table_id, auth.uid(), trim(p_reason),
    round(coalesce(p_amount, 0) * 100)::bigint, case when v_owner then 'approved' else 'pending' end, p_order_id, p_order_item_id,
    case when v_owner then auth.uid() end,
    case when v_owner then 'Aplicado direto pelo Dono' end,
    case when v_owner then now() end, now(), now()
  ) returning * into v_approval;

  if v_owner then
    perform private.apply_approval_effect(v_approval);
    perform private.log_audit(p_restaurant_id, 'approval.approved', 'approval', v_approval.id, v_approval.reason,
      jsonb_build_object('type', v_approval.type, 'amountCents', v_approval.amount_cents),
      jsonb_build_object('status', 'approved', 'orderId', v_approval.order_id, 'direct', true));
  end if;

  return private.money_reais_compat(to_jsonb(v_approval), 'approvals');
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_request_bill_reopen(p_table_session_id uuid, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare s public.table_sessions; a public.approvals; v_owner boolean; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select * into s from public.table_sessions where id = p_table_session_id;
  if s.id is null then raise exception 'Comanda não encontrada' using errcode = 'P0002'; end if;
  perform private.require_restaurant_role(s.restaurant_id, array['owner','manager','maitre','waiter']::public.user_roles_role_enum[]);
  if v_reason is null then raise exception 'Motivo obrigatório' using errcode = '22023'; end if;
  if not private.user_has_role(s.restaurant_id, auth.uid(), array['owner','manager','maitre']::public.user_roles_role_enum[])
     and not private.waiter_serves_session(s.id, auth.uid()) then
    raise exception 'Esta mesa é de outro garçom' using errcode = '42501'; end if;
  perform private.assert_session_reopenable(s);
  if exists (select 1 from public.approvals x where x.table_session_id = s.id and x.type = 'bill_reopen' and x.status = 'pending') then
    raise exception 'Já há um pedido aguardando aprovação' using errcode = '23505'; end if;
  v_owner := private.has_restaurant_role(s.restaurant_id, array['owner']::public.user_roles_role_enum[]);
  insert into public.approvals(restaurant_id, type, item_name, table_id, requester_id, reason, amount_cents, status, table_session_id, resolver_id, resolution_note, resolved_at, created_at, updated_at)
    values (s.restaurant_id, 'bill_reopen', 'Reabrir comanda paga', s.table_id, auth.uid(), v_reason, 0,
      case when v_owner then 'approved' else 'pending' end, s.id,
      case when v_owner then auth.uid() end, case when v_owner then 'Aplicado direto pelo Dono' end, case when v_owner then now() end, now(), now())
    returning * into a;
  if v_owner then
    perform private.apply_approval_effect(a);
    perform private.log_audit(s.restaurant_id, 'approval.approved', 'approval', a.id, v_reason, jsonb_build_object('type', 'bill_reopen'), jsonb_build_object('status', 'approved', 'tableSessionId', s.id, 'direct', true));
  end if;
  return private.money_reais_compat(to_jsonb(a), 'approvals');
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_request_refund(p_transaction_id uuid, p_reason text, p_amount_cents bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare g public.gateway_transactions; v_cents bigint; v_owner boolean; a public.approvals; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select * into g from public.gateway_transactions where id = p_transaction_id;
  if g.id is null then raise exception 'Pagamento não encontrado' using errcode = 'P0002'; end if;
  perform private.require_restaurant_role(g.restaurant_id, array['owner','manager','waiter','maitre','cashier']::public.user_roles_role_enum[]);
  if v_reason is null then raise exception 'Motivo obrigatório' using errcode = '22023'; end if;
  if not private.waiter_may_see_payment(g, auth.uid()) then raise exception 'Este pagamento é de outra mesa' using errcode = '42501'; end if;
  if g.status <> 'completed' then raise exception 'Este pagamento não pode ser estornado agora' using errcode = 'P0001'; end if;
  v_cents := coalesce(p_amount_cents, private.refund_available_cents(g.id));
  if v_cents <= 0 or v_cents > private.refund_available_cents(g.id) then
    raise exception 'Valor acima do que ainda pode ser estornado' using errcode = '23514'; end if;
  if exists (select 1 from public.approvals x where x.gateway_transaction_id = g.id and x.status = 'pending') then
    raise exception 'Já há um pedido de estorno aguardando aprovação' using errcode = '23505'; end if;
  v_owner := private.has_restaurant_role(g.restaurant_id, array['owner']::public.user_roles_role_enum[]);
  insert into public.approvals(restaurant_id, type, item_name, requester_id, reason, amount_cents, status, order_id, gateway_transaction_id,
      resolver_id, resolution_note, resolved_at, created_at, updated_at)
    values (g.restaurant_id, 'refund', 'Estorno de pagamento', auth.uid(), v_reason, v_cents,
      case when v_owner then 'approved' else 'pending' end, g.order_id, g.id,
      case when v_owner then auth.uid() end, case when v_owner then 'Aplicado direto pelo Dono' end, case when v_owner then now() end, now(), now())
    returning * into a;
  if v_owner then
    perform private.apply_approval_effect(a);
    perform private.log_audit(g.restaurant_id, 'approval.approved', 'approval', a.id, v_reason,
      jsonb_build_object('type', 'refund', 'amountCents', v_cents), jsonb_build_object('status', 'approved', 'paymentId', g.id, 'direct', true));
  end if;
  return private.money_reais_compat(to_jsonb(a), 'approvals');
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_resolve_approval(p_approval_id uuid, p_status text, p_resolution_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_status text := lower(trim(coalesce(p_status, '')));
  v_approval public.approvals%rowtype;
  v_updated public.approvals%rowtype;
begin
  select * into v_approval from public.approvals where id = p_approval_id for update;
  if v_approval.id is null then
    raise exception 'Approval not found' using errcode = 'P0002';
  end if;

  perform private.require_restaurant_role(v_approval.restaurant_id, array['owner','manager']::public.user_roles_role_enum[]);

  if v_status not in ('approved','rejected') then
    raise exception 'Invalid resolution status: %', p_status using errcode = '22023';
  end if;
  if v_approval.status <> 'pending' then
    raise exception 'Approval has already been resolved' using errcode = '23514';
  end if;
  if v_status = 'approved' then
    perform private.assert_not_self_approval(v_approval);
  end if;

  if v_status = 'approved' then
    perform private.apply_approval_effect(v_approval);
  end if;

  update public.approvals
  set status = v_status, resolver_id = auth.uid(),
      resolution_note = nullif(trim(coalesce(p_resolution_note, '')), ''),
      resolved_at = now(), updated_at = now()
  where id = p_approval_id
  returning * into v_updated;

  perform private.log_audit(v_approval.restaurant_id, 'approval.' || v_status, 'approval', v_approval.id,
    coalesce(nullif(trim(coalesce(p_resolution_note, '')), ''), v_approval.reason),
    jsonb_build_object('status', v_approval.status, 'type', v_approval.type, 'amountCents', v_approval.amount_cents),
    jsonb_build_object('status', v_status, 'orderId', v_approval.order_id));
  if v_approval.requester_id is not null then
    perform private.create_notification(v_approval.requester_id,
      case when v_status = 'approved' then 'Pedido aprovado' else 'Pedido recusado' end,
      v_approval.item_name, 'system', v_approval.id, 'approval',
      jsonb_build_object('kind', 'approval_resolved', 'approvalId', v_approval.id, 'status', v_status,
        'restaurant_id', v_approval.restaurant_id));
  end if;

  return private.money_reais_compat(to_jsonb(v_updated), 'approvals');
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_review_cash_break(p_session_id uuid, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v public.cash_register_sessions;
begin
  select * into v from public.cash_register_sessions where id = p_session_id for update;
  if v.id is null then raise exception 'Caixa não encontrado' using errcode = 'P0002'; end if;
  perform private.require_restaurant_role(v.restaurant_id, array['owner']::public.user_roles_role_enum[]);
  if nullif(btrim(coalesce(p_note, '')), '') is null then raise exception 'Motivo obrigatório' using errcode = '22023'; end if;
  update public.cash_register_sessions set needs_owner_review = false, reviewed_by = auth.uid(), reviewed_at = now(), review_note = btrim(p_note) where id = v.id returning * into v;
  perform private.log_audit(v.restaurant_id, 'cash.break_reviewed', 'cash_register_session', v.id, btrim(p_note), null, jsonb_build_object('differenceCents', v.difference_cents));
  return private.money_reais_compat(to_jsonb(v), 'cash_register_sessions');
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_settle_staff_cash(p_restaurant_id uuid, p_staff_id uuid, p_delivered_cents bigint, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v public.cash_register_sessions; v_owner boolean; v_due bigint; v_diff bigint; v_name text; v_staff text; v_id uuid; v_reason text := nullif(btrim(coalesce(p_reason, '')), ''); s public.restaurant_cash_settings;
begin
  perform private.require_restaurant_role(p_restaurant_id, array['owner','manager']::public.user_roles_role_enum[]);
  v_owner := private.has_restaurant_role(p_restaurant_id, array['owner']::public.user_roles_role_enum[]);
  if p_staff_id = auth.uid() and not v_owner then
    raise exception 'Ninguém acerta o próprio dinheiro' using errcode = '42501'; end if;
  if p_delivered_cents is null or p_delivered_cents < 0 then
    raise exception 'Valor entregue inválido' using errcode = '22023'; end if;
  select * into v from public.cash_register_sessions where restaurant_id = p_restaurant_id and status = 'open' for update;
  if v.id is null then raise exception 'Caixa fechado' using errcode = 'P0002'; end if;
  v_due := private.cash_in_hand_cents(v.id, p_staff_id);
  -- Repetir o toque cai aqui: o primeiro acerto já zerou o saldo.
  if v_due <= 0 then raise exception 'Nada a acertar com esta pessoa' using errcode = '22023'; end if;
  v_diff := p_delivered_cents - v_due;
  -- A resposta diz que há diferença, mas não de quanto: o acerto continua cego.
  if v_diff <> 0 and v_reason is null then
    raise exception 'O valor não confere: informe o motivo' using errcode = '22023'; end if;
  select full_name into v_name from public.profiles where id = auth.uid();
  select full_name into v_staff from public.profiles where id = p_staff_id;
  insert into public.cash_register_movements(session_id, type, amount_cents, is_cash, description, created_by, actor_id, staff_id, due_cents, created_at)
    values (v.id, 'acerto', p_delivered_cents, true, coalesce(v_reason, 'Acerto de ' || coalesce(v_staff, 'funcionário')),
      coalesce(v_name, auth.uid()::text), auth.uid(), p_staff_id, v_due, now())
    returning id into v_id;
  if v_diff <> 0 then
    update public.cash_register_sessions set expected_cents = expected_cents + v_diff where id = v.id;
  end if;
  perform private.log_audit(p_restaurant_id, 'cash.staff_settled', 'cash_register_session', v.id, coalesce(v_reason, 'Acerto de dinheiro'),
    jsonb_build_object('staffId', p_staff_id, 'dueCents', v_due), jsonb_build_object('movementId', v_id, 'deliveredCents', p_delivered_cents, 'differenceCents', v_diff));
  s := private.cash_settings(p_restaurant_id);
  if abs(v_diff) > s.break_limit_cents then
    perform private.emit_event_safe(p_restaurant_id, 'cash.settlement_over_limit', 'cash.settlement_over_limit:' || v_id, 'cash_register_session', v.id,
      jsonb_build_object('title', 'Acerto com diferença acima do limite', 'detail', 'Diferença de ' || private.format_brl((v_diff)::bigint) || ' no acerto de ' || coalesce(v_staff, 'alguém da equipe') || '.'));
  end if;
  return jsonb_build_object('settled', true, 'hasDifference', v_diff <> 0);
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_toggle_menu_item(p_item_id uuid, p_is_available boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_item record;
  v_updated record;
begin
  select * into v_item from public.menu_items where id = p_item_id;
  if v_item.id is null then
    raise exception 'Menu item not found' using errcode = 'P0002';
  end if;

  perform private.require_restaurant_role(
    v_item.restaurant_id,
    array['owner','manager','chef']::public.user_roles_role_enum[]
  );

  update public.menu_items
  set is_available = p_is_available, updated_at = now()
  where id = p_item_id
  returning * into v_updated;

  perform private.assert_menu_item_station(v_updated.id);
  return private.money_reais_compat(to_jsonb(v_updated), 'menu_items');
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_update_bill_status(p_bill_id uuid, p_status text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_bill record;
  v_updated record;
begin
  select * into v_bill from public.bills where id = p_bill_id;
  if v_bill.id is null then
    raise exception 'Bill not found' using errcode = 'P0002';
  end if;

  perform private.require_restaurant_role(
    v_bill.restaurant_id,
    array['owner','manager']::public.user_roles_role_enum[]
  );

  if p_status not in ('pending', 'paid', 'overdue') then
    raise exception 'Invalid status: %', p_status using errcode = '22023';
  end if;

  update public.bills
  set status = p_status,
      paid_date = case when p_status = 'paid' then now() else paid_date end,
      updated_at = now()
  where id = p_bill_id
  returning * into v_updated;

  return private.money_reais_compat(to_jsonb(v_updated), 'bills');
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_update_menu_item(p_item_id uuid, p_name text DEFAULT NULL::text, p_description text DEFAULT NULL::text, p_price numeric DEFAULT NULL::numeric, p_original_price numeric DEFAULT NULL::numeric, p_image_url text DEFAULT NULL::text, p_is_available boolean DEFAULT NULL::boolean, p_is_featured boolean DEFAULT NULL::boolean, p_allergens text[] DEFAULT NULL::text[], p_dietary_info text[] DEFAULT NULL::text[], p_preparation_time integer DEFAULT NULL::integer, p_course text DEFAULT NULL::text, p_station_id uuid DEFAULT NULL::uuid, p_sort_order integer DEFAULT NULL::integer, p_calories integer DEFAULT NULL::integer, p_category_id uuid DEFAULT NULL::uuid, p_metadata jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_item record;
  v_updated record;
begin
  select * into v_item from public.menu_items where id = p_item_id;
  if v_item.id is null then
    raise exception 'Menu item not found' using errcode = 'P0002';
  end if;

  perform private.require_restaurant_role(
    v_item.restaurant_id,
    array['owner','manager']::public.user_roles_role_enum[]
  );

  update public.menu_items
  set
    name             = coalesce(p_name, name),
    description      = coalesce(p_description, description),
    price_cents          = coalesce(round(p_price * 100)::bigint, price_cents),
    original_price_cents = coalesce(round(p_original_price * 100)::bigint, original_price_cents),
    image_url        = coalesce(p_image_url, image_url),
    is_available     = coalesce(p_is_available, is_available),
    is_featured      = coalesce(p_is_featured, is_featured),
    allergens        = coalesce(to_jsonb(p_allergens), allergens),
    dietary_info     = coalesce(to_jsonb(p_dietary_info), dietary_info),
    preparation_time = coalesce(p_preparation_time, preparation_time),
    course           = coalesce(p_course, course),
    station_id       = coalesce(p_station_id, station_id),
    sort_order       = coalesce(p_sort_order, sort_order),
    calories         = coalesce(p_calories, calories),
    category_id      = coalesce(p_category_id, category_id),
    metadata         = coalesce(p_metadata, metadata),
    updated_at       = now()
  where id = p_item_id
  returning * into v_updated;

  perform private.assert_menu_item_station(v_updated.id);
  return private.money_reais_compat(to_jsonb(v_updated), 'menu_items');
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_update_order_item_status(p_item_id uuid, p_status text, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v_item public.order_items; v_order public.orders; v_current text; v_next text := lower(trim(p_status));
  v_reason text := nullif(btrim(coalesce(p_reason, '')), ''); v_approval public.approvals;
begin
  select oi.* into v_item from public.order_items oi where oi.id = p_item_id for update;
  if v_item.id is null then raise exception 'Item não encontrado' using errcode = 'P0002'; end if;
  select * into v_order from public.orders where id = v_item.order_id for update;
  perform private.require_restaurant_role(v_order.restaurant_id);
  if v_next = 'cancelled' and v_reason is null then
    raise exception 'Motivo obrigatório para cancelar item' using errcode = '22023';
  end if;
  -- OP-01: a estação é conferida no servidor, não só na tela.
  if v_next not in ('cancelled', 'delivered') and not private.role_may_touch_station(v_order.restaurant_id,
      private.is_bar_item(coalesce(v_item.course, (select course from public.menu_items where id = v_item.menu_item_id)),
        coalesce(v_item.station_id, (select station_id from public.menu_items where id = v_item.menu_item_id)))) then
    raise exception 'Este item é de outra estação' using errcode = '42501';
  end if;
  if v_next <> 'cancelled' and not private.order_may_enter_production(v_order) then
    raise exception 'Pedido Quick ainda não está pago e aceito' using errcode = '23514';
  end if;
  if v_item.status::text = 'on_hold' and v_next <> 'cancelled' then
    raise exception 'Item em espera: dispare o curso na expedição' using errcode = '23514';
  end if;
  if v_next = 'delivered' and v_item.status::text = 'ready' then
    perform private.require_released_by_expedition(v_order);
    perform private.require_allergy_checked(v_order);
  end if;
  v_current := case when v_item.status::text in ('pending', 'on_hold', 'fired', 'awaiting_payment') then 'received'
    else v_item.status::text end;
  -- Pronto vale também para quem ainda está Recebido: a estação não precisa de um toque para começar.
  if not ((v_current = 'received' and v_next in ('preparing', 'ready', 'cancelled'))
    or (v_current = 'preparing' and v_next in ('ready', 'cancelled'))
    or (v_current = 'ready' and v_next = 'delivered')
    or (v_current = 'ready' and v_next = 'preparing'
        and private.user_has_role(v_order.restaurant_id, auth.uid(), array['owner','manager','chef']::public.user_roles_role_enum[]))
    or v_current = v_next) then
    raise exception 'Transição de item inválida: % -> %', v_current, v_next using errcode = '23514';
  end if;
  -- MX-24: quem está na comanda como cliente não cancela o próprio consumo; vira pedido ao Gerente/Dono.
  if v_next = 'cancelled' and v_current <> 'cancelled' and private.item_cancel_needs_approval(v_item, v_order) then
    if exists (select 1 from public.approvals where order_item_id = v_item.id and type = 'cancellation' and status = 'pending') then
      raise exception 'Já existe um pedido de cancelamento para este item' using errcode = '23505';
    end if;
    insert into public.approvals(restaurant_id, type, item_name, table_id, table_session_id, requester_id, reason, amount_cents,
      status, order_id, order_item_id, created_at, updated_at)
    values (v_order.restaurant_id, 'cancellation',
      coalesce((select name from public.menu_items where id = v_item.menu_item_id), 'Item'), v_order.table_id,
      v_order.table_session_id, auth.uid(), v_reason,
      coalesce(v_item.total_price_cents, 0),
      'pending', v_order.id, v_item.id, now(), now())
    returning * into v_approval;
    perform private.log_audit(v_order.restaurant_id, 'order_item.cancel_requested', 'order_item', v_item.id, v_reason,
      jsonb_build_object('status', v_item.status), jsonb_build_object('approvalId', v_approval.id, 'orderId', v_order.id));
    return jsonb_build_object('orderId', v_order.id, 'itemId', v_item.id, 'status', v_item.status,
      'pendingApproval', true, 'approvalId', v_approval.id);
  end if;
  update public.order_items
    set status = (case when v_next = 'received' then 'pending' else v_next end)::public.order_items_status_enum,
      prepared_at = case when v_next = 'ready' then coalesce(prepared_at, now()) else prepared_at end, updated_at = now()
    where id = v_item.id;
  if v_current = 'ready' and v_next = 'preparing' then
    perform private.log_audit(v_order.restaurant_id, 'order_item.returned_to_station', 'order_item', v_item.id, v_reason,
      jsonb_build_object('status', 'ready'), jsonb_build_object('status', 'preparing', 'orderId', v_order.id));
  end if;
  if v_next = 'cancelled' and v_current <> 'cancelled' then
    perform private.log_audit(v_order.restaurant_id, 'order_item.cancelled', 'order_item', v_item.id, v_reason,
      jsonb_build_object('status', v_item.status), jsonb_build_object('status', 'cancelled', 'orderId', v_order.id));
  end if;
  return jsonb_build_object('orderId', v_order.id, 'itemId', v_item.id, 'status', v_next);
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_update_order_status(p_order_id uuid, p_status text, p_estimated_time integer DEFAULT NULL::integer, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare o public.orders; v_next text := lower(trim(p_status)); v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_count integer; v_approval uuid;
begin
  select * into o from public.orders where id = p_order_id for update;
  if o.id is null then raise exception 'Order not found' using errcode = 'P0002'; end if;
  perform private.require_restaurant_role(o.restaurant_id);
  v_next := case v_next when 'new' then 'pending' when 'picked_up' then 'delivered' when 'completed' then 'delivered' else v_next end;
  if not private.is_valid_order_status(v_next) then
    raise exception 'Invalid order status: %', p_status using errcode = '22023';
  end if;

  if private.order_requires_quality_check(o) then
    if v_next in ('confirmed', 'preparing') and not private.order_may_enter_production(o) then
      raise exception 'Pedido Quick ainda não está pago e aceito' using errcode = '23514'; end if;
    if v_next = 'ready' then raise exception 'Quick Service exige conferência antes de ficar pronto' using errcode = '23514'; end if;
    if v_next = 'delivered' then raise exception 'Use a confirmação de retirada com código' using errcode = '23514'; end if;
    if v_next = 'cancelled' then raise exception 'Use o cancelamento com motivo' using errcode = '23514'; end if;
  end if;

  if v_next = 'preparing' then
    if o.status::text in ('ready', 'delivered', 'completed', 'cancelled') then
      raise exception 'Invalid order status transition: % -> %', o.status, v_next using errcode = '23514'; end if;
    -- Só a estação de quem chama; item em espera continua esperando o disparo.
    update public.order_items x set status = 'preparing', updated_at = now()
      where x.order_id = o.id and x.status::text in ('awaiting_payment', 'pending', 'fired')
        and private.role_may_touch_station(o.restaurant_id, private.is_bar_item(
          coalesce(x.course, (select mi.course from public.menu_items mi where mi.id = x.menu_item_id)),
          coalesce(x.station_id, (select mi.station_id from public.menu_items mi where mi.id = x.menu_item_id))));
    get diagnostics v_count = row_count;
    if v_count = 0 and exists (select 1 from public.order_items where order_id = o.id and status::text in ('awaiting_payment', 'pending', 'fired')) then
      raise exception 'Os itens deste pedido são de outra estação' using errcode = '42501'; end if;
  elsif v_next = 'ready' then
    if exists (select 1 from public.order_items where order_id = o.id and status::text not in ('ready', 'delivered', 'cancelled')) then
      raise exception 'O pedido só fica pronto quando todos os itens terminarem' using errcode = '23514'; end if;
  elsif v_next = 'delivered' then
    if o.status::text not in ('ready', 'delivered', 'completed') and not (
        exists (select 1 from public.order_items where order_id = o.id and status::text = 'ready')
        and not exists (select 1 from public.order_items where order_id = o.id and status::text not in ('ready', 'delivered', 'cancelled', 'on_hold'))) then
      raise exception 'Invalid order status transition: % -> %', o.status, v_next using errcode = '23514'; end if;
    if exists (select 1 from public.order_items where order_id = o.id and status::text = 'ready') then
      perform private.require_released_by_expedition(o);
      perform private.require_allergy_checked(o);
    end if;
    update public.order_items set status = 'delivered', updated_at = now()
      where order_id = o.id and status::text = 'ready';
    -- Só pedido sem comanda mexe na mesa: a comanda paga já levou a mesa a Limpeza, e o garçom pode tê-la liberado.
    if o.table_id is not null and o.table_session_id is null then
      -- Prato entregue não libera a mesa: com comanda aberta ela segue ocupada até a conta fechar.
      update public.tables set status = 'cleaning', updated_at = now()
        where id = o.table_id and restaurant_id = o.restaurant_id
          and not exists (select 1 from public.table_sessions ts where ts.table_id = o.table_id and ts.status = 'active');
    end if;
  elsif v_next = 'cancelled' then
    if o.status::text in ('ready', 'delivered', 'completed', 'cancelled') then
      raise exception 'Invalid order status transition: % -> %', o.status, v_next using errcode = '23514'; end if;
    if v_reason is null then raise exception 'Motivo obrigatório para cancelar o pedido' using errcode = '22023'; end if;
    if exists (select 1 from public.order_items x where x.order_id = o.id and x.status::text <> 'cancelled'
        and private.item_cancel_needs_approval(x, o)) then
      if exists (select 1 from public.approvals where order_id = o.id and order_item_id is null
          and type = 'cancellation' and status = 'pending') then
        raise exception 'Já existe um pedido de cancelamento para este pedido' using errcode = '23505'; end if;
      insert into public.approvals(restaurant_id, type, item_name, table_id, table_session_id, requester_id, reason, amount_cents,
        status, order_id, created_at, updated_at)
      values (o.restaurant_id, 'cancellation', 'Pedido inteiro', o.table_id, o.table_session_id, auth.uid(), v_reason,
        coalesce(o.total_cents, 0), 'pending', o.id, now(), now())
      returning id into v_approval;
      perform private.log_audit(o.restaurant_id, 'order.cancel_requested', 'order', o.id, v_reason,
        jsonb_build_object('status', o.status), jsonb_build_object('approvalId', v_approval));
      return jsonb_build_object('id', o.id, 'status', o.status, 'pendingApproval', true, 'approvalId', v_approval);
    end if;
    update public.orders set cancellation_reason = v_reason, updated_at = now() where id = o.id;
    update public.order_items set status = 'cancelled', updated_at = now()
      where order_id = o.id and status::text not in ('cancelled', 'delivered');
    perform private.log_audit(o.restaurant_id, 'order.cancelled', 'order', o.id, v_reason,
      jsonb_build_object('status', o.status), jsonb_build_object('status', 'cancelled'));
  end if;

  update public.orders set estimated_time = coalesce(p_estimated_time, estimated_time),
      estimated_ready_at = case when p_estimated_time is not null then now() + make_interval(mins => p_estimated_time)
        else estimated_ready_at end,
      updated_at = now()
    where id = o.id returning * into o;
  return jsonb_build_object('id', o.id, 'restaurant_id', o.restaurant_id, 'customer_id', o.customer_id,
    'order_type', o.order_type, 'table_id', o.table_id, 'status', o.status, 'estimated_time', o.estimated_time,
    'estimated_ready_at', o.estimated_ready_at, 'actual_ready_at', o.actual_ready_at, 'completed_at', o.completed_at,
    'updated_at', o.updated_at, 'order_items', private.order_items_json(o.id),
    'payment_status', o.payment_status, 'fulfillment_status', o.fulfillment_status);
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_upsert_coupon(p_restaurant_id uuid, p_coupon jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v_id uuid := nullif(p_coupon->>'id', '')::uuid; o public.promotions; p public.promotions; v_kind text := p_coupon->>'discountKind'; v_code text := upper(btrim(coalesce(p_coupon->>'code', '')));
begin
  perform private.require_restaurant_role(p_restaurant_id, array['owner','manager']::public.user_roles_role_enum[]);
  -- A tela manda vazio como null: para as listas, é como não ter mandado.
  p_coupon := jsonb_strip_nulls(p_coupon);
  if v_id is not null then
    select * into o from public.promotions where id = v_id and restaurant_id = p_restaurant_id for update;
    if o.id is null then raise exception 'Cupom não encontrado' using errcode = 'P0002'; end if;
    -- Depois do primeiro uso, só validade e limite podem mudar: quem usou viu outra regra.
    if o.first_used_at is not null then
      update public.promotions set valid_until = coalesce((p_coupon->>'validUntil')::timestamptz, valid_until),
          max_uses = coalesce((p_coupon->>'maxUses')::numeric, max_uses), updated_at = now() where id = v_id returning * into p;
      perform private.log_audit(p_restaurant_id, 'coupon.changed', 'promotion', p.id, 'Validade ou limite alterados', jsonb_build_object('validUntil', o.valid_until, 'maxUses', o.max_uses), jsonb_build_object('validUntil', p.valid_until, 'maxUses', p.max_uses));
      return private.money_reais_compat(to_jsonb(p), 'promotions');
    end if;
  end if;
  if v_kind not in ('percent', 'fixed', 'free_item') then raise exception 'Diga o que o cliente ganha' using errcode = '22023'; end if;
  if v_kind = 'percent' and coalesce((p_coupon->>'discountBps')::integer, 0) not between 1 and 10000 then raise exception 'Percentual inválido' using errcode = '22023'; end if;
  if v_kind = 'fixed' and coalesce((p_coupon->>'discountCents')::bigint, 0) <= 0 then raise exception 'Valor inválido' using errcode = '22023'; end if;
  if v_kind = 'free_item' and nullif(p_coupon->>'freeItemId', '') is null then raise exception 'Escolha o item grátis' using errcode = '22023'; end if;
  -- Editar sem informar o código mantém o que já foi divulgado.
  if v_code = '' then v_code := coalesce(o.code, upper(substr(md5(gen_random_uuid()::text), 1, 8))); end if;
  if nullif(btrim(coalesce(p_coupon->>'title', '')), '') is null then raise exception 'Dê um nome ao cupom' using errcode = '22023'; end if;
  if (p_coupon->>'validFrom') is null or (p_coupon->>'validUntil') is null or (p_coupon->>'validUntil')::timestamptz <= (p_coupon->>'validFrom')::timestamptz then raise exception 'Confira as datas' using errcode = '22023'; end if;
  perform private.coupon_assert_shape(p_restaurant_id, p_coupon);
  insert into public.promotions(id, restaurant_id, code, title, description, type, status, discount_kind, discount_bps, discount_cents, free_item_id, min_order_cents, services, scope, scope_ids,
      dow, hours_from, hours_until, audience, inactive_days, max_uses, max_uses_per_user, current_uses, valid_from, valid_until, is_auto, is_visible, stacks_with_promotions, created_by, created_at, updated_at)
    values (coalesce(v_id, gen_random_uuid()), p_restaurant_id, v_code, btrim(p_coupon->>'title'), p_coupon->>'description', v_kind, 'active', v_kind,
      (p_coupon->>'discountBps')::integer, (p_coupon->>'discountCents')::bigint, nullif(p_coupon->>'freeItemId', '')::uuid, (p_coupon->>'minOrderCents')::bigint,
      (select array_agg(x) from jsonb_array_elements_text(p_coupon->'services') x), coalesce(p_coupon->>'scope', 'bill'), (select array_agg(x::uuid) from jsonb_array_elements_text(p_coupon->'scopeIds') x),
      (select array_agg(x::integer) from jsonb_array_elements_text(p_coupon->'dow') x), p_coupon->>'hoursFrom', p_coupon->>'hoursUntil', coalesce(p_coupon->>'audience', 'all'), (p_coupon->>'inactiveDays')::integer,
      (p_coupon->>'maxUses')::numeric, coalesce((p_coupon->>'maxUsesPerUser')::numeric, 1), 0, (p_coupon->>'validFrom')::timestamptz, (p_coupon->>'validUntil')::timestamptz,
      coalesce((p_coupon->>'isAuto')::boolean, false), coalesce((p_coupon->>'isVisible')::boolean, false), coalesce((p_coupon->>'stacksWithPromotions')::boolean, false), auth.uid(), now(), now())
    on conflict (id) do update set code = excluded.code, title = excluded.title, description = excluded.description, type = excluded.type, discount_kind = excluded.discount_kind, discount_bps = excluded.discount_bps,
      discount_cents = excluded.discount_cents, free_item_id = excluded.free_item_id, min_order_cents = excluded.min_order_cents, services = excluded.services, scope = excluded.scope, scope_ids = excluded.scope_ids,
      dow = excluded.dow, hours_from = excluded.hours_from, hours_until = excluded.hours_until, audience = excluded.audience, inactive_days = excluded.inactive_days, max_uses = excluded.max_uses,
      max_uses_per_user = excluded.max_uses_per_user, valid_from = excluded.valid_from, valid_until = excluded.valid_until, is_auto = excluded.is_auto, is_visible = excluded.is_visible,
      stacks_with_promotions = excluded.stacks_with_promotions, updated_at = now()
    returning * into p;
  perform private.log_audit(p_restaurant_id, 'coupon.saved', 'promotion', p.id, 'Cupom salvo', null, jsonb_build_object('code', p.code));
  return private.money_reais_compat(to_jsonb(p), 'promotions');
end $function$;

CREATE OR REPLACE FUNCTION public.restaurant_upsert_promotion(p_restaurant_id uuid, p_promotion_id uuid, p_code text, p_title text, p_type text, p_discount_value numeric, p_valid_from timestamp with time zone, p_valid_until timestamp with time zone, p_description text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_row record;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner', 'manager']::public.user_roles_role_enum[]
  );

  if p_promotion_id is null then
    insert into public.promotions (
      restaurant_id, code, title, description, type, status, discount_value,
      current_uses, max_uses_per_user, valid_from, valid_until, created_at, updated_at
    )
    values (
      p_restaurant_id, p_code, p_title, p_description, p_type, 'active', p_discount_value,
      0, 1, p_valid_from, p_valid_until, now(), now()
    )
    returning * into v_row;
  else
    update public.promotions
    set code = p_code, title = p_title, description = p_description, type = p_type,
        discount_value = p_discount_value, valid_from = p_valid_from, valid_until = p_valid_until,
        updated_at = now()
    where id = p_promotion_id and restaurant_id = p_restaurant_id
    returning * into v_row;
  end if;

  return private.money_reais_compat(to_jsonb(v_row), 'promotions');
end;
$function$;

CREATE OR REPLACE FUNCTION public.restaurant_upsert_service_configs(p_restaurant_id uuid, p_configs jsonb, p_primary_service_type text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_config jsonb;
  v_type text;
  v_active boolean;
  v_active_count integer;
  v_primary_features jsonb := '{}'::jsonb;
  v_models public.noowe_service_model[];
  v_result jsonb;
begin
  perform private.require_restaurant_role(
    p_restaurant_id,
    array['owner','manager']::public.user_roles_role_enum[]
  );

  if jsonb_typeof(p_configs) <> 'array' or jsonb_array_length(p_configs) = 0 then
    raise exception 'At least one service configuration is required' using errcode = '22023';
  end if;

  if p_primary_service_type not in ('fine_dining', 'casual_dining', 'quick_service') then
    raise exception 'Primary service type is not supported by the customer app' using errcode = '22023';
  end if;

  if (
    select count(*) from jsonb_array_elements(p_configs)
  ) <> (
    select count(distinct value->>'service_type') from jsonb_array_elements(p_configs)
  ) then
    raise exception 'Duplicate service type configuration' using errcode = '22023';
  end if;

  select count(*) into v_active_count
  from jsonb_array_elements(p_configs) item
  where coalesce((item->>'is_active')::boolean, false);

  if v_active_count = 0 then
    raise exception 'At least one service type must remain active' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_configs) item
    where coalesce((item->>'is_active')::boolean, false)
      and item->>'service_type' not in ('fine_dining', 'casual_dining', 'quick_service')
  ) then
    raise exception 'Only customer-app supported service types can be active' using errcode = '22023';
  end if;

  if not exists (
    select 1 from jsonb_array_elements(p_configs) item
    where item->>'service_type' = p_primary_service_type
      and coalesce((item->>'is_active')::boolean, false)
  ) then
    raise exception 'Primary service type must be active' using errcode = '22023';
  end if;

  for v_config in select value from jsonb_array_elements(p_configs)
  loop
    v_type := v_config->>'service_type';
    v_active := coalesce((v_config->>'is_active')::boolean, false);

    if v_type not in (
      'fine_dining', 'casual_dining', 'quick_service', 'fast_casual',
      'cafe_bakery', 'buffet', 'pub_bar', 'drive_thru', 'food_truck',
      'chefs_table', 'club'
    ) then
      raise exception 'Invalid service type: %', v_type using errcode = '22023';
    end if;

    update public.restaurant_service_configs
    set is_active = v_active,
        config_metadata = coalesce(v_config->'config_metadata', '{}'::jsonb),
        updated_at = now()
    where restaurant_id = p_restaurant_id and service_type = v_type;

    if not found then
      insert into public.restaurant_service_configs (
        restaurant_id, service_type, is_active, config_metadata, created_at, updated_at
      ) values (
        p_restaurant_id, v_type, v_active,
        coalesce(v_config->'config_metadata', '{}'::jsonb), now(), now()
      );
    end if;
  end loop;

  update public.restaurant_service_configs c
  set is_active = false, updated_at = now()
  where c.restaurant_id = p_restaurant_id
    and not exists (
      select 1 from jsonb_array_elements(p_configs) item
      where item->>'service_type' = c.service_type
    );

  select coalesce(item->'config_metadata'->'features', '{}'::jsonb)
  into v_primary_features
  from jsonb_array_elements(p_configs) item
  where item->>'service_type' = p_primary_service_type
  limit 1;

  select array_agg((item->>'service_type')::public.noowe_service_model order by item->>'service_type')
  into v_models
  from jsonb_array_elements(p_configs) item
  where coalesce((item->>'is_active')::boolean, false);

  update public.restaurants
  set service_type = p_primary_service_type,
      service_config = coalesce(service_config, '{}'::jsonb) || jsonb_build_object(
        'primary_type', p_primary_service_type,
        'active_types', (
          select coalesce(jsonb_agg(item->>'service_type'), '[]'::jsonb)
          from jsonb_array_elements(p_configs) item
          where coalesce((item->>'is_active')::boolean, false)
        ),
        'feature_overrides', coalesce(v_primary_features, '{}'::jsonb)
      ),
      updated_at = now()
  where id = p_restaurant_id;

  if v_models && array['fine_dining', 'casual_dining']::public.noowe_service_model[]
     and not coalesce((v_primary_features->>'reservations')::boolean, true)
     and not coalesce((v_primary_features->>'virtualQueue')::boolean, true) then
    raise exception 'Room service models need reservations or the virtual queue enabled'
      using errcode = '22023';
  end if;

  insert into public.restaurant_model_configs (
    restaurant_id,
    service_models,
    reservation_enabled,
    queue_enabled,
    guest_link_enabled,
    queue_as_primary_entry,
    family_mode_enabled,
    tip_allocation,
    loyalty_mode
  ) values (
    p_restaurant_id,
    v_models,
    coalesce((v_primary_features->>'reservations')::boolean, true),
    coalesce((v_primary_features->>'virtualQueue')::boolean, true),
    v_models && array['fine_dining', 'casual_dining']::public.noowe_service_model[],
    'casual_dining'::public.noowe_service_model = any(v_models)
      and coalesce((v_primary_features->>'virtualQueue')::boolean, true),
    'casual_dining'::public.noowe_service_model = any(v_models),
    case when 'casual_dining'::public.noowe_service_model = any(v_models)
      then 'team_pool'::public.noowe_tip_allocation
      else 'table_waiter'::public.noowe_tip_allocation
    end,
    case
      when 'quick_service'::public.noowe_service_model = any(v_models)
        and v_models && array['fine_dining', 'casual_dining']::public.noowe_service_model[]
        then 'mixed'::public.noowe_loyalty_mode
      when 'quick_service'::public.noowe_service_model = any(v_models)
        then 'stamps'::public.noowe_loyalty_mode
      when 'fine_dining'::public.noowe_service_model = any(v_models)
        then 'tiers'::public.noowe_loyalty_mode
      else 'points'::public.noowe_loyalty_mode
    end
  )
  on conflict (restaurant_id) do update
    set service_models = excluded.service_models,
        reservation_enabled = excluded.reservation_enabled,
        queue_enabled = excluded.queue_enabled,
        queue_as_primary_entry = excluded.queue_as_primary_entry;

  select coalesce(jsonb_agg(private.money_reais_compat(to_jsonb(c), 'restaurant_service_configs') order by c.service_type), '[]'::jsonb)
  into v_result
  from public.restaurant_service_configs c
  where c.restaurant_id = p_restaurant_id;

  return v_result;
end;
$function$;
