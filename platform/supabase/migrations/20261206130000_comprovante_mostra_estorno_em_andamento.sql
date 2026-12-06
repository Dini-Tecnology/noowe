-- F09 (reteste 01/12): o comprovante mostra o estorno que já foi pedido e ainda não terminou, em vez de parecer que nada aconteceu.
select private.patch_function_text('public.customer_get_receipt(uuid)'::regprocedure, array[
  $q$    'refundedCents', coalesce(v_tx.refunded_amount_cents, 0),$q$,
  $q$    'refundedCents', coalesce(v_tx.refunded_amount_cents, 0),
    'refundPendingCents', coalesce((select sum(r.amount_cents) from public.payment_refunds r
      where r.gateway_transaction_id = v_tx.id and r.status = 'pending'), 0),$q$
]);
