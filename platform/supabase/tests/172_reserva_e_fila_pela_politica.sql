-- F22: reserva e fila valem pela política do modelo, não pelo modelo principal do restaurante.
begin;
select plan(4);
create function pg_temp.msg_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlerrm; end $$;
do $$ begin
  insert into auth.users(id, email) values ('f2200000-0000-4000-8000-000000000001', 'f22@t.test');
  insert into public.profiles(id) values ('f2200000-0000-4000-8000-000000000001') on conflict do nothing;
  -- Quick como modelo principal; o Casual segue ativo com reserva e fila.
  update public.restaurants set service_type = 'quick_service' where id = 'c1000000-0000-4000-8000-000000000002';
  perform set_config('request.jwt.claims', jsonb_build_object('sub', 'f2200000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
end $$;
select ok(pg_temp.msg_of($q$select public.customer_create_reservation('c1000000-0000-4000-8000-000000000002', now() + interval '2 days', 2, null)$q$)
  not like 'Reservations are unavailable%', 'Quick principal com Casual ativo aceita reserva');
select ok(pg_temp.msg_of($q$select public.customer_join_waitlist('c1000000-0000-4000-8000-000000000002', 2)$q$)
  not like 'Waitlist is unavailable%', 'Quick principal com Casual ativo aceita fila');

update public.restaurant_model_policies set reservation_enabled = false
  where restaurant_id = 'c1000000-0000-4000-8000-000000000002';
select ok(pg_temp.msg_of($q$select public.customer_create_reservation('c1000000-0000-4000-8000-000000000002', now() + interval '2 days', 2, null)$q$)
  like 'Reservations are unavailable%', 'sem política com reserva, recusa');
update public.restaurant_model_policies set reservation_enabled = true, queue_enabled = false
  where restaurant_id = 'c1000000-0000-4000-8000-000000000002';
select ok(pg_temp.msg_of($q$select public.customer_join_waitlist('c1000000-0000-4000-8000-000000000002', 2)$q$)
  like 'Waitlist is unavailable%', 'sem política com fila, recusa');
select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
