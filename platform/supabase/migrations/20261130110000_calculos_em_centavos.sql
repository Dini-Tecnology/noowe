-- F2-1, fase A (29/11): as funções que calculam valor cobrado passam a calcular em centavos. Os reais continuam
-- sendo preenchidos pelo gatilho private.money_cents_sync (20261130100000) e o JSON mantém as chaves de hoje.
-- Cada troca é feita no texto vivo da função e para se o trecho esperado não estiver lá.

create or replace function private.patch_function_text(p_fn regprocedure, p_pairs text[])
returns void language plpgsql set search_path = pg_temp as $$
-- p_pairs: [velho1, novo1, velho2, novo2, ...]. Se o novo já está lá, o par já foi aplicado.
declare v_def text := pg_get_functiondef(p_fn); i integer;
begin
  for i in 1 .. array_length(p_pairs, 1) / 2 loop
    if position(p_pairs[i * 2] in v_def) > 0 and position(p_pairs[i * 2 - 1] in v_def) = 0 then continue; end if;
    if position(p_pairs[i * 2 - 1] in v_def) = 0 then
      raise exception '% mudou: trecho % não encontrado', p_fn, i;
    end if;
    v_def := replace(v_def, p_pairs[i * 2 - 1], p_pairs[i * 2]);
  end loop;
  execute v_def;
end $$;

-- place_order: preço do item e subtotal em centavos.
select private.patch_function_text('public.place_order(uuid,text,jsonb,uuid,jsonb,text,uuid)'::regprocedure, array[
  '  v_unit_price numeric(10,2);', '  v_unit_cents bigint;',
  '  v_subtotal numeric(10,2) := 0;', '  v_subtotal_cents bigint := 0;',
  $q$v_unit_price := v_menu_item.price + ((v_pricing->>'deltaCents')::bigint)::numeric / 100;$q$,
  $q$v_unit_cents := v_menu_item.price_cents + (v_pricing->>'deltaCents')::bigint;$q$,
  'order_id, menu_item_id, quantity, unit_price, total_price,', 'order_id, menu_item_id, quantity, unit_price_cents, total_price_cents,',
  'v_order_id, v_menu_item.id, v_quantity, v_unit_price, v_unit_price * v_quantity,', 'v_order_id, v_menu_item.id, v_quantity, v_unit_cents, v_unit_cents * v_quantity,',
  'v_subtotal := v_subtotal + (v_unit_price * v_quantity);', 'v_subtotal_cents := v_subtotal_cents + v_unit_cents * v_quantity;',
  E'set subtotal = v_subtotal,\n      total_amount = v_subtotal,', E'set subtotal_cents = v_subtotal_cents,\n      total_cents = v_subtotal_cents,',
  E'''subtotal'', v_subtotal,\n    ''total_amount'', v_subtotal,',
  E'''subtotal'', v_subtotal_cents::numeric / 100,\n    ''total_amount'', v_subtotal_cents::numeric / 100,\n    ''subtotal_cents'', v_subtotal_cents,\n    ''total_cents'', v_subtotal_cents,'
]);

-- customer_create_order_v2: desconto do combo e total em centavos.
select private.patch_function_text('public.customer_create_order_v2(uuid,noowe_service_model,jsonb,uuid,uuid,uuid,timestamp with time zone,text,text,boolean)'::regprocedure, array[
  E'select coalesce(round(sum(mi.price * greatest(1,coalesce((item->>''quantity'')::integer,1)))\n      * v_policy.combo_discount_bps / 10000 * 100)::bigint,0)',
  E'select coalesce(round(sum(mi.price_cents * greatest(1,coalesce((item->>''quantity'')::integer,1)))\n      * v_policy.combo_discount_bps / 10000.0)::bigint,0)',
  E'    subtotal_cents = round(coalesce(subtotal,0) * 100)::bigint,\n', '',
  'total_cents = greatest(0,round(coalesce(total_amount,0) * 100)::bigint-v_discount_cents),', 'total_cents = greatest(0,coalesce(total_cents,0)-v_discount_cents),',
  E'    discount_amount = v_discount_cents::numeric/100,\n    total_amount = greatest(0,coalesce(total_amount,0)-v_discount_cents::numeric/100),\n', '',
  $q$'total_amount',greatest(0,coalesce((v_result->>'total_amount')::numeric,0)-v_discount_cents::numeric/100),$q$,
  $q$'total_amount',greatest(0,coalesce((v_result->>'total_cents')::bigint,0)-v_discount_cents)::numeric/100,
    'total_cents',greatest(0,coalesce((v_result->>'total_cents')::bigint,0)-v_discount_cents),'discount_cents',v_discount_cents,$q$
]);

