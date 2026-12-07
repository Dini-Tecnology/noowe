-- F35 (reteste 01/12): quem sai sem pagar deixa a parte com o titular. A parcela aberta do titular é refeita
-- na mesma transação (a dele + a abandonada), quem ficou não perde a sua, e a soma fecha exata com o consumo.
-- Titular com Pix pendente não tem a parcela trocada: a parte abandonada fica no saldo.
begin;
select plan(18);

create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _ctx(k text primary key, v uuid);
grant all on _ctx to public;

-- Mesa com titular A, B e C; um item de cada, com os preços dados.
create function pg_temp.mesa(p_tag text, p_a bigint, p_b bigint, p_c bigint) returns void language plpgsql as $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  tbl jsonb; sid uuid; menu uuid; o uuid; ia uuid; ib uuid; ic uuid;
begin
  insert into auth.users(id, email) select x, x || '@f35.test' from unnest(array[a, b, c]) x;
  insert into public.profiles(id) select x from unnest(array[a, b, c]) x on conflict do nothing;
  select id into menu from public.menu_items where restaurant_id = r limit 1;
  perform pg_temp.act('c1000000-0000-4000-8000-000000000001');
  tbl := public.restaurant_create_table(r, 'f35-' || p_tag || '-' || a, 4);
  perform pg_temp.act(a);
  sid := (public.customer_open_table_session(tbl->>'qr_code')->>'tableSessionId')::uuid;
  perform pg_temp.act(b); perform public.customer_open_table_session(tbl->>'qr_code');
  perform pg_temp.act(c); perform public.customer_open_table_session(tbl->>'qr_code');
  perform pg_temp.act(a);
  insert into public.orders(restaurant_id, customer_id, table_session_id) values (r, a, sid) returning id into o;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, total_price_cents)
    values (o, menu, 1, p_a / 100.0, p_a / 100.0, p_a) returning id into ia;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, total_price_cents)
    values (o, menu, 1, p_b / 100.0, p_b / 100.0, p_b) returning id into ib;
  insert into public.order_items(order_id, menu_item_id, quantity, unit_price, total_price, total_price_cents)
    values (o, menu, 1, p_c / 100.0, p_c / 100.0, p_c) returning id into ic;
  insert into _ctx values (p_tag || '.sid', sid), (p_tag || '.a', a), (p_tag || '.b', b), (p_tag || '.c', c),
    (p_tag || '.ia', ia), (p_tag || '.ib', ib), (p_tag || '.ic', ic);
end $$;
create function pg_temp.v(p_k text) returns uuid language sql as $$ select v from _ctx where k = p_k $$;
create function pg_temp.pid(p_tag text, p_who text) returns uuid language sql as $$
  select id from public.table_session_participants where table_session_id = pg_temp.v(p_tag || '.sid') and user_id = pg_temp.v(p_tag || '.' || p_who) $$;
create function pg_temp.share(p_tag text, p_who text) returns public.bill_shares language sql as $$
  select * from public.bill_shares where participant_id = pg_temp.pid(p_tag, p_who) and status in ('open', 'pending_payment') $$;

-- 1) Partes iguais, modo gorjeta: A e B ficam com 1/3 cada, C sai sem pagar.
update public.restaurant_model_policies set fee_or_tip_mode = 'tip', split_modes = '{by_owner,equal,by_item,fixed_amount}'
  where restaurant_id = 'c1000000-0000-4000-8000-000000000002' and not prepaid_required;
select pg_temp.mesa('eq', 1000, 1000, 1000);
select pg_temp.act(pg_temp.v('eq.a'));
select public.customer_bill_split_commit(pg_temp.v('eq.sid'), 'equal', '{}', null, gen_random_uuid());
create temp table _b_antes as select (pg_temp.share('eq', 'b')).id;
select pg_temp.act(pg_temp.v('eq.c'));
select public.customer_leave_table_session(pg_temp.v('eq.sid'), true);

