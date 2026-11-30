-- E2-5, O6-6 e C1-4.
begin;
select plan(4);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; a uuid := gen_random_uuid(); b uuid := gen_random_uuid();
  t uuid; s uuid; part uuid; share uuid; small uuid; fit uuid;
begin
  insert into auth.users(id, email) select u, u || '@t136.test' from unnest(array[a, b]) u;
  update public.restaurants set opening_hours = (
    select jsonb_object_agg(d, jsonb_build_object('closed', false, 'shifts', jsonb_build_array(jsonb_build_object('open','00:00','close','23:59'),jsonb_build_object('open','23:59','close','00:00'))))
    from unnest(array['sunday','monday','tuesday','wednesday','thursday','friday','saturday']) d) where id = r;
  update public.restaurant_model_policies set queue_enabled = true, queue_as_primary_entry = false where restaurant_id = r;
  update public.waitlist_entries set status = 'cancelled' where restaurant_id = r and status::text in ('waiting', 'called');
  update public.tables set status = 'blocked' where restaurant_id = r and status = 'available' and merged_into_id is null;
  insert into public.tables(restaurant_id, table_number, seats, status) values (r, 'T136', 4, 'available') returning id into t;
  insert into _ctx values ('r', r), ('a', a), ('t', t);
end $$;

select pg_temp.act(pg_temp.ctx('a'));
select is(pg_temp.state_of(format('select public.customer_join_waitlist(%L, 2)', pg_temp.ctx('r'))), 'P0001',
  'E2-5: com mesa livre que cabe o grupo, a fila é recusada');

-- O6-6: o primeiro da fila não cabe; o segundo cabe e é chamado quando a mesa fica livre.
do $$
declare r uuid := pg_temp.ctx('r'); big uuid; fit uuid;
begin
  update public.tables set status = 'cleaning' where id = pg_temp.ctx('t');
  insert into public.waitlist_entries(restaurant_id, customer_id, party_size, status, customer_name, position)
    values (r, null, 8, 'waiting', 'Grupo grande', 1) returning id into big;
  insert into public.waitlist_entries(restaurant_id, customer_id, party_size, status, customer_name, position)
    values (r, pg_temp.ctx('a'), 2, 'waiting', 'Dupla', 2) returning id into fit;
  insert into _ctx values ('big', big), ('fit', fit);
  update public.tables set status = 'available' where id = pg_temp.ctx('t');
end $$;
select is((select status::text from public.waitlist_entries where id = pg_temp.ctx('fit')), 'called',
  'O6-6: mesa livre chama sozinha o próximo compatível');
select is((select status::text from public.waitlist_entries where id = pg_temp.ctx('big')), 'waiting',
  'quem não cabe continua na fila');

-- C1-4: saiu alguém, a divisão igual em aberto é refeita.
do $$
declare r uuid := pg_temp.ctx('r'); s uuid; p1 uuid; p2 uuid; share uuid;
begin
  insert into public.table_sessions(restaurant_id, table_id, status, guest_count, service_model) values (r, pg_temp.ctx('t'), 'active', 2, 'casual_dining') returning id into s;
  insert into public.table_session_participants(table_session_id, display_name) values (s, 'Ana') returning id into p1;
  insert into public.table_session_participants(table_session_id, display_name) values (s, 'Bia') returning id into p2;
  insert into public.bill_shares(restaurant_id, table_session_id, participant_id, round_no, mode, base_cents, service_fee_cents, amount_cents, tip_cents, status)
    values (r, s, p1, 1, 'equal', 4000, 0, 4000, 0, 'open') returning id into share;
  insert into _ctx values ('share', share);
  delete from public.table_session_participants where id = p2;
end $$;
select is((select status::text from public.bill_shares where id = pg_temp.ctx('share')), 'superseded', 'C1-4: a saída também refaz a divisão');
select * from finish();
rollback;
