-- Chave card_on_platform ligada e desligada: o cartão salvo na conta da NOOWE some da lista no modelo por restaurante
-- e volta quando a chave volta (não é apagado). E a varredura de cobranças pendentes está agendada e roda sem erro.
begin;
select plan(6);
create function pg_temp.act(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true) $$;
create temp table _ctx(k text primary key, v uuid);
do $$
declare a uuid := gen_random_uuid();
begin
  insert into auth.users(id, email) values (a, a || '@flip.test');
  insert into public.profiles(id, full_name) values (a, 'Ana Flip') on conflict (id) do nothing;
  perform public.service_platform_add_card(a, 'tok_noowe_flip_1', 'VISA', '4242', 12, 2030);
  insert into _ctx values ('a', a);
end $$;
select set_config('noowe.param_author', 'teste 153', true);
select pg_temp.act((select v from _ctx where k = 'a'));
update private.noowe_billing_settings set card_on_platform = true;
select is(jsonb_array_length(public.customer_list_saved_cards()), 1, 'ligada: o cartão da conta da NOOWE aparece');
update private.noowe_billing_settings set card_on_platform = false;
select is(jsonb_array_length(public.customer_list_saved_cards()), 0, 'desligada (modelo por restaurante): não aparece');
select is((select count(*)::int from public.payment_methods where user_id = (select v from _ctx where k = 'a') and is_active), 1, 'e o cartão continua ativo, não foi apagado');
update private.noowe_billing_settings set card_on_platform = true;
select is(jsonb_array_length(public.customer_list_saved_cards()), 1, 'ligada de novo: o cartão volta');
select ok(exists (select 1 from cron.job where jobname = 'payments-sync-sweep'), 'varredura de cobranças pendentes agendada');
select lives_ok($$select private.payments_sync_tick()$$, 'e roda sem erro');
select * from finish();
rollback;
