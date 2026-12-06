# Reteste de 01/12 — resposta item a item

Estado em 06/12. Migrations `20261206100000` a `20261206220000` (e as duas de 30/11 e 01/12 que faltavam) e as funções `payments-refund` e `payments-account` estão no projeto Noowe. **Ainda sem reteste ao vivo.**

| Item | Correção | Teste | Situação |
|---|---|---|---|
| F02 | Recusa do Asaas guardada em `provider_error`; adiamento com limite (`refund_deferral_max_days`=3) e conferência no provedor após adiamento | pgTAP 154, Deno payments-refund | Código no ar. Causa real do Asaas só aparece no próximo ciclo do cron; confirmar |
| F03 | Garçom só vê, estorna e reabre mesa que atende | pgTAP 156, 61 | Feito |
| F04 | Retomar Pix reaproveita cobrança e gorjeta | Jest billShares, pgTAP 155 | Feito |
| F05/F36 | Faixa "Retomar" na Home | Jest pendingQuickBanner | Parcial: `checkoutKey` não persiste |
| F06 | Capacidade `expedition`; garçom vê "Aguardando expedição" | pgTAP 158, Jest | Feito |
| F07 | Botão "Lançar pedido" do garçom | — | Feito, sem teste |
| F08 | Alergia do pedido é retrato | pgTAP 161 | Parcial: sem campo no check-in |
| F09 | Estorno em andamento no comprovante | Jest digitalReceipt | Parcial: sem texto de nota para pedido cancelado |
| F11 | Nomes na auditoria e carregamento | Jest | Feito |
| F12 | Cotação tenta de novo | Jest checkout | Parcial |
| F13 | Aviso de conta paga ao grupo | pgTAP 162 | Feito |
| F14 | Termos não bloqueiam equipe no turno | Jest consentGateByRole | Feito |
| F15 | Mesa cheia para quem chega sozinho | Jest qrScanOutcome | Feito |
| F16 | Aprovação órfã expira | pgTAP 165 | Parcial: card sem o item |
| F17, F18, F26 | Motivo limpo, cardápio do gestor, faixa offline | — | Feito |
| F19 | CPF mascarado e em Privacidade | Jest | Feito |
| F20 | Rótulos | Jest | Parcial: sem valor no QR do Pix da mesa |
| F23 | Atalho `restaurant_dev_end_subscription` (flag desligada) | pgTAP 160 | Feito |
| F24 | Devolver item à estação (servidor) | pgTAP 163 | Parcial: sem botão |
| F25 | Teste de comportamento | Jest | Feito |
| F27 | `provider_forbidden`, máscara de CNPJ | Deno, Jest | Feito; chamado ao Asaas é externo |
| F28 | Teste APP-02 destravado | Jest | Feito |
| F29 | Push abre o salão e troca de unidade | Jest | Parcial: sem `restaurant_name` |
| F30, F32 | Convite enviado; sem comprovante sem pagamento | Jest | Feito |
| F31 | Fila e Reservas respeitam o plano | pgTAP 159 | Feito |
| F33, F34, F35 | Divisão refeita ao sair; tela espera a parcela | pgTAP 157 | Feito (titular refaz a divisão) |
| F37 | Média e total das avaliações | pgTAP 166 | Parcial: sem convite nem nota por garçom |
| F38 | Reserva diz o motivo | pgTAP 164 | Feito |
| F21, F22 | — | — | Não iniciados (fase 5) |

Decisões para o Pedro: R08-b (estornar pedido não retirado?), F10 (fila sem reserva no Fine), F37 (pedido por QR sem garçom), F13 ("1x Consumo da mesa" em valor fixo), G-11 (contador).
