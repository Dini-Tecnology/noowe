-- Teste ao vivo de 30/11: a busca de restaurantes diferenciava acentos ("tres" não achava "Três").
-- Campo calculado do PostgREST; o app tira o acento do termo antes de filtrar.
create or replace function public.search_name(r public.restaurants) returns text
language sql stable set search_path = '' as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, r.name)
$$;
grant execute on function public.search_name(public.restaurants) to anon, authenticated;
