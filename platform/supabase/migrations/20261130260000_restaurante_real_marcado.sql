-- RV-18 / resposta 3 do reteste: "restaurante real" é marca explícita, mudada só pela plataforma e com rastro.
create or replace function public.platform_set_payment_environment(p_restaurant_id uuid, p_environment text, p_reason text)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_old text; v_account uuid;
begin
  if p_environment not in ('sandbox', 'production') then raise exception 'Ambiente inválido' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'Motivo obrigatório' using errcode = '22023'; end if;
  select id, environment into v_account, v_old from public.restaurant_payment_accounts where restaurant_id = p_restaurant_id for update;
  if v_account is null then raise exception 'Restaurante sem conta de pagamento' using errcode = 'P0002'; end if;
  update public.restaurant_payment_accounts set environment = p_environment, updated_at = now() where id = v_account;
  perform private.log_system_audit(p_restaurant_id, 'payment.environment_set', 'restaurant_payment_account', v_account, btrim(p_reason),
    jsonb_build_object('environment', v_old), jsonb_build_object('environment', p_environment));
end $$;
revoke all on function public.platform_set_payment_environment(uuid, text, text) from public, anon, authenticated;
grant execute on function public.platform_set_payment_environment(uuid, text, text) to service_role;
