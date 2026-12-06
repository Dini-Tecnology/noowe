-- F23: o atalho de encerrar assinatura recusa com a flag desligada e encerra com ela ligada.
begin;
select plan(3);
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
do $$ declare r uuid := 'c1000000-0000-4000-8000-000000000002';
begin
  insert into public.restaurant_subscriptions(restaurant_id, plan_code, billing_cycle, status, current_period_end) values (r, 'profissional', 'monthly', 'active', now() + interval '30 days')
    on conflict (restaurant_id) do update set status = 'active';
  perform set_config('request.jwt.claims', jsonb_build_object('sub', 'c1000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
end $$;
select is(pg_temp.state_of($q$select public.restaurant_dev_end_subscription('c1000000-0000-4000-8000-000000000002')$q$), '42501', 'flag desligada recusa');
update private.dev_flags set enabled = true where key = 'simulate_subscription_end';
select is(pg_temp.state_of($q$select public.restaurant_dev_end_subscription('c1000000-0000-4000-8000-000000000002')$q$), 'ok', 'flag ligada encerra');
select is((select status::text from public.restaurant_subscriptions where restaurant_id = 'c1000000-0000-4000-8000-000000000002'), 'canceled', 'assinatura encerrada');
select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
