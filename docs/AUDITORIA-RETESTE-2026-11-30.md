# Auditoria contra o "Reteste do patch de 27/11" (30/11/2026)

**Como foi medido.** Verificadores independentes leram o código sem acesso às conclusões do dev. Um item só conta como
**atende** quando tem implementação **e** um teste que afirma o "Esperado" do relatório. A leitura é do código: os
verificadores não rodaram testes nem usaram o app.

## Resultado

| Rodada | Atende | Parcial | Falta | Depende de terceiros |
|---|---|---|---|---|
| 1ª (antes das correções, ~170 linhas) | 56 | 80 | 15 | 10 |
| 2ª (depois das correções, 127 itens) | 86 | 35 | 1 | 5 |

As duas rodadas contam de jeitos um pouco diferentes (a segunda agrupa subitens). Depois da 2ª rodada, parte dos
parciais e dos bugs apontados foi corrigida (abaixo); **não houve uma terceira rodada**.

## Corrigido depois da 2ª rodada (com teste)

- Cobrança liberada troca a chave; sem cancelamento confirmado no Asaas a parcela não é liberada; saídas antes do
  provedor desfazem a reserva.
- Trava de ambiente vale também sem conta ativa.
- "Estornado" no histórico só quando tudo voltou; o PDF mostra o estorno; o comprovante próprio vem antes do da mesa.
- Expedição não entrega pedido de retirada; a entrada pronta sai com o principal em espera.
- Pedido lançado pela equipe é rateado na mesa e respeita o serviço da comanda.
- Vegano ou vegetariano na mesa não trava a entrega.
- "No colo" só até a idade do restaurante, com rastro.
- Fila chama só quem entrou no dia, também quando a mesa é liberada direto.
- Check-in responde o modelo da sessão; reserva sem mesa só pede junção quando o grupo não cabe em nenhuma.
- Gorjeta fora do "pague no balcão"; item sem foto não mostra foto de outro prato; cancelamento do garçom grava o motivo
  digitado.

## Ainda aberto

### Falta
- **F2-1:** as colunas em reais continuam. O app do cliente já lê centavos em pedidos e recibos. Falta converter as
  funções do banco, gerar um build e então remover as colunas.

### Parcial: comportamento
Nenhum item de comportamento da 2ª auditoria ficou sem tratamento. As decisões estão em `DECISOES-QA-2026-11-29.md`.

### Corrigido depois da lista de parciais (branch `fix/parciais-reteste`)
| Item | Correção | Teste |
|---|---|---|
| C1-2 | A conferência do Quick exige confirmar a alergia e registra no `audit_log` (migração `20261130380000`) | pgTAP 147 |
| O6-6 | Chamado vencido chama o próximo que cabe numa mesa livre | pgTAP 144 |
| C1-4 | Taxa retirada e cupom continuam com a pessoa quando a divisão é refeita | pgTAP 146 |
| P2-2 | A avaliação vai para quem atendia a mesa na hora do pedido; pedidos antigos já entregues ficam sem atribuição | pgTAP 145 |
| F3-6 | Intervalo e permanência mínima vêm do restaurante; "6+" aceita o número real | pgTAP 148, Jest |
| D1-1 | Sem bebida no cardápio, não há sugestão | Jest |
| D1-3 | Níveis e faixas de consumo do restaurante | pgTAP 149, Jest |
| N2-5 | Cancelamento depois de confirmado vai à aprovação para quem não é Gerente nem Dono (`20261130410000`) | pgTAP 150 |
| O7-3 | Com Expedição ligada, "Retirar" e "Entregar" não entregam (`20261130420000`, segurada até o build) | pgTAP 150 |
| C1-4 (saída sem pagar) | Mantido o ADR-032 | pgTAP 36 |
| Selos | Cartão completo guardado, novo ciclo e resgate registrado pela equipe (`20261130440000`) | pgTAP 151, Jest |
| AMBIENTE | O deploy de produção oculta os restaurantes de demonstração (o passo ainda não foi executado: não há produção) | sem teste |

