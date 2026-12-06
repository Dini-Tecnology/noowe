-- F31: plano sem Fila/Reservas não consegue ligá-los pelo perfil; desligar e outros ajustes continuam.
begin;
select plan(3);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;

do $$ declare r uuid := 'c1000000-0000-4000-8000-000000000002';
begin
  insert into public.restaurant_subscriptions(restaurant_id, plan_code, billing_cycle, status, current_period_end) values (r, 'essencial', 'monthly', 'active', now() + interval '30 days')
    on conflict (restaurant_id) do update set plan_code = 'essencial';
  update public.restaurants set settings = jsonb_set(jsonb_set(coalesce(settings, '{}'), '{customer_experience,waitlist}', 'false', true), '{customer_experience,onlineReservations}', 'false', true) where id = r;
  perform pg_temp.act('c1000000-0000-4000-8000-000000000001');
end $$;

select is(pg_temp.state_of($q$select public.restaurant_update_profile('c1000000-0000-4000-8000-000000000002', '{"settings":{"customer_experience":{"waitlist":true}}}')$q$), 'P0014', 'Essencial não liga a Fila');
select is(pg_temp.state_of($q$select public.restaurant_update_profile('c1000000-0000-4000-8000-000000000002', '{"settings":{"customer_experience":{"onlineReservations":true}}}')$q$), 'P0014', 'Essencial não liga Reservas');
select is(pg_temp.state_of($q$select public.restaurant_update_profile('c1000000-0000-4000-8000-000000000002', '{"settings":{"customer_experience":{"waitlist":false}}}')$q$), 'ok', 'desligar sempre pode');
select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
