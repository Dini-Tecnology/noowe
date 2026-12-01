-- Reserva: o servidor recusa horário fora do expediente ou fora da grade do restaurante.
begin;
select plan(6);
do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002';
begin
  update public.restaurant_model_configs set reservation_slot_interval_min = 30, reservation_min_stay_min = 60 where restaurant_id = r;
  update public.restaurants set opening_hours = jsonb_build_object(
    'monday', jsonb_build_object('closed', false, 'shifts', jsonb_build_array(jsonb_build_object('open', '19:00', 'close', '23:00'))),
    'tuesday', jsonb_build_object('closed', true, 'shifts', '[]'::jsonb)) where id = r;
end $$;
-- 2030-01-07 é segunda; 2030-01-08, terça (horário de Brasília, UTC-3).
select ok(private.reservation_slot_allowed('c1000000-0000-4000-8000-000000000002', timestamptz '2030-01-07 19:00-03'), 'abertura é horário válido');
select ok(private.reservation_slot_allowed('c1000000-0000-4000-8000-000000000002', timestamptz '2030-01-07 22:00-03'), 'último horário = fechamento - permanência');
select ok(not private.reservation_slot_allowed('c1000000-0000-4000-8000-000000000002', timestamptz '2030-01-07 22:30-03'), 'depois do último horário');
select ok(not private.reservation_slot_allowed('c1000000-0000-4000-8000-000000000002', timestamptz '2030-01-07 19:10-03'), 'fora da grade de 30 min');
select ok(not private.reservation_slot_allowed('c1000000-0000-4000-8000-000000000002', timestamptz '2030-01-07 15:00-03'), 'antes de abrir');
select ok(not private.reservation_slot_allowed('c1000000-0000-4000-8000-000000000002', timestamptz '2030-01-08 20:00-03'), 'dia fechado');
select * from finish();
rollback;
