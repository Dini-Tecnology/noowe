-- Reteste de 27/11: MX-10 (desfazer cancelamento, comanda aberta com plano encerrado, fatura sem Asaas vence,
-- FUNDADOR ativo) e MX-11 (sem configuração fiscal = "Solicite a nota ao restaurante").
begin;
select plan(6);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002';
begin
  insert into _ctx values ('r', r), ('dono', 'c1000000-0000-4000-8000-000000000001');
  delete from private.noowe_promo_redemptions where restaurant_id = r;
  delete from public.subscription_invoices where restaurant_id = r;
  delete from public.restaurant_subscriptions where restaurant_id = r;
  insert into public.restaurant_subscriptions(restaurant_id, plan_code, billing_cycle, status, current_period_start, current_period_end)
    values (r, 'essencial', 'monthly', 'active', now() - interval '10 days', now() + interval '20 days');
end $$;

-- 1-2. Cancelar e desfazer: o plano segue, sem data de fim.
select pg_temp.act(pg_temp.ctx('dono'));
select public.restaurant_cancel_subscription(pg_temp.ctx('r'), 'Teste');
select public.restaurant_undo_cancel_subscription(pg_temp.ctx('r'));
select ok((select cancel_requested_at is null and cancel_reason is null from public.restaurant_subscriptions where restaurant_id = pg_temp.ctx('r'))
  and (public.restaurant_get_plan_summary(pg_temp.ctx('r')) ->> 'cancelAt') is null, 'Dono desfaz o cancelamento');
select is(pg_temp.state_of(format('select public.restaurant_undo_cancel_subscription(%L)', pg_temp.ctx('r'))), 'P0001',
  'sem cancelamento, nada a desfazer');

-- 3. Fatura vencida sem cobrança no Asaas também vence e avisa o Dono.
do $$
declare v uuid;
begin
  insert into public.subscription_invoices(restaurant_id, kind, period_start, period_end, subtotal_cents, total_cents, due_at)
    values (pg_temp.ctx('r'), 'renewal', now(), now() + interval '1 month', 19900, 19900, now() - interval '1 day') returning id into v;
  insert into _ctx values ('inv', v);
  perform private.subscription_tick();
end $$;
select is((select status from public.subscription_invoices where id = pg_temp.ctx('inv')), 'overdue', 'fatura sem provider_ref vence');

-- 4. Com pedidos suspensos, quem já está numa comanda aberta segue pedindo; sem comanda, não.
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); tbl jsonb; sid uuid;
begin
  insert into auth.users(id, email) values (a, a || '@mx10.test'), (b, b || '@mx10.test');
  perform pg_temp.act(pg_temp.ctx('dono'));
  tbl := public.restaurant_create_table(pg_temp.ctx('r'), 'test-mx10-' || a, 4);
  perform pg_temp.act(a);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  insert into private.restaurant_billing_flags(restaurant_id, billing_hidden, orders_suspended) values (pg_temp.ctx('r'), true, true)
    on conflict (restaurant_id) do update set billing_hidden = true, orders_suspended = true;
  insert into _ctx values ('a', a), ('b', b), ('t', (tbl->>'id')::uuid);
end $$;
select ok(pg_temp.state_of(format('insert into public.orders(restaurant_id, customer_id, table_id, status) values (%L, %L, %L, %L)',
    pg_temp.ctx('r'), pg_temp.ctx('a'), pg_temp.ctx('t'), 'pending')) = 'ok'
  and pg_temp.state_of(format('insert into public.orders(restaurant_id, customer_id, table_id, status) values (%L, %L, %L, %L)',
    pg_temp.ctx('r'), pg_temp.ctx('b'), pg_temp.ctx('t'), 'pending')) = 'P0015'
  and pg_temp.state_of(format('insert into public.orders(restaurant_id, customer_id, status) values (%L, %L, %L)',
    pg_temp.ctx('r'), pg_temp.ctx('a'), 'pending')) = 'P0015',
  'plano encerrado não trava a comanda aberta, mas trava pedido novo de fora');

-- 5. FUNDADOR vale.
select ok((select is_active and private.promo_code_expires_at(c) > now() + interval '80 days' from private.noowe_promo_codes c where code = 'FUNDADOR'),
  'FUNDADOR ativo, com os 90 dias contando a partir da liberação');

-- 6. MX-11: nota bloqueada por falta de configuração fiscal aparece como "peça ao restaurante".
select is(private.fiscal_customer_json(jsonb_populate_record(null::public.fiscal_documents,
  jsonb_build_object('id', gen_random_uuid(), 'status', 'blocked', 'error_code', 'fiscal_config_missing')), true) ->> 'status', 'external',
  'sem configuração fiscal, o cliente pede a nota ao restaurante');

select * from finish();
rollback;
