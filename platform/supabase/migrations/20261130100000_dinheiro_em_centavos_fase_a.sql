-- F2-1, fase A (29/11): todo valor em dinheiro passa a existir em centavos (bigint) e fica sempre preenchido.
--
-- O que muda:
--   1. Coluna `_cents` nova onde ainda não havia (cardápio, comanda, carteira, CRM e tabelas antigas).
--   2. Backfill: centavos vazios recebem o valor em reais; nenhum valor tem fração de centavo (conferido em 29/11).
--      Quatro pedidos de semente de agosto tinham tip_cents = 0 com a gorjeta só em reais; o total em centavos só
--      fecha com a gorjeta, então ela vai para os centavos.
--   3. Gatilho de sincronia por tabela: centavos mandam. Escritor que grava só reais (place_order, por exemplo)
--      passa a produzir centavos; escritor que grava centavos atualiza os reais, que seguem existindo para os apps
--      já instalados.
-- approvals.amount_cents fica de fora: é coluna gerada a partir de amount, sempre igual.
-- Fase B (outro PR, depois de um build novo): tirar as colunas em reais. Só então o invariante 1 fica completo.

create or replace function private.money_cents_sync()
returns trigger language plpgsql set search_path = pg_temp as $$
-- Argumentos: pares (coluna em reais, coluna em centavos). Centavos mandam; reais acompanham.
declare n jsonb := to_jsonb(new); o jsonb; i integer; v_num text; v_cents text;
begin
  if tg_op = 'UPDATE' then o := to_jsonb(old); end if;
  for i in 0 .. tg_nargs / 2 - 1 loop
    v_num := tg_argv[i * 2]; v_cents := tg_argv[i * 2 + 1];
    if (tg_op = 'INSERT' and n->>v_cents is not null)
       or (tg_op = 'UPDATE' and (n->v_cents) is distinct from (o->v_cents)) then
      n := jsonb_set(n, array[v_num], case when n->>v_cents is null then 'null'::jsonb
        else to_jsonb(round((n->>v_cents)::numeric / 100, 2)) end);
    elsif n->>v_num is not null and (tg_op = 'INSERT' or (n->v_num) is distinct from (o->v_num)) then
      n := jsonb_set(n, array[v_cents], to_jsonb(round((n->>v_num)::numeric * 100)::bigint));
    end if;
  end loop;
  new := jsonb_populate_record(new, n);
  return new;
end $$;

-- 1. Colunas novas em centavos.
alter table public.orders add column if not exists tax_cents bigint;
alter table public.menu_items add column if not exists price_cents bigint;
alter table public.menu_items add column if not exists original_price_cents bigint;
alter table public.table_sessions add column if not exists total_amount_cents bigint;
alter table public.table_sessions add column if not exists total_spent_cents bigint;
alter table public.customer_profiles add column if not exists total_spent_cents bigint;
alter table public.customer_profiles add column if not exists avg_ticket_cents bigint;
alter table public.loyalty_programs add column if not exists total_spent_cents bigint;
alter table public.wallets add column if not exists balance_cents bigint;
alter table public.wallets add column if not exists daily_limit_cents bigint;
alter table public.wallets add column if not exists max_balance_cents bigint;
alter table public.wallets add column if not exists monthly_limit_cents bigint;
alter table public.wallet_transactions add column if not exists amount_cents bigint;
alter table public.wallet_transactions add column if not exists balance_before_cents bigint;
alter table public.wallet_transactions add column if not exists balance_after_cents bigint;
alter table public.casual_dining_receipts add column if not exists subtotal_cents bigint;
alter table public.casual_dining_receipts add column if not exists service_fee_cents bigint;
alter table public.casual_dining_receipts add column if not exists discount_cents bigint;
alter table public.casual_dining_receipts add column if not exists tip_cents bigint;
alter table public.casual_dining_receipts add column if not exists total_cents bigint;
alter table public.casual_dining_receipts add column if not exists cashback_cents bigint;
alter table public.receipts add column if not exists subtotal_cents bigint;
alter table public.receipts add column if not exists service_fee_cents bigint;
alter table public.receipts add column if not exists tip_cents bigint;
alter table public.receipts add column if not exists total_cents bigint;
alter table public.bills add column if not exists amount_cents bigint;
alter table public.tips add column if not exists amount_cents bigint;
alter table public.financial_transactions add column if not exists amount_cents bigint;
alter table public.payment_splits add column if not exists amount_due_cents bigint;
alter table public.payment_splits add column if not exists amount_paid_cents bigint;
alter table public.payment_splits add column if not exists custom_amount_cents bigint;
alter table public.payment_splits add column if not exists service_charge_cents bigint;
alter table public.payment_splits add column if not exists tip_amount_cents bigint;
alter table public.order_guests add column if not exists amount_due_cents bigint;
alter table public.order_guests add column if not exists amount_paid_cents bigint;
alter table public.restaurant_service_configs add column if not exists fixed_price_cents bigint;
alter table public.restaurant_service_configs add column if not exists price_per_kg_cents bigint;

