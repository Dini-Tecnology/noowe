-- P2-2: trocar o garçom da mesa depois do pedido não muda quem recebe a avaliação.
begin;
select plan(1);
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; served uuid := gen_random_uuid(); later uuid := gen_random_uuid();
  c uuid := gen_random_uuid(); t uuid; o uuid; rv uuid;
begin
  insert into auth.users(id, email) select u, u || '@t145.test' from unnest(array[served, later, c]) u;
  insert into public.profiles(id) values (served), (later), (c) on conflict do nothing;
  insert into public.tables(restaurant_id, table_number, seats, status, assigned_waiter_id) values (r, 'T145', 2, 'occupied', served) returning id into t;
  insert into public.orders(restaurant_id, customer_id, table_id) values (r, c, t) returning id into o;
  update public.tables set assigned_waiter_id = later where id = t;
  insert into public.reviews(user_id, restaurant_id, order_id, rating) values (c, r, o, 5) returning id into rv;
  insert into _ctx values ('served', served), ('rv', rv);
end $$;
select is((select staff_user_id from public.reviews where id = pg_temp.ctx('rv')), pg_temp.ctx('served'), 'vai para quem atendeu');
select * from finish();
rollback;
