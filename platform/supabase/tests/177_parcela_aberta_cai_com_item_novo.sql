-- Reteste 08/12: item novo na comanda não deixa a parcela aberta com o valor velho.
begin;
select plan(4);

create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _ctx(k text primary key, v uuid);

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; a uuid := gen_random_uuid();
  tbl jsonb; sid uuid; menu uuid; o uuid;
begin
  insert into auth.users(id, email) values (a, a || '@parcela.test');
  insert into public.profiles(id) values (a) on conflict do nothing;
  insert into public.restaurant_payment_accounts(restaurant_id, provider, status) values (r, 'asaas', 'active') on conflict do nothing;
  update public.restaurant_payment_accounts set status = 'active' where restaurant_id = r;
  update public.restaurant_model_policies set fee_or_tip_mode = 'tip', split_modes = '{by_owner,equal,by_item,fixed_amount}' where restaurant_id = r and not prepaid_required;
  select id into menu from public.menu_items where restaurant_id = r limit 1;
  perform pg_temp.act('c1000000-0000-4000-8000-000000000001');
  tbl := public.restaurant_create_table(r, 'parcela-' || a, 4);
  perform pg_temp.act(a);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  insert into public.orders(restaurant_id, customer_id, table_session_id) values (r, a, sid) returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, total_price_cents) values (o, menu, 1, 32, 32, 3200);
  perform public.customer_bill_split_commit(sid, 'by_owner', '{}', null, gen_random_uuid());
  insert into _ctx values ('sid', sid), ('a', a), ('o', o), ('menu', menu);
end $$;

select is((select base_cents from public.bill_shares where table_session_id = (select v from _ctx where k = 'sid') and status = 'open'),
  3200::bigint, 'a parcela aberta cobre o que havia');

insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, total_price_cents)
  values ((select v from _ctx where k = 'o'), (select v from _ctx where k = 'menu'), 1, 18, 18, 1800);

select is((select count(*)::int from public.bill_shares where table_session_id = (select v from _ctx where k = 'sid') and status = 'open'),
  0, 'item novo derruba a parcela aberta com o valor velho');

select pg_temp.act((select v from _ctx where k = 'a'));
select public.customer_bill_split_commit((select v from _ctx where k = 'sid'), 'by_owner', '{}', null, gen_random_uuid());
select is((select base_cents from public.bill_shares where table_session_id = (select v from _ctx where k = 'sid') and status = 'open'),
  5000::bigint, 'a divisão refeita cobre os dois itens, sem centavo a mais nem a menos');

-- Mudança que não mexe no valor (o item andar na cozinha) não derruba a parcela.
update public.order_items set status = 'preparing' where order_id = (select v from _ctx where k = 'o');
select is((select count(*)::int from public.bill_shares where table_session_id = (select v from _ctx where k = 'sid') and status = 'open'),
  1, 'item andando na cozinha não refaz a divisão');

select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
