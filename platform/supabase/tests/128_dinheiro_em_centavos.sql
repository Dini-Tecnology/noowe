-- F2-1 fase A: todo dinheiro existe em centavos e centavos mandam. Os reais acompanham para os apps já instalados.
begin;
select plan(9);
create temp table _ctx(k text primary key, v uuid);
create function pg_temp.ctx(p text) returns uuid language sql as $$ select v from _ctx where k = p $$;

do $$
declare r uuid := 'c1000000-0000-4000-8000-000000000002'; cat uuid; m uuid;
begin
  select category_id into cat from public.menu_items where restaurant_id = r and category_id is not null limit 1;
  -- Escritor antigo: grava só reais.
  insert into public.menu_items(restaurant_id, category_id, name, price, is_available) values (r, cat, 'Teste 128', 12.34, false) returning id into m;
  insert into _ctx values ('m', m), ('r', r);
end $$;

select is((select price_cents from public.menu_items where id = pg_temp.ctx('m')), 1234::bigint,
  'item gravado só em reais ganha centavos');
update public.menu_items set price_cents = 1990 where id = pg_temp.ctx('m');
select is((select price from public.menu_items where id = pg_temp.ctx('m')), 19.90::numeric,
  'mudar os centavos atualiza os reais');
update public.menu_items set price = 25.5 where id = pg_temp.ctx('m');
select is((select price_cents from public.menu_items where id = pg_temp.ctx('m')), 2550::bigint,
  'mudar só os reais atualiza os centavos');
update public.menu_items set price = 1, price_cents = 4200 where id = pg_temp.ctx('m');
select is((select price from public.menu_items where id = pg_temp.ctx('m')), 42.00::numeric,
  'quando os dois mudam, centavos mandam');
update public.menu_items set name = 'Teste 128b' where id = pg_temp.ctx('m');
select is((select price_cents from public.menu_items where id = pg_temp.ctx('m')), 4200::bigint,
  'mudar outra coluna não mexe no dinheiro');
update public.menu_items set original_price = 50 where id = pg_temp.ctx('m');
update public.menu_items set original_price = null where id = pg_temp.ctx('m');
select is((select original_price_cents from public.menu_items where id = pg_temp.ctx('m')), 5000::bigint,
  'reais nulos não apagam centavos');

-- Caixa: a coluna em centavos é obrigatória e a de reais não.
select is((select count(*) from public.cash_register_sessions where expected_cents is null), 0::bigint,
  'centavo obrigatório do caixa segue preenchido');

-- Nenhuma linha fica com reais e sem centavos nas tabelas que carregam valor cobrado.
select is((select count(*) from public.orders where (total_amount is not null and total_cents is null)
  or (subtotal is not null and subtotal_cents is null)), 0::bigint, 'pedido sempre tem centavos');
select is((select count(*) from public.menu_items where price_cents is null), 0::bigint, 'cardápio sempre tem centavos');
select * from finish();
rollback;
