-- Reteste 08/12: o detalhe do pedido Quick mostra o valor do Pix pendente (com a gorjeta); só o dono do pedido o lê.
begin;
select plan(3);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _ctx(k text primary key, v uuid);
grant select on _ctx to authenticated;
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; c uuid := gen_random_uuid(); x uuid := gen_random_uuid(); o uuid;
begin
  insert into auth.users(id, email) values (c, c || '@pix.test'), (x, x || '@pix.test');
  insert into public.orders(restaurant_id, customer_id, order_type) values (r, c, 'pickup') returning id into o;
  insert into public.gateway_transactions(restaurant_id, order_id, provider, payment_method, amount_cents, tip_cents, status, idempotency_key, created_at, updated_at)
    values (r, o, 'asaas', 'pix', 3520, 320, 'expired', gen_random_uuid()::text, now() - interval '1 hour', now()),
           (r, o, 'asaas', 'pix', 3540, 340, 'pending', gen_random_uuid()::text, now(), now());
  insert into _ctx values ('c', c), ('x', x), ('o', o);
end $$;
set local role authenticated;
select pg_temp.act((select v from _ctx where k = 'c'));
select is(public.customer_order_pending_charge((select v from _ctx where k = 'o')), 3540::bigint, 'o dono lê o valor do Pix pendente, com a gorjeta');
select pg_temp.act((select v from _ctx where k = 'x'));
select is(public.customer_order_pending_charge((select v from _ctx where k = 'o')), null::bigint, 'outro cliente não lê');
reset role;
update public.gateway_transactions set status = 'completed' where order_id = (select v from _ctx where k = 'o') and status = 'pending';
set local role authenticated;
select pg_temp.act((select v from _ctx where k = 'c'));
select is(public.customer_order_pending_charge((select v from _ctx where k = 'o')), null::bigint, 'pago, não há Pix pendente');
select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