-- customer_order_custom_combo: o desconto do combo é aplicado nos centavos.
select private.patch_function_text('public.customer_order_custom_combo(uuid,uuid,uuid,uuid)'::regprocedure, array[
  E'set unit_price = round(unit_price * (10000 - v_bps) / 10000, 2),\n      total_price = round(total_price * (10000 - v_bps) / 10000, 2)',
  E'set unit_price_cents = round(unit_price_cents * (10000 - v_bps) / 10000.0)::bigint,\n      total_price_cents = round(total_price_cents * (10000 - v_bps) / 10000.0)::bigint',
  'select o.subtotal into v_subtotal from public.orders o', 'select o.subtotal_cents::numeric / 100 into v_subtotal from public.orders o',
  'select coalesce(sum(oi.total_price), 0) into v_total', 'select coalesce(sum(oi.total_price_cents), 0)::numeric / 100 into v_total',
  E'set total_amount = v_total,\n      total_cents = case when total_cents is not null then round(v_total * 100)::bigint end,',
  E'set total_cents = round(v_total * 100)::bigint,'
]);

-- Cupom: o preço do item vem em centavos.
select private.patch_function_text('private.coupon_preview_cents(promotions,bigint,jsonb)'::regprocedure, array[
  'select coalesce(sum(round(m.price * 100)::bigint * (i->>''quantity'')::integer), 0), min(round(m.price * 100)::bigint)',
  'select coalesce(sum(m.price_cents * (i->>''quantity'')::integer), 0), min(m.price_cents)'
]);

-- Leitores que caíam nos reais quando faltavam centavos: agora os centavos sempre existem.
select private.patch_function_text('private.revenue_cents'::regproc::regprocedure, array[
  'coalesce(o.total_cents, round(coalesce(o.total_amount, o.subtotal, 0) * 100)::bigint)', 'coalesce(o.total_cents, o.subtotal_cents, 0)'
]);
select private.patch_function_text('private.waitlist_left_with_orders'::regproc::regprocedure, array[
  'coalesce(o.total_cents, round(coalesce(o.total_amount, 0) * 100)::bigint)', 'coalesce(o.total_cents, 0)'
]);
select private.patch_function_text('public.restaurant_record_payment(uuid,text,numeric,numeric,text,text)'::regprocedure, array[
  'v_order_total := coalesce(v_order.total_cents, round(coalesce(v_order.total_amount, v_order.subtotal) * 100)::bigint);',
  'v_order_total := coalesce(v_order.total_cents, v_order.subtotal_cents);'
]);

-- Divisão do pedido: em centavos, e o resíduo é distribuído sem perder nem criar centavo (invariante 4).
create or replace function public.restaurant_calculate_split(p_order_id uuid, p_split_mode text, p_parts integer default 2,
  p_percentages numeric[] default null::numeric[])
returns jsonb language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare v_order public.orders; v_total bigint; v_alloc bigint[]; v_parts integer := greatest(coalesce(p_parts, 2), 1);
begin
  select * into v_order from public.orders where id = p_order_id;
  if v_order.id is null then raise exception 'Order not found' using errcode = 'P0002'; end if;
  perform private.require_restaurant_role(v_order.restaurant_id, array['owner','manager','waiter']::public.user_roles_role_enum[]);
  v_total := coalesce(v_order.total_cents, v_order.subtotal_cents, 0);

  if p_split_mode = 'equal' then
    v_alloc := private.allocate_proportional(v_total, array_fill(1::bigint, array[v_parts]));
    return jsonb_build_object('mode', 'equal', 'total', v_total::numeric / 100, 'total_cents', v_total, 'parts', v_parts,
      'amount_per_part', v_alloc[1]::numeric / 100, 'amounts_cents', to_jsonb(v_alloc));
  elsif p_split_mode = 'percentage' and p_percentages is not null then
    v_alloc := private.allocate_proportional(v_total, array(select round(pct * 100)::bigint from unnest(p_percentages) pct));
    return jsonb_build_object('mode', 'percentage', 'total', v_total::numeric / 100, 'total_cents', v_total,
      'parts', (select jsonb_agg(jsonb_build_object('percentage', p_percentages[i], 'amount', v_alloc[i]::numeric / 100,
        'amount_cents', v_alloc[i]) order by i) from generate_subscripts(p_percentages, 1) i));
  end if;
  return jsonb_build_object('mode', 'individual', 'total', v_total::numeric / 100, 'total_cents', v_total,
    'items', private.order_items_json(p_order_id));
end $$;
