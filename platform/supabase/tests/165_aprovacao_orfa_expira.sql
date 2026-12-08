-- F16: aprovação pendente de comanda já encerrada expira; a de comanda ativa continua pendente.
begin;
select plan(2);
do $$ declare r uuid := 'c1000000-0000-4000-8000-000000000002'; c uuid := gen_random_uuid(); tbl jsonb; sid uuid;
begin
  insert into auth.users(id, email) values (c, c || '@f16.test');
  insert into public.profiles(id) values (c) on conflict do nothing;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', 'c1000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
  tbl := public.restaurant_create_table(r, 'f16-' || c, 4);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', c, 'role', 'authenticated')::text, true);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  insert into public.approvals(id, restaurant_id, type, item_name, requester_id, reason, amount_cents, status, table_session_id, created_at, updated_at)
    values ('f1600000-0000-4000-8000-000000000001', r, 'courtesy', 'Conta', c, 'teste', 100, 'pending', sid, now() - interval '2 hours', now());
  update public.table_sessions set status = 'ended', ended_at = now() where id = sid;
  perform private.approvals_expire_orphans();
end $$;
select is((select status from public.approvals where id = 'f1600000-0000-4000-8000-000000000001'), 'expired', 'comanda encerrada: expira');
select is((select count(*)::int from public.approvals a where a.status = 'pending' and a.table_session_id is not null and exists (select 1 from public.table_sessions s where s.id = a.table_session_id and s.status <> 'active') and a.created_at < now() - interval '1 hour'), 0, 'nada órfão fica pendente');
select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
