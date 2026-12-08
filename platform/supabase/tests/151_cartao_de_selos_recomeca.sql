-- Selos: o cartão completo fica para resgate e o próximo selo abre outro; nunca passa do exigido.
begin;
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;
select plan(5);
do $$
declare r uuid := 'd1000000-0000-4000-8000-000000000002'; c uuid := gen_random_uuid(); o uuid; menu uuid; card uuid;
begin
  insert into auth.users(id, email) values (c, c || '@t151.test');
  insert into public.profiles(id) values (c) on conflict do nothing;
  select id into menu from public.menu_items where restaurant_id = r limit 1;
  insert into public.stamp_cards(restaurant_id, user_id, service_type, current_stamps, required_stamps, reward_description, completed_cycles, completed, completed_at, created_at, updated_at)
    values (r, c, 'quick_service', 10, 10, 'Um lanche', 0, true, now(), now() - interval '1 day', now()) returning id into card;
  insert into public.orders(restaurant_id, customer_id, order_type, service_model) values (r, c, 'pickup', 'quick_service') returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price_cents, total_price_cents, status) values (o, menu, 1, 1000, 1000, 'ready');
  update public.orders set payment_status = 'confirmed', fulfillment_status = 'ready', pickup_code = 'T151AA',
    pickup_code_day = (now() at time zone 'America/Sao_Paulo')::date, pickup_expires_at = now() + interval '1 hour' where id = o;
  insert into _ctx values ('r', r), ('c', c), ('o', o), ('card', card);
end $$;
select pg_temp.act('d1000000-0000-4000-8000-000000000001');
select public.restaurant_confirm_pickup(pg_temp.ctx('o'), 'T151AA');
select is((select current_stamps::int from public.stamp_cards where id = pg_temp.ctx('card')), 10, 'o cartão completo não passa de 10');
select is((select array[current_stamps::int, completed_cycles::int] from public.stamp_cards where user_id = pg_temp.ctx('c') and not completed),
  array[1, 1], 'o selo abre o cartão seguinte');
select is(public.restaurant_redeem_stamp_reward(pg_temp.ctx('card'))->>'alreadyRedeemed', 'false', 'a equipe entrega o prêmio');
select is(public.restaurant_redeem_stamp_reward(pg_temp.ctx('card'))->>'alreadyRedeemed', 'true', 'não entrega duas vezes');
select is((select count(*)::int from public.audit_logs where entity_id = pg_temp.ctx('card') and action = 'loyalty.stamp_reward_redeemed'), 1, 'com rastro');
select * from finish();
rollback;
