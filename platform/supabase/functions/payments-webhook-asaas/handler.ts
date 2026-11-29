import { syncAccountStatus } from "../_shared/payments/account-status.ts";
import { isAccountStatusEvent, isChargebackEvent, mapAsaasEvent, mapAsaasPaymentStatus } from "../_shared/payments/events.ts";
import { asaasValueToCents } from "../_shared/payments/money.ts";
import { refundedAtProvider, splitReturnedAtProvider } from "../_shared/payments/refunds.ts";
import { sha256Hex, timingSafeEqual } from "../_shared/payments/crypto.ts";
import { json, type PaymentDeps } from "../_shared/payments/deps.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Webhook do Asaas (um por subconta, ?acct=<payment_account_id>). É a fonte da verdade do
// pagamento: autentica pelo token da subconta, reconsulta o Asaas e só então aplica o evento.
// Depois de gravado, sempre responde 200 — um erro faria o Asaas pausar a fila de eventos.
export async function handleWebhook(req: Request, deps: PaymentDeps): Promise<Response> {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const accountId = new URL(req.url).searchParams.get("acct") ?? "";
  if (!UUID.test(accountId)) return json({ error: "unauthorized" }, 401);

  const secrets = await deps.rpc("service_payment_account_secrets", { p_account_id: accountId });
  const account = secrets.data;
  const token = req.headers.get("asaas-access-token") ?? "";
  if (!account?.webhookTokenHash || !token
    || !timingSafeEqual(await sha256Hex(token), account.webhookTokenHash)) {
    return json({ error: "unauthorized" }, 401);
  }

  const event = await req.json().catch(() => null);
  return processPaymentEvent(event, { accountId, apiKey: account.apiKey, platform: false }, deps);
}

/** Quem recebeu o aviso: a subconta do restaurante (?acct) ou a conta da NOOWE (cartão salvo, PAG-02b, via billing-webhook). */
export type PaymentEventContext = { accountId: string | null; apiKey: string | undefined; platform: boolean };

