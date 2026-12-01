-- N2-5 (spec 3.4): depois de confirmado, cancelamento ou devolução vai à fila de aprovações.
-- Gerente e Dono são quem aprova e cancelam direto; na própria comanda continua valendo o MX-24.
create or replace function private.item_cancel_needs_approval(p_item public.order_items, p_order public.orders)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select not private.has_restaurant_role(p_order.restaurant_id, array['owner']::public.user_roles_role_enum[])
    and ((p_order.customer_id = auth.uid() and coalesce(p_order.metadata->>'placed_by_staff', '') <> auth.uid()::text)
      or p_item.ordered_by = auth.uid()
      or exists (select 1 from public.table_session_participants tsp
                 where tsp.table_session_id = p_order.table_session_id and tsp.user_id = auth.uid())
      or (p_order.status::text <> 'pending'
          and not private.has_restaurant_role(p_order.restaurant_id, array['manager']::public.user_roles_role_enum[]))) $$;
