# Reteste de 01/12 — resposta item a item

Estado em 06/12. Migrations `20261206100000` a `20261206220000` (e as duas de 30/11 e 01/12 que faltavam) e as funções `payments-refund` e `payments-account` estão no projeto Noowe. Em 07/12 começou o reteste ao vivo (simulador iPhone 17 Pro + Asaas sandbox, restaurante "QA · Três Serviços"). Só F04, F19, o valor do F20 e F34/F35 foram refeitos na tela; os demais têm apenas teste automático, quando há um.

Em 07/12 entraram também as migrations `20261207090000` (texto do aviso do F13), `20261207100000` (saída da mesa avisa quem ficou), `20261207170000` (F22, reserva e fila pela política), `20261207180000` (F35, valor de quem saiu) e `20261207190000` (F35, duas saídas seguidas). Os consertos de app de 07/12 à noite (F06, F24, F05/F36, F13, F29, F30) só chegam ao TestFlight nos próximos builds (cliente 36, restaurante 26).

## Resultados de 09/12

### F02 — primeiro estorno parcial aceito
- **R$ 35,65: `done`.** O Asaas aceitou na tentativa de 09/12. O webhook confirmou, e o comprovante da cobrança mostra o estorno. Ele saiu da parte do restaurante no split, como pedido em `splitRefunds`.
- **R$ 4,50 e R$ 18,00: `pending`.** Próxima tentativa em 10/12 às 06:00 (Brasília). Hoje, às 06:00, o Asaas respondeu de novo para os dois: "só pode ser estornada parcialmente no próximo dia". O R$ 4,50 é da mesma cobrança do R$ 35,65. O R$ 18,00 é de outra cobrança (R$ 50,00, conta de mesa), sem estorno anterior, então a regra do Asaas continua sem explicação. A pergunta segue com o suporte. Os dois não falham mais: o conserto de `fd24f4b8` os leva para o dia seguinte.
- **Soma confere:** na cobrança de R$ 40,15, R$ 35,65 `done` + R$ 4,50 `pending` = R$ 40,15, sem estorno em dobro.

### Decisões do Pedro
Tomadas em 09/12, a pedido do Bruno, todas mantendo o comportamento atual: [ADR-037](decisoes/ADR-037-decisoes-do-reteste-0112.md) (R08-b, F10, F37, F13 e G-11). O ADR diz como reverter cada uma.

### Passou em Release (restaurante 28)
- **F11:** atalho da Auditoria no Config, tela "carregando" e textos em português. [Atalho](reteste-0912/F11-atalho-no-config.png), [carregando](reteste-0912/F11-carregando.png), [auditoria](reteste-0912/F11-auditoria-em-portugues.png).
- **F31 (QA · Quick Praça, plano Essencial):** Fila e Reservas aparecem com cadeado, no Config e na etapa de reserva. [Cadeado](reteste-0912/F31-fila-e-reservas-com-cadeado.png), [Config](reteste-0912/F31-config-reserva-travada.png), [etapa](reteste-0912/F31-etapa-reserva-travada.png).
- **R26 (valores no app do restaurante):** no Financeiro (Mês), a Receita Bruta de R$ 1.030,40, os 28 pedidos e o ticket médio de R$ 36,80 batem com o banco, calculados pelas mesmas regras. No extrato, o valor pago de R$ 1.618,65 e o estornado de R$ 455,55 batem com `gateway_transactions` e `payment_refunds`. [Print](reteste-0912/R26-financeiro-confere-com-banco.png).

### Passou em Release (cliente, build local igual ao 38 + correções de hoje)
- **F09:** no detalhe do pedido, o histórico mostra "Estorno em andamento". Na lista, o pedido aparece como "Cancelado" enquanto falta parte do estorno; só passa a "Estornado" quando termina. [Print](reteste-0912/F09-estorno-em-andamento.png).
- **F19:** Privacidade lista o CPF salvo, mascarado, e os links ficam ativos. [Print](reteste-0912/F19-cpf-salvo-e-links-ativos.png).
- **Privacidade:** o link abre a página publicada. [Print](reteste-0912/privacidade-abre-pagina-publicada.png).
- **F12:** já conferido em Release no build 38 ("Total pago" correto, seção de 08/12).

### Conferido no banco e em teste automático
- **F29:** os 48 avisos "staff_task" e os 8 "staff_session_idle" dos últimos 2 dias levam o nome da unidade e foram enviados. O Jest "push de outra unidade troca o restaurante" passa (27/27).
- **F27:** o erro 403 do Asaas vira `provider_forbidden`, sem nova tentativa (Deno, 14/14). Na tela não dá para reproduzir, porque o sandbox não devolve 403.

