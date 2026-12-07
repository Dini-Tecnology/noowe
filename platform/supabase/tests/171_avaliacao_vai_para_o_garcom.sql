-- F37 (reteste 01/12): a avaliação vai para o garçom do pedido (o pedido herda o garçom da mesa) e aparece na nota por garçom. Mesa sem garçom designado não tem a quem atribuir: decisão do Pedro.
begin;
select plan(3);
create temp table _ctx(k text primary key, v uuid);
do $$ declare r uuid := 'c1000000-0000-4000-8000-000000000002'; c uuid := gen_random_uuid(); w1 uuid := gen_random_uuid(); w2 uuid := gen_random_uuid();
  tbl jsonb; o1 uuid; o2 uuid;
begin
  insert into auth.users(id, email) select x, x || '@f37b.test' from unnest(array[c, w1, w2]) x;
  insert into public.profiles(id, full_name) values (c, 'Cliente'), (w1, 'Garçom Um'), (w2, 'Garçom Dois') on conflict (id) do update set full_name = excluded.full_name;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', 'c1000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
  tbl := public.restaurant_create_table(r, 'f37-' || c, 4);
  update public.tables set assigned_waiter_id = w2 where id = (tbl->>'id')::uuid;
  insert into public.orders(restaurant_id, customer_id, table_id, waiter_id) values (r, c, (tbl->>'id')::uuid, w1) returning id into o1;
  insert into public.orders(restaurant_id, customer_id, table_id) values (r, c, (tbl->>'id')::uuid) returning id into o2;
  insert into public.reviews(restaurant_id, user_id, order_id, rating, is_visible) values (r, c, o1, 5, true), (r, c, o2, 3, true);
  insert into _ctx values ('o1', o1), ('o2', o2), ('w1', w1), ('w2', w2);
end $$;
select is((select staff_user_id from public.reviews where order_id = (select v from _ctx where k = 'o1')), (select v from _ctx where k = 'w1'), 'pedido do garçom: a nota é dele');
select is((select staff_user_id from public.reviews where order_id = (select v from _ctx where k = 'o2')), (select v from _ctx where k = 'w2'), 'pedido por QR: a nota é do garçom da mesa');
select ok(exists (select 1 from jsonb_array_elements(public.restaurant_get_attendant_ratings('c1000000-0000-4000-8000-000000000002')) x
  where x->>'name' = 'Garçom Um' and (x->>'avgRating')::numeric = 5), 'o dono vê a nota por garçom');
select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
