-- F22 (reteste 01/12): reserva, fila e check-in de mesa decidem pela política do modelo, não pelo nome do modelo.
-- Antes, reserva e fila liam restaurants.service_type, que guarda só o modelo principal: um restaurante com
-- Quick principal e Casual ativo não aceitava reserva. As guardas "Quick Service não…" eram redundantes com a
-- checagem de reservation_enabled/queue_enabled/table_check_in_enabled logo abaixo.
select private.patch_function_text('public.customer_create_reservation(uuid,timestamp with time zone,integer,text)'::regprocedure, array[
$o$and r.service_type in ('fine_dining', 'casual_dining')$o$,
$n$and exists (select 1 from public.restaurant_model_policies p where p.restaurant_id = r.id and p.reservation_enabled)$n$]);

select private.patch_function_text('public.customer_join_waitlist(uuid,integer,text,boolean)'::regprocedure, array[
$o$and r.service_type in ('fine_dining', 'casual_dining', 'quick_service')$o$,
$n$and exists (select 1 from public.restaurant_model_policies p where p.restaurant_id = r.id and p.queue_enabled)$n$]);

select private.patch_function_text('private.guard_room_entry_model()'::regprocedure, array[
$o$  if new.service_model='quick_service' then raise exception 'Quick Service não oferece reserva ou fila' using errcode='23514'; end if;
$o$, '']);

select private.patch_function_text('private.table_check_in(text,public.noowe_service_model,boolean,integer)'::regprocedure, array[
$o$  if p_service_model='quick_service' then raise exception 'Quick Service não usa check-in de mesa' using errcode='23514'; end if;
$o$, '']);
