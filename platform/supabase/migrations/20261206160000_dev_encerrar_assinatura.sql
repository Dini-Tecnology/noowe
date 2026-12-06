-- F23 (reteste 01/12): atalho de teste para encerrar a assinatura sem esperar a cobrança vencer.
-- Só funciona com a flag ligada, que nasce desligada: em produção a função recusa.
insert into private.dev_flags (key, enabled) values ('simulate_subscription_end', false) on conflict (key) do nothing;

create or replace function public.restaurant_dev_end_subscription(p_restaurant_id uuid)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.require_restaurant_role(p_restaurant_id, array['owner']::public.user_roles_role_enum[]);
  if not exists (select 1 from private.dev_flags where key = 'simulate_subscription_end' and enabled) then
    raise exception 'Atalho de desenvolvimento desligado' using errcode = '42501';
  end if;
  update public.restaurant_subscriptions set status = 'canceled', updated_at = now() where restaurant_id = p_restaurant_id;
  perform private.subscription_on_canceled(p_restaurant_id);
end $$;
revoke all on function public.restaurant_dev_end_subscription(uuid) from public, anon;
grant execute on function public.restaurant_dev_end_subscription(uuid) to authenticated;
