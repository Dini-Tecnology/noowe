-- F3-6: antecedência, horizonte, bloco do horário e tamanho de grupo vêm da configuração do restaurante.
begin;
select plan(5);
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; c uuid := gen_random_uuid();
begin
  insert into auth.users(id, email) values (c, c || '@t139.test');
  update public.restaurant_model_configs set reservation_min_lead_min = 120, reservation_max_lead_days = 10, queue_max_party = 4,
    reservation_slot_block_min = 45 where restaurant_id = r;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', c, 'role', 'authenticated')::text, true);
end $$;
select is(pg_temp.state_of($q$select public.customer_create_reservation('c1000000-0000-4000-8000-000000000002', now() + interval '1 hour', 2)$q$),
  '22023', 'antecedência mínima do restaurante');
select is(pg_temp.state_of($q$select public.customer_create_reservation('c1000000-0000-4000-8000-000000000002', now() + interval '11 days', 2)$q$),
  '22023', 'horizonte do restaurante');
select is(pg_temp.state_of($q$select public.customer_join_waitlist('c1000000-0000-4000-8000-000000000002', 5)$q$),
  '22023', 'tamanho máximo do grupo na fila');
select is(private.reservation_slot_block('c1000000-0000-4000-8000-000000000002'), interval '45 minutes', 'bloco do horário da reserva');
select ok(public.get_restaurant_model_capabilities_v2_base('c1000000-0000-4000-8000-000000000002', 'casual_dining')::text
  like '%"reservationMaxLeadDays": 10%', 'o app recebe o horizonte');
select * from finish();
rollback;
