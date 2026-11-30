-- Teste ao vivo de 30/11: "Retomar pagamento" não informa gorjeta e o servidor cobrava sem ela, abrindo um segundo Pix.
-- Gorjeta não informada (null, null) mantém a da última cobrança do pedido, e o Pix aberto é reaproveitado.
-- Escolha explícita, inclusive zero, continua valendo. O nulo só chega quando o app pede a retomada (keepTip).
select private.patch_function_text(
  'public.service_payment_reserve_order(uuid,uuid,text,uuid,integer,bigint)'::regprocedure,
  array[
    $q$    v_tip := private.order_tip_cents(v_order, p_tip_bps, p_tip_cents);$q$,
    $q$    if p_tip_bps is null and p_tip_cents is null then
      p_tip_bps := 0;
      select least(g.tip_cents, v_order.total_cents) into p_tip_cents from public.gateway_transactions g
        where g.order_id = v_order.id and g.purpose = 'order' order by g.created_at desc limit 1;
      p_tip_cents := coalesce(p_tip_cents, 0);
    end if;
    v_tip := private.order_tip_cents(v_order, p_tip_bps, p_tip_cents);$q$
  ]);
