# Validação das correções do reteste de 27/11 (29/11/2026)

> **Superado em 30/11.** Parte do que está abaixo não se sustentou numa auditoria independente. O estado atual está em
> `AUDITORIA-RETESTE-2026-11-30.md`.

Branch `fix/reteste-27-11`. O banco usado foi o de dev `eplivpvqemowmbivhfpx`, com o Asaas em sandbox. O app do
cliente rodou no simulador iOS (iPhone 17 Pro) com Metro local, e as contas de teste foram as de QA já existentes.

**Legenda**
- **AO VIVO:** refeito no simulador, no banco de dev e no sandbox. A evidência está na coluna ao lado.
- **TESTE:** coberto por teste automático (pgTAP, Jest ou Deno). Não foi refeito na mão nesta rodada.
- **BLOQUEADO:** depende de alguém de fora. A coluna diz quem destrava.

## Testes automáticos (estado final)

| Suíte | Resultado |
|---|---|
| pgTAP no banco de dev (`test-noowe.py`) | 125 de 125 arquivos. A rodada completa pegou um 502 da API do Supabase em 16 arquivos, que passaram ao repetir. 6 testes (50, 53, 61, 85, 107, 112) contavam dados reais do restaurante de teste (o uso ao vivo de hoje) e passaram a olhar só o que o próprio teste cria. O 112 também passou a considerar o token do cartão na conta NOOWE. |
| Jest, app do cliente | 520 de 520 |
| Jest, app do restaurante | 416 de 416 |
| Deno, Edge Functions de pagamento | 133 de 133 (mais 41 de 41 nos arquivos alterados hoje) |
| Typecheck e `lint:client` / `lint:restaurant` | sem erros |

## P0

| ID | Situação | Evidência |
|---|---|---|
| PAG-04/06 Pix | AO VIVO, com o defeito do sandbox ainda aberto | Na QA · Três Serviços, R$ 19,80, a cobrança foi criada, o split foi aplicado e o `GET pixQrCode` devolveu `400 invalid_action` ("erro desconhecido, contate o suporte"). A cobrança foi cancelada, a parcela voltou a ficar aberta e o app mostrou "O banco não gerou o QR do Pix agora…". A parcela não ficou presa. Nesta validação foi corrigida mais uma coisa: as tentativas do QR estavam aninhadas (até 135 s, acima do limite da Edge Function). **Gerar o QR em si depende do suporte do Asaas.** |
| PAG-02b cartão na conta NOOWE | AO VIVO | Cartão de teste tokenizado na conta raiz (Mastercard •••• 3151, "Padrão") e cobrança de R$ 19,80 aprovada. O webhook da conta raiz atrasou mais de 7 min, e nesta validação o app passou a pedir `payments-sync`: veio `SYNC_CONFIRMED`, transação `completed`, parcela `paid` e recibo nº 612. O estorno por split já tinha passado ao vivo às 03:04 (`PAYMENT_REFUNDED`). |
| PAG-03 carteiras | Adiado por decisão | ADR-034 aceito em 29/11. |
| PADRONIZAÇÃO | AO VIVO | Comanda única (Fine e Casual) com o botão "Fechar conta". FecharConta sem R$ 0,00 nem "Encerrar visita" enquanto carrega. A mesma folha de pagamento (gorjeta em % e R$ + "Outro valor", cupom, CPF, resumo) aparece na mesa. O texto "Pagamento simulado" saiu. |
| INV-7 lotação pelo atalho | TESTE | pgTAP 94: chamada direta ao RPC → "permission denied"; a 3ª pessoa vira pedido de aprovação. |
| OP-01 estação no servidor | TESTE | pgTAP 91 e 115. |
| MX-24 funcionário-cliente | TESTE | pgTAP 115: vira pedido de aprovação, e ninguém aprova o próprio. |
| COMPROVANTES | AO VIVO | Salão: recibo nº 611 "Pago no salão · Dinheiro", no histórico em "Concluídos" → "Ver comprovante". App: recibo nº 612 com o item, a gorjeta separada e "Crédito · Pago pelo app". |
| MX-10 assinatura | AO VIVO e TESTE | Desfazer cancelamento refeito na BRNDev Restaurant (ver Matriz e Jornadas). pgTAP 65, 70 e 89, mais Jest do PlanScreen. |
| AMBIENTE | Feito, mais uma ação humana | Migrations alinhadas e o no-show recuperado. **Criar o projeto de produção é com a NOOWE** (`ACOES_HUMANAS_PUBLICACAO.md`, R1–R10). |

