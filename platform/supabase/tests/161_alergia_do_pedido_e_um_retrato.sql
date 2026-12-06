-- F08: o pedido guarda a alergia do perfil de quando nasceu.
begin;
select plan(2);
do $$ declare r uuid := 'c1000000-0000-4000-8000-000000000002'; c uuid := gen_random_uuid(); o uuid;
begin
  insert into auth.users(id, email) values (c, c || '@f08.test');
  insert into public.profiles(id, dietary_restrictions) values (c, array['amendoim']) on conflict (id) do update set dietary_restrictions = array['amendoim'];
  insert into public.orders(restaurant_id, customer_id) values (r, c) returning id into o;
  create temp table _o(id uuid, c uuid); insert into _o values (o, c);
end $$;
select is(private.order_allergy_note((select o from public.orders o where id = (select id from _o))), 'amendoim', 'pedido novo traz a alergia do perfil');
update public.profiles set dietary_restrictions = array[]::text[] where id = (select c from _o);
select is(private.order_allergy_note((select o from public.orders o where id = (select id from _o))), 'amendoim', 'editar o perfil depois não muda o pedido');
select coalesce(string_agg(f, ' | '), 'TUDO OK') as resultado from finish() f;
rollback;
