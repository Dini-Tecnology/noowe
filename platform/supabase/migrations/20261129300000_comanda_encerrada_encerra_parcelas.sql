-- Validação de 29/11: conta acertada no salão encerrava a comanda, mas a parcela "aberta" que o cliente tinha
-- gerado no app continuava viva — o app mostrava "Aguardando" e o botão "Pagar" de uma conta já quitada.
-- Comanda encerrada: o que sobrou na cozinha/bar sai como entregue e parcela ainda não cobrada é substituída.
-- Parcela em pending_payment (Pix/cartão em andamento) fica: quem resolve é o webhook/estorno.
create or replace function private.close_session_items()
returns trigger language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  -- O status do pedido segue derivado dos itens (trigger order_items_derive_order_status).
  update public.order_items oi set status = 'delivered', updated_at = now()
    from public.orders o
    where o.id = oi.order_id and o.table_session_id = new.id
      and oi.status::text in ('pending', 'preparing', 'ready', 'on_hold', 'fired');
  update public.bill_shares set status = 'superseded', updated_at = now()
    where table_session_id = new.id and status = 'open';
  return null;
end $$;
revoke all on function private.close_session_items() from public, anon, authenticated;

-- Limpeza do que já ficou para trás.
update public.bill_shares b set status = 'superseded', updated_at = now()
  from public.table_sessions s
  where s.id = b.table_session_id and s.status <> 'active' and b.status = 'open';

-- Sair de uma mesa que a equipe já encerrou (conta paga no salão) é sucesso, não erro: a visita já acabou.
do $do$
declare v_def text; v_old text := $o$  if v_session.id is null or not exists ($o$;
begin
  select pg_get_functiondef('private.leave_table_session_as(uuid, uuid, boolean)'::regprocedure) into v_def;
  if position('alreadyEnded' in v_def) = 0 then
    if position(v_old in v_def) = 0 then raise exception 'leave_table_session_as: trecho esperado não encontrado'; end if;
    v_def := replace(v_def, v_old, $n$  if v_session.id is null and exists (
    select 1 from public.table_sessions s join public.table_session_participants p on p.table_session_id = s.id
    where s.id = p_table_session_id and s.status <> 'active' and p.user_id = p_user_id
  ) then
    return jsonb_build_object('tableSessionId', p_table_session_id, 'left', true, 'alreadyEnded', true);
  end if;
$n$ || v_old);
    execute v_def;
  end if;
end $do$;
