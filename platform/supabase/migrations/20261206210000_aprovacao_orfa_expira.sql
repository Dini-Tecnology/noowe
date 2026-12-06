-- F16 (reteste 01/12): pedido de aprovação cujo objeto acabou (comanda encerrada, pedido cancelado) expira sozinho em vez de ficar pendente para sempre.
alter table public.approvals drop constraint if exists approvals_status_check;
alter table public.approvals add constraint approvals_status_check check (status = any (array['pending','approved','rejected','expired'])) not valid;

create or replace function private.approvals_expire_orphans() returns integer
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_n integer;
begin
  update public.approvals a set status = 'expired', resolution_note = 'Expirada: a comanda ou o pedido já foi encerrado', resolved_at = now(), updated_at = now()
  where a.status = 'pending' and a.created_at < now() - interval '1 hour'
    and (
      (a.table_session_id is not null and exists (select 1 from public.table_sessions s where s.id = a.table_session_id and s.status <> 'active'))
      or (a.order_id is not null and exists (select 1 from public.orders o where o.id = a.order_id and o.status::text in ('cancelled'))));
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function private.approvals_expire_orphans() from public, anon, authenticated;

select private.patch_function_text('private.engine_tick()'::regprocedure, array[
  $q$  begin
    v_result := v_result || jsonb_build_object('credits', private.credit_tick());$q$,
  $q$  begin
    v_result := v_result || jsonb_build_object('approvalsExpired', private.approvals_expire_orphans());
  exception when others then raise warning 'engine_tick aprovações: %', sqlerrm; end;
  begin
    v_result := v_result || jsonb_build_object('credits', private.credit_tick());$q$
]);
