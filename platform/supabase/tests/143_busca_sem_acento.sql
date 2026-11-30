begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(2);

select is(public.search_name(jsonb_populate_record(null::public.restaurants, '{"name":"Três Açaí"}')),
  'Tres Acai', 'o nome pesquisável sai sem acento');
select ok(has_function_privilege('anon', 'public.search_name(public.restaurants)', 'execute'),
  'quem ainda não entrou também busca');

select * from finish();
rollback;