**Ordem para a `20261130380000` e a `20261130420000`:** instalar primeiro o build com esta branch e só depois aplicar. O app
anterior não envia a confirmação de alergia e mostraria erro em "Retirar" e "Entregar" onde a expedição está ligada.

### Fechado em 01/12 (branch `fix/respostas-pedro-01-12`)
| Item | Correção | Teste |
|---|---|---|
| F3-6 (grade) | O servidor recusa reserva fora do expediente ou da grade (`20261130450000`, já no dev) | pgTAP 152 |
| PAG-02b | Varredura a cada minuto reconsulta cobranças `pending`, também da conta raiz, com o app fechado (`20261201100000`, já no dev; `payments-sync` publicado) | Deno, pgTAP 153 |
| PAG-02b | Cartões salvos antes da troca: aviso em "Meus cartões" e no checkout; chave `card_on_platform` indo e voltando | Jest, pgTAP 153 |
| PL-05 | Reservas, Fila virtual e Divisão de conta fora do plano aparecem com cadeado para o Dono | tsc, Jest |
| MX-27 | "Vincular à equipe" vira "Enviar convite" quando a pessoa ainda não é da equipe | Jest |
| Faixa da Home, APP-02 (meia-noite), QUICK-RT (transição) | Testes que faltavam | Jest |

Continua sem conferência na tela: o nome da unidade no aviso (o servidor o põe no título; não visto no aparelho).
Migrações aplicadas pela CLI não estão no histórico do Supabase.

### Parcial: só falta o teste
PAG-04/06 na tela da mesa, histórico "Estornado", faixa da Home (MX-01, PADRONIZAÇÃO), G1-1, APP-01 no servidor,
QUICK-RT (transição), S1-2, F1-5 e MX-23 (corte de tarefas velhas), O0-5, P2-2, cupom no salão (invariante 8).

### Fora deste trabalho
- **Ramificação por `service_model` dentro de funções SQL** (check-in, reserva, KDS, pagamento, criação de pedido). Nas
  telas dos dois apps não há mais comparação direta, e um teste guarda isso.
- **Histórico de migrações do dev** diverge do repositório entre 01/10 e 04/11. Alinhar mexe nos registros de um banco
  compartilhado.
- O teste ao vivo veio depois (seção abaixo); os apps só recebem as mudanças num build novo.

## Depende de terceiros

| Item | Quem destrava |
|---|---|
| PAG-03 Apple Pay / Google Pay | Pedro e Asaas |
| PAG-05 cartão de recusa | Suporte do Asaas |
| Revisão das decisões provisórias (`DECISOES-PARA-O-PEDRO.md`) | Pedro |
| MX-07 ligar e desligar serviço | Decisão de produto |
| MX-36 queda de rede real, MX-01 reserva no Fine | QA |
| NFC-e real, projeto de produção, iPhone real e build Android | Pedro, contador, NOOWE |

**Pix:** no controle de 30/11 o sandbox gerou o QR sem split, com split depois e com split na criação. O `400` de 27 a
29/11 não se repetiu. Depois, no teste ao vivo, o Pix gerado pelo app saiu e foi confirmado no sandbox (seção abaixo).

## Teste ao vivo no simulador (30/11, banco de dev)

iPhone 17 Pro (simulador), app do cliente e app do restaurante. Pagamentos no sandbox do Asaas; nenhuma cobrança foi paga.

### Falhas encontradas e corrigidas (branch `fix/pix-retomada-gorjeta`)

| Falha | Correção | Teste |
|---|---|---|
| Retomar o Pix abria uma segunda cobrança, sem a gorjeta escolhida | Os botões de retomar enviam `keepTip`, e só então o servidor mantém a gorjeta da cobrança anterior (migração `20261130330000`, `payments-create`) | pgTAP 142, Deno |
| A tela do Pix não mostrava o valor cobrado | Valor do Pix no checkout e no pedido | ao vivo |
| Depois de reiniciar, o carrinho de retirada virava carrinho de mesa | A experiência escolhida sobrevive à conferência no servidor | `production.visitSession` |
| Com mesa livre, a fila respondia "Verifique sua conexão" | Mensagem do servidor traduzida | `production.waitlistUi` |
| Pedido de ontem aparecia como "Hoje" | Dia do calendário | ao vivo |
| Restaurante mostrava "R$ 98.00" | Vírgula decimal | ao vivo |
| Cartão de mesa ocupada cortava "Equipe" e "Parada há…" | Altura mínima em vez de fixa | ao vivo |