## P1/P2

| ID | Situação | Evidência |
|---|---|---|
| OP-KDS / OP-04 | AO VIVO | Ao encerrar a mesa da Cantina, o item passou a `delivered` e o pedido foi para "Concluídos" como "Entregue". pgTAP 119. |
| P1-1 pontos a quem pagou | AO VIVO e TESTE | `restaurant_record_bill_payment` com pagador: a transação ficou com o `customer_id` do participante escolhido. pgTAP 98. |
| QUICK-RT / APP-02 | TESTE | Jest (focusManager, refetch). |
| APP-01 | TESTE | pgTAP 08 e Jest do VisitSession. |
| CPF | AO VIVO | A máscara funciona enquanto digita (529.982.247-25). O preenchimento com CPF salvo está coberto por Jest. |
| RV-05 | TESTE | pgTAP 117 e Jest. |
| CI | Feito | `mobile-ci.yml` (Jest do restaurante, Edge Functions de cartão e estorno). Ainda não rodou no GitHub: depende do push. |
| MX-11 nota externa | AO VIVO | O recibo mostra "Nota fiscal com o restaurante · Solicite a nota ao restaurante". |
| PAG-05 cartão recusado | BLOQUEADO | O código trata a recusa (Deno). Falta um cartão ou valor de recusa do sandbox: **pedir ao suporte do Asaas**. |
| Menores | TESTE | Card "Sem mesa" e foto: pgTAP e dados de dev. |

## Matriz e Jornadas

Todas foram implementadas com teste (pgTAP 116, 118, 120–125 e Jest do cliente e do restaurante). As que passaram
ao vivo nesta rodada:

| ID | Evidência ao vivo |
|---|---|
| G1-1 QR direto para a comanda | A mesa teste da QA · Três Serviços abriu direto na comanda vazia. |
| S1-2 chamado com previsão | "Um garçom foi avisado e deve vir em até 5 min". O valor vem de `call_eta_min`. |
| N1-3 / C1-1 alérgenos | O item mostrou "Alérgenos: lactose" no detalhe. |
| MX-07 tipos de serviço | A tela já existia (Config → Tipos de serviço). |
| N3-5 Expedição | App do restaurante, Dono da Noowe Express: o pedido pronto aparece com "Liberar"; ao liberar, pedido e itens ficam `delivered` no banco e a tela mostra "Nada no passe agora". |
| P2-4 Auditoria | Mostra os últimos 90 dias com autor, motivo e horário. Nesta validação o título passou a ser o nome da ação ("Nota fiscal bloqueada"), não o código do banco (`fiscal.emission_blocked`). Jest `auditActionLabel`. |

| S1-4 Lançar pedido | BRNDev Restaurant (Fine), Dono: "Sentar cliente" na S12 e "Lançar pedido" com Burrata e Malbec. O pedido entrou em preparo, a comanda mostrou R$ 146,00 e o `audit_logs` gravou "Pedido lançado pela equipe". O pedido ficou sem `total_cents`: corrigido nesta validação (pgTAP 124), e os 2 pedidos lançados hoje foram acertados (14600 e 9800). |
| OP-01 / invariante 5 | A Burrata foi só para o KDS da cozinha e o Malbec só para o do bar. Com a Burrata pronta o pedido seguiu `preparing`; com o Malbec pronto virou `ready` sozinho. A Expedição mostrou os dois itens juntos, e "Liberar" deixou tudo `delivered`. |
| N1-3 / C1-1 alérgenos no KDS | Cozinha: "contém leite, glúten, castanhas". Bar: nesta validação passou a mostrar "contém sulfitos" (antes não mostrava nada). pgTAP 122 e Jest `kdsAllergyLabel`. |

| MX-10 desfazer cancelamento | BRNDev Restaurant, Dono: "Começar o teste" no Profissional (trial de 30 dias, sem cartão e sem cliente no Asaas). "Cancelar assinatura" com motivo trocou "Próxima cobrança" por "Cancelada: segue até 29/12/2026" e mostrou "Desfazer cancelamento". Desfeito, a tela voltou a "Próxima cobrança: 29/12/2026" e o banco ficou em `trial` sem cancelamento. O `audit_logs` gravou `plan.cancel_requested` (com o motivo) e `plan.cancel_undone`. |

A senha das contas QA não está em nenhum arquivo do projeto e a equipe de QA usa essas contas, então o teste do plano
foi feito na BRNDev Restaurant, que ficou com o Profissional em trial até 29/12.

