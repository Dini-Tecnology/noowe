-- F09 (reteste 01/12): comprovante estornado por inteiro, ou pedido cancelado, sem nota emitida dizia "Nota fiscal pendente ·
-- A emissão atrasou". Dinheiro devolvido não gera nota: sem NFC-e autorizada, o servidor devolve a situação "cancelled".
select private.patch_function_text('public.customer_get_receipt(uuid)'::regprocedure, array[
$o$    'fiscal', case when v_simulated then jsonb_build_object('status', 'none')$o$,
$n$    'fiscal', case when v_simulated then jsonb_build_object('status', 'none')
      when coalesce(v_doc.status::text, '') not in ('authorized', 'external') and (v_tx.amount_cents > 0 and coalesce(v_tx.refunded_amount_cents, 0) >= v_tx.amount_cents
        or exists (select 1 from public.orders x where x.id = v_receipt.order_id and x.status::text = 'cancelled'))
        then jsonb_build_object('status', 'cancelled')$n$]);

select private.patch_function_text('public.customer_order_fiscal(uuid)'::regprocedure, array[
$o$  return private.fiscal_customer_json_for(v_doc, coalesce(v_settled, false), o.restaurant_id);$o$,
$n$  if coalesce(v_doc.status::text, '') not in ('authorized', 'external') and o.status::text = 'cancelled' then return jsonb_build_object('status', 'cancelled'); end if;
  return private.fiscal_customer_json_for(v_doc, coalesce(v_settled, false), o.restaurant_id);$n$]);
