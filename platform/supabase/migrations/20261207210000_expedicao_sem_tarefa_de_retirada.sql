-- F06 (reteste 07/12): com a Expedição ligada o prato sai pela liberação; o garçom não recebe "Retirar no passe".
select private.patch_function_text('private.engine_on_order_item()'::regprocedure, array[
  $q$if new.status::text = 'ready' and not private.order_requires_quality_check(o)$q$,
  $q$if new.status::text = 'ready' and not private.order_requires_quality_check(o) and not private.expedition_enabled(o)$q$
]);
