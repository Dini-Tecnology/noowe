-- F03 (reteste 01/12): o garçom só vê, estorna e reabre o que é da sua mesa; gerência segue vendo tudo.
begin;
select plan(6);

create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;

create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; w1 uuid := gen_random_uuid(); w2 uuid := gen_random_uuid();
  c uuid := gen_random_uuid(); tbl jsonb; sid uuid; menu uuid; o uuid; g uuid := gen_random_uuid();
begin
  insert into _ctx values ('r', r), ('dono', 'c1000000-0000-4000-8000-000000000001'), ('w1', w1), ('w2', w2);
  insert into auth.users(id, email) select x, x || '@f03.test' from unnest(array[w1, w2, c]) x;
  insert into public.profiles(id) select x from unnest(array[w1, w2, c]) x on conflict do nothing;
  insert into public.user_roles(user_id, restaurant_id, role, is_active) values (w1, r, 'waiter', true), (w2, r, 'waiter', true);
  insert into public.restaurant_payment_accounts(restaurant_id, provider, status) values (r, 'asaas', 'active') on conflict do nothing;
  update public.restaurant_payment_accounts set status = 'active' where restaurant_id = r;
  update public.restaurant_model_policies set fee_or_tip_mode = 'tip', split_modes = '{by_owner,equal,by_item,fixed_amount}' where restaurant_id = r and not prepaid_required;
  perform set_config('noowe.param_author', 'teste F03', true);
  delete from private.noowe_pay_rates where restaurant_id = r;
  update private.noowe_pay_rates set rate_bps = 99 where payment_method = 'pix' and restaurant_id is null;
  perform pg_temp.act(pg_temp.ctx('dono'));
  tbl := public.restaurant_create_table(r, 'f03-' || c, 4);
  select id into menu from public.menu_items where restaurant_id = r limit 1;
  perform pg_temp.act(c);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  -- Pedido lançado pelo garçom 1: a comanda é dele.
  insert into public.orders(restaurant_id, customer_id, table_session_id, waiter_id) values (r, c, sid, w1) returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, total_price_cents) values (o, menu, 1, 10, 10, 1000);
  perform public.customer_bill_split_commit(sid, 'equal', '{}', null, gen_random_uuid());
  g := (private.reserve_share_payment(c, (select id from public.bill_shares where table_session_id = sid and status = 'open'), 'pix', 0, gen_random_uuid(), 'asaas')).id;
  update public.gateway_transactions set status = 'completed' where id = g;
  insert into _ctx values ('sid', sid), ('g', g);
end $$;

select is(private.waiter_may_see_payment((select gt from public.gateway_transactions gt where id = pg_temp.ctx('g')), pg_temp.ctx('w1')), true, 'o garçom da comanda vê o pagamento');
select is(private.waiter_may_see_payment((select gt from public.gateway_transactions gt where id = pg_temp.ctx('g')), pg_temp.ctx('w2')), false, 'outro garçom não vê');
select is(private.waiter_may_see_payment((select gt from public.gateway_transactions gt where id = pg_temp.ctx('g')), pg_temp.ctx('dono')), true, 'o dono vê tudo');

select pg_temp.act(pg_temp.ctx('w2'));
select is(pg_temp.state_of(format($q$select public.restaurant_request_refund(%L, 'teste', 500)$q$, pg_temp.ctx('g'))), '42501', 'garçom de outra mesa não pede estorno');
select is(pg_temp.state_of(format($q$select public.restaurant_request_bill_reopen(%L, 'teste')$q$, pg_temp.ctx('sid'))), '42501', 'garçom de outra mesa não reabre conta');

select pg_temp.act(pg_temp.ctx('w1'));
select isnt(pg_temp.state_of(format($q$select public.restaurant_request_refund(%L, 'teste', 500)$q$, pg_temp.ctx('g'))), '42501', 'o garçom da mesa passa pela trava de mesa');

select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
