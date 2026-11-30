-- Retomar o pagamento sem informar gorjeta mantém a escolhida e reaproveita o Pix aberto; escolha explícita troca.
begin;
select plan(4);
-- Caminho por subconta (chave card_on_platform desligada). O cartão na conta da NOOWE é o 117.
do $$ begin
  perform set_config('noowe.param_author', 'teste 142', true);
  update private.noowe_billing_settings set card_on_platform = false;
end $$;
update private.dev_flags set enabled = false where key in ('simulate_order_payment', 'simulate_pix_payment');

create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); acc uuid;
begin
  insert into public.restaurant_payment_accounts(restaurant_id, provider, status) values (r, 'asaas', 'active') on conflict do nothing;
  update public.restaurant_payment_accounts set status = 'active' where restaurant_id = r;
  select id into acc from public.restaurant_payment_accounts where restaurant_id = r;
  insert into auth.users(id, email) values (a, a || '@t142.test'), (b, b || '@t142.test');
  insert into public.profiles(id, full_name) values (a, 'Ana'), (b, 'Bia') on conflict do nothing;
  insert into _ctx values ('r', r), ('a', a), ('b', b), ('acc', acc);
end $$;

-- Pedido Quick pago antes (prepaid) para os blocos de cartão.
do $$
declare r uuid := pg_temp.ctx('r'); res jsonb; m1 uuid;
begin
  update public.restaurant_model_configs set service_models = array['casual_dining','quick_service']::public.noowe_service_model[],
    pickup_capacity_per_slot = 50 where restaurant_id = r;
  update public.restaurants set opening_hours = (
    select jsonb_object_agg(d, jsonb_build_object('closed', false, 'shifts', jsonb_build_array(jsonb_build_object('open','00:00','close','23:59'),jsonb_build_object('open','23:59','close','00:00'))))
    from unnest(array['sunday','monday','tuesday','wednesday','thursday','friday','saturday']) d) where id = r;
  update public.restaurant_model_policies set close_orders_before_min = 0, accept_mode = 'auto', orders_paused = false, card_hold_min = 15
    where restaurant_id = r and service_model = 'quick_service';
  select id into m1 from public.menu_items where restaurant_id = r and is_available order by id limit 1;
  perform pg_temp.act(pg_temp.ctx('a'));
  res := public.customer_create_order_v2(r, 'quick_service', jsonb_build_array(jsonb_build_object('menu_item_id', m1, 'quantity', 3)),
    gen_random_uuid(), null, null, null, 'Ana', 'takeaway', true);
  insert into _ctx values ('o', (res->>'id')::uuid);
end $$;

create function pg_temp.reserve(p_bps int, p_cents bigint) returns jsonb language sql as $$
  select public.service_payment_reserve_order(pg_temp.ctx('a'), pg_temp.ctx('o'), 'pix', gen_random_uuid(), p_bps, p_cents) $$;

do $$ declare res jsonb;
begin
  res := pg_temp.reserve(1000, 0);
  insert into _ctx values ('p1', (res->>'paymentId')::uuid);
  -- Na transação do teste o relógio não anda: a primeira cobrança precisa ser mais antiga que as próximas.
  update public.gateway_transactions set created_at = now() - interval '1 minute' where id = (res->>'paymentId')::uuid;
end $$;
select ok((select tip_cents > 0 from public.gateway_transactions where id = pg_temp.ctx('p1')), 'cobrança com gorjeta');
select is((pg_temp.reserve(null, null)->>'paymentId')::uuid, pg_temp.ctx('p1'), 'retomar sem informar gorjeta reaproveita o mesmo Pix');
select is((pg_temp.reserve(0, 0)->>'amountCents')::bigint, (select total_cents from public.orders where id = pg_temp.ctx('o')),
  'zero explícito ("Sem") cobra sem gorjeta');
select is((pg_temp.reserve(null, null)->>'amountCents')::bigint, (select total_cents from public.orders where id = pg_temp.ctx('o')),
  'depois de "Sem", a retomada continua sem gorjeta');
select * from finish();
rollback;
