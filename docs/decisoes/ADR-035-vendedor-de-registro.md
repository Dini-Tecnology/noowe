# ADR-035 — O restaurante é o vendedor; a NOOWE intermedeia

**Status:** ACEITO (2026-11-29). A escolha foi delegada pelo responsável do projeto à recomendação técnica.
**Pendente:** a confirmação do contador sobre o tratamento tributário do valor que transita pela conta da NOOWE
(ver "O que falta confirmar").

## Contexto
Desde o PAG-02b (28/11), o cartão salvo é cobrado na conta Asaas da NOOWE, e a parte do restaurante vai por split
para a subconta dele. O Pix continua sendo cobrado direto na subconta do restaurante. A pergunta aberta em
`DECISOES-QA-2026-11-29.md` era: com o dinheiro do cartão passando pela NOOWE, quem é o vendedor de registro?

## Decisão
1. **O restaurante é o vendedor**, em qualquer forma de pagamento. Ele vende a comida, define o preço no cardápio e
   emite a NFC-e sobre o consumo, como já faz hoje.
2. **A NOOWE é intermediária de pagamento.** No cartão, ela recebe o valor e repassa ao restaurante por split, na
   mesma hora da confirmação. A receita dela é só a própria tarifa (NOOWE Pay), a taxa de conveniência e a
   assinatura, e a NFS-e da NOOWE cobre só esses valores (`private.noowe_nfse_types`).
3. **A cobrança diz de quem é a compra.** A descrição no Asaas passa a ser "Pedido · *restaurante* · via NOOWE" ou
   "Conta da mesa · *restaurante* · via NOOWE" (`public.service_payment_charge_label`, migração
   `20261129350000`). É o que o cliente vê no comprovante do Asaas.

## Consequências
- **Contestação e chargeback de cartão** chegam à conta da NOOWE, porque a cobrança é dela. O estorno segue a
  decisão 13 de `DECISOES-QA-2026-11-29.md`: o restaurante devolve pelo split o que receberia, e o que passar disso vira ajuste na fatura
  (`card_refund_over_split`).
- **Na fatura do cartão do cliente** aparece o nome da conta NOOWE no Asaas, não o do restaurante. A descrição da
  cobrança ajuda o cliente a reconhecer a compra.
- **Nada muda na NFC-e** do restaurante, nem no Pix.

## O que falta confirmar
O tratamento tributário do valor bruto que passa pela conta da NOOWE é pergunta para o contador, não decisão de
produto. O que precisa ficar documentado é que esse valor é repasse de terceiro (intermediação), e não receita da
NOOWE. Se o contador pedir outro arranjo, por exemplo emitir um documento de intermediação por repasse, a mudança
fica no fluxo fiscal da NOOWE, não no restaurante.

## Alternativas descartadas
- **A NOOWE como vendedora (marketplace que revende):** obrigaria a NOOWE a emitir nota de venda de comida e a
  responder pelo produto. Não é o negócio.
- **Voltar o cartão para a subconta do restaurante:** desfaz o PAG-02b (cartão salvo valendo em qualquer
  restaurante), que foi pedido do Pedro.
