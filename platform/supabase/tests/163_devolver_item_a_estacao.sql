-- F24: o dono devolve à estação um item pronto; fica no audit_log.
begin;
select plan(3);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _ctx(k text primary key, v uuid);
create temp table _exp(has_id boolean);
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; c uuid := gen_random_uuid(); tbl jsonb; sid uuid; menu uuid; o uuid; i uuid;
begin
  insert into auth.users(id, email) values (c, c || '@f24.test');
  insert into public.profiles(id) values (c) on conflict do nothing;
  select id into menu from public.menu_items where restaurant_id = r limit 1;
  perform pg_temp.act('c1000000-0000-4000-8000-000000000001');
  tbl := public.restaurant_create_table(r, 'f24-' || c, 4);
  perform pg_temp.act(c);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  insert into public.orders(restaurant_id, customer_id, table_session_id) values (r, c, sid) returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, total_price_cents, status) values (o, menu, 1, 10, 10, 1000, 'ready') returning id into i;
  perform pg_temp.act('c1000000-0000-4000-8000-000000000001');
  insert into _exp select exists (select 1 from jsonb_array_elements(public.restaurant_get_expedition(r)) e, jsonb_array_elements(e->'items') it where it->>'id' = i::text);
  perform public.restaurant_update_order_item_status(i, 'preparing', 'Saiu errado');
  insert into _ctx values ('i', i);
end $$;
select is((select status::text from public.order_items where id = (select v from _ctx where k = 'i')), 'preparing', 'item volta para a estação');
select ok(exists (select 1 from public.audit_logs where action = 'order_item.returned_to_station' and entity_id = (select v from _ctx where k = 'i')), 'fica no audit_log');
select ok((select has_id from _exp), 'a expedição traz o id do item para o botão Devolver');
select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
