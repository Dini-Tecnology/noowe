-- C1-4: a taxa retirada continua com a pessoa depois que alguém entra na mesa e a divisão é refeita.
begin;
select plan(4);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;
update public.restaurant_model_policies set fee_or_tip_mode = 'service_fee', service_fee_bps = 1000,
    split_modes = '{by_owner,equal,by_item,fixed_amount}'
  where restaurant_id = 'c1000000-0000-4000-8000-000000000002' and not prepaid_required;
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; owner_id uuid := 'c1000000-0000-4000-8000-000000000001';
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); tbl jsonb; sid uuid; menu uuid; o uuid; share uuid; code text := 'T146' || upper(substr(md5(random()::text), 1, 4));
begin
  insert into auth.users(id, email) select u, u || '@t146.test' from unnest(array[a, b, c]) u;
  insert into public.profiles(id) values (a), (b), (c) on conflict do nothing;
  perform pg_temp.act(owner_id);
  tbl := public.restaurant_create_table(r, 'test-146', 6);
  select id into menu from public.menu_items where restaurant_id = r limit 1;
  perform pg_temp.act(a);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  perform pg_temp.act(b);
  perform public.customer_open_table_session(tbl->>'qr_code');
  insert into public.orders(restaurant_id, customer_id, table_session_id) values (r, a, sid) returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price_cents, total_price_cents) values (o, menu, 1, 6000, 6000);
  perform pg_temp.act(a);
  perform public.customer_bill_split_commit(sid, 'equal', '{}', null, gen_random_uuid());
  select s.id into share from public.bill_shares s join public.table_session_participants p on p.id = s.participant_id
    where s.table_session_id = sid and p.user_id = a and s.status = 'open';
  perform pg_temp.act(owner_id);
  perform public.restaurant_upsert_coupon(r, jsonb_build_object('code', code, 'title', 'Dez', 'discountKind', 'percent',
    'discountBps', 1000, 'validFrom', now() - interval '1 day', 'validUntil', now() + interval '30 days'));
  perform pg_temp.act(a);
  perform public.customer_set_share_fee_waived(share, true);
  perform public.customer_apply_coupon(share, code);
  perform pg_temp.act(c);
  perform public.customer_open_table_session(tbl->>'qr_code');
  insert into _ctx values ('sid', sid), ('a', a), ('first', share);
end $$;
select is((select status::text from public.bill_shares where id = pg_temp.ctx('first')), 'superseded', 'a entrada desfaz a divisão em aberto');
select pg_temp.act(pg_temp.ctx('a'));
select lives_ok(format('select public.customer_bill_split_commit(%L, ''equal'', ''{}'', null, gen_random_uuid())', pg_temp.ctx('sid')), 'divide de novo');
select is((select s.service_fee_cents from public.bill_shares s join public.table_session_participants p on p.id = s.participant_id
    where s.table_session_id = pg_temp.ctx('sid') and p.user_id = pg_temp.ctx('a') and s.status = 'open'), 0::bigint,
  'a taxa retirada continua retirada');
select ok((select s.coupon_discount_cents > 0 from public.bill_shares s join public.table_session_participants p on p.id = s.participant_id
    where s.table_session_id = pg_temp.ctx('sid') and p.user_id = pg_temp.ctx('a') and s.status = 'open'), 'o cupom continua com a pessoa');
select * from finish();
rollback;
