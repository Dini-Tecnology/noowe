-- F34/F35 (reteste 01/12): sair da mesa de verdade refaz a divisão; quem sai sem pagar devolve a parte e o titular fica com a parte aberta refeita.
begin;
select plan(5);

create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _ctx(k text primary key, v uuid);

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  tbl jsonb; sid uuid; menu uuid; o uuid;
begin
  insert into auth.users(id, email) select x, x || '@f34.test' from unnest(array[a, b, c]) x;
  insert into public.profiles(id) select x from unnest(array[a, b, c]) x on conflict do nothing;
  insert into public.restaurant_payment_accounts(restaurant_id, provider, status) values (r, 'asaas', 'active') on conflict do nothing;
  update public.restaurant_payment_accounts set status = 'active' where restaurant_id = r;
  update public.restaurant_model_policies set fee_or_tip_mode = 'tip', split_modes = '{by_owner,equal,by_item,fixed_amount}' where restaurant_id = r and not prepaid_required;
  select id into menu from public.menu_items where restaurant_id = r limit 1;
  perform pg_temp.act('c1000000-0000-4000-8000-000000000001');
  tbl := public.restaurant_create_table(r, 'f34-' || a, 4);
  perform pg_temp.act(a);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  perform pg_temp.act(b); perform public.customer_open_table_session(tbl->>'qr_code');
  perform pg_temp.act(c); perform public.customer_open_table_session(tbl->>'qr_code');
  perform pg_temp.act(a);
  insert into public.orders(restaurant_id, customer_id, table_session_id) values (r, a, sid) returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, total_price_cents) values (o, menu, 1, 30, 30, 3000);
  perform public.customer_bill_split_commit(sid, 'equal', '{}', null, gen_random_uuid());
  insert into _ctx values ('sid', sid), ('a', a), ('c', c);
end $$;

select is((select count(*)::int from public.bill_shares where table_session_id = (select v from _ctx where k = 'sid') and status = 'open'), 3, 'três partes abertas');

select pg_temp.act((select v from _ctx where k = 'c'));
select public.customer_leave_table_session((select v from _ctx where k = 'sid'), true);

select is((select count(*)::int from public.bill_shares where table_session_id = (select v from _ctx where k = 'sid') and status = 'open'), 2, 'saída sem pagar: o titular tem a parcela refeita e quem ficou mantém a sua (F35)');
select is((select count(*)::int from public.bill_shares where table_session_id = (select v from _ctx where k = 'sid') and status = 'abandoned'), 1, 'a parte de quem saiu fica abandonada, com o titular');
select is((select count(*)::int from public.bill_shares where table_session_id = (select v from _ctx where k = 'sid') and status = 'superseded'), 1, 'só a parcela antiga do titular sai de cena');

-- Quem sai sem parcela é apagado, e o Realtime filtrado não entrega DELETE: quem ficou precisa receber um UPDATE.
do $$
declare d uuid := gen_random_uuid(); sid uuid := (select v from _ctx where k = 'sid'); qr text;
begin
  insert into auth.users(id, email) values (d, d || '@f34.test');
  insert into public.profiles(id) values (d) on conflict do nothing;
  select q.qr_code_data into qr from public.table_qr_codes q join public.table_sessions s on s.table_id = q.table_id where s.id = sid and q.is_active;
  perform pg_temp.act(d); perform public.customer_open_table_session(qr);
  create temp table _antes as select ctid::text as linha from public.table_session_participants where table_session_id = sid and user_id = (select v from _ctx where k = 'a');
  perform public.customer_leave_table_session(sid, false);
end $$;
select isnt((select ctid::text from public.table_session_participants where table_session_id = (select v from _ctx where k = 'sid') and user_id = (select v from _ctx where k = 'a')),
  (select linha from _antes), 'a saída de quem não deve nada regrava a linha de quem ficou');

select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
