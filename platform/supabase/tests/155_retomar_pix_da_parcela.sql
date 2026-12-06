-- F04 (reteste 01/12): retomar a parcela com Pix pendente reaproveita a cobrança e a gorjeta; trocar a forma substitui.
begin;
select plan(5);


create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when sqlstate 'P0004' then return 'P0004'; when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

-- Parcela em comanda: uma pessoa, consumo em centavos.
-- Parcela em comanda: uma pessoa, consumo em centavos.
create function pg_temp.share(p_cents bigint, p_method text default 'pix', p_tip bigint default 0) returns public.gateway_transactions language plpgsql as $$
declare r uuid := pg_temp.ctx('r'); c uuid := gen_random_uuid(); tbl jsonb; sid uuid; o uuid; menu uuid; sh public.bill_shares;
begin
  insert into auth.users(id, email) values (c, c || '@m2.test');
  insert into public.profiles(id) values (c) on conflict do nothing;
  perform pg_temp.act(pg_temp.ctx('dono'));
  tbl := public.restaurant_create_table(r, 'm2-' || c, 4);
  select id into menu from public.menu_items where restaurant_id = r limit 1;
  perform pg_temp.act(c);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  insert into public.orders(restaurant_id, customer_id, table_session_id) values (r, c, sid) returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, total_price_cents) values (o, menu, 1, p_cents::numeric / 100, p_cents::numeric / 100, p_cents);
  perform public.customer_bill_split_commit(sid, 'equal', '{}', null, gen_random_uuid());
  select * into sh from public.bill_shares where table_session_id = sid and status = 'open';
  return private.reserve_share_payment(c, sh.id, p_method, p_tip, gen_random_uuid(), 'asaas');
end $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; g uuid := gen_random_uuid();
begin
  insert into _ctx values ('r', r), ('dono', 'c1000000-0000-4000-8000-000000000001'), ('gerente', g);
  insert into public.restaurant_payment_accounts(restaurant_id, provider, status) values (r, 'asaas', 'active') on conflict do nothing;
  update public.restaurant_payment_accounts set status = 'active' where restaurant_id = r;
  -- Sem taxa de serviço nestes cenários: o valor da parcela é o consumo.
  update public.restaurant_model_policies set fee_or_tip_mode = 'tip', split_modes = '{by_owner,equal,by_item,fixed_amount}' where restaurant_id = r and not prepaid_required;
  perform set_config('noowe.param_author', 'teste M2', true);
  delete from private.noowe_pay_rates where restaurant_id = r;
  update private.noowe_pay_rates set rate_bps = 349 where payment_method = 'credit_card' and restaurant_id is null;
  update private.noowe_pay_rates set rate_bps = 99 where payment_method = 'pix' and restaurant_id is null;
  insert into auth.users(id, email) values (g, g || '@m2.test');
  insert into public.profiles(id) values (g) on conflict do nothing;
  insert into public.user_roles(user_id, restaurant_id, role, is_active) values (g, r, 'manager', true);
end $$;

create function pg_temp.resume(p_old public.gateway_transactions, p_method text, p_tip bigint) returns public.gateway_transactions language sql as $$
  select * from private.reserve_share_payment(p_old.customer_id, p_old.bill_share_id, p_method, p_tip, gen_random_uuid(), 'asaas') $$;

do $$
declare a public.gateway_transactions := pg_temp.share(11000, 'pix', 1320); b public.gateway_transactions; c public.gateway_transactions;
begin
  -- Retomar: mesma forma e gorjeta nula (= a que já está na parcela) devolve a MESMA cobrança.
  b := pg_temp.resume(a, 'pix', null);
  insert into _ctx values ('a', a.id), ('b', b.id);
  assert b.id = a.id, 'retomar o Pix com gorjeta nula reaproveita a cobrança';
  assert b.tip_cents = 1320, 'a gorjeta de 12% continua';
  -- Mandar o mesmo valor de gorjeta também reaproveita.
  assert (pg_temp.resume(a, 'pix', 1320)).id = a.id, 'a mesma gorjeta explícita reaproveita';
  -- Trocar a gorjeta (o que o app fazia ao abrir com 10%) gera outra cobrança e cancela a primeira: é isso que a tela nova evita.
  c := pg_temp.resume(a, 'pix', 1100);
  insert into _ctx values ('c', c.id);
end $$;
select is((select count(*)::int from public.gateway_transactions where bill_share_id = (select bill_share_id from public.gateway_transactions where id = pg_temp.ctx('a')) and status in ('creating', 'pending')), 1, 'só uma cobrança aberta por parcela');
select is((select status from public.gateway_transactions where id = pg_temp.ctx('a')), 'cancelled', 'trocar a gorjeta cancela a cobrança anterior (REPLACED)');
select isnt(pg_temp.ctx('c'), pg_temp.ctx('a'), 'trocar a gorjeta cria outra cobrança');
select is((select tip_cents from public.gateway_transactions where id = pg_temp.ctx('b'))::int, 1320, 'a retomada não mexeu na gorjeta da primeira cobrança');
select is((select count(*)::int from public.gateway_transactions where id in (pg_temp.ctx('a'), pg_temp.ctx('b'))), 1, 'retomar devolve a mesma linha, sem criar outra');

select * from finish();
rollback;