### Corrigido hoje
- **R20 (fidelidade):** o cartão do Perfil calculava o nível no app, com régua fixa de pontos (Gold a 500, Platinum a 2.000), somando todos os restaurantes. O nível real é por restaurante e por gasto, configurado pela casa. Com dois restaurantes, o cartão podia dizer "Gold" sem a pessoa ser Gold em nenhum. Agora mostra o melhor nível vindo do servidor (`3047753c`, Jest). [Antes](reteste-0912/R20-perfil-antes-da-correcao.png): a QA Ana é Silver no banco, igual ao cartão, mas "29 pontos para Gold" era inventado.
- **Privacidade e Termos:** o app abria `noowebr.com/privacidade` e `/termos`, que dão 404 no site. Na tela de Privacidade, os links dependiam de variável de ambiente que o build não tem e ficavam desligados. Agora os dois apps (Perfil, Privacidade, cadastro e reaceite) usam as páginas publicadas, `noowebr.com/privacy` e `/terms`, a partir de um só lugar (`shared/config/legal.ts`, `b09b35f3`). Jest cobre o clique, e o `tsc` dos dois apps passa.

### Sem reteste em Release (ficam com Dev 07/12 + teste automático)
F13, F15, F33, F34 e F35 (divisão de mesa com 3 e 4 pessoas). As regras estão no servidor (pgTAP 157 e 168), que é o mesmo para Dev e Release. F23/MX-10 tem pgTAP 160.

**Entram no próximo build:** R20 e os links de Privacidade e Termos.

### Fatura sem CNPJ vence no prazo (MX-10, R5) — corrigido
Antes, sem CNPJ a cobrança nunca era criada no Asaas, e cada nova tentativa (16 até 09/12) empurrava o vencimento para "agora + 3 dias". Um restaurante sem CNPJ nunca ficava inadimplente.
- **Decisão do Bruno (09/12):** vence no prazo original.
- **O que mudou:** o vencimento só é adiado quando há como cobrar (CNPJ ou cliente no Asaas). Sem isso, a fatura entra em atraso na data e segue os prazos normais de aviso, ocultação e suspensão. Quando o dono cadastra o CNPJ, a cobrança sai com prazo novo.
- **Onde:** migration `20261209120000`, aplicada no banco Noowe; pgTAP 70, que falhava antes da mudança.
- **R5 (QA · Casual Turnos):** a fatura de R$ 349,00 mantém o vencimento de **12/12**, que já tinha sido empurrado antes da correção. Voltar à data original deixaria o restaurante em atraso na hora, no meio dos testes.

### Cartão de recusa
O Asaas documenta dois cartões de recusa no sandbox: Mastercard `5184 0197 4037 3151` e Visa `4916 5613 5824 0741`. A recusa acontece quando o cartão é cadastrado (tokenizado), não depois. O 3151 já salvo foi aprovado, porque foi tokenizado antes. Para ver a mensagem de recusa no app, cadastre o Visa em Carteira → Adicionar cartão com o CPF do titular, que eu não digito. O texto de cada motivo de recusa tem teste Deno.

## Builds 28 (restaurante) e 38 (cliente) — 08/12, tarde

O que entra nestes builds e o que mudou no servidor desde os builds 27/37:

### Corrigido
- **F02 (estorno parcial):** a espera conta de quando começou (`waiting_since`), não da criação do estorno, e respeita a data de crédito do cartão. Um estorno que falhou pode ser reenviado pela gerência, com registro em `audit_log` (`93eb8b92`). Os três estornos parciais pendentes (R$ 4,50, R$ 35,65 e R$ 18,00) agora **ficam adiados** em vez de falhar: `pending`, próxima tentativa 09/12 às 06:00 (Brasília). O Asaas ainda responde "só no próximo dia"; o chamado ao suporte segue aberto.
- **F21 (dinheiro só em centavos):** todas as funções do banco leem e gravam centavos (`3fb8ec69`), e as colunas em reais das 20 tabelas foram removidas (migration `20261208160000`). As respostas das funções mantêm os campos em reais para os apps, calculados a partir dos centavos. O pgTAP completo passou antes e depois da remoção.
- **F22:** as 7 funções que comparavam com `quick_service` leem a política do restaurante (`1d72bb6c`).
- **F27:** o CEP da conta de recebimento preenche endereço e bairro (`d85a97d3`).
- **F38:** o caso "fora da grade" ganhou teste pgTAP (`f8b3e904`).
- **Comanda:** sem pessoa na mesa, o cabeçalho não diz "0 pessoas" (`73860273`).
- **Quick com Pix pendente:** o detalhe mostra o valor do Pix com a gorjeta (`52c1d109`).
- **Busca:** termo com acento acha o restaurante no Release (`805d286f`). [Print](reteste-0812/B38-busca-com-acento.png).
- **Conta:** item novo derruba a parcela aberta com o valor antigo (`85c7e0fc`).

### Conferido em Release (build 38 no simulador)
- Busca com acento. [Print](reteste-0812/B38-busca-com-acento.png).
- Pedido Quick no cartão: total pago correto. [Print](reteste-0812/B38-quick-cartao-total-pago.png).
- Restaurante 28: abre como dono, painel e mapa de mesas carregam depois da remoção das colunas em reais.

### Seção 6 — cartão de recusa
O cartão salvo Mastercard final 3151 (o número de recusa documentado pelo Asaas) foi **aprovado** pelo sandbox: pedido `8c010fc1`, R$ 97,90, código 58HTRZ. O sandbox não recusou, então a mensagem de "falha do provedor" não pôde ser vista. O cartão de recusa novo (Visa) pede CPF do titular, que não digito; fica para o Bruno.

