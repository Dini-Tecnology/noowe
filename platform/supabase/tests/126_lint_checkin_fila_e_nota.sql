-- CI de 29/11 (db lint): duas funções quebravam ao rodar.
-- O6-4: o check-in de quem foi chamado na fila copia as alergias (jsonb) para o participante.
-- Fiscal: nota sem forma de pagamento aponta o bloqueio "payments" em vez de dar erro.
begin;
select plan(4);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v text);
create function pg_temp.ctx(p text) returns text language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; owner_id uuid := 'c1000000-0000-4000-8000-000000000001';
  a uuid := gen_random_uuid(); tbl jsonb;
begin
  insert into auth.users(id, email) values (a, a || '@t126.test');
  -- Aberto o dia todo: o check-in fora do horário dá P0010 e o teste não pode depender da hora do CI.
  update public.restaurants set opening_hours = (
    select jsonb_object_agg(d, jsonb_build_object('closed', false,
      'shifts', jsonb_build_array(jsonb_build_object('open','00:00','close','23:59'),jsonb_build_object('open','23:59','close','00:00'))))
    from unnest(array['sunday','monday','tuesday','wednesday','thursday','friday','saturday']) d
  ) where id = r;
  perform pg_temp.act(owner_id);
  tbl := public.restaurant_create_table(r, 'test-126-' || a, 4);
  insert into public.waitlist_entries(restaurant_id, customer_id, party_size, status, customer_name, position, kids_allergies)
    values (r, a, 2, 'called', 'Fila 126', 1, '["sem glúten", "amendoim"]'::jsonb);
  insert into _ctx values ('a', a::text), ('qr', tbl->>'qr_code');
end $$;

select pg_temp.act(pg_temp.ctx('a')::uuid);
select is(pg_temp.state_of(format('insert into _ctx select %L, public.customer_check_in(%L, %L, 2)::text',
  'res', pg_temp.ctx('qr'), 'casual_dining')), 'ok', 'check-in de quem foi chamado na fila não dá erro');
select is((select p.kid_allergies from public.table_session_participants p
    where p.table_session_id = (pg_temp.ctx('res')::jsonb->>'tableSessionId')::uuid and p.user_id = pg_temp.ctx('a')::uuid),
  'sem glúten, amendoim', 'alergias da fila chegam ao participante');
select is(private.jsonb_text_list('"lactose"'::jsonb), 'lactose', 'texto simples também vira lista');
select ok(private.fiscal_emission_payload(
    jsonb_populate_record(null::public.fiscal_documents, '{"snapshot": {"lines": [], "payments": []}}'),
    jsonb_populate_record(null::public.fiscal_configs, '{}'))->'blockers' ? 'payments',
  'nota sem pagamento aponta o bloqueio em vez de dar erro');
select * from finish();
rollback;
