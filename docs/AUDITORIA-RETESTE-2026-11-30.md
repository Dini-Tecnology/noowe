# Auditoria independente contra o "Reteste do patch de 27/11" (30/11/2026)

**Para que serve:** responder, item por item, se o código atende o que o QA esperava. Cinco verificadores leram o código
sem acesso às conclusões do dev. Um item só conta como **atendido** quando tem implementação **e** um teste que afirma
exatamente o "Esperado" do relatório.

**Base:** `main` + PR #14 (F2-1 fase A). O PR #13 (decisões e pedido Quick parado) foi consultado quando necessário.
Nada foi executado contra o banco nesta auditoria, exceto as contagens de colunas e de RLS.

## Resultado

**O app ainda não está pronto para uma análise item a item.** De cerca de 170 linhas verificadas (IDs, subitens e
invariantes):

| Situação | Linhas aprox. |
|---|---|
| Atende (código e teste) | 56 |
| Parcial (código sem teste do Esperado, ou com furo) | 80 |
| Falta | 15 |
| Depende de terceiros | 10 |

O documento `VALIDACAO-2026-11-29.md` afirma mais do que o código sustenta:
- diz que "todas [Matriz e Jornadas] foram implementadas com teste";
- cita Jest para QUICK-RT, APP-01 e APP-02, testes que não existem;
- diz que o texto "Pagamento simulado" saiu, mas ele segue em `TipPaymentScreen.tsx`.

## Fura correções já declaradas (corrigir primeiro)

1. **`restaurant_update_order_status` age no pedido inteiro e aceita qualquer papel.** Ela fura:
   - **OP-01/F1-4:** com `'preparing'`, avança itens de outra estação;
   - **O7-2:** também com `'preparing'`, solta os cursos em espera;
   - **MX-24/N2-5:** com `'cancelled'`, o funcionário-participante zera a conta sem aprovação. O caminho é a aba Pedidos, que não tem guarda;
   - **C1-2:** com `'delivered'`, o "Retirar" do garçom entrega o pedido sem confirmar a alergia.

   `restaurant_update_order_item_status` também aceita ready→delivered por item e trata `on_hold` como recebido.
2. **O7-2 não funciona no fluxo real.** `place_order` não grava `order_items.course`, então "Disparar" não dispara nada.
   O teste 123 só passa porque grava o curso à mão.
3. **Pix.**
   - O QR não sai no sandbox desde 27/11, às 00h45 de Brasília. Até 26/11, às 20h47, saía, com split.
   - Falha na criação da cobrança ou no split deixa a transação em `creating`, sem o motivo do Asaas, sem cancelar a cobrança e com a parcela presa. O teste `handler_test.ts:226` afirma esse comportamento.
   - O teste de controle no sandbox (com e sem split) não foi rodado: a leitura da chave sandbox da subconta foi bloqueada pela permissão do ambiente.
4. **Gorjeta padrão do Quick.** O servidor força `tip_default_bps = null` em restaurante pré-pago
   (`20261104110000_g5_politica_taxa_gorjeta.sql:10,119`), então o Quick sempre abre em "Sem".
5. **E2-1.** A posição na fila não atualiza em tempo real: o Realtime só escuta a linha da própria pessoa.
6. **O6-7.** O KDS do bar continua "Sem mesa" para pedidos da área de espera. Só a cozinha foi corrigida.
7. **Invariante 8.** Dois caminhos não gravam `audit_log`:
   - o cupom aplicado pelo garçom no recebimento no salão;
   - o `customer_cancel_order` de mesa, que além disso ramifica por `service_model`.
8. **MX-10.**
   - `restaurant_choose_plan` ainda devolve 409.
   - Trocar o ciclo mantém o cancelamento.
   - O garçom não lança pedido numa comanda aberta de clientes sem conta quando os pedidos estão suspensos.
9. **COMPROVANTES.**
   - Pagamento no salão sem pagador escolhido não gera recibo.
   - O histórico de mesa mostra "Entregue" em pedido estornado.
   - O fallback `quick-receipt.ts` calcula no app e nunca mostra estorno.
10. **Ramificação por `service_model`** (proibida pelo CLAUDE.md).
    - **App do cliente:** `HomeScreen.tsx:323-324`. O teste de guarda isenta essa tela e não varre `shared`.
    - **Helpers:** cerca de 12 pontos via `isCounterJourney/isTableJourney`.
    - **Funções SQL vivas:** check-in, reserva, KDS, extrato, criação de pedido, combo e `customer_cancel_order`.

