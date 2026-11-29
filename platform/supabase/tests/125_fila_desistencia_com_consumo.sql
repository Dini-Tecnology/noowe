-- Reteste de 27/11, E2-4: desistência da fila com consumo vira cobrança no balcão, com aviso.
begin;
select plan(2);
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; a uuid := gen_random_uuid(); w uuid; o uuid;
begin
  insert into auth.users(id, email) values (a, a || '@e24.test');
  insert into public.waitlist_entries(restaurant_id, customer_id, customer_name, party_size, status, position, created_at, updated_at)
    values (r, a, 'Heitor', 2, 'waiting', 99, now(), now()) returning id into w;
  insert into public.orders(restaurant_id, customer_id, waitlist_entry_id, status, payment_status, total_cents, total_amount)
    values (r, a, w, 'confirmed', 'pending', 3200, 32) returning id into o;
  update public.waitlist_entries set status = 'cancelled' where id = w;
  insert into _ctx values ('a', a), ('w', w), ('o', o);
end $$;
select ok(exists (select 1 from public.staff_tasks where dedupe_key = 'waitlist.left_with_orders:' || pg_temp.ctx('w')), 'equipe recebe "Cobrar no balcão"');
select ok(exists (select 1 from public.notifications where user_id = pg_temp.ctx('a') and metadata->>'kind' = 'waitlist_left_with_orders')
  and (select metadata->>'pay_at_counter' from public.orders where id = pg_temp.ctx('o')) = 'true', 'cliente avisado; pedido vira conta de balcão');
select * from finish();
rollback;