-- 2. Backfill sem disparar os outros gatilhos das tabelas (eventos, avisos, KDS): só os valores mudam.
do $$
declare t text;
begin
  foreach t in array array['orders', 'order_items', 'gateway_transactions', 'cash_register_movements', 'cash_register_sessions', 'promotions', 'menu_items', 'table_sessions', 'customer_profiles', 'loyalty_programs', 'wallets', 'wallet_transactions', 'casual_dining_receipts', 'receipts', 'bills', 'tips', 'financial_transactions', 'payment_splits', 'order_guests', 'restaurant_service_configs'] loop
    execute format('alter table public.%I disable trigger user', t);
  end loop;
end $$;
update public.orders set tip_cents = round(tip_amount * 100)::bigint
  where tip_cents = 0 and coalesce(tip_amount, 0) > 0
    and total_cents = coalesce(subtotal_cents, 0) + coalesce(service_fee_cents, 0) + round(tip_amount * 100) - coalesce(discount_cents, 0);
update public.orders set subtotal_cents = coalesce(subtotal_cents, round(subtotal * 100)::bigint), total_cents = coalesce(total_cents, round(total_amount * 100)::bigint), discount_cents = coalesce(discount_cents, round(discount_amount * 100)::bigint), tip_cents = coalesce(tip_cents, round(tip_amount * 100)::bigint), tax_cents = coalesce(tax_cents, round(tax_amount * 100)::bigint) where (subtotal_cents is null and subtotal is not null) or (total_cents is null and total_amount is not null) or (discount_cents is null and discount_amount is not null) or (tip_cents is null and tip_amount is not null) or (tax_cents is null and tax_amount is not null);
update public.orders set subtotal = round(subtotal_cents::numeric / 100, 2) where subtotal_cents is not null and subtotal is distinct from round(subtotal_cents::numeric / 100, 2) and subtotal is not null;
update public.orders set total_amount = round(total_cents::numeric / 100, 2) where total_cents is not null and total_amount is distinct from round(total_cents::numeric / 100, 2) and total_amount is not null;
update public.orders set discount_amount = round(discount_cents::numeric / 100, 2) where discount_cents is not null and discount_amount is distinct from round(discount_cents::numeric / 100, 2) and discount_amount is not null;
update public.orders set tip_amount = round(tip_cents::numeric / 100, 2) where tip_cents is not null and tip_amount is distinct from round(tip_cents::numeric / 100, 2) and tip_amount is not null;
update public.orders set tax_amount = round(tax_cents::numeric / 100, 2) where tax_cents is not null and tax_amount is distinct from round(tax_cents::numeric / 100, 2) and tax_amount is not null;
update public.order_items set unit_price_cents = coalesce(unit_price_cents, round(unit_price * 100)::bigint), total_price_cents = coalesce(total_price_cents, round(total_price * 100)::bigint) where (unit_price_cents is null and unit_price is not null) or (total_price_cents is null and total_price is not null);
update public.order_items set unit_price = round(unit_price_cents::numeric / 100, 2) where unit_price_cents is not null and unit_price is distinct from round(unit_price_cents::numeric / 100, 2) and unit_price is not null;
update public.order_items set total_price = round(total_price_cents::numeric / 100, 2) where total_price_cents is not null and total_price is distinct from round(total_price_cents::numeric / 100, 2) and total_price is not null;
update public.gateway_transactions set amount_cents = coalesce(amount_cents, round(amount * 100)::bigint) where (amount_cents is null and amount is not null);
update public.gateway_transactions set amount = round(amount_cents::numeric / 100, 2) where amount_cents is not null and amount is distinct from round(amount_cents::numeric / 100, 2) and amount is not null;
update public.cash_register_movements set amount_cents = coalesce(amount_cents, round(amount * 100)::bigint) where (amount_cents is null and amount is not null);
update public.cash_register_movements set amount = round(amount_cents::numeric / 100, 2) where amount_cents is not null and amount is distinct from round(amount_cents::numeric / 100, 2) and amount is not null;
update public.cash_register_sessions set opening_cents = coalesce(opening_cents, round(opening_balance * 100)::bigint), expected_cents = coalesce(expected_cents, round(expected_balance * 100)::bigint), counted_cents = coalesce(counted_cents, round(actual_balance * 100)::bigint), difference_cents = coalesce(difference_cents, round(difference * 100)::bigint) where (opening_cents is null and opening_balance is not null) or (expected_cents is null and expected_balance is not null) or (counted_cents is null and actual_balance is not null) or (difference_cents is null and difference is not null);
update public.cash_register_sessions set opening_balance = round(opening_cents::numeric / 100, 2) where opening_cents is not null and opening_balance is distinct from round(opening_cents::numeric / 100, 2) and opening_balance is not null;
update public.cash_register_sessions set expected_balance = round(expected_cents::numeric / 100, 2) where expected_cents is not null and expected_balance is distinct from round(expected_cents::numeric / 100, 2) and expected_balance is not null;
update public.cash_register_sessions set actual_balance = round(counted_cents::numeric / 100, 2) where counted_cents is not null and actual_balance is distinct from round(counted_cents::numeric / 100, 2) and actual_balance is not null;
update public.cash_register_sessions set difference = round(difference_cents::numeric / 100, 2) where difference_cents is not null and difference is distinct from round(difference_cents::numeric / 100, 2) and difference is not null;
update public.promotions set min_order_cents = coalesce(min_order_cents, round(min_order_value * 100)::bigint) where (min_order_cents is null and min_order_value is not null);
update public.promotions set min_order_value = round(min_order_cents::numeric / 100, 2) where min_order_cents is not null and min_order_value is distinct from round(min_order_cents::numeric / 100, 2) and min_order_value is not null;
update public.menu_items set price_cents = coalesce(price_cents, round(price * 100)::bigint), original_price_cents = coalesce(original_price_cents, round(original_price * 100)::bigint) where (price_cents is null and price is not null) or (original_price_cents is null and original_price is not null);
update public.menu_items set price = round(price_cents::numeric / 100, 2) where price_cents is not null and price is distinct from round(price_cents::numeric / 100, 2) and price is not null;
update public.menu_items set original_price = round(original_price_cents::numeric / 100, 2) where original_price_cents is not null and original_price is distinct from round(original_price_cents::numeric / 100, 2) and original_price is not null;
update public.table_sessions set total_amount_cents = coalesce(total_amount_cents, round(total_amount * 100)::bigint), total_spent_cents = coalesce(total_spent_cents, round(total_spent * 100)::bigint) where (total_amount_cents is null and total_amount is not null) or (total_spent_cents is null and total_spent is not null);
update public.table_sessions set total_amount = round(total_amount_cents::numeric / 100, 2) where total_amount_cents is not null and total_amount is distinct from round(total_amount_cents::numeric / 100, 2) and total_amount is not null;
update public.table_sessions set total_spent = round(total_spent_cents::numeric / 100, 2) where total_spent_cents is not null and total_spent is distinct from round(total_spent_cents::numeric / 100, 2) and total_spent is not null;
update public.customer_profiles set total_spent_cents = coalesce(total_spent_cents, round(total_spent * 100)::bigint), avg_ticket_cents = coalesce(avg_ticket_cents, round(avg_ticket * 100)::bigint) where (total_spent_cents is null and total_spent is not null) or (avg_ticket_cents is null and avg_ticket is not null);
update public.customer_profiles set total_spent = round(total_spent_cents::numeric / 100, 2) where total_spent_cents is not null and total_spent is distinct from round(total_spent_cents::numeric / 100, 2) and total_spent is not null;
update public.customer_profiles set avg_ticket = round(avg_ticket_cents::numeric / 100, 2) where avg_ticket_cents is not null and avg_ticket is distinct from round(avg_ticket_cents::numeric / 100, 2) and avg_ticket is not null;
update public.loyalty_programs set total_spent_cents = coalesce(total_spent_cents, round(total_spent * 100)::bigint) where (total_spent_cents is null and total_spent is not null);
update public.loyalty_programs set total_spent = round(total_spent_cents::numeric / 100, 2) where total_spent_cents is not null and total_spent is distinct from round(total_spent_cents::numeric / 100, 2) and total_spent is not null;
update public.wallets set balance_cents = coalesce(balance_cents, round(balance * 100)::bigint), daily_limit_cents = coalesce(daily_limit_cents, round(daily_limit * 100)::bigint), max_balance_cents = coalesce(max_balance_cents, round(max_balance * 100)::bigint), monthly_limit_cents = coalesce(monthly_limit_cents, round(monthly_limit * 100)::bigint) where (balance_cents is null and balance is not null) or (daily_limit_cents is null and daily_limit is not null) or (max_balance_cents is null and max_balance is not null) or (monthly_limit_cents is null and monthly_limit is not null);
update public.wallets set balance = round(balance_cents::numeric / 100, 2) where balance_cents is not null and balance is distinct from round(balance_cents::numeric / 100, 2) and balance is not null;
update public.wallets set daily_limit = round(daily_limit_cents::numeric / 100, 2) where daily_limit_cents is not null and daily_limit is distinct from round(daily_limit_cents::numeric / 100, 2) and daily_limit is not null;
update public.wallets set max_balance = round(max_balance_cents::numeric / 100, 2) where max_balance_cents is not null and max_balance is distinct from round(max_balance_cents::numeric / 100, 2) and max_balance is not null;
update public.wallets set monthly_limit = round(monthly_limit_cents::numeric / 100, 2) where monthly_limit_cents is not null and monthly_limit is distinct from round(monthly_limit_cents::numeric / 100, 2) and monthly_limit is not null;
update public.wallet_transactions set amount_cents = coalesce(amount_cents, round(amount * 100)::bigint), balance_before_cents = coalesce(balance_before_cents, round(balance_before * 100)::bigint), balance_after_cents = coalesce(balance_after_cents, round(balance_after * 100)::bigint) where (amount_cents is null and amount is not null) or (balance_before_cents is null and balance_before is not null) or (balance_after_cents is null and balance_after is not null);
update public.wallet_transactions set amount = round(amount_cents::numeric / 100, 2) where amount_cents is not null and amount is distinct from round(amount_cents::numeric / 100, 2) and amount is not null;
update public.wallet_transactions set balance_before = round(balance_before_cents::numeric / 100, 2) where balance_before_cents is not null and balance_before is distinct from round(balance_before_cents::numeric / 100, 2) and balance_before is not null;
update public.wallet_transactions set balance_after = round(balance_after_cents::numeric / 100, 2) where balance_after_cents is not null and balance_after is distinct from round(balance_after_cents::numeric / 100, 2) and balance_after is not null;
update public.casual_dining_receipts set subtotal_cents = coalesce(subtotal_cents, round(subtotal * 100)::bigint), service_fee_cents = coalesce(service_fee_cents, round(service_fee * 100)::bigint), discount_cents = coalesce(discount_cents, round(discount * 100)::bigint), tip_cents = coalesce(tip_cents, round(tip * 100)::bigint), total_cents = coalesce(total_cents, round(total * 100)::bigint), cashback_cents = coalesce(cashback_cents, round(cashback * 100)::bigint) where (subtotal_cents is null and subtotal is not null) or (service_fee_cents is null and service_fee is not null) or (discount_cents is null and discount is not null) or (tip_cents is null and tip is not null) or (total_cents is null and total is not null) or (cashback_cents is null and cashback is not null);
update public.casual_dining_receipts set subtotal = round(subtotal_cents::numeric / 100, 2) where subtotal_cents is not null and subtotal is distinct from round(subtotal_cents::numeric / 100, 2) and subtotal is not null;
update public.casual_dining_receipts set service_fee = round(service_fee_cents::numeric / 100, 2) where service_fee_cents is not null and service_fee is distinct from round(service_fee_cents::numeric / 100, 2) and service_fee is not null;
update public.casual_dining_receipts set discount = round(discount_cents::numeric / 100, 2) where discount_cents is not null and discount is distinct from round(discount_cents::numeric / 100, 2) and discount is not null;
update public.casual_dining_receipts set tip = round(tip_cents::numeric / 100, 2) where tip_cents is not null and tip is distinct from round(tip_cents::numeric / 100, 2) and tip is not null;
update public.casual_dining_receipts set total = round(total_cents::numeric / 100, 2) where total_cents is not null and total is distinct from round(total_cents::numeric / 100, 2) and total is not null;
update public.casual_dining_receipts set cashback = round(cashback_cents::numeric / 100, 2) where cashback_cents is not null and cashback is distinct from round(cashback_cents::numeric / 100, 2) and cashback is not null;
update public.receipts set subtotal_cents = coalesce(subtotal_cents, round(subtotal * 100)::bigint), service_fee_cents = coalesce(service_fee_cents, round(service_fee * 100)::bigint), tip_cents = coalesce(tip_cents, round(tip * 100)::bigint), total_cents = coalesce(total_cents, round(total * 100)::bigint) where (subtotal_cents is null and subtotal is not null) or (service_fee_cents is null and service_fee is not null) or (tip_cents is null and tip is not null) or (total_cents is null and total is not null);
update public.receipts set subtotal = round(subtotal_cents::numeric / 100, 2) where subtotal_cents is not null and subtotal is distinct from round(subtotal_cents::numeric / 100, 2) and subtotal is not null;
update public.receipts set service_fee = round(service_fee_cents::numeric / 100, 2) where service_fee_cents is not null and service_fee is distinct from round(service_fee_cents::numeric / 100, 2) and service_fee is not null;
update public.receipts set tip = round(tip_cents::numeric / 100, 2) where tip_cents is not null and tip is distinct from round(tip_cents::numeric / 100, 2) and tip is not null;
update public.receipts set total = round(total_cents::numeric / 100, 2) where total_cents is not null and total is distinct from round(total_cents::numeric / 100, 2) and total is not null;
update public.bills set amount_cents = coalesce(amount_cents, round(amount * 100)::bigint) where (amount_cents is null and amount is not null);
update public.bills set amount = round(amount_cents::numeric / 100, 2) where amount_cents is not null and amount is distinct from round(amount_cents::numeric / 100, 2) and amount is not null;
update public.tips set amount_cents = coalesce(amount_cents, round(amount * 100)::bigint) where (amount_cents is null and amount is not null);
update public.tips set amount = round(amount_cents::numeric / 100, 2) where amount_cents is not null and amount is distinct from round(amount_cents::numeric / 100, 2) and amount is not null;
update public.financial_transactions set amount_cents = coalesce(amount_cents, round(amount * 100)::bigint) where (amount_cents is null and amount is not null);
update public.financial_transactions set amount = round(amount_cents::numeric / 100, 2) where amount_cents is not null and amount is distinct from round(amount_cents::numeric / 100, 2) and amount is not null;
update public.payment_splits set amount_due_cents = coalesce(amount_due_cents, round(amount_due * 100)::bigint), amount_paid_cents = coalesce(amount_paid_cents, round(amount_paid * 100)::bigint), custom_amount_cents = coalesce(custom_amount_cents, round(custom_amount * 100)::bigint), service_charge_cents = coalesce(service_charge_cents, round(service_charge * 100)::bigint), tip_amount_cents = coalesce(tip_amount_cents, round(tip_amount * 100)::bigint) where (amount_due_cents is null and amount_due is not null) or (amount_paid_cents is null and amount_paid is not null) or (custom_amount_cents is null and custom_amount is not null) or (service_charge_cents is null and service_charge is not null) or (tip_amount_cents is null and tip_amount is not null);
update public.payment_splits set amount_due = round(amount_due_cents::numeric / 100, 2) where amount_due_cents is not null and amount_due is distinct from round(amount_due_cents::numeric / 100, 2) and amount_due is not null;
update public.payment_splits set amount_paid = round(amount_paid_cents::numeric / 100, 2) where amount_paid_cents is not null and amount_paid is distinct from round(amount_paid_cents::numeric / 100, 2) and amount_paid is not null;
update public.payment_splits set custom_amount = round(custom_amount_cents::numeric / 100, 2) where custom_amount_cents is not null and custom_amount is distinct from round(custom_amount_cents::numeric / 100, 2) and custom_amount is not null;
update public.payment_splits set service_charge = round(service_charge_cents::numeric / 100, 2) where service_charge_cents is not null and service_charge is distinct from round(service_charge_cents::numeric / 100, 2) and service_charge is not null;
update public.payment_splits set tip_amount = round(tip_amount_cents::numeric / 100, 2) where tip_amount_cents is not null and tip_amount is distinct from round(tip_amount_cents::numeric / 100, 2) and tip_amount is not null;
update public.order_guests set amount_due_cents = coalesce(amount_due_cents, round(amount_due * 100)::bigint), amount_paid_cents = coalesce(amount_paid_cents, round(amount_paid * 100)::bigint) where (amount_due_cents is null and amount_due is not null) or (amount_paid_cents is null and amount_paid is not null);
update public.order_guests set amount_due = round(amount_due_cents::numeric / 100, 2) where amount_due_cents is not null and amount_due is distinct from round(amount_due_cents::numeric / 100, 2) and amount_due is not null;
update public.order_guests set amount_paid = round(amount_paid_cents::numeric / 100, 2) where amount_paid_cents is not null and amount_paid is distinct from round(amount_paid_cents::numeric / 100, 2) and amount_paid is not null;
update public.restaurant_service_configs set fixed_price_cents = coalesce(fixed_price_cents, round(fixed_price * 100)::bigint), price_per_kg_cents = coalesce(price_per_kg_cents, round(price_per_kg * 100)::bigint) where (fixed_price_cents is null and fixed_price is not null) or (price_per_kg_cents is null and price_per_kg is not null);
update public.restaurant_service_configs set fixed_price = round(fixed_price_cents::numeric / 100, 2) where fixed_price_cents is not null and fixed_price is distinct from round(fixed_price_cents::numeric / 100, 2) and fixed_price is not null;
update public.restaurant_service_configs set price_per_kg = round(price_per_kg_cents::numeric / 100, 2) where price_per_kg_cents is not null and price_per_kg is distinct from round(price_per_kg_cents::numeric / 100, 2) and price_per_kg is not null;
do $$
declare t text;
begin
  foreach t in array array['orders', 'order_items', 'gateway_transactions', 'cash_register_movements', 'cash_register_sessions', 'promotions', 'menu_items', 'table_sessions', 'customer_profiles', 'loyalty_programs', 'wallets', 'wallet_transactions', 'casual_dining_receipts', 'receipts', 'bills', 'tips', 'financial_transactions', 'payment_splits', 'order_guests', 'restaurant_service_configs'] loop
    execute format('alter table public.%I enable trigger user', t);
  end loop;