### Pendente
- **F02:** resultado da tentativa de 09/12 e resposta do suporte do Asaas.
- **MX-10:** em 10/12, ver o que acontece com a fatura do R5, que está sem CNPJ.
- **F26:** só em iPhone real (modo avião).
- **Privacidade e Termos:** faltam `EXPO_PUBLIC_PRIVACY_POLICY_URL` e `EXPO_PUBLIC_TERMS_URL`.
- Itens da rodada 3 (R20–R26, R03c, G-04, R08) não foram refeitos na tela.

## Reteste em Release (08/12)

O TestFlight não roda no simulador. Por isso os dois apps foram compilados em **Release** no simulador (iPhone 17 Pro), a partir do mesmo código dos builds 36 (cliente) e 26 (restaurante). Cada item foi refeito na tela, como no PDF, e conferido no banco Noowe. Prints em `reteste-0812/`.

Cada item tem um de três níveis de evidência:
- **Release 08/12:** refeito agora, no build igual ao do TestFlight.
- **Dev 07/12:** refeito ao vivo em 07/12, no build de desenvolvimento.
- **Só automático:** coberto por teste, sem reteste na tela.

### Passou em Release

**Restaurante:**
- **F03:** o garçom não vê os pagamentos de mesas alheias, e o gerente vê todos. [Garçom](reteste-0812/F03-garcom-sem-pagamentos-alheios.png), [gerente](reteste-0812/F03-gerente-ve-todos.png).
- **F06 (QA · Fine):** o garçom vê "Aguardando expedição", sem botão. [Print](reteste-0812/F06-aguardando-expedicao.png), [servidor](reteste-0812/F06-servidor-segura-expedicao.png).
- **F07:** o garçom tem "Lançar pedido". [Print](reteste-0812/F07-garcom-lanca-pedido.png).
- **F14:** os Termos não bloqueiam o turno e aparecem no login seguinte. [Print](reteste-0812/F14-termos-no-login.png).
- **F16:** não há pendências antigas. [Print](reteste-0812/F16-sem-pendencias-velhas.png).
- **F17:** o motivo fica limpo depois de cancelar. [Print](reteste-0812/F17-motivo-limpo.png).
- **F18:** o item indisponível aparece para o gestor. [Print](reteste-0812/F18-indisponivel-visivel.png).
- **F24:** "Devolver à estação" funciona na Expedição. [Print](reteste-0812/F24-devolver-a-estacao.png).
- **F30:** aparece "Convite enviado…", sem reenvio. O convite de teste foi revogado. [Print](reteste-0812/F30-convite-enviado.png).
- **F37 (relatórios):** aparecem a média e a nota por atendente. Conferido com uma avaliação temporária, apagada depois. [Print](reteste-0812/F37-nota-por-atendente.png).

**Cliente:**
- **F04 (Mesa 2, QA · Três Serviços):**
  - Pix de R$ 36,80 (R$ 32,00 + 15% de gorjeta).
  - Fechei o app à força. Em Fechar conta apareceu "Pix aguardando pagamento · R$ 32,00 do consumo", com "Continuar pagamento".
  - "Retomar pagamento com Pix" mostrou o mesmo QR e os mesmos R$ 36,80, com o relógio seguindo.
  - No banco ficou uma única parcela `pending_payment` (gorjeta 480) e uma única cobrança em `gateway_transactions` (3680, pendente), sem `REPLACED`.
  - Prints: [gerado](reteste-0812/F04-pix-gerado-15.png), [Fechar conta](reteste-0812/F04-fechar-conta-pix-pendente.png), [retomado](reteste-0812/F04-mesmo-pix-retomado.png).
- **F05/F36 (Retirada):**
  - Pix de R$ 35,20 (R$ 32,00 + 10% de gorjeta), com uma única cobrança no banco.
  - Ao reabrir o app, a Home mostrou "Pedido aguardando pagamento · Retomar", sem barra de carrinho.
  - "Retomar" abriu o pedido com "Retomar pagamento com Pix".
  - Prints: [Pix](reteste-0812/F05-pix-quick-gerado.png), [faixa](reteste-0812/F36-faixa-retomar.png), [retomar](reteste-0812/F36-retomar-pix-quick.png).
- **F08:** "Alergias ou restrições" no Perfil. [Print](reteste-0812/F08-alergia-no-perfil.png).
- **F09:** o recibo mostra "Estornado −R$ 35,20". [Print](reteste-0812/F09-recibo-estornado.png).
- **F20:** aparecem "Retire no balcão — pedido express" e "Valor do Pix: R$ 35,20".
- **F32:** o pedido sem pagamento não tem "Ver comprovante". [Print](reteste-0812/F32-sem-comprovante.png).
- **F37:** "★ Avaliar pedido" aparece no pedido pago. [Print](reteste-0812/F37-avaliar-pedido.png).
- **F38 (no banco, como cliente):** as três recusas dizem o motivo. O caso do PDF, horário fora da grade, foi conferido na QA · Casual e Quick (23:00): "Este horário não está disponível para reserva."; esse caso não tem teste pgTAP. A mensagem na tela do app não foi conferida.
- **CPF:** aparece mascarado ("•••.973.318-••") em Métodos de pagamento e na tela de pagamento. [Print](reteste-0812/F19-cpf-em-metodos.png).

