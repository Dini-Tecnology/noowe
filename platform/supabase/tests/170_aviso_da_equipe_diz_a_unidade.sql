-- F29 (reteste 01/12): aviso de tarefa da equipe ("Item atrasado") diz a unidade e leva `restaurant_name` para o toque trocar de unidade.
begin;
select plan(3);
select private.emit_event('c1000000-0000-4000-8000-000000000002', 'item.late', 'f29-' || gen_random_uuid(), 'order_item', gen_random_uuid(),
  jsonb_build_object('title', 'Item atrasado: Teste F29', 'dedupeKey', 'f29-' || gen_random_uuid()));
create temp table _n as select * from public.notifications where metadata->>'taskKind' = 'item.late' and title = 'Item atrasado: Teste F29';
select ok((select count(*) from _n) > 0, 'o item atrasado avisa a equipe');
select is((select count(*)::int from _n where metadata->>'restaurant_name' = (select name from public.restaurants where id = 'c1000000-0000-4000-8000-000000000002')),
  (select count(*)::int from _n), 'todo aviso leva o nome da unidade');
select ok((select bool_and(message like '% · ' || (select name from public.restaurants where id = 'c1000000-0000-4000-8000-000000000002')) from _n),
  'o texto do aviso diz a unidade');
select * from finish();
rollback;
