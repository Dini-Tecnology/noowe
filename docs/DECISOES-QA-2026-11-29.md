# Decisões do reteste de 27/11 (QA de 28–29/11)

Tomadas em 29/11/2026 pelo responsável pelo projeto, a pedido do time, com o relatório
"NOOWE — Reteste do patch de 27/11: falhas, evidências e respostas" em mãos. As que estavam marcadas como
provisórias foram revistas e aceitas em 29/11 (ver "Revisão de 29/11" no fim). Cada uma segue numa função com nome
próprio, para que trocá-la seja uma mudança de uma linha.

## Decididas pelo responsável (29/11)

| # | Tema | Decisão | Onde está no código |
|---|---|---|---|
| 1 | PAG-02b cartão salvo | Segue a decisão do Pedro (28/11): o cartão é do perfil. É tokenizado e cobrado na conta Asaas da NOOWE, e a parte do restaurante vai por split para a subconta dele. A tokenização na conta raiz está liberada (confirmado em 29/11). | `private.card_on_platform()` (chave), `payments-create`, `payments-cards`, `billing-webhook` |
| 2 | PAG-03 carteiras | Adiadas, com ADR para o Pedro assinar. | `docs/decisoes/ADR-034-carteiras-digitais-adiadas.md` |
| 3 | P1-1 pontos no salão | O ponto é de quem pagou. O garçom escolhe o participante pagador; sem pagador identificado, ninguém pontua. No balcão do Quick, quem pediu é quem pagou. | `private.loyalty_payer_for_payment` |
| 4 | RV-05 Quick sem pagamento online | Qualquer valor vira "Pague no balcão" e só entra em produção depois que o caixa confirma. | `private.quick_counter_allowed` |
| 5 | MX-24 funcionário que está na comanda | Cancelar item da própria comanda vira pedido de aprovação ao Gerente ou ao Dono. Ninguém aprova o próprio pedido; o Dono segue isento, como na cortesia. | `private.item_cancel_needs_approval` |
| 6 | OP-01 estação no servidor | Barman mexe no bar; chef e cozinheiro na cozinha; dono, gerente, garçom e maître em qualquer estação. Quem tem dois papéis soma o que cada um permite. | `private.role_may_touch_station` |

## Adotadas durante a correção

| # | Tema | O que foi feito | Por quê |
|---|---|---|---|
| 7 | MX-10 fatura sem cobrança no Asaas | A fatura vencida vence mesmo sem ter chegado ao Asaas (sem CNPJ, por exemplo), avisa o Dono do que falta e segue as consequências normais do atraso (sai da busca, depois suspende pedidos novos). | O QA apontou que, sem CNPJ, a fatura nunca vencia. A regra está em `private.subscription_tick` e deve ir para uma função própria na próxima mudança. |
| 8 | MX-10 FUNDADOR | O código foi ativado e os 90 dias passam a contar a partir de 29/11 (antes estava desativado e o prazo corria desde 26/11). | Decisão 4 de 26/11 (90 dias, 100 restaurantes). |
| 9 | PADRONIZAÇÃO gorjeta do Quick | A gorjeta padrão do Quick vem do servidor (`tipDefaultBps`), como na mesa. Os botões mostram % e R$. | "A tela de pagamento não pode ser diferente" (Pedro, 29/11). |
| 10 | COMPROVANTES no salão | O pagamento registrado pelo garçom aparece no comprovante como "Consumo da mesa", com o valor e "Pago no salão". | A parcela registrada pela equipe não tem itens; o comprovante não inventa itens. |
| 11 | AMBIENTE no-show | O commit 894cf2f não existe em nenhuma branch nem remoto. O fix do no-show estava só no banco de dev (versão 20261125105659) e entrou no repositório com o texto exato. | Para a produção recebê-lo pelo histórico de migrations. |
| 12 | PAG-04 Pix | O QR do Pix é pedido de novo quando o sandbox demora ou devolve 400. Sem QR, a cobrança é cancelada, a parcela volta e o app mostra o motivo. | Logs de 27–29/11: o `GET pixQrCode` do sandbox falha ou estoura o tempo. O mesmo código gerou Pix em 24–26/11. |
| 13 | Estorno do cartão na conta da NOOWE | O restaurante devolve pelo split o que pagaria se a cobrança fosse na subconta. O que passar do split vira ajuste na fatura (`card_refund_over_split`). | Mantém a mesma conta do extrato do Dono e o invariante 4. |

## Revisão de 29/11

O responsável pelo projeto delegou à recomendação técnica as decisões que estavam com o Pedro.

| # | Decisão | Por quê |
|---|---|---|
| 2 | ADR-034 aceito: carteiras ficam para depois da release. | Um segundo provedor só para carteiras duplica conta, split, estorno e conciliação. O cartão salvo já cobre o "um toque". |
| 3 | Aceita: o ponto é de quem pagou. | Evita dar ponto a quem não pagou e não exige nada novo do garçom além de escolher o pagador. |
| 4 | Aceita: sem pagamento online, qualquer valor vai ao balcão. | A outra saída seria recusar o pedido, e o restaurante perderia a venda. |
| 5 | Aceita: o cancelamento na própria comanda vira pedido de aprovação. | Fecha o conflito de interesse sem travar o salão. O Dono segue isento, como na cortesia. |
| 6 | Aceita: cada papel na sua estação; quem tem dois papéis soma. | É a divisão real da cozinha. Gerente, garçom e maître cobrem faltas. |
| 7 | Aceita: a fatura vence mesmo sem ter chegado ao Asaas. | Sem isso, um restaurante sem CNPJ nunca teria fatura vencida. |
| — | Vendedor de registro: o restaurante vende e a NOOWE intermedeia (ADR-035). A cobrança passa a dizer de qual restaurante é a compra. | O restaurante já emite a NFC-e do consumo. O tratamento tributário do valor que passa pela conta da NOOWE fica para o contador confirmar. |
| — | Pedido Quick parado: cancelado no prazo do restaurante (padrão 12 h), e o pago é estornado (ADR-036). | No Quick não há entrega sem o código de retirada. É a mesma regra do aceite sem resposta e do restaurante fechado. |