## Parcial: falta teste ou detalhe do Esperado

- **MX-04:** `orders.service_model` sem NOT NULL, e `place_order` não grava sessão.
- **MX-06/O6-8:** o filtro por serviço existe só no app.
- **N1-2:** a RLS deixa gravar item disponível sem estação.
- **N2-6/O7-5/Q1-8:**
  - o aviso de item indisponível ignora itens já em preparo;
  - não há troca nem estorno;
  - o app não trata o aviso.
- **O7-7/MX-33:** a fila do bar ignora o horário agendado.
- **OP-KDS/OP-04:**
  - a fila do bar não filtra comanda aberta;
  - o histórico exige pagamento confirmado para mostrar "Concluído".
- **O0-3:** "A cobrar" conta pedidos, não mesas.
- **O0-4:** "Mesa " ainda é colado à mão em 5 pontos.
- **F1-5/MX-23:** "N min atrás" sem formato em Chamados, Lotação e Fila; alertas "Novo pedido" sem corte de idade; nada disso tem teste.
- **Q1-2:** a estimativa do Quick conta pedidos parados. A varredura desses pedidos está só no PR #13.
- **S1-2:** a tela mostra o literal "~2 min".
- **S1-3:** o push usa um canal Android que o app não cria, e por isso o chamado continua tocando.
- **C1-4:** a divisão é anulada, não recalculada.
- **E2-5:** o teste é tautológico.
- **CPF:** o campo "CPF do pagador" segue sem máscara.
- **RV-18:** a trava de ambiente não cobre o cartão na conta da NOOWE, o estorno nem o tap.
- **P1-6:** só a tela do Quick lê `loyalty_mode`.
- **P2-2:** o relatório por atendente não aparece no app.
- **MX-27:** aceita um vínculo inativo.
- **S1-4:** a idempotência não tem índice único.
- **Sem nenhum teste:** QUICK-RT, APP-01, APP-02, N1-1, F3-5/MX-05, G1-1, O6-4 (tarefa), O6-6, MX-26, MX-20 (título), P2-1, P2-4, O0-5, PL-05 (Dashboard), MX-10 (tela), reenvio do pedido do cliente (invariante 10) e o no-show.

## Código, ambiente e CI

- **F2-1.** Ainda há 44 colunas monetárias `numeric` e cerca de 25 leituras de valor em reais nas telas dos dois apps. Falta a fase B.
- **F3-6.** Literais de regra que sobraram:
  - fila: até 20 pessoas;
  - janela de lotação: ±90 min;
  - antecedência da reserva: 30 min, no código e no texto da tela;
  - reserva: até 60 dias à frente;
  - grupo: até 50 pessoas.
- **CI.** Ficam de fora:
  - os 33 testes de `shared`;
  - o teste do hook de idempotência;
  - o Deno de `tap-charge`, `payments-account`, `billing-charge` e `billing-nfse`.

  Além disso, o Deno roda sem checar tipos.
- **Testes que dependem da hora:**
  - o 58 falha de 00:00 a 00:59 em Brasília;
  - o 67 falha às 00:00;
  - 16 arquivos falham às 23:59, por causa do horário 00:00–23:59.
- **`check-dev-flags.sh`.** Não está em nenhum caminho de deploy.
- **Bug: semana da escala.** `restaurant_get_shifts` calcula a semana padrão em UTC, então aos domingos a partir das 21h mostra a semana seguinte.
- **Decisões.**
  - Das 13 decisões provisórias de 26/11, só a nº 9 tem decisão do Pedro.
  - A nº 1 contradiz o ADR-031, e o código segue o ADR.
  - 15 ADRs seguem PROVISÓRIO.

## Depende de terceiros (não se resolve só com código)

| Item | Quem destrava |
|---|---|
| PAG-03 Apple Pay / Google Pay | Pedro (decisão) e Asaas (token de carteira) |
| QR do Pix no sandbox | Teste de controle (permissão) e, se o split não for a causa, suporte do Asaas |
| PAG-05 cartão de recusa | Suporte do Asaas |
| NFC-e real (NotaAS) | Pedro e contador (certificado A1, CSC, IE) |
| Projeto de produção, iPhone real, build Android | NOOWE |
| MX-07 ligar/desligar serviço | Decisão de produto |
| MX-01 reserva no Fine, MX-36 queda de rede real | QA, na próxima rodada |
| Vendedor de registro do cartão (ADR-035) | Contador |
| Revisão das provisórias e dos ADRs | Pedro |
