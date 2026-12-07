# Reteste de 01/12 — resposta item a item

Estado em 06/12. Migrations `20261206100000` a `20261206220000` (e as duas de 30/11 e 01/12 que faltavam) e as funções `payments-refund` e `payments-account` estão no projeto Noowe. Em 07/12 começou o reteste ao vivo (simulador iPhone 17 Pro + Asaas sandbox, restaurante "QA · Três Serviços"). Só F04, F19 e o valor do F20 foram refeitos na tela; os demais têm apenas teste automático, quando há um.

Pendente de aplicar no banco: `20261207090000` (texto do aviso do F13).

## Evidência do reteste ao vivo (07/12)

- **F04:** Mesa 1, Pix de R$ 20,70 (R$ 18,00 + 15% de gorjeta). Saí e retomei: mesmo QR, mesma cobrança `36dd4963-1c68-444d-984a-c522c44412a6` (uma única linha em `gateway_transactions`), gorjeta 270 mantida. Achado e corrigido: o resumo mostrava "Você paga R$ 0,00" com o Pix aguardando.
  Prints: [gerado](reteste-0112/F04-pix-gerado.png) e [retomado](reteste-0112/F04-pix-retomado.png).
- **F19:** CPF salvo aparece mascarado na tela de pagamento.
- **F20:** a tela do Pix agora mostra o valor cobrado.

## Verificação automática (07/12)

- Os testes pgTAP rodam no próprio banco Noowe (transação desfeita no fim): as regras de servidor do F03 (156) e do F34/F35 (157) estão provadas lá. Falta conferir na tela, com um segundo cliente: contador de pessoas, aviso de divisão refeita e atualização em tempo real.

- pgTAP completo: 164 arquivos ok. Falhas: `36_bill_shares_flow` (antiga, conhecida) e `131` (defeito do F13, corrigido por `20261207090000`, que passa no 131 e no 162).
- Jest: cliente 571 e restaurante 441 testes, todos passando depois de corrigir 2 falhas (faixa do F36 comparava o modelo de serviço; CNPJ saía do app com máscara).
- `tsc` dos dois apps sem erros.

| Item | Correção | Teste | Situação |
|---|---|---|---|
| F02 | Recusa do Asaas guardada em `provider_error`; adiamento com limite (`refund_deferral_max_days`=3) e conferência no provedor após adiamento | pgTAP 154, Deno payments-refund | **Estorno ainda não conclui.** Os 2 parciais falharam com a resposta do Asaas: HTTP 400 `invalid_action` "só pode ser estornada parcialmente no próximo dia", mesmo 5 dias após a confirmação. Abrir chamado no Asaas |
| F03 | Garçom só vê, estorna e reabre mesa que atende | pgTAP 156, 61 | Feito. Efeito a decidir: em mesa só de QR (sem garçom designado nem pedido lançado por garçom), nenhum garçom vê, estorna ou reabre; só gerente e dono |
| F04 | Retomar Pix reaproveita cobrança e gorjeta | Jest billShares e checkoutScreens, pgTAP 155 | Feito e conferido ao vivo |
| F05/F36 | Faixa "Retomar" na Home | Jest pendingQuickBanner | Parcial: `checkoutKey` não persiste |
| F06 | Capacidade `expedition`; garçom vê "Aguardando expedição" | pgTAP 158, Jest | Feito |
| F07 | Botão "Lançar pedido" do garçom | — | Feito, sem teste |
| F08 | Alergia do pedido é retrato | pgTAP 161 | Parcial: sem campo no check-in |
| F09 | Estorno em andamento no comprovante | Jest digitalReceipt | Parcial: sem texto de nota para pedido cancelado |
| F11 | Nomes na auditoria e carregamento | Jest | Feito |
| F12 | Cotação tenta de novo | Sem teste novo | Parcial |
| F13 | Aviso de conta paga ao grupo | pgTAP 162, 131 | Feito; ajuste de texto por aplicar |
| F14 | Termos não bloqueiam equipe no turno | Jest consentGateByRole | Feito |
| F15 | Mesa cheia para quem chega sozinho | Jest qrScanOutcome | Feito |
| F16 | Aprovação órfã expira | pgTAP 165 | Parcial: card sem o item |
| F17, F18, F26 | Motivo limpo, cardápio do gestor, faixa offline | — | Feito |
| F19 | CPF mascarado e em Privacidade | Jest | Feito |
| F20 | Rótulos e valor no QR do Pix da mesa | Jest billShares (valor); rótulos sem teste | Feito |
| F23 | Atalho `restaurant_dev_end_subscription` (flag desligada) | pgTAP 160 | Feito |
| F24 | Devolver item à estação (servidor) | pgTAP 163 | Parcial: sem botão |
| F25 | Teste de comportamento | Jest | Feito |
| F27 | `provider_forbidden`, máscara de CNPJ | Deno, Jest | Feito; chamado ao Asaas é externo |
| F28 | Teste APP-02 destravado | Jest | Feito |
| F29 | Push abre o salão e troca de unidade | Jest | Parcial: sem `restaurant_name` |
| F30, F32 | Convite enviado; sem comprovante sem pagamento | Sem teste novo | Feito |
| F31 | Fila e Reservas respeitam o plano | pgTAP 159 | Feito |
| F33, F34, F35 | Divisão refeita ao sair; tela espera a parcela | pgTAP 157 | Feito (titular refaz a divisão) |
| F37 | Média e total das avaliações | pgTAP 166 | Parcial: sem convite nem nota por garçom |
| F38 | Reserva diz o motivo | pgTAP 164 | Feito |
| F21, F22 | — | — | Não iniciados (fase 5) |

Decisões para o Pedro: R08-b (estornar pedido não retirado?), F10 (fila sem reserva no Fine), F37 (pedido por QR sem garçom), F13 ("1x Consumo da mesa" em valor fixo), G-11 (contador).
