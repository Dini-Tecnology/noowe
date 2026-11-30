-- Reteste de 27/11: comportamentos já implementados que não tinham teste — modelo da sessão não muda (F3-5, MX-05),
-- tarefa "Conduzir à mesa" (O6-4), pedido de quem está na fila (MX-32), reenvio do pedido do cliente (invariante 10),
-- uma comanda por mesa (invariante 3) e reserva com check-in que não expira (no-show).
begin;
select plan(7);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v text);
create function pg_temp.ctx(p text) returns text language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; owner_id uuid := 'c1000000-0000-4000-8000-000000000001';
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); w uuid := gen_random_uuid(); tbl jsonb; tbl2 jsonb; m uuid; e uuid; res jsonb;
begin
  insert into auth.users(id, email) select u, u || '@t137.test' from unnest(array[a, b, w]) u;
  update public.restaurants set opening_hours = (
    select jsonb_object_agg(d, jsonb_build_object('closed', false, 'shifts', jsonb_build_array(jsonb_build_object('open','00:00','close','23:59'),jsonb_build_object('open','23:59','close','00:00'))))
    from unnest(array['sunday','monday','tuesday','wednesday','thursday','friday','saturday']) d) where id = r;
  update public.restaurant_model_configs set service_models = array['casual_dining','fine_dining']::public.noowe_service_model[] where restaurant_id = r;
  select id into m from public.menu_items where restaurant_id = r and is_available limit 1;
  perform pg_temp.act(owner_id);
  tbl := public.restaurant_create_table(r, 'test-137a-' || a, 4);
  tbl2 := public.restaurant_create_table(r, 'test-137b-' || w, 4);

  -- A abre a mesa no Casual e chama o check-in de novo pedindo Fine (o cenário do QA).
  perform pg_temp.act(a);
  res := public.customer_check_in(tbl->>'qr_code', 'casual_dining', 2);
  perform public.customer_check_in(tbl->>'qr_code', 'fine_dining', 2);
  insert into _ctx values ('s', res->>'tableSessionId');

  -- W está na fila com alergia, pede enquanto espera e depois é chamado e faz check-in.
  insert into public.waitlist_entries(restaurant_id, customer_id, party_size, status, customer_name, position, kids_allergies)
    values (r, w, 2, 'waiting', 'Fila 137', 1, '["amendoim"]'::jsonb) returning id into e;
  update public.restaurant_model_policies set order_while_waiting = true where restaurant_id = r and service_model = 'casual_dining';
  perform pg_temp.act(w);
  insert into _ctx values ('r', r::text), ('w', w::text), ('entry', e::text), ('m', m::text), ('key', gen_random_uuid()::text), ('t', tbl->>'id');
  res := public.customer_create_order_v2(r, 'casual_dining', jsonb_build_array(jsonb_build_object('menu_item_id', m, 'quantity', 1)),
    pg_temp.ctx('key')::uuid, null, e);
  insert into _ctx values ('order', res->>'id');
  insert into _ctx select 'origem', coalesce(waitlist_entry_id::text, '') || ':' || origin_type::text from public.orders where id = (res->>'id')::uuid;
  update public.waitlist_entries set status = 'called', called_at = now() where id = e;
  perform public.customer_check_in(tbl2->>'qr_code', 'casual_dining', 2);
end $$;

select is((select service_model::text from public.table_sessions where id = pg_temp.ctx('s')::uuid), 'casual_dining',
  'F3-5 / MX-05: quem entra não troca o modelo da sessão aberta');
select is(pg_temp.ctx('origem'), pg_temp.ctx('entry') || ':waitlist', 'MX-32: quem está na fila faz pedido ligado à fila');
select ok(exists (select 1 from public.staff_tasks where dedupe_key = 'waitlist.seated:' || pg_temp.ctx('entry')
  or title like 'Conduzir à %' and restaurant_id = pg_temp.ctx('r')::uuid and created_at > now() - interval '1 minute'),
  'O6-4: o maître recebe "Conduzir à Mesa X"');

select pg_temp.act(pg_temp.ctx('w')::uuid);
select is((public.customer_create_order_v2(pg_temp.ctx('r')::uuid, 'casual_dining',
    jsonb_build_array(jsonb_build_object('menu_item_id', pg_temp.ctx('m'), 'quantity', 1)), pg_temp.ctx('key')::uuid, null,
    pg_temp.ctx('entry')::uuid))->>'id', pg_temp.ctx('order'), 'invariante 10: o reenvio do cliente devolve o mesmo pedido');
select is((select count(*) from public.orders where customer_id = pg_temp.ctx('w')::uuid and client_request_id = pg_temp.ctx('key')::uuid),
  1::bigint, 'e não cria outro');

select is(pg_temp.state_of(format($q$insert into public.table_sessions(restaurant_id, table_id, status, guest_count, service_model) values (%L, %L, 'active', 1, 'casual_dining')$q$,
  pg_temp.ctx('r'), pg_temp.ctx('t'))), '23505', 'invariante 3: o índice recusa a segunda comanda na mesa');

-- No-show: com check-in feito, a tolerância vencida não expira a reserva.
do $$
declare res uuid;
begin
  insert into public.reservations(restaurant_id, customer_id, reservation_time, party_size, status, confirmation_code, checked_in_at)
    values (pg_temp.ctx('r')::uuid, pg_temp.ctx('w')::uuid, now() - interval '3 hours', 2, 'confirmed', 'T137', now() - interval '3 hours')
    returning id into res;
  perform private.reservation_expire_sweep(pg_temp.ctx('r')::uuid);
  insert into _ctx values ('res', res::text);
end $$;
select is((select status::text from public.reservations where id = pg_temp.ctx('res')::uuid), 'confirmed',
  'no-show: reserva com check-in continua confirmada');
select * from finish();
rollback;
