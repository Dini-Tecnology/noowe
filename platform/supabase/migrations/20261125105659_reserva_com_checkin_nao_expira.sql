-- Achado QA 24/11 (CA-C, decisão do Pedro em 25/11): quem fez check-in dentro da janela e espera a mesa não é não comparecimento.
-- A varredura de expiração só marca no_show a reserva confirmada SEM check-in; com check-in ela segue "confirmed" até a mesa ser dada.
create or replace function private.reservation_expire_sweep(p_restaurant uuid default null, p_customer uuid default null)
returns integer
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare v_count integer := 0; v_res record;
begin
  for v_res in
    select r.id, r.table_id from public.reservations r
    where r.status::text = 'confirmed'
      and r.checked_in_at is null
      and (p_restaurant is null or r.restaurant_id = p_restaurant)
      and (p_customer is null or r.customer_id = p_customer)
      and now() > (select w.closes_at from private.reservation_check_in_window(r.restaurant_id, r.reservation_time) w)
    for update skip locked
  loop
    update public.reservations set status = 'no_show', updated_at = now() where id = v_res.id;
    if v_res.table_id is not null then
      update public.tables t set status = 'available', updated_at = now()
      where t.id = v_res.table_id and t.status = 'reserved'
        and not exists (select 1 from public.reservations o
          where o.table_id = t.id and o.id <> v_res.id and o.status::text = 'confirmed');
    end if;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$function$;
