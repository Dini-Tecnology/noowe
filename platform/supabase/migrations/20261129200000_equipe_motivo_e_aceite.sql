-- Reteste de 27/11, Matriz: MX-26 (desativado no turno vê o motivo) e MX-27 ("Vincular à equipe" sem aceite).
alter table public.user_roles add column if not exists deactivation_reason text;
alter table public.user_roles add column if not exists deactivated_at timestamptz;

drop function if exists public.restaurant_deactivate_staff(uuid);
CREATE OR REPLACE FUNCTION public.restaurant_deactivate_staff(p_role_id uuid, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_role record;
  v_updated record;
begin
  select * into v_role from public.user_roles where id = p_role_id;
  if v_role.id is null then
    raise exception 'Staff role not found' using errcode = 'P0002';
  end if;

  perform private.require_restaurant_role(
    v_role.restaurant_id,
    array['owner','manager']::public.user_roles_role_enum[]
  );

  -- prevent owner from removing themselves
  if v_role.user_id = auth.uid() and exists (select 1 from public.user_roles o
      where o.user_id = v_role.user_id and o.restaurant_id = v_role.restaurant_id and o.role = 'owner' and o.is_active) then
    raise exception 'Cannot remove your own owner role' using errcode = '23514';
  end if;

  -- Inativar vale para a pessoa inteira nesta unidade; tirar uma função só é na edição.
  update public.user_roles
  set is_active = false, deactivation_reason = nullif(btrim(coalesce(p_reason, '')), ''), deactivated_at = now(), updated_at = now()
  where user_id = v_role.user_id and restaurant_id = v_role.restaurant_id and is_active;
  -- MX-26: quem foi desativado sabe por quê (e quem desativou fica no audit_log).
  perform private.log_audit(v_role.restaurant_id, 'staff.deactivated', 'user', v_role.user_id, coalesce(nullif(btrim(coalesce(p_reason, '')), ''), 'Sem motivo informado'), null, null);
  perform private.create_notification(v_role.user_id, 'Acesso desativado',
    'Seu acesso a ' || coalesce((select name from public.restaurants where id = v_role.restaurant_id), 'este restaurante') || ' foi desativado'
      || coalesce(': ' || nullif(btrim(coalesce(p_reason, '')), ''), '.'),
    'staff_session_idle', v_role.restaurant_id, null, jsonb_build_object('kind', 'staff_deactivated', 'restaurant_id', v_role.restaurant_id));
  select * into v_updated from public.user_roles where id = p_role_id;

  return to_jsonb(v_updated);
end;
$function$;
revoke all on function public.restaurant_deactivate_staff(uuid, text) from public, anon;
grant execute on function public.restaurant_deactivate_staff(uuid, text) to authenticated, service_role;

-- A tela de "sem acesso" mostra de onde e por que a pessoa saiu.
create or replace function public.staff_my_deactivation()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('restaurantName', r.name, 'reason', ur.deactivation_reason, 'at', ur.deactivated_at)
  from public.user_roles ur join public.restaurants r on r.id = ur.restaurant_id
  where ur.user_id = auth.uid() and not ur.is_active and ur.deactivated_at is not null
    and not exists (select 1 from public.user_roles a where a.user_id = auth.uid() and a.is_active)
  order by ur.deactivated_at desc limit 1 $$;
revoke all on function public.staff_my_deactivation() from public, anon;
grant execute on function public.staff_my_deactivation() to authenticated;

-- MX-27: quem ainda não é da equipe entra só aceitando o convite (código), nunca pelo "Vincular" direto.
do $$
declare v_def text; v_old text := $q$  -- Trava a pessoa nesta unidade: duas edições ao mesmo tempo não misturam funções.$q$;
begin
  v_def := pg_get_functiondef('public.restaurant_set_staff_roles(uuid, uuid, text[], text)'::regprocedure);
  if position('precisa aceitar o convite' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'restaurant_set_staff_roles mudou'; end if;
  execute replace(v_def, v_old, $q$  if p_user_id <> auth.uid() and not exists (select 1 from public.user_roles where user_id = p_user_id and restaurant_id = p_restaurant_id) then
    raise exception 'A pessoa precisa aceitar o convite para entrar na equipe' using errcode = '42501';
  end if;
$q$ || v_old);
end $$;
