-- F35 (reteste 01/12): quem sai sem pagar deixa a parte com o titular, e o titular passa a ver essa parte.
-- A parcela aberta do titular é refeita na mesma transação da saída: a dele mais a abandonada, com taxa,
-- retirada da taxa e cupom recalculados pelo servidor. Quem ficou e não é titular mantém a própria parcela.
-- Titular com Pix pendente não tem a parcela trocada: a parte abandonada fica no saldo para depois.

-- Saída sem pagar não refaz a divisão de todos: a parte vai só para o titular (abaixo).
create or replace function private.resplit_on_participant_walkout()
 returns trigger language plpgsql security definer set search_path to 'public', 'private', 'pg_temp'
as $function$
begin
  if new.left_unpaid_at is not null then return null; end if;
  update public.bill_shares set status = 'superseded', updated_at = now()
    where table_session_id = new.table_session_id and status = 'open' and mode = 'equal';
  return null;
end $function$;

create or replace function private.move_abandoned_part_to_host(p_session uuid, p_leaver uuid, p_actor uuid)
 returns uuid language plpgsql security definer set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  v_host public.bill_shares; v_left public.bill_shares; v_base bigint; v_fee bigint; v_tip bigint;
  v_itemized boolean; v_mode public.noowe_split_mode; v_id uuid;
begin
  select s.* into v_host from public.bill_shares s join public.table_session_participants p on p.id = s.participant_id
    where s.table_session_id = p_session and p.is_host and p.id <> p_leaver and s.status = 'open' limit 1;
  -- Só a parte abandonada nesta saída (mesma transação).
  select * into v_left from public.bill_shares
    where table_session_id = p_session and participant_id = p_leaver and status = 'abandoned' and updated_at = now()
    order by round_no desc limit 1;
  -- Sem parcela aberta do titular (nenhuma, ou Pix pendente) ou sem parte abandonada: o saldo segue com o titular.
  if v_host.id is null or v_left.id is null then return null; end if;

  update public.bill_shares set status = 'superseded', updated_at = now() where id = v_host.id;
  v_base := v_host.base_cents + v_left.base_cents;
  v_itemized := v_host.mode in ('by_owner', 'by_item') and v_left.mode in ('by_owner', 'by_item');
  v_mode := case when v_itemized or v_host.mode = v_left.mode then v_host.mode else 'fixed_amount' end;
  v_fee := case when v_host.fee_waived_at is not null then 0
    else private.service_fee_cents(v_base, private.session_fee_bps(p_session)) end;
  v_tip := case when v_fee > 0 then 0 else v_host.tip_cents end;

  insert into public.bill_shares(restaurant_id, table_session_id, participant_id, round_no, mode,
      base_cents, service_fee_cents, amount_cents, tip_cents, committed_by,
      fee_waived_by, fee_waived_at, fee_waived_reason)
    values (v_host.restaurant_id, p_session, v_host.participant_id,
      (select max(round_no) + 1 from public.bill_shares where table_session_id = p_session), v_mode,
      v_base, v_fee, v_base + v_fee, v_tip, p_actor,
      v_host.fee_waived_by, v_host.fee_waived_at, v_host.fee_waived_reason)
    returning id into v_id;
  if v_itemized then
    insert into public.bill_share_lines(bill_share_id, order_item_id, base_cents)
      select v_id, order_item_id, sum(base_cents)::bigint from public.bill_share_lines
        where bill_share_id in (v_host.id, v_left.id) group by order_item_id;
  end if;
  perform private.coupon_attach(v_id, v_host.coupon_id);

  perform private.log_audit(v_host.restaurant_id, 'bill.part_moved_to_host', 'bill_share', v_id,
    'A parte de quem saiu sem pagar passou para o titular', null,
    jsonb_build_object('fromParticipantId', p_leaver, 'movedBaseCents', v_left.base_cents,
      'previousShareId', v_host.id, 'abandonedShareId', v_left.id), p_actor);
  return v_id;
end $function$;
revoke all on function private.move_abandoned_part_to_host(uuid, uuid, uuid) from public, anon, authenticated;

select private.patch_function_text('private.leave_table_session_as(uuid,uuid,boolean)'::regprocedure, array[
$o$    update public.bill_shares set status = 'superseded', updated_at = now()
      where table_session_id = p_table_session_id and status = 'open' and participant_id <> v_part.id
        and participant_id in (select id from public.table_session_participants where table_session_id = p_table_session_id and is_host);$o$,
$n$    perform private.move_abandoned_part_to_host(p_table_session_id, v_part.id, p_user_id);$n$]);

-- O resumo diz quanto cada pessoa deixou, para o titular ver "inclui R$ X de Carla".
select private.patch_function_text('public.customer_bill_summary(uuid)'::regprocedure, array[
$o$'leftAt', p.left_unpaid_at)$o$,
$n$'leftAt', p.left_unpaid_at,
        'leftCents', coalesce((select sum(b.base_cents) from public.bill_shares b
          where b.participant_id = p.id and b.status = 'abandoned'), 0)::bigint)$n$]);
