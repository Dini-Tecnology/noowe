-- Reserva: o servidor confere a grade de horários (antes só o app a respeitava; chamando a API direto dava para reservar
-- fora do expediente). Vale o mesmo que o app gera: do início do turno até (fim - permanência mínima), de
-- `reservation_slot_interval_min` em `reservation_slot_interval_min`, no horário de Brasília. Dia sem turno = fechado.
create or replace function private.reservation_slot_allowed(p_restaurant_id uuid, p_time timestamptz)
returns boolean language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare
  v_days constant text[] := array['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
  v_hours jsonb; v_interval integer; v_stay integer; v_local timestamp; v_min integer; v_day_back integer; v_shift jsonb;
  v_open integer; v_close integer; v_t integer;
begin
  select coalesce(r.opening_hours, '{}'::jsonb) into v_hours from public.restaurants r where r.id = p_restaurant_id;
  select coalesce(c.reservation_slot_interval_min, 30), coalesce(c.reservation_min_stay_min, 60) into v_interval, v_stay
    from public.restaurant_model_configs c where c.restaurant_id = p_restaurant_id;
  v_interval := coalesce(v_interval, 30); v_stay := coalesce(v_stay, 60);
  v_local := p_time at time zone 'America/Sao_Paulo';
  if v_local <> date_trunc('minute', v_local) then return false; end if;
  v_min := extract(hour from v_local)::int * 60 + extract(minute from v_local)::int;
  -- 0 = hoje; 1 = turno de ontem que passa da meia-noite (o horário é lido como 24h+).
  for v_day_back in 0 .. 1 loop
    v_t := v_min + v_day_back * 1440;
    for v_shift in select value from jsonb_array_elements(private.opening_hours_day_shifts(
        v_hours -> v_days[((extract(dow from v_local)::int - v_day_back + 7) % 7) + 1])) loop
      v_open := split_part(v_shift->>'open', ':', 1)::int * 60 + split_part(v_shift->>'open', ':', 2)::int;
      v_close := split_part(v_shift->>'close', ':', 1)::int * 60 + split_part(v_shift->>'close', ':', 2)::int;
      if v_close <= v_open then v_close := v_close + 1440; end if;
      if v_t >= v_open and v_t <= v_close - v_stay and (v_t - v_open) % v_interval = 0 then return true; end if;
    end loop;
  end loop;
  return false;
end $$;
revoke all on function private.reservation_slot_allowed(uuid, timestamptz) from public, anon, authenticated;

select private.patch_function_text('public.customer_create_reservation(uuid,timestamp with time zone,integer,text)'::regprocedure, array[
  $q$  perform pg_advisory_xact_lock(hashtext(p_restaurant_id::text || date_trunc('hour', p_reservation_time)::text));$q$,
  $q$  if not private.reservation_slot_allowed(p_restaurant_id, p_reservation_time)
  then raise exception 'Invalid reservation request' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext(p_restaurant_id::text || date_trunc('hour', p_reservation_time)::text));$q$
]);