### Falhou em Release e foi corrigido (esperam o próximo build)

- **F19:** a tela de Privacidade que o Perfil abre não mostrava o CPF salvo, porque o cartão estava numa tela fora da navegação. Corrigido em `a91ebdb4`. [Print do defeito](reteste-0812/F19-privacidade-sem-cpf.png).
- **F32:** o pedido de uma comanda já encerrada continuava em "Em andamento". Corrigido em `0c361990`. [Print do defeito](reteste-0812/F32-em-andamento-antes.png).
  - Ressalva: isto foi conferido só para o titular da conta. Um participante sem acesso à sessão pelo RLS recebe a sessão vazia e mantém o comportamento antigo.
- **F03 (achado novo):** o pedido lançado pela equipe gravava `orders.waiter_id` vazio. Corrigido em `c7a92594` com a migration `20261208100000`, aplicada no banco Noowe em 08/12 (pgTAP 124, 131, 141 e 175 passam). Os pedidos antigos lançados pela equipe também foram acertados (8 de 8 com garçom).
- **F11 e F31:** consertos de tela (`d9837c5c`, `cc23419d`) que não estão no build 26.

Builds necessários: restaurante 27 (F03, F11, F31) e cliente 37 (F19, F32).

### Não refeito em Release (não herda aprovação)

- **Dev 07/12 e teste automático:** F13, F15, F33, F34, F35.
- **Dev 07/12, por push real:** F29. O push simulado não foi confiável no Release.
- **Dev 07/12:** F27. A conta está `active`; o caminho do 403 não foi refeito.
- **F09:** o rótulo "Estorno em andamento" não foi visto, porque não havia estorno pendente visível.

### F02 continua P0

Os dois estornos do pedido `dbf4a894` rodaram hoje cedo e foram para `failed`:
- **R$ 35,65 (09:00):** "é necessário ter saldo disponível em conta". A conta NOOWE do sandbox continua sem saldo.
- **R$ 4,50 (09:08):** de novo "só pode ser estornada parcialmente no próximo dia". A liquidação foi em 07/12, às 16:40. O Asaas não aceitou nem na manhã seguinte.
  - O limite de adiamento conta da criação do estorno (02/12), por isso falhou na hora, sem nova espera.
  - É preciso confirmar com o Asaas quando o "próximo dia" vale para cartão liquidado no sandbox.

### Achados novos (não corrigidos)

- **Links de Privacidade e Termos desligados no Release:** faltam `EXPO_PUBLIC_PRIVACY_POLICY_URL` e `EXPO_PUBLIC_TERMS_URL` no ambiente do build. É um risco na revisão da Apple.
- O cabeçalho da comanda aberta pela equipe mostra "0 pessoas" e quebra a linha.
- O pedido Quick `0529eecb` está em "preparing" desde 02/12.
- No detalhe do pedido Quick com Pix pendente, "Total" mostra R$ 32,00, não o valor do Pix com a gorjeta.

### Dados de teste deixados abertos

- A sessão `3635aedb` (QA Ana, Mesa 2, QA · Três Serviços) tem um Pix pendente, que expira sozinho.
- O pedido Quick `614476c3` (QA Bruno) está pendente.

## Evidência do reteste ao vivo (07/12)

- **F04:** Mesa 1, Pix de R$ 20,70 (R$ 18,00 + 15% de gorjeta). Saí e retomei: mesmo QR, mesma cobrança `36dd4963-1c68-444d-984a-c522c44412a6` (uma única linha em `gateway_transactions`), gorjeta 270 mantida. Achado e corrigido: o resumo mostrava "Você paga R$ 0,00" com o Pix aguardando.
  Prints: [gerado](reteste-0112/F04-pix-gerado.png) e [retomado](reteste-0112/F04-pix-retomado.png).
- **F19:** CPF salvo aparece mascarado na tela de pagamento. Na tela de Privacidade ele não aparecia; isso foi achado em Release (08/12) e corrigido.
- **F20:** a tela do Pix agora mostra o valor cobrado.
- **F34/F35:** Mesa 1, titular no simulador; os outros clientes entram e saem pelas funções que o app chama. Três falhas apareceram na tela, foram corrigidas e retestadas:
  1. A Comanda não atualizava o contador (não assinava o tempo real). Corrigido no app.
  2. Quem saía sem dever nada não sumia da tela dos outros (o Realtime não entrega exclusão). Corrigido no banco (`20261207100000`). A assinatura em tempo real do app é de 06/12, então o cliente só vê os três consertos no build novo.
  3. O aviso de divisão desfeita nunca aparecia: a lista não traz a parcela substituída. Corrigido no app. O texto passou a ser "A mesa mudou · refaça a divisão", porque o servidor não cria parcela nova (o print é do texto anterior).

  Depois das correções: contador 1 → 2 → 1 sem tocar na tela; divisão igual de R$ 18,00 em 9,00 + 9,00; quem saiu sem pagar deixou a parte e o titular voltou a ver R$ 18,00. A atualização leva alguns segundos.
  Prints: [contador após a saída](reteste-0112/F34-comanda-apos-saida.png) e [aviso](reteste-0112/F35-a-mesa-mudou.png).
