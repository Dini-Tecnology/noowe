# ADR-034 — Apple Pay e Google Pay ficam para depois da release

**Status:** ACEITO (2026-11-29). A escolha foi delegada pelo responsável do projeto à recomendação técnica (requisito do Pedro de 25/11; QA PAG-03, P0 no reteste de 27/11).
**Data:** 29/11/2026.

## Contexto
O Pedro pediu Apple Pay no iOS e Google Pay no Android como primeira opção de pagamento: um toque e biometria,
no padrão iFood Pago. O provedor de cobrança da NOOWE é o Asaas. A API do Asaas não recebe token de carteira
digital (Apple Pay `PKPaymentToken` / Google Pay `PaymentData`), só cartão tokenizado e Pix.

## Decisão
1. A release sai sem Apple Pay e sem Google Pay. As formas de pagamento são Pix e cartão salvo, e o cartão salvo
   agora vale em qualquer restaurante (PAG-02b, decisão do Pedro de 28/11).
2. A carteira digital entra depois como mais um `kind` do `PaymentSheet`
   (`platform/mobile/apps/client/src/components/payment/PaymentSheet.tsx:11`). A tela e o servidor já foram
   desenhados para isso: o servidor calcula o valor e a confirmação vem só pelo webhook (invariantes 2 e 6).
3. Para destravar, é preciso uma destas duas saídas:
   - o Asaas confirmar por escrito que aceita token de carteira (pergunta aberta pela NOOWE, provisória nº 8); ou
   - um provedor adicional só para carteiras (por exemplo Stripe ou Pagar.me), com conta e credenciais da NOOWE.
     Isso muda o split, o estorno e o extrato e exige um ADR próprio.

## Consequências
- A tela de pagamento continua com Pix e cartões salvos, igual em Fine, Casual e Quick.
- PAG-03 passa de "bloqueado: decisão do Pedro" para "adiado por decisão (ADR-034)".

## Por que aceitar o adiamento
- Um segundo provedor só para carteiras traz uma segunda conta, um segundo split, um segundo estorno e uma segunda
  conciliação, por um ganho de conveniência. O cartão salvo já cobre o "um toque" na maior parte dos casos.
- A saída que não custa nada continua aberta: se o Asaas aceitar token de carteira, a mudança é só no app e no
  `payments-create`.

## Como reabrir
Pedir ao Asaas, por escrito, suporte a token de Apple Pay e Google Pay. Com o sim, a carteira entra como mais um `kind`
no `PaymentSheet`. Com o não, um ADR novo escolhe o provedor adicional.