// Processa um aviso de pagamento já autenticado. A conta da NOOWE só trata cobranças marcadas como dela.
export async function processPaymentEvent(event: any, ctx: PaymentEventContext, deps: PaymentDeps): Promise<Response> {
  let accountId = ctx.accountId;
  const account = { apiKey: ctx.apiKey };
  const type: string = typeof event?.event === "string" ? event.event : "";
  const payment = event?.payment;
  if (!type) return json({ ok: true, ignored: "no_event" });
  const eventId: string = typeof event?.id === "string" && event.id
    ? event.id : `${type}:${payment?.id ?? "none"}:${payment?.status ?? ""}`;

  const orphan = (reason: string) =>
    deps.rpc("service_payment_record_orphan_event", {
      p_provider: "asaas", p_provider_event_id: eventId, p_event_type: type,
      p_payment_account_id: accountId, p_payload: event,
    }).then(() => json({ ok: true, ignored: reason }));

  // Situação da conta (KYC): o evento só avisa que mudou. Quem decide é a reconsulta ao Asaas.
  if (isAccountStatusEvent(type) && !ctx.platform) {
    const apiKey: string | undefined = account.apiKey;
    if (!apiKey) return orphan("no_api_key");
    try {
      const synced = await syncAccountStatus(deps, accountId!, apiKey, null);
      if (synced.error) console.error("payments-webhook-asaas account status error:", synced.error);
      return json({ ok: true });
    } catch (err) {
      console.error("payments-webhook-asaas account recheck failed:", (err as Error).message);
      return orphan("recheck_failed");
    }
  }

  if (!type.startsWith("PAYMENT_")) return orphan("not_a_payment_event");
  const paymentId: string = typeof payment?.externalReference === "string" ? payment.externalReference : "";
  if (!UUID.test(paymentId)) return orphan("unmatched_payment");

  const row = await deps.rpc("service_payment_get", { p_payment_id: paymentId });
  const local = row.data;
  if (!local || local.provider !== "asaas") return orphan("unmatched_payment");
  if (ctx.platform ? local.chargeAccount !== "platform" : (local.paymentAccountId !== accountId || local.chargeAccount === "platform")) {
    return orphan("unmatched_payment");
  }
  accountId = local.paymentAccountId;
  // Confere que o Asaas fala da MESMA cobrança que criamos.
  if (local.providerRef && payment?.id && local.providerRef !== payment.id) return orphan("provider_ref_mismatch");

  if (isChargebackEvent(type)) {
    await deps.rpc("service_payment_record_orphan_event", {
      p_provider: "asaas", p_provider_event_id: eventId, p_event_type: type,
      p_payment_account_id: accountId, p_payload: event,
    });
    await deps.rpc("service_payment_mark_chargeback", { p_payment_id: local.paymentId });
    console.error("payments-webhook-asaas CHARGEBACK", { paymentId, type });
    return json({ ok: true, ignored: "chargeback_alerted" });
  }

  // Aceito antes e negado agora: a venda volta a valer, e o estabelecimento é avisado.
  if (type === "PAYMENT_REFUND_DENIED") {
    await deps.rpc("service_payment_record_orphan_event", {
      p_provider: "asaas", p_provider_event_id: eventId, p_event_type: type,
      p_payment_account_id: accountId, p_payload: event,
    });
    await deps.rpc("service_refund_denied", { p_payment_id: local.paymentId });
    return json({ ok: true, refundDenied: true });
  }

  const mapped = mapAsaasEvent(type);
  if (!mapped) return orphan("event_not_handled");

  // Estorno feito no painel do Asaas não tem pedido no app: a reconsulta diz quanto foi, e a diferença entra antes de aplicar o evento.
  if (type === "PAYMENT_PARTIALLY_REFUNDED" || type === "PAYMENT_REFUND_IN_PROGRESS") {
    const apiKey: string | undefined = account.apiKey;
    if (!apiKey) return orphan("no_api_key");
    try {
      const actual = await deps.provider.getCharge(apiKey, payment.id);
      const external = await deps.rpc("service_refund_external", {
        p_payment_id: paymentId, p_provider_refunded_cents: refundedAtProvider(actual, type === "PAYMENT_PARTIALLY_REFUNDED"),
      });
      if (external.error) console.error("payments-webhook-asaas external refund error:", external.error.message);
    } catch (err) {
      console.error("payments-webhook-asaas refund recheck failed:", err);
      return orphan("recheck_failed");
    }
  }

  // Estorno total: antes de fechar, quanto do split da NOOWE o Asaas confirmou como devolvido (resposta 64). Sem a reconsulta,
  // o ajuste da fatura sairia errado: a fila do estorno confere de novo depois.
  // Na conta da NOOWE quem devolve é o split do restaurante; o estorno registra a parte da NOOWE ao enviar.
  if (type === "PAYMENT_REFUNDED" && !ctx.platform) {
    const apiKey: string | undefined = account.apiKey;
    if (!apiKey) return orphan("no_api_key");
    try {
      const actual = await deps.provider.getCharge(apiKey, payment.id);
      const saved = await deps.rpc("service_refund_split_returned", {
        p_payment_id: paymentId, p_cents: splitReturnedAtProvider(actual, deps.env("NOOWE_ASAAS_WALLET_ID")),
      });
      if (saved.error) console.error("payments-webhook-asaas split returned error:", saved.error.message);
    } catch (err) {
      console.error("payments-webhook-asaas refund split recheck failed:", err);
      return orphan("recheck_failed");
    }
  }

  // Defesa em profundidade: o corpo do webhook não basta. O status real vem do Asaas.
  let amountCents: number | null = null;
  let confirmedCard: { token: string; brand: string | null; last4: string } | null = null;
  if (mapped.outcome === "confirmed") {
    const apiKey: string | undefined = account.apiKey;
    if (!apiKey) return orphan("no_api_key");
    try {
      const actual = await deps.provider.getCharge(apiKey, payment.id);
      const actualMapped = mapAsaasPaymentStatus(actual.status);
      if (actualMapped?.outcome !== "confirmed") return orphan("status_recheck_disagrees");
      amountCents = asaasValueToCents(actual.value);
      // O cartão vem da resposta do Asaas (reconsulta), nunca do corpo do webhook.
      const card = actual.creditCard;
      const last4 = typeof card?.creditCardNumber === "string" ? card.creditCardNumber.replace(/\D/g, "").slice(-4) : "";
      if (typeof card?.creditCardToken === "string" && card.creditCardToken && last4.length === 4) {
        confirmedCard = { token: card.creditCardToken, brand: card.creditCardBrand ?? null, last4 };
      }
    } catch (err) {
      // Não conseguimos reconferir: não confirmamos e deixamos o payments-sync tentar depois.
      console.error("payments-webhook-asaas recheck failed:", err);
      return orphan("recheck_failed");
    }
  }

  const applied = await deps.rpc("service_payment_apply_event", {
    p_payment_id: paymentId, p_provider: "asaas", p_provider_event_id: eventId, p_event_type: type,
    p_outcome: mapped.outcome, p_amount_cents: amountCents, p_payload: event, p_gateway_status: mapped.gatewayStatus ?? null,
  });
  if (applied.error) console.error("payments-webhook-asaas apply error:", applied.error);
  // F6: guarda o token só se o cliente consentiu (a função confere). Falhar aqui nunca derruba o webhook.
  if (!applied.error && confirmedCard) {
    const saved = await deps.rpc("service_payment_save_card", {
      p_payment_id: paymentId, p_token: confirmedCard.token, p_brand: confirmedCard.brand, p_last4: confirmedCard.last4,
    }).catch((err: unknown) => ({ data: null, error: { message: String(err) } }));
    if (saved.error) console.error("payments-webhook-asaas save card error:", saved.error.message);
  }
  return json({ ok: true, ...(applied.data?.ignored ? { ignored: applied.data.ignored } : {}) });
}
