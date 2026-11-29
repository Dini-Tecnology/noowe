# ADR-036 — Pedido Quick parado é cancelado no prazo, e o pago é estornado

**Status:** ACEITO (2026-11-29). A escolha foi delegada pelo responsável do projeto à recomendação técnica.
**Origem:** validação de 29/11. Pedidos Quick pagos ficavam "Em preparo" para sempre quando a cozinha não dava baixa
(onze em dev, alguns desde 05/11). Pedidos sem pagamento e sem validade da cobrança ficavam "Aguardando pagamento".

## Contexto
A varredura do Quick (`private.quick_service_sweep`) já tinha quatro regras:
1. cobrança expirada → cancela;
2. aceite manual sem resposta → cancela e estorna;
3. restaurante fechou antes do preparo → cancela e estorna;
4. pronto e não retirado no prazo → "não retirado".

Faltava o caso do pedido que entrou em preparo e nunca andou, e o do pedido sem pagamento que não tinha validade
(balcão, por exemplo).

## Decisão
O prazo é do restaurante: `restaurant_model_policies.stale_order_hours`, padrão 12 h, entre 1 e 168.

5. **Sem pagamento e sem validade da cobrança:** passado o prazo desde o pedido, o pedido é cancelado
   (`quick_order.unpaid_expired`). Não há dinheiro envolvido. Se um pagamento chegar depois, o
   `apply_payment_event` já estorna como pagamento tardio.
6. **Pago e não finalizado** (recebido, aceito, em preparo ou em conferência): passado o prazo desde o pagamento,
   ou desde o horário marcado no agendado, o pedido é cancelado e o valor é estornado
   (`quick_order.stale_refund`). O gerente recebe a tarefa "Pedido estornado por falta de baixa", e o cliente
   recebe o aviso de cancelamento com estorno.

   **Exceção: pago no balcão** (dinheiro ou maquininha, `provider = 'manual'`). O sistema não devolve dinheiro
   físico, e o estorno automático registraria saída da gaveta sem ninguém ter devolvido nada. Nesse caso o pedido
   não é cancelado sozinho: o gerente recebe a tarefa "Pedido pago no balcão sem baixa" para confirmar a entrega ou
   cancelar e devolver o valor (`quick_order.stale_counter`, migração `20261129360000`).

## Por que estornar, e não dar como entregue
- No Quick, a entrega só existe com a conferência e o código de retirada (`picked_up`). Um pedido que nunca chegou a
  "pronto" não tem nenhuma prova de entrega. Marcar como entregue afirmaria algo que o sistema não sabe, e ainda
  pediria avaliação ao cliente.
- É a mesma regra das regras 2 e 3: quando o restaurante não cumpre o pedido, o cliente recebe o dinheiro de volta.
- O restaurante tem o prazo para dar baixa, que ele mesmo configura, e já recebe os avisos de atraso do KDS.

## Consequências
- Restaurante que entrega sem dar baixa perde a venda depois do prazo. É o incentivo certo: a baixa é o que avisa o
  cliente e libera o código de retirada.
- O cancelamento passa por `quick_cancel_order`: os itens são cancelados (o status do pedido segue derivado,
  invariante 5), e a auditoria é gravada na mesma transação (invariante 8). O estorno sai pelo `enqueue_refund`,
  como nas outras regras.
- Testes: pgTAP 127.
- Estorno recusado pelo Asaas: a fila de estornos marca a falha, a auditoria grava `payment.refund_failed` e o pagamento
  volta a "confirmado", como já acontece nas regras 2 e 3. Quem resolve é o gerente, pelo Financeiro.

## Aplicação em dev (29/11)
A primeira varredura depois da migração cancelou 11 pedidos pagos e parados e 6 sem pagamento, todos de contas
sandbox. Das cobranças no Asaas, 7 foram estornadas, 1 ficou com o estorno em andamento e 2 tiveram o estorno
recusado (HTTP 400 do sandbox; R$ 27,50 e R$ 32,00). O pedido pago em dinheiro da QA · Quick Praça foi estornado
antes da exceção do balcão existir e deixou uma saída de R$ 4,50 registrada na gaveta de teste.
