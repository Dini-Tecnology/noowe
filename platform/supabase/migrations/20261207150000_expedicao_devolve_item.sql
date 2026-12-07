-- F24 (reteste 01/12): a expedição precisa do id do item para o botão "Devolver à estação"
-- (o servidor já aceita pronto → em preparo para chef, gerente e dono, com audit_log; pgTAP 163).
select private.patch_function_text('public.restaurant_get_expedition(uuid)'::regprocedure, array[
$o$jsonb_build_object('name', coalesce(mi.name, 'Item'), 'quantity', x.quantity,$o$,
$n$jsonb_build_object('id', x.id, 'name', coalesce(mi.name, 'Item'), 'quantity', x.quantity,$n$]);
