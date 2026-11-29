-- Reteste de 27/11: OP-KDS / OP-04 / Q1-2 / O0-3 / F1-5. Itens "em preparo/pronto" de comandas já encerradas ficavam
-- no KDS dias a fio ("6470min"), geravam "Item atrasado" depois do fechamento e inflavam a estimativa do Quick e a
-- contagem de mesas do garçom.

-- 1. Comanda encerrada: o que sobrou na cozinha/bar sai da fila como entregue (a conta já foi fechada com ele).
create or replace function private.close_session_items()
returns trigger language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  -- O status do pedido segue derivado dos itens (trigger order_items_derive_order_status).
  update public.order_items oi set status = 'delivered', updated_at = now()
    from public.orders o
    where o.id = oi.order_id and o.table_session_id = new.id
      and oi.status::text in ('pending', 'preparing', 'ready', 'on_hold', 'fired');
  return null;
end $$;
revoke all on function private.close_session_items() from public, anon, authenticated;
drop trigger if exists trg_close_session_items on public.table_sessions;
-- O nome vem antes de trg_close_session_tasks: as tarefas que a entrega abrir já saem fechadas.
create trigger trg_close_session_items after update of status on public.table_sessions
  for each row when (old.status = 'active' and new.status <> 'active') execute function private.close_session_items();

-- 2. Fila do KDS e "Item atrasado" ignoram item de comanda encerrada (defesa para o que vier por outro caminho).
create or replace function private.order_in_open_session(p_order public.orders)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select p_order.table_session_id is null
    or exists (select 1 from public.table_sessions ts where ts.id = p_order.table_session_id and ts.status = 'active') $$;
revoke all on function private.order_in_open_session(public.orders) from public, anon, authenticated;

do $$
declare v_def text; v_old text;
begin
  v_def := pg_get_functiondef('public.restaurant_get_kds_queue(uuid, uuid, text)'::regprocedure);
  v_old := $q$and private.quick_order_may_enter_production(o)$q$;
  if position(v_old in v_def) = 0 then raise exception 'restaurant_get_kds_queue mudou'; end if;
  if position('order_in_open_session' in v_def) = 0 then
    execute replace(v_def, v_old, v_old || $q$ and private.order_in_open_session(o)$q$);
  end if;

  v_def := pg_get_functiondef('private.engine_time_rules()'::regprocedure);
  v_old := $q$where i.status::text = 'preparing' and i.created_at > now() - private.engine_lookback()$q$;
  if position(v_old in v_def) = 0 then raise exception 'engine_time_rules mudou'; end if;
  if position('order_in_open_session' in v_def) = 0 then
    execute replace(v_def, v_old, v_old || $q$ and private.order_in_open_session(o)$q$);
  end if;
end $$;

-- 3. Limpeza do que já ficou preso (dados de QA desde 24/11).
update public.order_items oi set status = 'delivered', updated_at = now()
  from public.orders o join public.table_sessions ts on ts.id = o.table_session_id
  where o.id = oi.order_id and ts.status <> 'active' and oi.status::text in ('pending', 'preparing', 'ready', 'on_hold', 'fired');
update public.staff_tasks t set status = 'done', completed_at = now(), updated_at = now()
  from public.orders o join public.table_sessions ts on ts.id = o.table_session_id
  where t.order_id = o.id and ts.status <> 'active' and t.status = 'open';
