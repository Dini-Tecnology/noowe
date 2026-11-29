-- Reteste de 27/11, F1-5 / MX-23: o painel não fica tomado por tarefas de dias atrás ("Novo pedido" sem hora).
-- Quanto tempo uma tarefa aberta fica visível é parâmetro do restaurante (padrão 12 h); a tarefa não é apagada.
alter table public.restaurant_model_configs
  add column if not exists engine_task_visible_hours integer not null default 12 check (engine_task_visible_hours between 1 and 168);

create or replace function private.task_visible(p_task public.staff_tasks)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select p_task.created_at > now() - make_interval(hours => coalesce((select c.engine_task_visible_hours
    from public.restaurant_model_configs c where c.restaurant_id = p_task.restaurant_id), 12)) $$;
revoke all on function private.task_visible(public.staff_tasks) from public, anon, authenticated;

do $$
declare v_def text; v_old text := $q$where t.restaurant_id = p_restaurant_id and t.status = 'open' and private.user_in_task_audience(t)$q$;
begin
  v_def := pg_get_functiondef('public.restaurant_list_tasks(uuid)'::regprocedure);
  if position(v_old in v_def) = 0 then raise exception 'restaurant_list_tasks mudou'; end if;
  if position('task_visible' in v_def) = 0 then
    execute replace(v_def, v_old, v_old || $q$ and private.task_visible(t)$q$);
  end if;
end $$;
