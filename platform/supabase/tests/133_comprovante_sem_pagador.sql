-- COMPROVANTES: salão sem pagador gera recibo para quem está na comanda; o estorno aparece no histórico.
begin;
select plan(5);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.state_of(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; owner_id uuid := 'c1000000-0000-4000-8000-000000000001';
  c uuid := gen_random_uuid(); out_ uuid := gen_random_uuid(); t uuid; s uuid; o uuid; m uuid; res jsonb;
begin
  insert into auth.users(id, email) select u, u || '@t133.test' from unnest(array[c, out_]) u;
  insert into public.tables(restaurant_id, table_number, seats, status) values (r, 'T133-' || left(c::text, 6), 4, 'occupied') returning id into t;
  insert into public.table_sessions(restaurant_id, table_id, status, guest_count, service_model) values (r, t, 'active', 1, 'casual_dining') returning id into s;
  insert into public.table_session_participants(table_session_id, user_id) values (s, c);
  select id into m from public.menu_items where restaurant_id = r and is_available limit 1;
  perform pg_temp.act(c);
  o := (public.place_order(r, 'dine_in', jsonb_build_array(jsonb_build_object('menu_item_id', m, 'quantity', 1)), t)->>'id')::uuid;
  perform pg_temp.act(owner_id);
  res := public.restaurant_record_bill_payment(s, 'cash', gen_random_uuid());
  insert into _ctx values ('c', c), ('out', out_), ('s', s), ('o', o), ('tx', (res->>'transactionId')::uuid);
  insert into _ctx select 'receipt', id from public.casual_dining_receipts where gateway_transaction_id = (res->>'transactionId')::uuid;
end $$;

select ok(pg_temp.ctx('receipt') is not null, 'pagamento no salão sem pagador gera comprovante');
select pg_temp.act(pg_temp.ctx('c'));
select is(public.customer_receipt_for_order(pg_temp.ctx('o')), pg_temp.ctx('receipt'), 'quem está na comanda acha o comprovante pelo pedido');
select pg_temp.act(pg_temp.ctx('out'));
select is(pg_temp.state_of(format('select public.customer_get_receipt(%L)', pg_temp.ctx('receipt'))), 'P0002', 'quem não estava na mesa não abre');
update public.gateway_transactions set refunded_amount_cents = amount_cents where id = pg_temp.ctx('tx');
select pg_temp.act(pg_temp.ctx('c'));
select is(public.customer_get_receipt(pg_temp.ctx('receipt'))->>'refundStatus', 'refunded', 'o comprovante mostra o estorno');
select ok(pg_temp.ctx('s') in (select public.customer_refunded_sessions()), 'o histórico sabe que a comanda foi estornada');
select * from finish();
rollback;
