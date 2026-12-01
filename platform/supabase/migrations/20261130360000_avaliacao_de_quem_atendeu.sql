-- P2-2: a avaliação é de quem atendeu o pedido, não de quem está na mesa na hora de avaliar.
alter table public.orders add column if not exists attendant_id uuid references public.profiles(id) on delete set null;

-- Pedidos ainda em andamento ganham o garçom atual; os já entregues ficam sem atribuição em vez de ir para a pessoa errada.
update public.orders set attendant_id = private.table_waiter(table_id)
  where attendant_id is null and table_id is not null and status::text not in ('delivered', 'completed', 'cancelled')
    and private.table_waiter(table_id) is not null;

create or replace function private.order_set_attendant()
returns trigger language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if new.attendant_id is null and new.table_id is not null then
    new.attendant_id := private.table_waiter(new.table_id);
  end if;
  return new;
end $$;
revoke all on function private.order_set_attendant() from public, anon, authenticated;
drop trigger if exists trg_order_set_attendant on public.orders;
create trigger trg_order_set_attendant before insert on public.orders
  for each row execute function private.order_set_attendant();

select private.patch_function_text('private.review_attendant()'::regprocedure, array[
  $q$select private.table_waiter(o.table_id) into new.staff_user_id from public.orders o where o.id = new.order_id and o.table_id is not null;$q$,
  $q$select coalesce(o.waiter_id, o.attendant_id) into new.staff_user_id from public.orders o where o.id = new.order_id;$q$
]);
