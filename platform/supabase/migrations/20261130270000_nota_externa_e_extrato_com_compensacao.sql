-- MX-11: restaurante sem configuração fiscal nunca mostra "pendente para sempre", mesmo sem documento gravado.
create or replace function private.fiscal_customer_json_for(p_doc public.fiscal_documents, p_settled boolean, p_restaurant_id uuid)
returns jsonb language sql stable security definer set search_path = public, private, pg_temp as $$
  select case when p_doc.id is null and p_settled
      and not exists (select 1 from public.fiscal_configs c where c.restaurant_id = p_restaurant_id)
    then jsonb_build_object('status', 'external') else private.fiscal_customer_json(p_doc, p_settled) end $$;
revoke all on function private.fiscal_customer_json_for(public.fiscal_documents, boolean, uuid) from public, anon, authenticated;
select private.patch_function_text('public.customer_order_fiscal(uuid)'::regprocedure, array[
  $q$return private.fiscal_customer_json(v_doc, coalesce(v_settled, false));$q$,
  $q$return private.fiscal_customer_json_for(v_doc, coalesce(v_settled, false), o.restaurant_id);$q$
]);
select private.patch_function_text('public.customer_get_receipt(uuid)'::regprocedure, array[
  $q$else private.fiscal_customer_json(v_doc, coalesce(v_settled, true)) end$q$,
  $q$else private.fiscal_customer_json_for(v_doc, coalesce(v_settled, true), v_receipt.restaurant_id) end$q$
]);

-- ADR-031 / resposta 1 do reteste: o extrato mostra o líquido real e a compensação que volta na fatura.
select private.patch_function_text(
  'public.restaurant_get_payment_statement(uuid,timestamp with time zone,timestamp with time zone,integer)'::regprocedure, array[
  $q$      'feeCents', coalesce((select sum(fee_cents) from rows_), 0),$q$,
  $q$      'feeCents', coalesce((select sum(fee_cents) from rows_), 0),
      'compensationCents', coalesce((select sum(c.amount_cents) from private.noowe_pay_compensations c
        where c.kind = 'tariff_over_fee' and c.status <> 'voided' and c.gateway_transaction_id in (select id from rows_)), 0),$q$
]);