- **Segunda rodada (07/12, tarde), Mesa 1, cartão no Asaas sandbox:** rodadas por consumo, igual com Bruno (saiu sem pagar), igual com Carla (saiu sem pagar) e de novo por consumo, R$ 18,00. Pagamento no crédito aprovado e confirmado pelo webhook; recibo com Subtotal R$ 18,00, Gorjeta R$ 1,80, Total R$ 19,80, sem "Sem pagamento registrado" (F32/F21). Quatro falhas apareceram e foram corrigidas, cada uma com teste que falha sem o conserto:
  1. F35: o valor de quem saiu continuava somado depois que a divisão mudou de novo (`20261207180000`, pgTAP 168).
  2. F35: aviso no singular com duas pessoas ("saiu sem pagar"); agora "saíram sem pagar. As partes ficaram com você" (Jest checkoutScreens).
  3. F04: com o cartão em andamento, a tela mostrava o painel de retomar Pix por um instante (Jest billShares).
  4. F37: quando o pagamento fecha a mesa, o botão "★ Avaliar experiência" sumia, porque a visita é limpa junto. A tela agora guarda o restaurante que já viu (Jest billShares). Na tela só dá para conferir num fluxo novo, no build com o conserto.
- **Terceira rodada (07/12, fim da tarde), Mesa 3 com 4 pessoas (Ana titular, Bruno, Carla, Davi), cartão no Asaas sandbox:**
  - Comanda com "4 pessoas" (F34).
  - Divisão igual em 4 × R$ 8,00, sem piscar "Você não tem parcela" (F33).
  - Bruno e Carla saíram sem pagar e a tela avisou "A mesa mudou e a divisão foi refeita". O aviso listou "QA Bruno (R$ 8,00), QA Carla (R$ 8,00) saíram sem pagar".
  - Davi saiu depois. Ana pagou R$ 32,00 + R$ 3,20 de gorjeta no cartão; "Gerando cobrança…" apareceu sem o painel de Pix (F04).
  - O webhook confirmou e a mesa fechou. "★ Avaliar experiência" apareceu depois do fechamento (F37); avaliação de 5 estrelas gravada e a tela voltou ao Início.

  Duas falhas apareceram e foram corrigidas:
  1. F34: o status do pedido mostrava "1 pessoa" (o grupo de quem pediu), não quem está na mesa. Agora conta como a Comanda (Jest orderDetail).
  2. F35: com duas saídas seguidas, o resumo só mostrava a parte de quem saiu por último. A parte de quem saiu agora vale até alguém fazer uma divisão nova (`20261207190000`, pgTAP 168).

  Prints: [duas saídas](reteste-0112/F35-duas-saidas.png) e [avaliar depois de fechar](reteste-0112/F37-avaliar-apos-fechar.png).
- **Achado fora do PDF, corrigido (`20261207110000`, só banco):** quem saiu e ficou registrado na comanda ocupava cadeira, e ao voltar entrava sem conferir a lotação, mesmo com a mesa cheia. Agora não ocupa, e a volta passa pela lotação (QR e link de convite). Conferido na Mesa 1: cliente novo entrou na cadeira livre; quem voltou com a mesa cheia virou pedido à recepção. pgTAP 167.

- **Quarta rodada (07/12, noite), simulador + Asaas sandbox, com garçom e chef de teste:**
  - F06: com a expedição ligada, o garçom não recebe "Retirar" no passe nem a faixa de retirada (consertado no app, 7a22c457).
  - F24: chef e gerente chegam à Expedição pelo painel quando a expedição está ligada (consertado no app, 3e2c16a8).
  - F03: garçom não estorna nem reabre pagamento de mesa que não é dele.
  - F05/F36: a cobrança do Quick nasce e o carrinho esvazia na hora, também depois de fechar o app. A Home mostra "Pedido aguardando pagamento · Retomar", que leva ao pedido (consertado no app, e33f870b: a faixa estava na Home antiga, que o app não usa).
  - F04 no Quick: retomar devolve o mesmo Pix de R$ 19,80, com uma única cobrança.
  - Webhook Pix de ponta a ponta: a confirmação de sandbox fez o `PAYMENT_RECEIVED` chegar, `outcome` ficou `confirmed`, o pedido foi para preparo e a faixa sumiu em até 30 s. Os webhooks de cartão também chegam normalmente; não há `SYNC_` desde 06/12.
  - F12: o detalhe do pedido pago mostra "Total pago R$ 19,80".
  - F09: o comprovante traz o estado do estorno, lido do servidor.
  - F08: "Alergias ou restrições" no Editar Perfil grava em `profiles.dietary_restrictions`.
  - F38: no banco, como cliente, as três recusas dizem o motivo:
    - "Este restaurante reserva para até 20 pessoas.";
    - "Reserve com mais antecedência: o mínimo é de 30 minutos.";
    - "Só dá para reservar com até 60 dias de antecedência.".
  - F31: no banco, como dono no plano Essencial, ligar Fila ou Reservas dá P0014 e desligar funciona.
  - F13 e F29: as funções no ar têm o aviso `table_session_closed` e o `restaurant_name` no evento.

  Fica para o Pedro:
  - Na lista de Pedidos, o cartão de um pedido Quick pago mostra o subtotal (R$ 18,00), não o valor pago com gorjeta; o detalhe mostra o certo.
  - O pedido `dbf4a894` (R$ 40,15) segue com os dois estornos pendentes. É o caso travado do F02 (ver a quinta rodada).

