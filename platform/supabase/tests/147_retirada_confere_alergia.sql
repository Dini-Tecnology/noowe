-- C1-2: a conferência da retirada exige confirmar a alergia e registra quem confirmou.
begin;
select plan(4);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; c uuid := gen_random_uuid(); o uuid; menu uuid;
begin
  insert into auth.users(id, email) values (c, c || '@t147.test');
  insert into public.profiles(id, dietary_restrictions) values (c, array['amendoim'])
    on conflict (id) do update set dietary_restrictions = excluded.dietary_restrictions;
  select id into menu from public.menu_items where restaurant_id = r limit 1;
  -- A conferência vem da política do modelo (F22): o restaurante precisa atender Quick.
  update public.restaurant_model_configs set service_models = array['casual_dining','quick_service']::public.noowe_service_model[]
    where restaurant_id = r;
  insert into public.orders(restaurant_id, customer_id, order_type, service_model) values (r, c, 'pickup', 'quick_service') returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price_cents, total_price_cents, status) values (o, menu, 1, 1000, 1000, 'ready');
  update public.orders set payment_status = 'confirmed', fulfillment_status = 'checking' where id = o;
  insert into _ctx values ('r', r), ('o', o);
end $$;
select pg_temp.act('c1000000-0000-4000-8000-000000000001');
select is((select fulfillment_status::text from public.orders where id = pg_temp.ctx('o')), 'checking', 'pedido aguardando conferência');
select is(pg_temp.state_of(format('select public.restaurant_complete_quality_check(%L, true, ''{"items":true}'', null)', pg_temp.ctx('o'))), '22023',
  'sem confirmar a alergia, a conferência é recusada');
select is(pg_temp.state_of(format('select public.restaurant_complete_quality_check(%L, true, ''{"items":true,"allergy":true}'', null)', pg_temp.ctx('o'))), 'ok',
  'confirmando, aprova');
select is((select count(*)::int from public.audit_logs where entity_id = pg_temp.ctx('o') and action = 'order.allergy_confirmed'), 1,
  'fica o rastro');
select * from finish();
rollback;
