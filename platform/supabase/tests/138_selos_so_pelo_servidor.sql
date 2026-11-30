-- O cliente não grava selos; lê o próprio cartão.
begin;
select plan(3);
create temp table _ctx(k text primary key, v uuid);
grant all on _ctx to authenticated;
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; c uuid := gen_random_uuid(); card uuid;
begin
  insert into auth.users(id, email) values (c, c || '@t138.test');
  insert into public.profiles(id, full_name) values (c, 'Selo 138') on conflict (id) do nothing;
  insert into public.stamp_cards(restaurant_id, user_id, service_type, current_stamps, required_stamps, reward_description, completed_cycles, completed, created_at, updated_at)
    values (r, c, 'quick_service', 1, 10, 'Um lanche', 0, false, now(), now()) returning id into card;
  insert into _ctx values ('c', c), ('card', card);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', c, 'role', 'authenticated')::text, true);
end $$;
set local role authenticated;
update public.stamp_cards set current_stamps = 10, completed = true where id = (select v from _ctx where k = 'card');
select is((select current_stamps::int from public.stamp_cards where id = (select v from _ctx where k = 'card')), 1,
  'o cliente lê o cartão e a alteração dele não pega');
delete from public.stamp_cards where id = (select v from _ctx where k = 'card');
select ok(exists (select 1 from public.stamp_cards where id = (select v from _ctx where k = 'card')), 'nem apaga');
select throws_ok($$insert into public.stamp_cards(restaurant_id, user_id, service_type, current_stamps, required_stamps, reward_description, completed_cycles, completed, created_at, updated_at)
  values ('c1000000-0000-4000-8000-000000000002', (select v from _ctx where k = 'c'), 'quick_service', 10, 10, 'x', 0, true, now(), now())$$, '42501',
  null, 'nem cria');
reset role;
select * from finish();
rollback;