select is((pg_temp.share('eq', 'a')).base_cents, 2000::bigint, 'iguais: a parcela do titular passa a ter a dele mais a de quem saiu');
select is((pg_temp.share('eq', 'a')).status::text, 'open', 'iguais: a nova parcela do titular está aberta');
select is((pg_temp.share('eq', 'b')).id, (select id from _b_antes), 'iguais: quem ficou e não é titular mantém a mesma parcela');
select is((select sum(base_cents) from public.bill_shares where table_session_id = pg_temp.v('eq.sid') and status = 'open')::bigint,
  private.session_consumption_balance(pg_temp.v('eq.sid')), 'iguais: as parcelas abertas somam exatamente o saldo');
select is((select count(*)::int from public.audit_logs where action = 'bill.part_moved_to_host' and entity_id = (pg_temp.share('eq', 'a')).id), 1,
  'iguais: a troca da parcela fica no audit_log');
select pg_temp.act(pg_temp.v('eq.a'));
select is((select (x->>'leftCents')::bigint from jsonb_array_elements(public.customer_bill_summary(pg_temp.v('eq.sid'))->'leftWithoutPaying') x),
  1000::bigint, 'iguais: o resumo diz quanto quem saiu deixou');
-- Uma divisão nova refaz a conta: a parte de quem saiu já não é um valor separado dentro da parcela do titular.
savepoint refaz;
-- No teste tudo é uma transação (now() fixo): a saída passa para um minuto antes da divisão nova.
update public.bill_shares set created_at = created_at - interval '1 minute'
  where table_session_id = pg_temp.v('eq.sid') and status = 'open' and participant_id = pg_temp.pid('eq', 'a');
update public.bill_shares set updated_at = updated_at - interval '1 minute'
  where table_session_id = pg_temp.v('eq.sid') and status = 'abandoned';
select public.customer_bill_split_commit(pg_temp.v('eq.sid'), 'equal', '{}', null, gen_random_uuid());
select is((select (x->>'leftCents')::bigint from jsonb_array_elements(public.customer_bill_summary(pg_temp.v('eq.sid'))->'leftWithoutPaying') x),
  0::bigint, 'iguais: depois de uma divisão nova, o resumo não soma de novo a parte de quem saiu');
rollback to savepoint refaz;
update public.bill_shares set status = 'paid', paid_at = now() where table_session_id = pg_temp.v('eq.sid') and status = 'open';
select is(private.session_consumption_balance(pg_temp.v('eq.sid')), 0::bigint, 'iguais: pagas as parcelas de quem ficou, a conta fecha sem centavo sobrando');

-- 1b) Duas saídas seguidas: a segunda troca de novo a parcela do titular, e a parte da primeira continua dentro dela.
select pg_temp.mesa('dd', 1000, 1000, 1000);
select pg_temp.act(pg_temp.v('dd.a'));
select public.customer_bill_split_commit(pg_temp.v('dd.sid'), 'equal', '{}', null, gen_random_uuid());
select pg_temp.act(pg_temp.v('dd.c'));
select public.customer_leave_table_session(pg_temp.v('dd.sid'), true);
-- now() é fixo na transação: a primeira saída passa para um minuto antes da segunda.
update public.bill_shares set created_at = created_at - interval '1 minute'
  where table_session_id = pg_temp.v('dd.sid') and status = 'open';
update public.bill_shares set updated_at = updated_at - interval '1 minute'
  where table_session_id = pg_temp.v('dd.sid') and status in ('abandoned', 'superseded');
select pg_temp.act(pg_temp.v('dd.b'));
select public.customer_leave_table_session(pg_temp.v('dd.sid'), true);
select pg_temp.act(pg_temp.v('dd.a'));
select is((select sum((x->>'leftCents')::bigint) from jsonb_array_elements(public.customer_bill_summary(pg_temp.v('dd.sid'))->'leftWithoutPaying') x)::bigint,
  2000::bigint, 'duas saídas: o resumo mostra a parte das duas pessoas, não só a da última');

