-- Reteste de 27/11, Jornadas: N1-1 (cardápio em tempo real), N2-6 / O7-5 / Q1-8 (item indisponível avisa o cliente)
-- e O6-7 (pedido de quem está na fila aparece como "Área de espera" no KDS).

-- N1-1: o app do cliente recebe a mudança do cardápio na hora (o Realtime respeita a RLS de leitura do cardápio).
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'menu_items') then
    alter publication supabase_realtime add table public.menu_items;
  end if;
end $$;

-- N2-6 / O7-5 / Q1-8: item que fica indisponível avisa quem tem ele pedido e ainda não começado. A equipe já recebe a
-- tarefa "Indisponível"; o cliente fica sabendo que vão falar com ele sobre troca ou estorno.
create or replace function private.menu_item_unavailable_notify()
returns trigger language plpgsql security definer set search_path = public, private, pg_temp as $$
declare c record;
begin
  for c in
    select distinct o.customer_id, o.id as order_id from public.order_items oi join public.orders o on o.id = oi.order_id
    where oi.menu_item_id = new.id and oi.status::text in ('pending', 'on_hold', 'awaiting_payment')
      and o.customer_id is not null and o.status::text not in ('cancelled', 'completed', 'delivered')
  loop
    perform private.create_notification(c.customer_id, new.name || ' ficou indisponível',
      'A equipe vai falar com você para trocar o item ou devolver o valor.', 'order_cancelled', c.order_id, null,
      jsonb_build_object('kind', 'item_unavailable', 'order_id', c.order_id, 'menu_item_id', new.id));
  end loop;
  return null;
end $$;
revoke all on function private.menu_item_unavailable_notify() from public, anon, authenticated;
drop trigger if exists trg_menu_item_unavailable_notify on public.menu_items;
create trigger trg_menu_item_unavailable_notify after update of is_available on public.menu_items
  for each row when (old.is_available and not new.is_available) execute function private.menu_item_unavailable_notify();

-- O6-7: o KDS sabe quando o pedido é de quem ainda está na fila.
do $$
declare v_def text; v_old text := $q$'special_instructions',oi.special_instructions,$q$;
begin
  v_def := pg_get_functiondef('public.restaurant_get_kds_queue(uuid, uuid, text)'::regprocedure);
  if position('fromWaitlist' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'restaurant_get_kds_queue mudou'; end if;
  execute replace(v_def, v_old, v_old || $q$'fromWaitlist',(o.waitlist_entry_id is not null and o.table_session_id is null),$q$);
end $$;
