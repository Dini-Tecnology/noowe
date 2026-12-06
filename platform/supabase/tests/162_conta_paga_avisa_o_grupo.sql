-- F13: ao pagar a última parte, quem está na mesa recebe o aviso de comanda encerrada.
begin;
select plan(1);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _ctx(k text primary key, v uuid);
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; c uuid := gen_random_uuid(); tbl jsonb; sid uuid; menu uuid; o uuid;
begin
  insert into auth.users(id, email) values (c, c || '@f13.test');
  insert into public.profiles(id) values (c) on conflict do nothing;
  select id into menu from public.menu_items where restaurant_id = r limit 1;
  perform pg_temp.act('c1000000-0000-4000-8000-000000000001');
  tbl := public.restaurant_create_table(r, 'f13-' || c, 4);
  perform pg_temp.act(c);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  insert into public.orders(restaurant_id, customer_id, table_session_id) values (r, c, sid) returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, total_price_cents) values (o, menu, 1, 10, 10, 1000);
  perform pg_temp.act('c1000000-0000-4000-8000-000000000001');
  perform public.restaurant_record_bill_payment(sid, 'cash', gen_random_uuid());
  insert into _ctx values ('c', c), ('s', sid);
end $$;
select ok(exists (select 1 from public.notifications n where n.user_id = (select v from _ctx where k = 'c') and n.metadata->>'kind' = 'table_session_closed'), 'o grupo é avisado');
select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
