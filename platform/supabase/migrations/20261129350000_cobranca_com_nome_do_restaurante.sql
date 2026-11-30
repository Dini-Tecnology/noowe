-- ADR-035 (29/11): o restaurante é quem vende; a NOOWE intermedeia. A cobrança no Asaas passa a dizer de qual
-- restaurante é a compra ("Pedido · Restaurante X · via NOOWE"): é o que o cliente vê no comprovante do Asaas e o
-- que ajuda numa contestação, já que o cartão é cobrado na conta da NOOWE.
create or replace function public.service_payment_charge_label(p_payment_id uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select left(case when g.purpose = 'bill_share' then 'Conta da mesa' else 'Pedido' end
      || ' · ' || coalesce(nullif(btrim(r.name), ''), 'restaurante') || ' · via NOOWE', 500)
  from public.gateway_transactions g
  join public.restaurants r on r.id = g.restaurant_id
  where g.id = p_payment_id
$$;
revoke all on function public.service_payment_charge_label(uuid) from public, anon, authenticated;
grant execute on function public.service_payment_charge_label(uuid) to service_role;
