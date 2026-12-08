-- F06: com a expedição ligada, prato pronto não vira "Retirar no passe" para o garçom; sem ela, vira.
begin;
select plan(2);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p_k text) returns uuid language sql as $$ select v from _ctx where k = p_k $$;
create function pg_temp.ready_tasks() returns integer language sql as $$
  select count(*)::integer from public.staff_tasks where kind = 'item.ready' and status = 'open'
    and restaurant_id = pg_temp.ctx('r') and created_at >= now()
$$;
create function pg_temp.order_ready(p_expedition boolean) returns void language plpgsql as $$
declare r uuid := pg_temp.ctx('r'); o uuid; i uuid; s uuid := gen_random_uuid(); chef uuid := gen_random_uuid(); tb jsonb;
begin
  perform pg_temp.act('c1000000-0000-4000-8000-000000000001');
  tb := public.restaurant_create_table(r, 'f06-' || s, 4);
  insert into auth.users(id, email) values (chef, 'chef-' || chef || '@f06.test');
  insert into public.user_roles(user_id, restaurant_id, role) values (chef, r, 'chef');
  insert into public.table_sessions(id, restaurant_id, table_id, status) values (s, r, (tb->>'id')::uuid, 'active');
  insert into public.orders(restaurant_id, customer_id, order_type, table_id, table_session_id)
    values (r, chef, 'dine_in', (tb->>'id')::uuid, s) returning id into o;
  update public.restaurant_model_policies set expedition_enabled = p_expedition
    where restaurant_id = r and service_model = (select service_model from public.orders where id = o);
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price_cents, total_price_cents)
    values (o, (select id from public.menu_items where restaurant_id = r limit 1), 1, 1000, 1000) returning id into i;
  perform pg_temp.act(chef);
  perform public.restaurant_update_order_item_status(i, 'ready');
end $$;
insert into _ctx values ('r', 'c1000000-0000-4000-8000-000000000002');

select pg_temp.order_ready(true);
select is(pg_temp.ready_tasks(), 0, 'com expedição: nenhuma tarefa de retirada para o garçom');
select pg_temp.order_ready(false);
select is(pg_temp.ready_tasks(), 1, 'sem expedição: a tarefa de retirada continua');

select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
