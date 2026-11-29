-- Reteste de 27/11, P2-4: o Dono vê a trilha de auditoria dos últimos 90 dias (cancelamentos, cortesias, estornos,
-- descontos, reaberturas, exceções de lotação). Janela e limite são parâmetros da chamada; só Dono e Gerente.
create or replace function public.restaurant_list_audit_logs(p_restaurant_id uuid, p_days integer default 90, p_limit integer default 200)
returns jsonb language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.require_restaurant_role(p_restaurant_id, array['owner','manager']::public.user_roles_role_enum[]);
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'action', a.action, 'entityType', a.entity_type, 'entityId', a.entity_id,
      'reason', a.reason, 'at', a.created_at, 'who', coalesce(nullif(btrim(p.full_name), ''), a.email, 'Sistema')) order by a.created_at desc)
    from (select * from public.audit_logs
          where restaurant_id = p_restaurant_id and created_at > now() - make_interval(days => least(greatest(coalesce(p_days, 90), 1), 365))
          order by created_at desc limit least(greatest(coalesce(p_limit, 200), 1), 500)) a
    left join public.profiles p on p.id = a.user_id), '[]'::jsonb);
end $$;
revoke all on function public.restaurant_list_audit_logs(uuid, integer, integer) from public, anon;
grant execute on function public.restaurant_list_audit_logs(uuid, integer, integer) to authenticated, service_role;
