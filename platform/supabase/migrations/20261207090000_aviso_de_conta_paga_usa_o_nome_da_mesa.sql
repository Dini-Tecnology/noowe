-- O0-4: o aviso do F13 montava "mesa " à mão e duplicava a palavra quando a mesa já se chama "Mesa 4".
select private.patch_function_text('private.close_session_if_settled(uuid)'::regprocedure, array[
  $q$'A conta da mesa ' || coalesce(v_number, '') || ' foi paga por completo.'$q$,
  $q$'A conta da ' || private.table_name(v_number) || ' foi paga por completo.'$q$
]);
