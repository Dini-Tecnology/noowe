-- F02: estorno de cartão sem saldo agora espera o saldo, como o Pix (payments-refund).
-- No cartão a falta é da conta da NOOWE (o split já foi para o restaurante), então o restaurante
-- não recebe a tarefa "Devolver por Pix / coloque saldo"; se o prazo passar, o estorno falha e
-- segue o alerta de estorno travado de sempre.
select private.patch_function_text('private.refund_no_balance_task()'::regprocedure, array[
  $q$  if new.status = 'awaiting_balance' and old.status is distinct from 'awaiting_balance' then$q$,
  $q$  if new.status = 'awaiting_balance' and old.status is distinct from 'awaiting_balance'
     and (select g.payment_method from public.gateway_transactions g where g.id = new.gateway_transaction_id) = 'pix' then$q$
]);
