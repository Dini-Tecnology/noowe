-- Reteste de 27/11, APP-01: ao reabrir o app, customer_get_active_visit tirava da mesa quem já tinha pedido e estava
-- com saldo zero — no Casual, isso acontecia com pedido ainda em preparo (sem saldo a cobrar ainda) e a faixa da
-- comanda sumia. A limpeza das visitas antigas só vale para quem de fato pagou e não tem nada em produção.
create or replace function private.visit_safe_to_auto_leave(p_session uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select (exists (select 1 from public.gateway_transactions g where g.customer_id = p_user and g.status = 'completed'
        and (g.table_session_id = p_session or g.metadata->>'table_session_id' = p_session::text))
      -- Fluxo antigo: pedido já concluído é conta paga.
      or exists (select 1 from public.orders o where o.table_session_id = p_session and o.customer_id = p_user and o.status::text = 'completed'))
    and not exists (select 1 from public.order_items oi join public.orders o on o.id = oi.order_id
      where o.table_session_id = p_session and o.customer_id = p_user and oi.status::text in ('pending', 'preparing', 'ready', 'on_hold', 'fired')) $$;
revoke all on function private.visit_safe_to_auto_leave(uuid, uuid) from public, anon, authenticated;

do $$
declare v_def text; v_old text := $q$and private.participant_open_balance_cents(s.id, p.id) = 0$q$;
begin
  v_def := pg_get_functiondef('public.customer_get_active_visit()'::regprocedure);
  if position(v_old in v_def) = 0 then raise exception 'customer_get_active_visit mudou'; end if;
  if position('visit_safe_to_auto_leave' in v_def) = 0 then
    execute replace(v_def, v_old, v_old || $q$ and private.visit_safe_to_auto_leave(s.id, auth.uid())$q$);
  end if;
end $$;