### Conferido ao vivo

Pix com QR na QA · Três Serviços (a conta em que falhava), gorjeta do Quick com valores do servidor, comprovante com gorjeta e aviso de nota,
principal em espera até o disparo na expedição, alérgenos no KDS, cancelamento de item com motivo e registro em `audit_log`.

### Segunda rodada (30/11, tarde): pendências e observações

| Pendência | Correção | Conferência |
|---|---|---|
| Visitar outro restaurante fazia o carrinho de retirada virar de mesa | O carrinho guarda a própria experiência e nunca usa a de outro restaurante | ao vivo; `production.cartExperience`, `cartEmptyMenu`, `sessionCartAndLabels` |
| Carrinho continuava cheio ao sair da tela do Pix | Esvazia ao sair com a cobrança aberta (o pedido é retomado em Pedidos). Se o app for fechado à força, continua cheio | ao vivo; `quickCheckoutPayment` |
| Tela de pagamento rolava por baixo da barra de status | Cabeçalho fora da rolagem | ao vivo |
| Pedido entregue mostrava "Tempo estimado: Pronto" | Mostra "Pedido entregue" | `production.orderDetail` |
| KDS sem rótulo no item pronto de pedido em preparo | Rótulo "Pronto" no item | `kitchenCancelItem` |
| Busca diferenciava acentos | Campo `search_name` (migração `20261130340000`, já no dev). Em produção ela precisa ser aplicada **antes** do build novo, senão a busca falha | ao vivo; pgTAP 143 |

Conferido ao vivo nesta rodada: valor do Pix no checkout (R$ 70,40, cobrança de homologação, não paga) e botão "Liberar" da expedição com
alergia, com confirmação obrigatória e registro `order.allergy_confirmed` (alergia de teste removida depois).

Pagamento do Quick, ao vivo: Pix de R$ 35,20 confirmado pelo endpoint de teste do Asaas (`/v3/sandbox/payment/{id}/confirm`).
A cobrança passou a `completed`, o pedido e o item foram para `preparing` com estação, e o app abriu o status com o código de retirada e
"Ver comprovante".

Cancelamento pelo garçom sentado na mesa, ao vivo: a conta logada recebeu o papel de garçom no QA só durante o teste (removido
depois). Na aba Pedidos, "Cancelar" abriu "Solicitar cancelamento" com motivo obrigatório; o pedido seguiu em preparo e a solicitação
ficou `pending` com autor e motivo. A aprovação foi feita no banco, como o Dono de teste do QA: pedido `cancelled` e `approval.approved`
no `audit_log`. A Central de Aprovações não foi conferida na tela.

### Teste ao vivo, terceira rodada (30/11, fim da tarde): telas que faltavam

Conferido no simulador, com dados de teste criados no banco de dev e encerrados depois:

- **Central de Aprovações:** o cancelamento pendente apareceu para o Dono; "Aprovar" na tela cancelou o pedido e gravou
  `approval.approved` no `audit_log`.
- **Alergia:** "Entregar" (aba Pedidos do Dono) e "Retirar" (início do garçom) recusaram o pedido com alergia, com a
  mensagem para a expedição conferir; o pedido seguiu pronto.
- **Fila:** liberar a mesa pela tela passou o grupo de `waiting` para `called` sem outra ação.
- **Selo de mesa:** "Sem mesa" cabe na caixa nas abas Pedidos. Na Cozinha do garçom o selo levava também o nome do cliente
  e ficava ilegível; corrigido (o nome foi para a linha de baixo) e conferido na tela.

Observações visuais em aberto (não corrigidas): o cartão da Central de Aprovações encosta nos indicadores do painel, e o
último cartão da Cozinha do garçom encosta em "Minha gorjeta".

### Não conferido ao vivo

- iPhone real. Android ficou fora desta rodada.
