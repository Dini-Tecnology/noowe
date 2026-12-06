-- F37 (reteste 01/12): média e total de avaliações vêm das próprias avaliações, não de colunas do restaurante que ficam paradas em zero.
select private.patch_function_text('public.restaurant_get_reviews(uuid,integer)'::regprocedure, array[
  $q$    'average_rating', (select rating from public.restaurants where id = p_restaurant_id),
    'total_reviews', (select total_reviews from public.restaurants where id = p_restaurant_id),$q$,
  $q$    'average_rating', coalesce((select round(avg(r.rating)::numeric, 2) from public.reviews r where r.restaurant_id = p_restaurant_id and r.is_visible and r.deleted_at is null), 0),
    'total_reviews', (select count(*) from public.reviews r where r.restaurant_id = p_restaurant_id and r.is_visible and r.deleted_at is null),$q$
]);
