-- Selos: o cartão completo fica guardado para o resgate e o selo seguinte abre outro cartão.
alter table public.stamp_cards
  add column if not exists redeemed_at timestamptz,
  add column if not exists redeemed_by uuid references public.profiles(id) on delete set null;

select private.patch_function_text('public.restaurant_confirm_pickup(uuid,text)'::regprocedure, array[
  $q$and user_id=v_order.customer_id and service_type='quick_service' order by created_at limit 1 for update;$q$,
  $q$and user_id=v_order.customer_id and service_type='quick_service'
      order by completed, created_at desc limit 1 for update;$q$,
  $q$    if v_card.id is null then$q$,
  $q$    if v_card.id is null or v_card.completed then$q$,
  $q$      values(v_order.restaurant_id,v_order.customer_id,'quick_service',1,v_required,'Recompensa Quick Service',0,false,now(),now()) returning * into v_card;$q$,
  $q$      values(v_order.restaurant_id,v_order.customer_id,'quick_service',1,v_required,'Recompensa Quick Service',
        (select count(*) from public.stamp_cards c where c.restaurant_id=v_order.restaurant_id and c.user_id=v_order.customer_id
           and c.service_type='quick_service' and c.completed),false,now(),now()) returning * into v_card;$q$
]);

create or replace function public.restaurant_redeem_stamp_reward(p_card_id uuid)
returns jsonb language plpgsql security definer set search_path = public, private, pg_temp as $$
declare c public.stamp_cards;
begin
  select * into c from public.stamp_cards where id = p_card_id for update;
  if c.id is null then raise exception 'Cartão não encontrado' using errcode = 'P0002'; end if;
  perform private.require_restaurant_role(c.restaurant_id);
  if c.user_id = auth.uid() then raise exception 'Você não pode entregar o próprio prêmio' using errcode = '42501'; end if;
  if not c.completed then raise exception 'O cartão ainda não está completo' using errcode = '22023'; end if;
  if c.redeemed_at is not null then return jsonb_build_object('cardId', c.id, 'alreadyRedeemed', true); end if;
  update public.stamp_cards set redeemed_at = now(), redeemed_by = auth.uid(), updated_at = now() where id = c.id;
  perform private.log_audit(c.restaurant_id, 'loyalty.stamp_reward_redeemed', 'stamp_card', c.id,
    'Prêmio de selos entregue: ' || c.reward_description, null, jsonb_build_object('stamps', c.current_stamps));
  return jsonb_build_object('cardId', c.id, 'alreadyRedeemed', false);
end $$;
revoke all on function public.restaurant_redeem_stamp_reward(uuid) from public, anon;
grant execute on function public.restaurant_redeem_stamp_reward(uuid) to authenticated;

select private.patch_function_text('public.restaurant_get_quick_panel(uuid)'::regprocedure, array[
  $q$'items', private.order_items_json(o.id)$q$,
  $q$'items', private.order_items_json(o.id),
      'stampRewardCardId', (select c.id from public.stamp_cards c where c.restaurant_id = o.restaurant_id and c.user_id = o.customer_id
        and c.completed and c.redeemed_at is null order by c.completed_at limit 1)$q$
]);
