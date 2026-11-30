-- Reteste de 27/11: avaliação no CRM (P2-1), auditoria de 90 dias só para Dono e Gerente (P2-4), motivo da
-- desativação (MX-26) e unidade no aviso de quem tem mais de uma (MX-20).
begin;
select plan(7);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; owner_id uuid := 'c1000000-0000-4000-8000-000000000001';
  c uuid := gen_random_uuid(); w uuid := gen_random_uuid(); other uuid; role_id uuid;
begin
  insert into auth.users(id, email) select u, u || '@t140.test' from unnest(array[c, w]) u;
  insert into public.profiles(id, full_name) values (c, 'Cliente 140'), (w, 'Garçom 140') on conflict (id) do nothing;
  insert into public.orders(restaurant_id, customer_id, status, payment_status, total_cents) values (r, c, 'delivered', 'confirmed', 1000);
  insert into public.reviews(user_id, restaurant_id, rating, comment) values (c, r, 4, 'Muito bom 140');
  insert into public.user_roles(user_id, restaurant_id, role, is_active) values (w, r, 'waiter', true) returning id into role_id;
  insert into public.audit_logs(restaurant_id, action, entity_type, entity_id, reason, created_at, success)
    values (r, 'test.old140', 'x', gen_random_uuid(), 'antigo', now() - interval '91 days', true),
           (r, 'test.new140', 'x', gen_random_uuid(), 'recente', now() - interval '1 day', true);
  insert into _ctx values ('r', r), ('owner', owner_id), ('c', c), ('w', w), ('role', role_id);
end $$;

select pg_temp.act(pg_temp.ctx('owner'));
select ok(exists (select 1 from jsonb_array_elements(public.restaurant_get_customers(pg_temp.ctx('r'), 500)->'customers') x
  where (x->>'user_id')::uuid = pg_temp.ctx('c') and (x->>'avg_rating')::numeric = 4 and x->'last_review'->>'comment' = 'Muito bom 140'),
  'P2-1: a avaliação aparece no CRM');
select ok(public.restaurant_list_audit_logs(pg_temp.ctx('r'))::text like '%test.new140%'
  and public.restaurant_list_audit_logs(pg_temp.ctx('r'))::text not like '%test.old140%', 'P2-4: auditoria dos últimos 90 dias');
select pg_temp.act(pg_temp.ctx('w'));
select is(pg_temp.state_of(format('select public.restaurant_list_audit_logs(%L)', pg_temp.ctx('r'))), '42501', 'P2-4: garçom não vê');

select pg_temp.act(pg_temp.ctx('owner'));
select public.restaurant_deactivate_staff(pg_temp.ctx('role'), 'Fim do contrato 140');
select pg_temp.act(pg_temp.ctx('w'));
select is(public.staff_my_deactivation()->>'reason', 'Fim do contrato 140', 'MX-26: quem foi desativado vê o motivo');
select ok(exists (select 1 from public.notifications where user_id = pg_temp.ctx('w') and message like '%Fim do contrato 140%'
  and notification_type::text = 'system'), 'MX-26: e recebe o aviso');

-- MX-20: quem trabalha em duas unidades vê o nome dela no título.
do $$
declare other uuid;
begin
  select id into other from public.restaurants where id <> pg_temp.ctx('r') limit 1;
  -- Vínculos criados pelo sistema (sem usuário logado), como no aceite de um convite.
  perform set_config('request.jwt.claims', '', true);
  insert into public.user_roles(user_id, restaurant_id, role, is_active)
    values (pg_temp.ctx('w'), pg_temp.ctx('r'), 'barman', true), (pg_temp.ctx('w'), other, 'barman', true);
  perform private.notify_restaurant_staff(pg_temp.ctx('r'), array['barman']::public.user_roles_role_enum[], 'Aviso 140', 'teste', 'system');
end $$;
select ok(exists (select 1 from public.notifications n, public.restaurants r where r.id = pg_temp.ctx('r')
  and n.user_id = pg_temp.ctx('w') and n.title = 'Aviso 140 · ' || r.name), 'MX-20: o título diz a unidade');
select ok(exists (select 1 from public.notifications where user_id = pg_temp.ctx('w') and title like 'Aviso 140%'
  and metadata->>'restaurant_id' = pg_temp.ctx('r')::text), 'MX-20: e leva o restaurant_id');
select * from finish();
rollback;
