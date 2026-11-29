-- Reteste de 27/11, P2-1 (a avaliação alimenta o CRM) e P2-2 (avaliação cita o atendente e chega ao relatório).

-- P2-2: a avaliação de um pedido de mesa guarda quem atendia a mesa.
alter table public.reviews add column if not exists staff_user_id uuid references public.profiles(id) on delete set null;
create or replace function private.review_attendant()
returns trigger language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if new.staff_user_id is null and new.order_id is not null then
    select private.table_waiter(o.table_id) into new.staff_user_id from public.orders o where o.id = new.order_id and o.table_id is not null;
  end if;
  return new;
end $$;
revoke all on function private.review_attendant() from public, anon, authenticated;
drop trigger if exists trg_review_attendant on public.reviews;
create trigger trg_review_attendant before insert on public.reviews for each row execute function private.review_attendant();

-- P2-1: no CRM, cada cliente traz a média e a última avaliação dele neste restaurante.
do $$
declare v_def text; v_old text := $q$                 'last_visit', m.last_visit
               ) as row$q$;
begin
  v_def := pg_get_functiondef('public.restaurant_get_customers(uuid, integer)'::regprocedure);
  if position('avg_rating' in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'restaurant_get_customers mudou'; end if;
  execute replace(v_def, v_old, $q$                 'last_visit', m.last_visit,
                 'avg_rating', (select round(avg(rv.rating), 1) from public.reviews rv
                   where rv.user_id = m.user_id and rv.restaurant_id = p_restaurant_id and rv.deleted_at is null),
                 'last_review', (select jsonb_build_object('rating', rv.rating, 'comment', rv.comment, 'at', rv.created_at)
                   from public.reviews rv where rv.user_id = m.user_id and rv.restaurant_id = p_restaurant_id and rv.deleted_at is null
                   order by rv.created_at desc limit 1)
               ) as row$q$);
end $$;

-- P2-2: média por atendente para o relatório da equipe.
create or replace function public.restaurant_get_attendant_ratings(p_restaurant_id uuid, p_days integer default 90)
returns jsonb language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.require_restaurant_role(p_restaurant_id, array['owner','manager']::public.user_roles_role_enum[]);
  return coalesce((select jsonb_agg(jsonb_build_object('userId', x.staff_user_id, 'name', coalesce(p.full_name, 'Equipe'),
      'reviews', x.n, 'avgRating', x.avg) order by x.avg desc)
    from (select rv.staff_user_id, count(*) n, round(avg(rv.rating), 1) avg from public.reviews rv
          where rv.restaurant_id = p_restaurant_id and rv.staff_user_id is not null and rv.deleted_at is null
            and rv.created_at > now() - make_interval(days => least(greatest(coalesce(p_days, 90), 1), 365))
          group by rv.staff_user_id) x
    left join public.profiles p on p.id = x.staff_user_id), '[]'::jsonb);
end $$;
revoke all on function public.restaurant_get_attendant_ratings(uuid, integer) from public, anon;
grant execute on function public.restaurant_get_attendant_ratings(uuid, integer) to authenticated, service_role;
