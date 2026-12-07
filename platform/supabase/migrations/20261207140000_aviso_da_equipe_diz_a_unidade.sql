-- F29 (reteste 01/12): "Item atrasado" e os outros avisos de tarefa vinham sem a unidade, e o app não tinha como trocar
-- para ela no toque. O aviso passa a levar o nome da unidade no texto e em `restaurant_name`.
select private.patch_function_text('private.emit_event(uuid,text,text,text,uuid,jsonb)'::regprocedure, array[
$o$  v_user uuid; v_recipients uuid[];$o$,
$n$  v_user uuid; v_recipients uuid[]; v_unit text := (select r.name from public.restaurants r where r.id = p_restaurant);$n$,
$o$    perform private.create_notification(v_user, v_title, coalesce(v_detail, v_title), 'staff_task', v_task, 'staff_task',
      jsonb_build_object('kind', 'staff_task', 'taskId', v_task, 'taskKind', p_type, 'restaurant_id', p_restaurant,$o$,
$n$    perform private.create_notification(v_user, v_title, coalesce(v_detail, v_title) || coalesce(' · ' || v_unit, ''), 'staff_task', v_task, 'staff_task',
      jsonb_build_object('kind', 'staff_task', 'taskId', v_task, 'taskKind', p_type, 'restaurant_id', p_restaurant, 'restaurant_name', v_unit,$n$]);
