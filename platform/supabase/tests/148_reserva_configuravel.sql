-- F3-6: o app recebe do servidor o intervalo, a permanência mínima e o grupo máximo do restaurante.
begin;
select plan(1);
update public.restaurant_model_configs set reservation_slot_interval_min = 15, reservation_min_stay_min = 90, reservation_max_party = 12
  where restaurant_id = 'c1000000-0000-4000-8000-000000000002';
select is(
  (select array[x->>'reservationSlotIntervalMin', x->>'reservationMinStayMin', x->>'reservationMaxParty']
   from (select coalesce(j->'policies', j) as x from (select to_jsonb(public.get_restaurant_model_capabilities_v2_base(
     'c1000000-0000-4000-8000-000000000002', 'casual_dining')) as j) a) b),
  array['15', '90', '12'], 'os três parâmetros chegam ao app');
select * from finish();
rollback;
