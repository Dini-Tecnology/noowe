-- PADRONIZAÇÃO / invariante 2: o Quick recebe do servidor o R$ de cada percentual e a gorjeta que já vem marcada.
begin;
select plan(3);
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002';
begin
  update public.restaurant_model_configs set service_models = array['casual_dining','quick_service']::public.noowe_service_model[]
    where restaurant_id = r;
  update public.restaurant_model_policies set fee_or_tip_mode = 'tip', tip_presets_bps = '{1000,1500}', tip_default_bps = 1000
    where restaurant_id = r and service_model = 'quick_service';
  perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
end $$;
select is(public.customer_checkout_quote('c1000000-0000-4000-8000-000000000002', 3000)->'tipOptions',
  '[{"bps": 1000, "cents": 300}, {"bps": 1500, "cents": 450}]'::jsonb, 'o R$ de cada percentual vem do servidor');
select is((select tip_default_bps from public.restaurant_model_policies
  where restaurant_id = 'c1000000-0000-4000-8000-000000000002' and service_model = 'quick_service'), 1000,
  'o Quick pode vir com a gorjeta marcada');
select ok(not exists (select 1 from public.restaurant_model_policies where prepaid_required and fee_or_tip_mode <> 'tip'),
  'Quick só usa gorjeta');
select * from finish();
rollback;
