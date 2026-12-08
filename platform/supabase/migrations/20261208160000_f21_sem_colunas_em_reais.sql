-- F21, fim: as colunas em reais saem. Publicar junto dos builds 28/38 (os builds anteriores expiraram).
-- Antes: pgTAP completo verde com 20261208150000 aplicada. Dinheiro fica só em centavos (invariante 1).

drop trigger if exists a_money_cents_sync on public.approvals;
drop trigger if exists a_money_cents_sync on public.bills;
drop trigger if exists a_money_cents_sync on public.cash_register_movements;
drop trigger if exists a_money_cents_sync on public.cash_register_sessions;
drop trigger if exists a_money_cents_sync on public.casual_dining_receipts;
drop trigger if exists a_money_cents_sync on public.customer_profiles;
drop trigger if exists a_money_cents_sync on public.financial_transactions;
drop trigger if exists a_money_cents_sync on public.gateway_transactions;
drop trigger if exists a_money_cents_sync on public.loyalty_programs;
drop trigger if exists a_money_cents_sync on public.menu_items;
drop trigger if exists a_money_cents_sync on public.order_guests;
drop trigger if exists a_money_cents_sync on public.order_items;
drop trigger if exists a_money_cents_sync on public.orders;
drop trigger if exists a_money_cents_sync on public.payment_splits;
drop trigger if exists a_money_cents_sync on public.promotions;
drop trigger if exists a_money_cents_sync on public.receipts;
drop trigger if exists a_money_cents_sync on public.restaurant_service_configs;
drop trigger if exists a_money_cents_sync on public.table_sessions;
drop trigger if exists a_money_cents_sync on public.tips;
drop trigger if exists a_money_cents_sync on public.wallet_transactions;
drop trigger if exists a_money_cents_sync on public.wallets;
drop function if exists private.money_cents_sync();

-- O default que só a coluna em reais tinha passa para os centavos (x100); sem isto, quem omite o valor ganha null.
alter table public.order_items alter column unit_price_cents set default 0, alter column total_price_cents set default 0;
alter table public.orders alter column tax_cents set default 0;
alter table public.approvals alter column amount_cents set default 0;
alter table public.table_sessions alter column total_spent_cents set default 0;
alter table public.casual_dining_receipts alter column service_fee_cents set default 0, alter column discount_cents set default 0,
  alter column tip_cents set default 0, alter column cashback_cents set default 0;
alter table public.wallets alter column balance_cents set default 0, alter column max_balance_cents set default 10000000,
  alter column daily_limit_cents set default 500000, alter column monthly_limit_cents set default 3000000;

alter table public.approvals drop column amount;
alter table public.bills drop column amount;
alter table public.cash_register_movements drop column amount;
alter table public.cash_register_sessions drop column opening_balance, drop column expected_balance, drop column actual_balance, drop column difference;
alter table public.casual_dining_receipts drop column subtotal, drop column service_fee, drop column discount, drop column tip, drop column total, drop column cashback;
alter table public.customer_profiles drop column total_spent, drop column avg_ticket;
alter table public.financial_transactions drop column amount;
alter table public.gateway_transactions drop column amount;
alter table public.loyalty_programs drop column total_spent;
alter table public.menu_items drop column price, drop column original_price;
alter table public.order_guests drop column amount_due, drop column amount_paid;
alter table public.order_items drop column unit_price, drop column total_price;
alter table public.orders drop column subtotal, drop column total_amount, drop column discount_amount, drop column tip_amount, drop column tax_amount;
alter table public.payment_splits drop column amount_due, drop column amount_paid, drop column custom_amount, drop column service_charge, drop column tip_amount;
alter table public.promotions drop column min_order_value;
alter table public.receipts drop column subtotal, drop column service_fee, drop column tip, drop column total;
alter table public.restaurant_service_configs drop column fixed_price, drop column price_per_kg;
alter table public.table_sessions drop column total_amount, drop column total_spent;
alter table public.tips drop column amount;
alter table public.wallet_transactions drop column amount, drop column balance_before, drop column balance_after;
alter table public.wallets drop column balance, drop column daily_limit, drop column max_balance, drop column monthly_limit;
