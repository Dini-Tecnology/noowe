-- D1-3: as faixas que o cliente recebe são as do restaurante; sem programa próprio, nada volta.
begin;
select plan(2);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; c uuid := gen_random_uuid();
begin
  insert into auth.users(id, email) values (c, c || '@t149.test');
  insert into public.profiles(id) values (c) on conflict do nothing;
  delete from public.loyalty_configs where restaurant_id = r;
  insert into public.loyalty_configs(restaurant_id, cashback_enabled, cashback_percentage, points_enabled, points_per_real,
    points_redemption_rate, min_points_for_redemption, created_at, updated_at)
    values (r, false, 0, true, 1, 100, 100, now(), now());
  update public.loyalty_configs set tier_silver_min_cents = 10000, tier_gold_min_cents = 30000, tier_platinum_min_cents = 90000 where restaurant_id = r;
  delete from public.loyalty_programs where user_id = c;
  insert into public.loyalty_programs(user_id, restaurant_id, tier, total_spent_cents, points, total_visits, is_active, awarded_order_ids)
    values (c, r, 'silver', 15025, 0, 1, true, '');
  insert into _ctx values ('r', r), ('c', c);
end $$;
select pg_temp.act(pg_temp.ctx('c'));
select is(public.customer_loyalty_levels(pg_temp.ctx('r')),
  '{"tier":"silver","spentCents":15025,"silverMinCents":10000,"goldMinCents":30000,"platinumMinCents":90000}'::jsonb,
  'nível e faixas do restaurante, em centavos');
select pg_temp.act(gen_random_uuid());
select is(public.customer_loyalty_levels(pg_temp.ctx('r')), null, 'outra pessoa não recebe o programa alheio');
select * from finish();
rollback;
