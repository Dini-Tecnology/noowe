-- O7-3 / ADR-028: com a Expedição ligada, o prato pronto só sai pela liberação do Chef, Gerente ou Dono.
-- ATENÇÃO: no app anterior, "Retirar" e "Entregar" passam a responder com erro onde a expedição está ligada.
alter table public.restaurant_model_policies add column if not exists expedition_enabled boolean not null default false;
update public.restaurant_model_policies set expedition_enabled = true where service_model = 'fine_dining';

create or replace function private.expedition_enabled(p_order public.orders)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select m.expedition_enabled from public.restaurant_model_policies m
    where m.restaurant_id = p_order.restaurant_id and m.service_model = p_order.service_model), false) $$;
revoke all on function private.expedition_enabled(public.orders) from public, anon, authenticated;

create or replace function private.require_released_by_expedition(p_order public.orders)
returns void language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  if private.expedition_enabled(p_order) then
    raise exception 'A expedição libera este pedido: peça ao Chef, ao Gerente ou ao Dono' using errcode = '22023';
  end if;
end $$;
revoke all on function private.require_released_by_expedition(public.orders) from public, anon, authenticated;

select private.patch_function_text('public.restaurant_update_order_status(uuid,text,integer,text)'::regprocedure, array[
  $q$    if exists (select 1 from public.order_items where order_id = o.id and status::text = 'ready') then perform private.require_allergy_checked(o); end if;$q$,
  $q$    if exists (select 1 from public.order_items where order_id = o.id and status::text = 'ready') then
      perform private.require_released_by_expedition(o);
      perform private.require_allergy_checked(o);
    end if;$q$
]);
select private.patch_function_text('public.restaurant_update_order_item_status(uuid,text,text)'::regprocedure, array[
  $q$  if v_next = 'delivered' and v_item.status::text = 'ready' then perform private.require_allergy_checked(v_order); end if;$q$,
  $q$  if v_next = 'delivered' and v_item.status::text = 'ready' then
    perform private.require_released_by_expedition(v_order);
    perform private.require_allergy_checked(v_order);
  end if;$q$
]);