end $$;

-- 3. Gatilho de sincronia. Em order_items ele substitui o order_items_fill_cents, que só ia de reais para centavos.
drop trigger if exists order_items_fill_cents on public.order_items;
drop trigger if exists a_money_cents_sync on public.orders;
create trigger a_money_cents_sync before insert or update on public.orders for each row execute function private.money_cents_sync('subtotal', 'subtotal_cents', 'total_amount', 'total_cents', 'discount_amount', 'discount_cents', 'tip_amount', 'tip_cents', 'tax_amount', 'tax_cents');
drop trigger if exists a_money_cents_sync on public.order_items;
create trigger a_money_cents_sync before insert or update on public.order_items for each row execute function private.money_cents_sync('unit_price', 'unit_price_cents', 'total_price', 'total_price_cents');
drop trigger if exists a_money_cents_sync on public.gateway_transactions;
create trigger a_money_cents_sync before insert or update on public.gateway_transactions for each row execute function private.money_cents_sync('amount', 'amount_cents');
drop trigger if exists a_money_cents_sync on public.cash_register_movements;
create trigger a_money_cents_sync before insert or update on public.cash_register_movements for each row execute function private.money_cents_sync('amount', 'amount_cents');
drop trigger if exists a_money_cents_sync on public.cash_register_sessions;
create trigger a_money_cents_sync before insert or update on public.cash_register_sessions for each row execute function private.money_cents_sync('opening_balance', 'opening_cents', 'expected_balance', 'expected_cents', 'actual_balance', 'counted_cents', 'difference', 'difference_cents');
drop trigger if exists a_money_cents_sync on public.promotions;
create trigger a_money_cents_sync before insert or update on public.promotions for each row execute function private.money_cents_sync('min_order_value', 'min_order_cents');
drop trigger if exists a_money_cents_sync on public.menu_items;
create trigger a_money_cents_sync before insert or update on public.menu_items for each row execute function private.money_cents_sync('price', 'price_cents', 'original_price', 'original_price_cents');
drop trigger if exists a_money_cents_sync on public.table_sessions;
create trigger a_money_cents_sync before insert or update on public.table_sessions for each row execute function private.money_cents_sync('total_amount', 'total_amount_cents', 'total_spent', 'total_spent_cents');
drop trigger if exists a_money_cents_sync on public.customer_profiles;
create trigger a_money_cents_sync before insert or update on public.customer_profiles for each row execute function private.money_cents_sync('total_spent', 'total_spent_cents', 'avg_ticket', 'avg_ticket_cents');
drop trigger if exists a_money_cents_sync on public.loyalty_programs;
create trigger a_money_cents_sync before insert or update on public.loyalty_programs for each row execute function private.money_cents_sync('total_spent', 'total_spent_cents');
drop trigger if exists a_money_cents_sync on public.wallets;
create trigger a_money_cents_sync before insert or update on public.wallets for each row execute function private.money_cents_sync('balance', 'balance_cents', 'daily_limit', 'daily_limit_cents', 'max_balance', 'max_balance_cents', 'monthly_limit', 'monthly_limit_cents');
drop trigger if exists a_money_cents_sync on public.wallet_transactions;
create trigger a_money_cents_sync before insert or update on public.wallet_transactions for each row execute function private.money_cents_sync('amount', 'amount_cents', 'balance_before', 'balance_before_cents', 'balance_after', 'balance_after_cents');
drop trigger if exists a_money_cents_sync on public.casual_dining_receipts;
create trigger a_money_cents_sync before insert or update on public.casual_dining_receipts for each row execute function private.money_cents_sync('subtotal', 'subtotal_cents', 'service_fee', 'service_fee_cents', 'discount', 'discount_cents', 'tip', 'tip_cents', 'total', 'total_cents', 'cashback', 'cashback_cents');
drop trigger if exists a_money_cents_sync on public.receipts;
create trigger a_money_cents_sync before insert or update on public.receipts for each row execute function private.money_cents_sync('subtotal', 'subtotal_cents', 'service_fee', 'service_fee_cents', 'tip', 'tip_cents', 'total', 'total_cents');
drop trigger if exists a_money_cents_sync on public.bills;
create trigger a_money_cents_sync before insert or update on public.bills for each row execute function private.money_cents_sync('amount', 'amount_cents');
drop trigger if exists a_money_cents_sync on public.tips;
create trigger a_money_cents_sync before insert or update on public.tips for each row execute function private.money_cents_sync('amount', 'amount_cents');
drop trigger if exists a_money_cents_sync on public.financial_transactions;
create trigger a_money_cents_sync before insert or update on public.financial_transactions for each row execute function private.money_cents_sync('amount', 'amount_cents');
drop trigger if exists a_money_cents_sync on public.payment_splits;
create trigger a_money_cents_sync before insert or update on public.payment_splits for each row execute function private.money_cents_sync('amount_due', 'amount_due_cents', 'amount_paid', 'amount_paid_cents', 'custom_amount', 'custom_amount_cents', 'service_charge', 'service_charge_cents', 'tip_amount', 'tip_amount_cents');
drop trigger if exists a_money_cents_sync on public.order_guests;
create trigger a_money_cents_sync before insert or update on public.order_guests for each row execute function private.money_cents_sync('amount_due', 'amount_due_cents', 'amount_paid', 'amount_paid_cents');
drop trigger if exists a_money_cents_sync on public.restaurant_service_configs;
create trigger a_money_cents_sync before insert or update on public.restaurant_service_configs for each row execute function private.money_cents_sync('fixed_price', 'fixed_price_cents', 'price_per_kg', 'price_per_kg_cents');
