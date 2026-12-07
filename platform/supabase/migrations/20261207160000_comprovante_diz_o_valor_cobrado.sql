-- F12 (reteste 01/12): o status do Quick mostra o total pago. O valor cobrado (consumo, gorjeta e conveniência) vem do
-- servidor, da cobrança, para o app não somar dinheiro.
select private.patch_function_text('public.customer_get_receipt(uuid)'::regprocedure, array[
$o$    'refundedCents', coalesce(v_tx.refunded_amount_cents, 0),$o$,
$n$    'refundedCents', coalesce(v_tx.refunded_amount_cents, 0),
    'chargedCents', v_tx.amount_cents,$n$]);
