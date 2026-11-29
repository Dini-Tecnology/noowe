-- Reteste de 27/11, Jornadas: N3-5 / O7-3 (expedição libera só pedido pronto), C1-2 (alergia confirmada na saída),
-- O7-2 (Fine segura os cursos seguintes até o Chef disparar) e "Retirar no passe" só com o pedido inteiro pronto.

-- O7-2: por modelo de serviço (Fine ligado por padrão), a sobremesa espera o Chef disparar, e o principal espera quando
-- o pedido tem entrada ainda não servida. Entrada e bebida vão direto.
alter table public.restaurant_model_policies add column if not exists hold_later_courses boolean not null default false;
update public.restaurant_model_policies set hold_later_courses = true where service_model = 'fine_dining';

create or replace function private.item_course_held(p_order public.orders, p_course text)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select coalesce((
    select mp.hold_later_courses from public.restaurant_model_policies mp
    where mp.restaurant_id = p_order.restaurant_id
      and mp.service_model = coalesce(p_order.service_model,
        (select ts.service_model from public.table_sessions ts where ts.table_id = p_order.table_id and ts.status = 'active' limit 1))), false)
    and (coalesce(p_course, 'main') = 'dessert'
      or (coalesce(p_course, 'main') = 'main' and exists (select 1 from public.order_items x left join public.menu_items mi on mi.id = x.menu_item_id
        where x.order_id = p_order.id and coalesce(x.course, mi.course) = 'starter' and x.status::text not in ('delivered', 'cancelled')))) $$;
revoke all on function private.item_course_held(public.orders, text) from public, anon, authenticated;

create or replace function private.order_item_initial_status()
returns trigger language plpgsql security definer set search_path = public, private, pg_temp as $$
declare o public.orders;
begin
  if new.status::text = 'pending' then
    select * into o from public.orders where id = new.order_id;
    if o.id is not null and not private.order_may_enter_production(o) and o.payment_status <> 'confirmed' then
      new.status := 'awaiting_payment';
    elsif o.id is not null and private.item_course_held(o, coalesce(new.course, (select mi.course from public.menu_items mi where mi.id = new.menu_item_id))) then
      new.status := 'on_hold';
    end if;
  end if;
  return new;
end $$;

-- "Retirar no passe" só quando o pedido inteiro está pronto (antes saía no primeiro item).
do $$
declare v_def text; v_old text := $q$if new.status::text = 'ready' and not private.order_requires_quality_check(o) then$q$;
begin
  v_def := pg_get_functiondef('private.engine_on_order_item()'::regprocedure);
  if position('o.id and x.status::text not in' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'engine_on_order_item mudou'; end if;
  execute replace(v_def, v_old, $q$if new.status::text = 'ready' and not private.order_requires_quality_check(o)
    and not exists (select 1 from public.order_items x where x.order_id = o.id and x.status::text not in ('ready', 'delivered', 'cancelled')) then$q$);
end $$;

-- N3-5 / O7-3: a fila da expedição — pedidos com tudo pronto para sair e pedidos com curso segurado para disparar.
create or replace function private.order_allergy_note(p_order public.orders)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select nullif(concat_ws(' · ',
    (select string_agg(distinct btrim(d.kid_allergies), ', ') from public.order_items oi join public.table_session_participants d on d.id = oi.diner_id
      where oi.order_id = p_order.id and nullif(btrim(d.kid_allergies), '') is not null),
    (select string_agg(distinct x, ', ') from public.profiles pr, unnest(pr.dietary_restrictions) x where pr.id = p_order.customer_id)), '') $$;
revoke all on function private.order_allergy_note(public.orders) from public, anon, authenticated;

create or replace function public.restaurant_get_expedition(p_restaurant_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.require_restaurant_role(p_restaurant_id, array['owner','manager','chef','waiter','maitre']::public.user_roles_role_enum[]);
  return coalesce((select jsonb_agg(row order by row->>'createdAt') from (
    select jsonb_build_object('orderId', o.id, 'label', private.order_label(o), 'createdAt', o.created_at,
      'allergy', private.order_allergy_note(o),
      'ready', not exists (select 1 from public.order_items x where x.order_id = o.id and x.status::text not in ('ready', 'delivered', 'cancelled'))
        and exists (select 1 from public.order_items x where x.order_id = o.id and x.status::text = 'ready'),
      'heldCourses', coalesce((select jsonb_agg(distinct coalesce(x.course, 'main')) from public.order_items x where x.order_id = o.id and x.status::text = 'on_hold'), '[]'::jsonb),
      'items', (select jsonb_agg(jsonb_build_object('name', coalesce(mi.name, 'Item'), 'quantity', x.quantity, 'status', x.status, 'course', x.course) order by x.created_at)
        from public.order_items x left join public.menu_items mi on mi.id = x.menu_item_id where x.order_id = o.id and x.status::text <> 'cancelled')) as row
    from public.orders o
    where o.restaurant_id = p_restaurant_id and o.status::text not in ('delivered', 'completed', 'cancelled')
      and private.order_in_open_session(o)
      and exists (select 1 from public.order_items x where x.order_id = o.id and x.status::text in ('ready', 'on_hold'))) q), '[]'::jsonb);
end $$;
revoke all on function public.restaurant_get_expedition(uuid) from public, anon;
grant execute on function public.restaurant_get_expedition(uuid) to authenticated, service_role;

-- Liberar: só pedido com tudo pronto; com alergia, quem libera confirma que conferiu (fica no audit_log).
create or replace function public.restaurant_release_order(p_order_id uuid, p_allergy_confirmed boolean default false)
returns jsonb language plpgsql security definer set search_path = public, private, pg_temp as $$
declare o public.orders; v_allergy text;
begin
  select * into o from public.orders where id = p_order_id for update;
  if o.id is null then raise exception 'Pedido não encontrado' using errcode = 'P0002'; end if;
  perform private.require_restaurant_role(o.restaurant_id, array['owner','manager','chef','waiter','maitre']::public.user_roles_role_enum[]);
  if exists (select 1 from public.order_items x where x.order_id = o.id and x.status::text not in ('ready', 'delivered', 'cancelled')) then
    raise exception 'Ainda há itens em preparo neste pedido' using errcode = '23514';
  end if;
  v_allergy := private.order_allergy_note(o);
  if v_allergy is not null and not coalesce(p_allergy_confirmed, false) then
    raise exception 'Confirme a alergia antes de liberar: %', v_allergy using errcode = '22023';
  end if;
  update public.order_items set status = 'delivered', updated_at = now() where order_id = o.id and status::text = 'ready';
  if v_allergy is not null then
    perform private.log_audit(o.restaurant_id, 'order.allergy_confirmed', 'order', o.id, 'Alergia conferida na expedição: ' || v_allergy, null, null);
  end if;
  return jsonb_build_object('orderId', o.id, 'released', true);
end $$;
revoke all on function public.restaurant_release_order(uuid, boolean) from public, anon;
grant execute on function public.restaurant_release_order(uuid, boolean) to authenticated, service_role;