## Defeitos encontrados e corrigidos durante esta validação

1. A conta paga no salão deixava a parcela do app "Aguardando", com o botão "Pagar" ativo. Agora o fechamento
   substitui a parcela aberta (pgTAP 119).
2. "Encerrar visita" falhava com "Active table session not accessible" quando a equipe já tinha encerrado a mesa.
   Agora sair de uma mesa encerrada conta como sucesso (pgTAP 119).
3. FecharConta mostrava "Você paga R$ 41,80" numa conta já quitada, por usar uma prévia antiga. Agora usa o saldo
   do resumo (Jest).
4. A comanda piscava "carrinho vazio" enquanto as capabilities carregavam. Agora mostra um loader.
5. O recibo mostrava "cash" em vez do nome da forma de pagamento. Agora mostra "Dinheiro" / "Vale-refeição".
6. As tentativas do QR do Pix estavam aninhadas e podiam passar do limite da Edge Function. Agora são 3
   tentativas (Deno).
7. Nenhum ponto do sistema pedia a reconsulta de uma cobrança pendente. Com webhook atrasado, o cartão aprovado
   ficava "Aguardando". Agora as telas de pagamento da mesa e do Quick pedem `payments-sync` a cada 15 s (Jest).
8. A Auditoria do Dono mostrava o código técnico de cada ação. Agora mostra o nome (Jest).
9. O KDS do bar não mostrava alérgenos nem a alergia de quem vai beber; só a cozinha mostrava. A fila do bar
   passou a devolver os mesmos campos (pgTAP 122, Jest).
10. O pedido lançado pela equipe ficava sem `subtotal_cents`/`total_cents` (só os campos antigos em reais). Agora
    leva o total dos itens, como o pedido de mesa feito pelo cliente (pgTAP 124).
11. O `supabase db lint` do CI achou duas funções que quebravam ao rodar. O check-in de quem foi chamado na fila
    dava erro ao copiar as alergias (jsonb), e a nota sem forma de pagamento dava erro em vez de apontar o bloqueio
    `payments` (este já existia antes). Corrigido nas duas funções (pgTAP 126).
12. O pgTAP 118 dependia de uma conta de pagamento ativa que só existe no banco de dev; no CI falhava. Agora o teste
    cria a própria conta.

## Observações sem correção (decisão de produto)

- Dados de teste deixados nesta rodada: a mesa S12 da BRNDev Restaurant segue ocupada ("Teste Validacao", R$ 244,00
  em aberto, um Malbec em preparo). Um pedido antigo da Noowe Express, de 26/09 e já pronto, foi liberado na Expedição
  e ficou "Entregue".
- Depois de "Sentar cliente", o cartão da mesa mostra "Pessoas 2" e a comanda mostra "0 pessoas": a comanda conta só
  quem entrou pelo app. Fica para decidir se a comanda deve usar o número de lugares informado.
- Pedidos do Quick pagos que a cozinha nunca avançou, e pedidos sem pagamento e sem validade: **resolvido pelo
  ADR-036**. No prazo do restaurante (padrão 12 h), o pedido sem pagamento é cancelado e o pago é cancelado e
  estornado, com tarefa para o gerente (pgTAP 127). Os onze pedidos pagos e parados em dev eram todos de contas
  sandbox.

## Bloqueios com pessoas de fora

| Bloqueio | Quem destrava |
|---|---|
| QR do Pix no sandbox (`invalid_action`) | Suporte do Asaas, com o paymentId da transação `a003aee5…` |
| Cartão de recusa (PAG-05) | Suporte do Asaas |
| Atraso do webhook da conta raiz (mais de 7 min) | Conferir a fila de webhooks da conta NOOWE no painel do Asaas |
| NotaAS (certificado A1, CSC, IE) | Restaurante ou contador |
| Projeto de produção, iPhone real e build Android | NOOWE |
| F2-1 fase B (tirar as colunas em reais) | Build novo dos apps aprovado pelo responsável. A fase A está feita (ver `TRIAGEM-LANCAMENTO.md` §2.1) |
| Assinatura do ADR-034 e das regras provisórias | Feito em 29/11 por delegação: ADR-034 aceito e regras 3–7 aceitas em `DECISOES-QA-2026-11-29.md` |
| Vendedor de registro do cartão | Decidido no ADR-035: o restaurante vende e a NOOWE intermedeia. Falta o contador confirmar o tratamento tributário do valor que passa pela conta da NOOWE |
