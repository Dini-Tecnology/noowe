-- CI de 29/11 (supabase db lint): duas funções quebravam ao rodar.
-- 1. O6-4: table_check_in fazia btrim() no jsonb de alergias da fila; o check-in de quem foi chamado dava erro 42883.
-- 2. fiscal_emission_payload somava o texto 'payments' a um text[] como se fosse um array; a nota sem forma de
--    pagamento dava erro 22P02 em vez de apontar o bloqueio.

-- Lista de alergias em jsonb (array de textos, ou texto solto) como texto para o ticket e o participante.
create or replace function private.jsonb_text_list(p jsonb)
returns text language sql immutable as $$
  select case jsonb_typeof(p)
    when 'array' then (select nullif(string_agg(btrim(x), ', '), '') from jsonb_array_elements_text(p) x where btrim(x) <> '')
    when 'string' then nullif(btrim(p #>> '{}'), '')
  end $$;

do $mig$
declare v_def text; v_old text := 'btrim(w.kids_allergies)';
begin
  v_def := pg_get_functiondef('private.table_check_in(text, public.noowe_service_model, boolean, integer)'::regprocedure);
  if position(v_old in v_def) = 0 then
    if position('private.jsonb_text_list(w.kids_allergies)' in v_def) > 0 then return; end if;
    raise exception 'table_check_in mudou';
  end if;
  execute replace(v_def, v_old, 'private.jsonb_text_list(w.kids_allergies)');
end $mig$;

do $mig$
declare v_def text; v_old text := $q$v_blockers := v_blockers || 'payments';$q$;
begin
  v_def := pg_get_functiondef('private.fiscal_emission_payload(public.fiscal_documents, public.fiscal_configs)'::regprocedure);
  if position(v_old in v_def) = 0 then
    if position($q$v_blockers || 'payments'::text$q$ in v_def) > 0 then return; end if;
    raise exception 'fiscal_emission_payload mudou';
  end if;
  execute replace(v_def, v_old, $q$v_blockers := v_blockers || 'payments'::text;$q$);
end $mig$;
