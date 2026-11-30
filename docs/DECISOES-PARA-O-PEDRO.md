# Decisões que esperam o Pedro (30/11/2026)

Tudo abaixo **já está no código** e funciona. Foi decidido pelo time, no lugar do Pedro. Falta ele confirmar ou mudar.
Recomendação em todos os itens: **manter**.

## Decisões do QA de 25/11 (`DECISOES-QA-2026-11-26.md`)

| # | Decisão em vigor | Se discordar |
|---|---|---|
| 1 | Revogada em 30/11: vale o ADR-031 (a tarifa acima da taxa volta como ajuste na fatura). | Mudança de regra comercial. |
| 2 | Quick abaixo do mínimo online vira "Pague no balcão" e só produz depois do caixa. | Uma regra no servidor (`quick_counter_allowed`). |
| 3 | Pix só pelo Asaas; chave de ambiente errado bloqueia e avisa o Dono; "restaurante real" é marcado pela plataforma. | Trava em `_shared/payments/environment.ts`. |
| 4 | Pix sem saldo vira tarefa; excedente entra na fatura; FUNDADOR vale 90 dias para 100 restaurantes. | Parâmetros NOOWE. |
| 5 | CPFs salvos sem aceite foram apagados. | Não há volta. |
| 6 | Cupom oculto não é listado para outra conta. | Regra no servidor. |
| 7 | Produção terá projeto Supabase próprio. O workflow "Deploy produção" bloqueia com atalho de teste ligado. | Precisa criar o projeto. |
| 8 | Apple Pay e Google Pay adiados (ADR-034). | Avaliar segundo provedor. |
| 9 | Revogada em 28/11 pelo próprio Pedro: cartão é do perfil. | — |
| 10 | Tokenização na conta da NOOWE. | — |
| 11 | Garçom ou Gerente pede cortesia; Gerente ou Dono aprova; ninguém aprova o próprio. | Regra no servidor. |
| 12 | Aceite dos Termos registrado, exclusão após 30 dias e plano de incidentes. | — |
| 13 | Credenciais NotaAS, iPhone real e Android seguem com o responsável. | — |

## Decisões de 29 e 30/11 que mudaram comportamento

| Tema | Decisão em vigor |
|---|---|
| Gorjeta no Quick | Pode vir marcada, como na mesa; Dono ou Gerente escolhe "Nenhuma". **Revoga o "sem nada marcado" do aditivo G5.** |
| Item indisponível | O cliente é avisado; a equipe decide trocar ou estornar. Não há estorno automático. |
| Pedido Quick parado (ADR-036) | Sem pagamento: cancela. Pago no app: estorna. Pago no balcão: tarefa para o gerente. |
| Vendedor de registro (ADR-035) | O restaurante vende; a NOOWE intermedeia. **Falta o contador.** |
| Expedição | Só Chef, Gerente ou Dono liberam; pedido com alergia exige a conferência. |
| Fila | Mesa que fica livre chama sozinha o próximo grupo que cabe nela. |

## ADRs ainda marcados PROVISÓRIO

013, 016, 017, 018, 019, 020, 021, 022, 024, 025, 026, 027, 028, 030 e 033 (o 030 foi substituído pelo 033).
Cada um tem o default implementado e isolado; basta confirmar. O 031 tem valores comerciais provisórios.

## Ações que dependem de pessoas de fora

| O quê | Quem |
|---|---|
| Apple Pay / Google Pay (PAG-03) | Pedro e Asaas |
| Cartão de recusa no sandbox (PAG-05) | Suporte do Asaas |
| NFC-e real (certificado A1, CSC, IE) | Pedro e contador |
| Projeto de produção, iPhone real, build Android | NOOWE |
| Ligar e desligar tipo de serviço (MX-07) | Decisão de produto |
| Reserva no Fine (MX-01) e queda de rede real (MX-36) | QA, próxima rodada |