-- 2) Por item, com taxa de serviço: a taxa é recalculada sobre a soma e as linhas de item vão juntas.
update public.restaurant_model_policies set fee_or_tip_mode = 'service_fee'
  where restaurant_id = 'c1000000-0000-4000-8000-000000000002' and not prepaid_required;
select pg_temp.mesa('it', 2000, 1500, 1234);
select pg_temp.act(pg_temp.v('it.a'));
select public.customer_bill_split_commit(pg_temp.v('it.sid'), 'by_item', jsonb_build_object('assignments', jsonb_build_array(
  jsonb_build_object('orderItemId', pg_temp.v('it.ia'), 'participantIds', jsonb_build_array(pg_temp.pid('it', 'a'))),
  jsonb_build_object('orderItemId', pg_temp.v('it.ib'), 'participantIds', jsonb_build_array(pg_temp.pid('it', 'b'))),
  jsonb_build_object('orderItemId', pg_temp.v('it.ic'), 'participantIds', jsonb_build_array(pg_temp.pid('it', 'c'))))), null, gen_random_uuid());
select pg_temp.act(pg_temp.v('it.c'));
select public.customer_leave_table_session(pg_temp.v('it.sid'), true);

select is((pg_temp.share('it', 'a')).base_cents, 3234::bigint, 'por item: o titular fica com o item dele e o de quem saiu');
select is((pg_temp.share('it', 'a')).service_fee_cents,
  private.service_fee_cents(3234, private.session_fee_bps(pg_temp.v('it.sid'))), 'por item: a taxa é a do servidor sobre a soma, não a soma das taxas');
select is((select sum(base_cents) from public.bill_share_lines where bill_share_id = (pg_temp.share('it', 'a')).id)::bigint, 3234::bigint,
  'por item: as linhas da nova parcela somam a base');
select is((pg_temp.share('it', 'b')).base_cents, 1500::bigint, 'por item: a parcela de B não muda');
update public.bill_shares set status = 'paid', paid_at = now() where table_session_id = pg_temp.v('it.sid') and status = 'open';
select is((select coalesce(sum(remaining_cents), 0) from private.session_balances(pg_temp.v('it.sid'))), 0::numeric,
  'por item: pagas as parcelas, nenhum item fica com saldo');

-- 3) Titular com Pix pendente: a parcela dele não muda, e a parte abandonada fica no saldo para depois.
select pg_temp.mesa('px', 1000, 1000, 1000);
select pg_temp.act(pg_temp.v('px.a'));
select public.customer_bill_split_commit(pg_temp.v('px.sid'), 'equal', '{}', null, gen_random_uuid());
create temp table _px_antes as select (pg_temp.share('px', 'a')).id, (pg_temp.share('px', 'c')).base_cents as c_base;
update public.bill_shares set status = 'pending_payment' where id = (select id from _px_antes);
select pg_temp.act(pg_temp.v('px.c'));
select public.customer_leave_table_session(pg_temp.v('px.sid'), true);

select is((pg_temp.share('px', 'a')).id, (select id from _px_antes), 'Pix pendente: a parcela do titular é a mesma');
select is((pg_temp.share('px', 'a')).status::text, 'pending_payment', 'Pix pendente: e continua aguardando o pagamento');
select is(private.session_consumption_balance(pg_temp.v('px.sid')) - (select sum(base_cents) from public.bill_shares
    where table_session_id = pg_temp.v('px.sid') and status = 'open')::bigint,
  (select c_base from _px_antes), 'Pix pendente: a parte de quem saiu fica no saldo, fora de qualquer parcela');
select is((select count(*)::int from public.bill_shares where table_session_id = pg_temp.v('px.sid') and status = 'abandoned'), 1,
  'Pix pendente: a parte de quem saiu fica abandonada');

select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
