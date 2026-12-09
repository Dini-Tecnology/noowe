# ADR-037 — Decisões pendentes do reteste de 01/12

**Status:** ACEITO (2026-12-09). O responsável do projeto delegou as cinco escolhas à recomendação técnica, no lugar do
Pedro. Em todas, o comportamento escolhido é o que já está implementado e testado; nenhuma pede código novo.

## Decisões

1. **R08-b — Pedido Quick pago e não retirado.** Segue a política de retirada que o restaurante escolheu. Com a
   política "nenhuma", não há estorno. O cliente vê a política e marca "Li e aceito" antes de pagar, então a regra é
   conhecida. O restaurante que quiser devolver escolhe outra política na configuração.
2. **F10 — Fine Dining, cliente sem reserva e com mesa livre.** A fila deixa entrar e já chama quando há mesa livre.
   Mandar a pessoa pedir lugar à recepção e esperar aprovação só cria fila onde há mesa vazia. A lotação continua
   valendo: grupo maior que a mesa vira pedido ao maître (invariante 7).
3. **F37 — Avaliação de mesa sem garçom.** A nota vai para o garçom do pedido; se o pedido não tem garçom (pedido
   por QR), vai para o garçom designado da mesa. Mesa sem garçom designado fica "sem garçom" nos relatórios, porque
   atribuir a outra pessoa daria a nota a quem não atendeu. Coberto por `tests/171_avaliacao_vai_para_o_garcom.sql`.
4. **F13 — "1x Consumo da mesa".** No pagamento por valor fixo, o recibo mostra uma linha só, "Consumo da mesa",
   porque o valor não corresponde a itens. Na divisão por item ou por pessoa, os itens aparecem. Mantém a decisão
   de 29/11.
5. **G-11 — Cartão na conta da NOOWE e gorjeta pré-marcada no Quick.**
   - O cartão continua sendo cobrado na conta da NOOWE, com split para o restaurante (ADR-035). Ao contador cabe só
     confirmar a classificação fiscal do repasse; isso não muda o produto.
   - A gorjeta do Quick vem pré-marcada com o padrão do restaurante (`tipDefaultBps`), como na mesa (decisão 9 de
     `DECISOES-QA-2026-11-29.md`). O cliente pode tirá-la, e o restaurante pode configurar o padrão em zero.

## Como reverter
Cada escolha é um parâmetro ou uma regra isolada: política de retirada por restaurante, regra da fila no servidor,
gatilho `private.review_attendant`, montagem do recibo e `tipDefaultBps`. Trocar não exige migração de dados.
