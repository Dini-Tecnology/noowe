-- F38: cada recusa de reserva traz o seu motivo.
begin;
select plan(3);
create function pg_temp.msg_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlerrm; end $$;
do $$ begin
  insert into auth.users(id, email) values ('f3800000-0000-4000-8000-000000000001', 'f38@t.test');
  insert into public.profiles(id) values ('f3800000-0000-4000-8000-000000000001') on conflict do nothing;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', 'f3800000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
end $$;
select ok(pg_temp.msg_of($q$select public.customer_create_reservation('c1000000-0000-4000-8000-000000000002', now() + interval '2 days', 500, null)$q$) like 'Este restaurante reserva para até %', 'grupo grande');
select ok(pg_temp.msg_of($q$select public.customer_create_reservation('c1000000-0000-4000-8000-000000000002', now() + interval '1 minute', 2, null)$q$) like 'Reserve com mais antecedência%', 'pouca antecedência');
select is(pg_temp.msg_of($q$select public.customer_create_reservation('c1000000-0000-4000-8000-000000000002', date_trunc('minute', now() + interval '2 days') + interval '7 seconds', 2, null)$q$),
  'Este horário não está disponível para reserva.', 'fora da grade de horários');
select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
