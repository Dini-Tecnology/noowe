-- Reteste de 27/11, E2-4: quem desiste da fila (ou não aparece) depois de pedir na espera vira conta de balcão:
-- a equipe recebe a tarefa com o nome e o valor, e o cliente é avisado de que o consumo é cobrado no balcão.
insert into private.event_catalog(event_type, task_type, primary_roles, manager_joins, push_policy, priority, completion)
values ('waitlist.left_with_orders', 'action', '{maitre,waiter}', true, 'always', 1, 'manual')
on conflict (event_type) do nothing;

create or replace function private.waitlist_left_with_orders()
returns trigger language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_cents bigint;
begin
  select coalesce(sum(coalesce(o.total_cents, round(coalesce(o.total_amount, 0) * 100)::bigint)), 0) into v_cents
  from public.orders o where o.waitlist_entry_id = new.id and o.table_session_id is null and o.status::text <> 'cancelled'
    and coalesce(o.payment_status::text, 'pending') <> 'confirmed';
  if v_cents <= 0 then return null; end if;
  update public.orders set metadata = coalesce(metadata, '{}'::jsonb) || '{"pay_at_counter": true}'::jsonb, updated_at = now()
    where waitlist_entry_id = new.id and table_session_id is null and status::text <> 'cancelled';
  perform private.emit_event_safe(new.restaurant_id, 'waitlist.left_with_orders', 'waitlist.left_with_orders:' || new.id, 'waitlist', new.id,
    jsonb_build_object('title', 'Cobrar no balcão: ' || coalesce(new.customer_name, 'cliente da fila'),
      'detail', 'Saiu da fila com consumo de ' || private.format_brl(v_cents)));
  if new.customer_id is not null then
    perform private.create_notification(new.customer_id, 'Seu consumo fica para pagar no balcão',
      'Você saiu da fila com pedidos feitos na espera. Pague ' || private.format_brl(v_cents) || ' no balcão.', 'payment_failed', new.id, null,
      jsonb_build_object('kind', 'waitlist_left_with_orders', 'waitlist_entry_id', new.id));
  end if;
  return null;
end $$;
revoke all on function private.waitlist_left_with_orders() from public, anon, authenticated;
drop trigger if exists trg_waitlist_left_with_orders on public.waitlist_entries;
create trigger trg_waitlist_left_with_orders after update of status on public.waitlist_entries
  for each row when (old.status::text in ('waiting', 'called') and new.status::text in ('cancelled', 'no_show'))
  execute function private.waitlist_left_with_orders();
