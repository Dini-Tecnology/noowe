-- O6-6: chamado vencido passa para o próximo que cabe na mesa livre.
begin;
select plan(4);
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; t uuid; a uuid; big uuid; b uuid;
begin
  update public.restaurant_model_policies set queue_enabled = true where restaurant_id = r;
  update public.waitlist_entries set status = 'cancelled' where restaurant_id = r and status::text in ('waiting', 'called');
  update public.tables set status = 'blocked' where restaurant_id = r and status = 'available' and merged_into_id is null;
  insert into public.tables(restaurant_id, table_number, seats, status) values (r, 'T144', 4, 'cleaning') returning id into t;
  insert into public.waitlist_entries(restaurant_id, party_size, status, customer_name, position) values (r, 2, 'waiting', 'Primeira', 1) returning id into a;
  insert into public.waitlist_entries(restaurant_id, party_size, status, customer_name, position) values (r, 8, 'waiting', 'Grupo grande', 2) returning id into big;
  insert into public.waitlist_entries(restaurant_id, party_size, status, customer_name, position) values (r, 3, 'waiting', 'Segunda', 3) returning id into b;
  update public.tables set status = 'available' where id = t;
  insert into _ctx values ('r', r), ('a', a), ('big', big), ('b', b);
  update public.waitlist_entries set present_until = now() - interval '1 minute' where id = a;
  perform private.queue_expire_sweep(r, null);
end $$;
select is((select status::text from public.waitlist_entries where id = pg_temp.ctx('a')), 'waiting', 'quem perdeu a vez volta a esperar');
select is((select status::text from public.waitlist_entries where id = pg_temp.ctx('b')), 'called', 'o próximo que cabe é chamado');
select is((select status::text from public.waitlist_entries where id = pg_temp.ctx('big')), 'waiting', 'quem não cabe continua esperando');
select ok((select title from public.staff_tasks where restaurant_id = pg_temp.ctx('r') and status = 'open'
    and dedupe_key like 'table.released:%' order by created_at desc limit 1) like '%Segunda%', 'o aviso mostra quem foi chamado agora');
select * from finish();
rollback;
