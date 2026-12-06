-- F37: o total e a média refletem as avaliações gravadas.
begin;
select plan(2);
do $$ declare r uuid := 'c1000000-0000-4000-8000-000000000002'; c uuid := gen_random_uuid();
begin
  insert into auth.users(id, email) values (c, c || '@f37.test');
  insert into public.profiles(id) values (c) on conflict do nothing;
  delete from public.reviews where restaurant_id = r;
  insert into public.reviews(restaurant_id, user_id, rating, is_visible) values (r, c, 4, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', 'c1000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
end $$;
select is((public.restaurant_get_reviews('c1000000-0000-4000-8000-000000000002')->>'total_reviews')::int, 1, 'total de avaliações');
select is((public.restaurant_get_reviews('c1000000-0000-4000-8000-000000000002')->>'average_rating')::numeric, 4.00, 'média');
select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
