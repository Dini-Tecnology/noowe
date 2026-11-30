-- Invariante 2: o valor em reais de cada percentual de gorjeta do checkout vem do servidor, como na mesa.
select private.patch_function_text('public.customer_checkout_quote(uuid,bigint,boolean,integer,bigint)'::regprocedure, array[
  $q$  return v_quote || jsonb_build_object('convenienceCents', v_conv, 'totalCents', v_total)$q$,
  $q$  return v_quote || jsonb_build_object('convenienceCents', v_conv, 'totalCents', v_total,
      'tipOptions', coalesce((select jsonb_agg(jsonb_build_object('bps', b,
          'cents', (public.customer_tip_quote(p_amount_cents, b, 0)->>'tipCents')::bigint) order by b)
        from public.restaurant_model_policies pol, unnest(pol.tip_presets_bps) b
        where pol.restaurant_id = p_restaurant_id and pol.prepaid_required and pol.fee_or_tip_mode = 'tip'), '[]'::jsonb))$q$
]);
