-- F08 (reteste 01/12): a alergia dos perfis é copiada para o pedido quando ele nasce. Editar o perfil depois não muda pedido antigo,
-- e remover a alergia não faz a cozinha perder o aviso de um pedido que já foi feito com ela.
alter table public.orders add column if not exists allergy_note text;

-- Mesma regra de antes (cliente e quem está na mesa; vegano e vegetariano não são alergia), agora lida uma vez.
create or replace function private.profile_allergies_for(p_customer uuid, p_session uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select string_agg(distinct x, ', ') from public.profiles pr, unnest(pr.dietary_restrictions) x
    where x !~* '^\s*(vegan|vegetar)' and (pr.id = p_customer
      or pr.id in (select t.user_id from public.table_session_participants t where t.table_session_id = p_session)) $$;
revoke all on function private.profile_allergies_for(uuid, uuid) from public, anon, authenticated;

create or replace function private.orders_snapshot_allergy() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.allergy_note is null then
    new.allergy_note := coalesce(private.profile_allergies_for(new.customer_id, new.table_session_id), '');
  end if;
  return new;
end $$;
revoke all on function private.orders_snapshot_allergy() from public, anon, authenticated;
drop trigger if exists trg_orders_snapshot_allergy on public.orders;
create trigger trg_orders_snapshot_allergy before insert on public.orders for each row execute function private.orders_snapshot_allergy();

-- Pedido feito antes desta mudança (sem retrato) ainda lê os perfis na hora.
select private.patch_function_text('private.order_allergy_note(public.orders)'::regprocedure, array[
  $q$    (select string_agg(distinct x, ', ') from public.profiles pr, unnest(pr.dietary_restrictions) x
      where x !~* '^\s*(vegan|vegetar)' and (pr.id = p_order.customer_id
        or pr.id in (select t.user_id from public.table_session_participants t where t.table_session_id = p_order.table_session_id)))), '') $q$,
  $q$    case when p_order.allergy_note is not null then nullif(p_order.allergy_note, '')
      else private.profile_allergies_for(p_order.customer_id, p_order.table_session_id) end), '') $q$
]);
