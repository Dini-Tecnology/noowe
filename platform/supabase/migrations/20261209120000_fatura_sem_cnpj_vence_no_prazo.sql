-- MX-10 (reteste de 09/12, decisão do Bruno): fatura que não tem como virar cobrança (sem CNPJ e sem cliente no Asaas)
-- vence no prazo original. Antes, cada tentativa empurrava o vencimento e o restaurante nunca ficava em atraso.
select private.patch_function_text('public.service_invoice_claim(uuid)'::regprocedure, array[
  $q$  -- O prazo conta a partir da cobrança de verdade: vencimento no passado o provedor recusa, e o Dono não teria como pagar.
  if i.due_at < now() + interval '1 day' then$q$,
  $q$  -- O prazo conta a partir da cobrança de verdade: vencimento no passado o provedor recusa, e o Dono não teria como pagar.
  -- Sem CNPJ nem cliente no Asaas não sai cobrança: o vencimento original fica, e a fatura entra em atraso normalmente.
  if i.due_at < now() + interval '1 day'
     and ((select s0.provider_customer_id from public.restaurant_subscriptions s0 where s0.restaurant_id = i.restaurant_id) is not null
       or coalesce(nullif((select c.cnpj from public.fiscal_configs c where c.restaurant_id = i.restaurant_id limit 1), ''),
                   (select r0.settings->>'cnpj' from public.restaurants r0 where r0.id = i.restaurant_id), '') ~ '[0-9A-Za-z]') then$q$
]);
