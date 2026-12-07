-- F34 (reteste 01/12): quem saiu e ficou registrado na comanda não ocupa cadeira; ao voltar, passa pela lotação de novo (invariante 7).
begin;
select plan(7);

create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _c(k text primary key, v text);
create function pg_temp.c(p text) returns text language sql as $$ select v from _c where k = p $$;
create function pg_temp.walk(p text) returns void language sql as $$
  update public.table_session_participants set walkout_at = now()
  where table_session_id = pg_temp.c('sid')::uuid and user_id = pg_temp.c(p)::uuid $$;
create function pg_temp.entra(p text) returns text language sql as $$
  select pg_temp.act(pg_temp.c(p)::uuid);
  select coalesce(public.customer_check_in(pg_temp.c('qr'), 'casual_dining', 1)->>'status', 'entrou') $$;
create function pg_temp.presentes() returns integer language sql as $$
  select count(*)::integer from public.table_session_participants
  where table_session_id = pg_temp.c('sid')::uuid and walkout_at is null $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; u text; v_id uuid; t jsonb;
begin
  foreach u in array array['a','b','c'] loop
    v_id := gen_random_uuid();
    insert into auth.users(id, email) values (v_id, v_id || '@cadeira.test');
    insert into public.profiles(id) values (v_id) on conflict do nothing;
    insert into _c values (u, v_id::text);
  end loop;
  update public.restaurants set opening_hours = (
    select jsonb_object_agg(d, jsonb_build_object('closed', false,
      'shifts', jsonb_build_array(jsonb_build_object('open','00:00','close','23:59'), jsonb_build_object('open','23:59','close','00:00'))))
    from unnest(array['sunday','monday','tuesday','wednesday','thursday','friday','saturday']) d) where id = r;
  update public.restaurant_model_configs set service_models = array['casual_dining']::public.noowe_service_model[],
    enforce_table_capacity = true, capacity_request_ttl_min = 15 where restaurant_id = r;
  delete from public.waitlist_entries where restaurant_id = r and status = 'waiting';
  perform pg_temp.act('c1000000-0000-4000-8000-000000000001');
  t := public.restaurant_create_table(r, 'cadeira-' || substr(gen_random_uuid()::text, 1, 8), 2);
  insert into _c values ('qr', t->>'qr_code');
  perform pg_temp.act(pg_temp.c('a')::uuid);
  insert into _c values ('sid', public.customer_check_in(t->>'qr_code', 'casual_dining', 1)->>'tableSessionId');
  perform pg_temp.entra('b');
  perform pg_temp.walk('b');
end $$;

select is(private.table_session_occupied_seats(pg_temp.c('sid')::uuid), 1, 'quem saiu não ocupa cadeira');
select is(pg_temp.entra('c'), 'entrou', 'a cadeira de quem saiu atende o próximo pelo QR');
select is(pg_temp.entra('b'), 'awaiting_capacity', 'quem volta com a mesa cheia vira pedido à recepção, pelo QR');

select pg_temp.act(pg_temp.c('a')::uuid);
insert into _c values ('convite', public.customer_create_table_invite(pg_temp.c('sid')::uuid)->>'url');
select pg_temp.act(pg_temp.c('b')::uuid);
select is(public.customer_join_table_invite(split_part(pg_temp.c('convite'), '/invite/', 2))->>'status', 'awaiting_capacity',
  'e também pelo link de convite');
select is(pg_temp.presentes(), 2, 'a mesa cheia não passa da lotação sem aviso');

select pg_temp.walk('c');
select pg_temp.act(pg_temp.c('a')::uuid);
select lives_ok($$ select public.customer_add_table_companion(pg_temp.c('sid')::uuid, 'Vovó', false, null, null) $$,
  'o acompanhante usa a cadeira livre');
select pg_temp.walk('a');
select is(pg_temp.entra('b'), 'entrou', 'com cadeira livre, quem saiu volta');

select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
