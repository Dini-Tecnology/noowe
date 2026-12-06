-- F06: a capacidade de expedição vem do servidor, por restaurante, e não de um modelo fixo no app.
begin;
select plan(2);
select is((public.get_restaurant_model_capabilities_v2_base('c1000000-0000-4000-8000-000000000002', (select service_model from public.restaurant_model_policies where restaurant_id = 'c1000000-0000-4000-8000-000000000002' limit 1))->'capabilities'->>'expedition')::boolean,
  (select expedition_enabled from public.restaurant_model_policies where restaurant_id = 'c1000000-0000-4000-8000-000000000002' and service_model = (select service_model from public.restaurant_model_policies where restaurant_id = 'c1000000-0000-4000-8000-000000000002' limit 1)), 'reflete a política do restaurante');
update public.restaurant_model_policies set expedition_enabled = not expedition_enabled where restaurant_id = 'c1000000-0000-4000-8000-000000000002' and service_model = (select service_model from public.restaurant_model_policies where restaurant_id = 'c1000000-0000-4000-8000-000000000002' limit 1);
select is((public.get_restaurant_model_capabilities_v2_base('c1000000-0000-4000-8000-000000000002', (select service_model from public.restaurant_model_policies where restaurant_id = 'c1000000-0000-4000-8000-000000000002' limit 1))->'capabilities'->>'expedition')::boolean,
  (select expedition_enabled from public.restaurant_model_policies where restaurant_id = 'c1000000-0000-4000-8000-000000000002' and service_model = (select service_model from public.restaurant_model_policies where restaurant_id = 'c1000000-0000-4000-8000-000000000002' limit 1)), 'acompanha a mudança');
select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