- **Quinta rodada (07/12, noite), simulador + banco Noowe:** os itens que só tinham teste automático foram refeitos na tela. Dois deles estavam com defeito.
  - F15: Mesa 1 (2 lugares) com Bruno e Carla; Ana entrou pelo código do convite e viu "Aguardando liberação · A mesa está cheia. A recepção recebeu seu pedido e vai liberar sua entrada". O pedido à recepção ficou pendente em `capacity_requests` (invariante 7). [Print](reteste-0112/F15-mesa-cheia.png).
  - F13 com grupo: a recepção aprovou a entrada da Ana, o dono lançou o pedido e registrou o pagamento em dinheiro, e a mesa fechou.
    - **Defeito achado:** com o app aberto, o aviso era o texto fixo "O restaurante encerrou a sua comanda", não o do servidor. Corrigido (711703da). Agora mostra "Conta paga · A conta da Mesa 1 foi paga por completo". [Print](reteste-0112/F13-conta-paga.png).
  - F14: com o garçom logado, o aceite dos Termos foi revogado no banco. O turno seguiu sem bloqueio; ao reabrir o app apareceu "Termos atualizados". O aceite foi restaurado depois. [Print](reteste-0112/F14-termos-no-proximo-login.png).
  - F30: o dono vinculou uma conta existente e viu "Convite enviado para … Ela entra na equipe quando aceitar", com o botão desligado. [Print](reteste-0112/F30-convite-enviado.png). O convite de teste foi revogado em seguida.
    - Ajuste (4d01b706): o aviso "ao confirmar, enviamos o convite" some depois do envio.
    - Ajuste (4d01b706, f98516fa): o iOS trocava "qa." por "aqui." no e-mail. O autocorretor foi desligado nos campos de e-mail da equipe e das reservas.
  - F29 com push real (`simctl push`): dono de duas unidades, no app em "Casual e Quick", tocou no push de tarefa da "Três Serviços".
    - **Defeito achado:** a unidade trocava, mas a tela Garçom não abria ("NAVIGATE not handled"). O abridor do push ficava fora da pilha de telas e navegava antes de ela remontar.
    - Corrigido (73bfb190): agora o push troca de unidade e abre Garçom. [Print](reteste-0112/F29-push-troca-unidade-abre-garcom.png).
  - F02: a resposta do Asaas para os 2 estornos do pedido `dbf4a894` foi:
    - R$ 4,50: "só pode ser estornada parcialmente no próximo dia", porque a liquidação foi hoje;
    - R$ 35,65: "é necessário ter saldo disponível em conta". O saldo da conta NOOWE no sandbox é R$ 5,06.

    Os dois voltaram para a fila, com `audit_log`, para 08/12 às 09:00.
    - O R$ 4,50 deve sair sozinho.
    - O R$ 35,65 precisa de saldo na conta raiz da NOOWE no sandbox antes disso. Sem saldo, falha na hora: o prazo de espera conta da criação do estorno (02/12), e só um reenvio manual sofre com isso.
  - Mesa 2, fechada com pedido entregue e não pago: é o encerramento manual previsto no ADR-021 (item 7), com motivo e `audit_log`. Fica como registro de teste.

## Verificação automática (07/12)

- Os testes pgTAP rodam no próprio banco Noowe (transação desfeita no fim): as regras de servidor do F03 (156) e do F34/F35 (157) estão provadas lá. Na tela, F34/F35 foram conferidos com 2 pessoas; 3 e 4 pessoas só no pgTAP 157.

- pgTAP completo depois das três migrations: só falha o `36_bill_shares_flow` (antiga, conhecida). Alguns arquivos precisaram de nova rodada por erro de rede da API do Supabase.
- Rodada final (07/12, noite): Jest cliente 591 testes em 68 suítes e restaurante 457 em 60, todos passando; `tsc` dos dois apps sem erro.
- Depois da quinta rodada: pgTAP completo no banco Noowe com 174 arquivos e 1558 testes, nenhuma falha (o `36_bill_shares_flow` também passa). Jest cliente 593 testes em 68 suítes e restaurante 457 em 60, todos passando; `tsc` dos dois apps sem erro.
- Jest: cliente 572 testes (um da fila virtual falhou na rodada completa e passou sozinho) e restaurante 441. Antes disso foram corrigidas 2 falhas (faixa do F36 comparava o modelo de serviço; CNPJ saía do app com máscara).
- `tsc` dos dois apps sem erros.
- Testes instáveis: com o disco do Mac cheio, um teste diferente falhou por vez; com espaço livre, `billShares` passou 3 vezes seguidas.

