-- D1-3: o cliente vê o próprio nível e as faixas do restaurante (a configuração é só da equipe).
create or replace function public.customer_loyalty_levels(p_restaurant_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'tier', p.tier,
    'spentCents', round(coalesce(p.total_spent, 0) * 100)::bigint,
    'silverMinCents', c.tier_silver_min_cents, 'goldMinCents', c.tier_gold_min_cents, 'platinumMinCents', c.tier_platinum_min_cents)
  from public.loyalty_programs p
  left join public.loyalty_configs c on c.restaurant_id = p.restaurant_id
  where p.user_id = auth.uid() and p.restaurant_id = p_restaurant_id
  limit 1 $$;
revoke all on function public.customer_loyalty_levels(uuid) from public, anon;
grant execute on function public.customer_loyalty_levels(uuid) to authenticated;
