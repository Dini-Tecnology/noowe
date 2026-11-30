-- RV-18: a marca de restaurante real é explícita, só da plataforma, e deixa rastro.
begin;
select plan(3);
select ok(not has_function_privilege('authenticated', 'public.platform_set_payment_environment(uuid,text,text)', 'execute'),
  'só a plataforma marca o restaurante como real');
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002';
begin
  if not exists (select 1 from public.restaurant_payment_accounts where restaurant_id = r) then
    insert into public.restaurant_payment_accounts(restaurant_id, provider) values (r, 'asaas');
  end if;
  perform public.platform_set_payment_environment(r, 'production', 'Contrato assinado');
end $$;
select is((select environment from public.restaurant_payment_accounts where restaurant_id = 'c1000000-0000-4000-8000-000000000002'),
  'production', 'a marca fica no cadastro da conta');
select ok(exists (select 1 from public.audit_logs where restaurant_id = 'c1000000-0000-4000-8000-000000000002'
  and action = 'payment.environment_set' and reason = 'Contrato assinado'), 'com autor, motivo e horário');
select * from finish();
rollback;