| Item | Correção | Teste | Situação |
|---|---|---|---|
| F02 | Recusa do Asaas guardada em `provider_error`; adiamento com limite (`refund_deferral_max_days`=3) e conferência no provedor após adiamento | pgTAP 154, Deno payments-refund | **Estorno ainda não conclui.** Os 2 parciais falharam com a resposta do Asaas: HTTP 400 `invalid_action` "só pode ser estornada parcialmente no próximo dia", mesmo 5 dias após a confirmação. Abrir chamado no Asaas. **Causa (07/12):** no painel do sandbox a cobrança `pay_0_wjd45p0ymhya5p` continua "Confirmada", nunca "Recebida", e o split de R$ 38,46 segue "A pagar". O sandbox não liquida cartão sozinho, e o Asaas só aceita estorno parcial de cartão liquidado. O painel tem a ação de sandbox "Receber pagamento" para forçar a liquidação e testar de ponta a ponta. **Teste de ponta a ponta (07/12, 16:40):** com "Receber pagamento" a cobrança virou "Recebida" e os 2 estornos voltaram para a fila (com `audit_log`). R$ 4,50: de novo "próximo dia", agora contado da liquidação, que foi hoje. R$ 35,65: recusa nova, `invalid_object` "é necessário ter saldo disponível em conta", porque a conta da NOOWE ficou só com a parte dela e o restante (R$ 38,46) foi para o restaurante pelo split. O código hoje espera saldo só no Pix (`NO_BALANCE`), e a frase do Asaas ("seu saldo não é suficiente") nem bate com o padrão. **Conserto (35c42966, publicado):** cartão sem saldo agora espera o saldo como o Pix (pgTAP 109), sem tarefa de Pix para o restaurante. Os 2 estornos voltam à fila em 08/12 09:00; o de R$ 35,65 precisa de saldo na conta NOOWE do sandbox (quinta rodada) |
| F03 | Garçom só vê, estorna e reabre mesa que atende | pgTAP 156, 61 | Feito. Efeito a decidir: em mesa só de QR (sem garçom designado nem pedido lançado por garçom), nenhum garçom vê, estorna ou reabre; só gerente e dono |
| F04 | Retomar Pix reaproveita cobrança e gorjeta | Jest billShares e checkoutScreens, pgTAP 155 | Feito e conferido ao vivo |
| F05/F36 | Faixa "Retomar" na Home; a chave do pedido Quick é salva com o carrinho e muda quando o carrinho muda: reabrir o app reenvia a mesma chave e o servidor devolve o mesmo pedido | Jest pendingQuickBanner, cartExperience, quickCheckoutPayment | Feito, pede reteste no build novo |
| F06 | Capacidade `expedition`; garçom vê "Aguardando expedição" | pgTAP 158, Jest | Feito |
| F07 | Botão "Lançar pedido" do garçom | Jest waiterLaunchOrder | Feito |
| F08 | Campo "Alergias ou restrições" no Editar Perfil e no "Quantas pessoas?" do check-in (vem do perfil e, se mudar, volta a ele antes do primeiro pedido); o pedido guarda o retrato da alergia | pgTAP 161; Jest usernameProfile, partySizePromptHost | Feito. Quem entra por convite não passa pelo "Quantas pessoas?": usa o campo do Perfil |
| F09 | Estorno em andamento no comprovante; estornado por inteiro ou pedido cancelado, sem NFC-e autorizada, mostra "Estornado · sem nota fiscal" em vez de "Nota fiscal pendente" | Jest digitalReceipt; pgTAP 169 | Feito, pede reteste no build novo |
| F11 | Nomes na auditoria e carregamento | Jest | Feito |
| F12 | Cotação tenta de novo sozinha e, se ainda falhar, o total mostra "Tentar de novo" (antes "—"); resumo do Quick diz "Seu pedido"; o detalhe do pedido pago mostra "Total pago" com a gorjeta, lido do comprovante do servidor | Jest quickCheckoutPayment, orderDetail | Feito. A causa da primeira cotação falhar não foi reproduzida: conferir no reteste do build novo |
| F13 | Aviso de conta paga ao grupo; com o app aberto mostra o texto do servidor (711703da) | pgTAP 162, 131; Jest visitTableMoved | Feito e conferido ao vivo com grupo |
| F14 | Termos não bloqueiam equipe no turno | Jest consentGateByRole | Feito e conferido ao vivo |
| F15 | Mesa cheia para quem chega sozinho | Jest qrScanOutcome | Feito e conferido ao vivo |
| F16 | Aprovação órfã expira (as 14 antigas do banco estão `expired`); o card de cancelamento traz a mesa e os itens ("Mesa 2 · 2x Risoto, 1x Suco") | pgTAP 165; Jest cancellationItemName | Feito, pede reteste no build novo |
| F17, F18, F26 | Motivo limpo, cardápio do gestor já mostra os indisponíveis, botão offline diz "sua comanda está salva" | Jest planScreen, menuShowAll, comandaOffline | Feito |
| F19 | CPF mascarado e em Privacidade | Jest | Mascarado: conferido em Release. Privacidade: falhou em Release (cartão em tela morta), corrigido em a91ebdb4, pede o build 37 |
| F20 | Rótulos e valor no QR do Pix da mesa | Jest billShares (valor), quickLabels (rótulos) | Feito |
| F23 | Atalho `restaurant_dev_end_subscription` (flag desligada) | pgTAP 160 | Feito |
| F24 | Botão "Devolver à estação" em cada item pronto da Expedição (chef, gerente e dono; confirma antes); o item volta a "em preparo" sem reiniciar o pedido, com `audit_log` | pgTAP 163; Jest expedition | Feito, pede reteste no build novo |
| F25 | Teste de comportamento | Jest | Feito |
| F27 | `provider_forbidden`, máscara de CNPJ; log com o código do Asaas | Deno, Jest | Feito no app. Nova tentativa em 07/12: o Asaas recusou `/accounts` com 403 sem corpo, mas a mesma chave cobra cartão normalmente. Isso descarta lista de IPs. Causa: a conta sandbox estava sem "Habilitar BaaS para subcontas" (Minha conta → Configurações → Sandbox). Ligado em 07/12, a subconta do QA · Casual Turnos foi criada e está `active`. Resolvido |
| F28 | Teste APP-02 destravado | Jest | Feito |
| F29 | Push abre o salão e troca de unidade; aviso de tarefa ("Item atrasado") diz a unidade no texto e leva `restaurant_name` | Jest; pgTAP 170 | Feito. O push real achou a tela que não abria após a troca de unidade; corrigido (73bfb190) e conferido ao vivo |
| F30, F32 | Convite enviado e não reenviável (33c93019); pedido sem pagamento mostra "Sem pagamento registrado" em vez de erro (e1d4f260) | Jest staffLinkExisting, digitalReceipt, orderDetail | Feito; F30 conferido ao vivo |
| F31 | Fila e Reservas respeitam o plano | pgTAP 159 | Feito |
| F33, F34, F35 | Divisão refeita ao sair; tela espera a parcela; contador e aviso em tempo real. F35: quem sai sem pagar deixa a parte numa parcela nova do titular, na mesma transação (taxa, retirada da taxa e cupom recalculados no servidor; `audit_log` `bill.part_moved_to_host`); quem ficou mantém a sua; titular com Pix pendente não tem a parcela trocada e a parte fica no saldo. Tela de pagamento mostra "A mesa mudou e a divisão foi refeita" e "Inclui a parte de Carla · R$ X"; Fechar conta mostra o valor | pgTAP 157, 168; Jest tableComanda e billShares | F34 conferido ao vivo com 2 pessoas. F35 pede reteste no build novo; F33 sem reteste na tela |
| F37 | Média e total das avaliações; convite "★ Avaliar experiência" ao pagar a parcela e "★ Avaliar pedido" no detalhe do pedido pago; a avaliação vai para o garçom do pedido (que herda o garçom da mesa) e aparece na nota por garçom | pgTAP 166, 171; Jest billShares, orderDetail | Feito. No reteste a Mesa 4 não tinha garçom designado, então não havia a quem atribuir: decisão do Pedro |
| F38 | Reserva diz o motivo | pgTAP 164 | Feito |
| F21 | App pronto para a remoção das colunas em reais: as telas vivas leem centavos ou as chaves do JSON das RPCs, e o recibo passou a ler `total_cents`/`tip_cents`. As telas com leitura direta em reais (`payment/*`, `pub-bar/*`, `orders/OrdersScreen`, `crm/*`) não estão na navegação. | Jest digitalReceipt | Parcial. **Falta o passo 1, no servidor:** trocar os cerca de 30 leitores da TRIAGEM §2.1 para `_cents`. Hoje não muda nenhum valor, porque o gatilho `money_cents_sync` mantém os dois lados iguais, então fica para a mesma janela do `drop column`. |
| F22 | Reserva e fila decidem por `reservation_enabled`/`queue_enabled`. Antes liam só o modelo principal, e um restaurante com Quick principal e Casual ativo recusava reserva. Saíram as guardas redundantes de Quick em `table_check_in` e `guard_room_entry_model`. A lista de exceções trava qualquer literal novo de modelo. | pgTAP 172, 173, 06 | Parcial. Das 50 funções, 47 ficam na lista com motivo: fonte de capability, busca de política ou guarda sobre o modelo do próprio pedido. **Faltam 7 ramificações (d)** que pedem colunas novas de política (`combo_builder_enabled`, `pickup_code_enabled`, `quality_check_enabled`) e mexem na criação de pedido. Ficam para depois da release. |

Decisões tomadas em 07/12 (o Bruno delegou; cada regra continua numa função única, para trocar com uma linha):
- **R08-b:** pedido Quick não retirado, com a política "nenhum", fica sem estorno. A comida foi feita; o restaurante que quiser outra coisa escolhe outra política.
- **F10:** no Fine Dining, sem reserva e com mesa livre, a fila deixa entrar e chama na hora. Pedir lugar à recepção só faz sentido com a mesa cheia, e esse caminho já existe.
- **F37:** mesa sem garçom designado fica sem garçom na avaliação; a nota conta para o restaurante. O sistema não sabe com certeza quem atendeu, e atribuir errado distorce a nota por garçom.
- **F13:** "1x Consumo da mesa" na parte de valor fixo, como decidido em 29/11. Na parte por pessoa os itens aparecem.
- **G-11:** fica como está (cartão na conta da NOOWE, ADR-035; gorjeta pré-marcada no Quick). A parte fiscal continua sendo pergunta para o contador, não decisão de produto.
