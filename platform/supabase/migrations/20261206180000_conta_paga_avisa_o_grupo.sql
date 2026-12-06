-- F13 (reteste 01/12): quando a última parte é paga e a comanda fecha sozinha, o grupo recebe o mesmo aviso do encerramento manual.
select private.patch_function_text('private.close_session_if_settled(uuid)'::regprocedure, array[
  $q$  -- Falha ao enfileirar não desfaz o encerramento: a conta está paga.$q$,
  $q$  declare v_user uuid; v_number text;
  begin
    select table_number into v_number from public.tables where id = s.table_id;
    for v_user in select p.user_id from public.table_session_participants p where p.table_session_id = p_session and p.user_id is not null loop
      perform private.create_notification(v_user, 'Conta paga',
        'A conta da mesa ' || coalesce(v_number, '') || ' foi paga por completo.',
        'table_session_closed', p_session, 'table_session',
        jsonb_build_object('kind', 'table_session_closed', 'table_session_id', p_session, 'restaurant_id', s.restaurant_id));
    end loop;
  end;
  -- Falha ao enfileirar não desfaz o encerramento: a conta está paga.$q$
]);
