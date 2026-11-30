import { AsaasError, asaasMessage } from "../_shared/payments/asaas.ts";
import { bearer, json, mapRpcError, saoPauloDate, type PaymentDeps } from "../_shared/payments/deps.ts";
import { onlyDigits, validTaxDocument } from "../_shared/payments/document.ts";
import { asaasKeyEnvironment, environmentMatches, pixProviderSupported, blockedByEnvironment } from "../_shared/payments/environment.ts";
import { asaasValueToCents } from "../_shared/payments/money.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DOCUMENT = /^(\d{11}|\d{14})$/;

// Cria (ou retoma) a cobrança de um pedido no Asaas. A confirmação NUNCA sai daqui:
// o status final só chega pelo webhook (invariante 6).
export async function handleCreate(req: Request, deps: PaymentDeps): Promise<Response> {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const user = await deps.getUser(bearer(req));
  if (!user) return json({ error: "unauthorized" }, 401);

  const body = await req.json().catch(() => null);
  const purpose = body?.purpose;
  const method = body?.method;
  if ((purpose !== "order" && purpose !== "bill_share") || !UUID.test(body?.targetId ?? "") || !UUID.test(body?.idempotencyKey ?? "")
    || (method !== "pix" && method !== "credit_card")) {
    return json({ error: "invalid_request" }, 400);
  }
  // Cartão (F6): "salvar este cartão" (consentimento) ou "usar um cartão salvo", nunca os dois.
  const saveCard = body?.saveCard === true;
  const paymentMethodId: string | null = body?.paymentMethodId == null ? null : String(body.paymentMethodId);
  if ((saveCard || paymentMethodId !== null) && method !== "credit_card") return json({ error: "invalid_request" }, 400);
  if (paymentMethodId !== null && (!UUID.test(paymentMethodId) || saveCard)) return json({ error: "invalid_request" }, 400);
  // QA PAG-02: cartão só com cartão salvo, cobrado aqui. O app nunca mais vai para a página do Asaas.
  if (method === "credit_card" && paymentMethodId === null) return json({ error: "card_required_saved" }, 422);
  const remoteIp = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "";
  if (paymentMethodId !== null && !remoteIp) return json({ error: "invalid_request" }, 400);
  const document = typeof body?.payerCpfCnpj === "string" ? body.payerCpfCnpj.replace(/\D/g, "") : "";
  // "CPF na nota" (opcional): vai só na NFC-e do restaurante. Ausente não mexe; null desmarca.
  const receiptGiven = body !== null && typeof body === "object" && "receiptDocument" in body;
  const receiptDocument = receiptGiven && body.receiptDocument !== null ? onlyDigits(body.receiptDocument) : null;
  if (receiptDocument !== null && !validTaxDocument(receiptDocument)) return json({ error: "invalid_receipt_document" }, 400);
  // LGPD: o CPF só fica guardado com o "Salvar meu CPF" marcado; o texto aceito vai junto, como registro do consentimento.
  const consentText = body?.saveTaxDocument === true && typeof body?.taxDocumentConsentText === "string" ? body.taxDocumentConsentText.slice(0, 500) : null;

  // A gorjeta da parcela é em centavos e o servidor valida o teto; o valor da parcela nunca vem do app.
  const tip = body?.tipCents == null ? null : Number(body.tipCents);
  if (tip !== null && (!Number.isSafeInteger(tip) || tip < 0)) return json({ error: "invalid_request" }, 400);
  // Gorjeta do pedido (Quick) pode vir em percentual: a conta é do servidor.
  const tipBps = body?.tipBps == null ? null : Number(body.tipBps);
  if (tipBps !== null && (!Number.isSafeInteger(tipBps) || tipBps < 0)) return json({ error: "invalid_request" }, 400);
  const reserved = purpose === "bill_share"
    ? await deps.rpc("service_pay_share", {
      p_user_id: user.id, p_share_id: body.targetId, p_method: method, p_tip_cents: tip, p_idempotency_key: body.idempotencyKey,
    })
    : await deps.rpc("service_payment_reserve_order", {
      p_user_id: user.id, p_order_id: body.targetId, p_payment_method: method, p_idempotency_key: body.idempotencyKey,
      // Só a retomada pede para manter a gorjeta: apps antigos omitem os campos quando a escolha é "Sem".
      ...(body?.keepTip === true && tipBps === null && tip === null
        ? { p_tip_bps: null, p_tip_cents: null }
        : { p_tip_bps: tipBps ?? 0, p_tip_cents: tip ?? 0 }),
    });
  if (reserved.error) {
    const mapped = mapRpcError(reserved.error.code);
    if (mapped.status === 500) console.error("payments-create reserve error:", reserved.error);
    return json({ error: mapped.error }, mapped.status);
  }
  const r = reserved.data;
  if (r.alreadyPaid) return json({ status: "confirmed", orderId: r.orderId, alreadyPaid: true });
  // Antes da cobrança: quando o aviso do provedor confirmar, a nota já sabe o CPF.
  if (receiptGiven) {
    const saved = await deps.rpc("service_payment_set_receipt_document", { p_payment_id: r.paymentId, p_user_id: user.id, p_document: receiptDocument });
    if (saved.error) {
      console.error("payments-create receipt document error:", saved.error);
      return json({ error: saved.error.code === "22023" ? "invalid_receipt_document" : "internal_error" }, saved.error.code === "22023" ? 400 : 500);
    }
  }
  const view = (extra: Record<string, unknown> = {}) => json({
    paymentId: r.paymentId, status: r.status, method: r.method, amountCents: r.amountCents,
    expiresAt: r.expiresAt, checkoutUrl: r.checkoutUrl ?? null,
    pix: r.pixPayload ? { payload: r.pixPayload, expiresAt: r.expiresAt } : null, ...extra,
  });
  if (r.providerRef) {
    const replay: Record<string, unknown> = { idempotentReplay: true };
    if (r.method === "credit_card") {
      replay.checkoutUrl = null;
      replay.cardResult = r.status === "failed" ? "declined" : r.status === "completed" ? "approved" : "pending";
      if (replay.cardResult === "declined") replay.declineReason = DECLINED_DEFAULT;
    }
    return view(replay);
  }

  if (method === "credit_card") {
    const options = await deps.rpc("service_payment_set_card_options", {
      p_payment_id: r.paymentId, p_user_id: user.id, p_save_card: saveCard, p_payment_method_id: paymentMethodId,
    });
    if (options.error) {
      if (options.error.code === "P0002") return json({ error: "card_not_found" }, 404);
      console.error("payments-create card options error:", options.error);
      return json({ error: "internal_error" }, 500);
    }
  }

  // Saída antes de falar com o provedor: a reserva é desfeita, para a parcela não ficar em "Pagando…".
  const giveUp = async (error: string) => {
    const released = await deps.rpc("service_payment_release_failed", { p_payment_id: r.paymentId, p_user_id: user.id, p_reason: error });
    if (released.error) console.error("payments-create release error:", released.error.message);
    return json({ error, retryable: false }, 409);
  };
  const secrets = await deps.rpc("service_payment_account_secrets", { p_account_id: r.paymentAccountId });
  const apiKey: string | undefined = secrets.data?.apiKey;
  if (secrets.error || !apiKey) {
    console.error("payments-create secrets error:", secrets.error);
    return giveUp("payments_unavailable");
  }
  // RV-18: chave de um ambiente numa subconta do outro não cobra; o Dono é avisado.
  if (!environmentMatches(apiKey, secrets.data?.environment)) {
    const noted = await deps.rpc("service_payment_environment_mismatch", { p_account_id: r.paymentAccountId, p_key_environment: asaasKeyEnvironment(apiKey) });
    if (noted.error) console.error("payments-create environment notice error:", noted.error);
    return giveUp("environment_mismatch");
  }
  if (method === "pix" && !pixProviderSupported(secrets.data?.pixProvider)) {
    console.error("payments-create: provedor de Pix não implementado:", secrets.data?.pixProvider);
    return json({ error: "pix_provider_unsupported", retryable: false }, 409);
  }

  // PAG-02b: cartão salvo na conta da NOOWE é cobrado lá, com split da parte do restaurante para a carteira da subconta.
  const platformToken = paymentMethodId !== null
    ? (await deps.rpc("service_platform_card_token", { p_user_id: user.id, p_payment_method_id: paymentMethodId })).data : null;
  const onPlatform = typeof platformToken === "string" && platformToken.length > 0;
  let chargeKey = apiKey;
  if (onPlatform) {
    const rootKey = deps.env("ASAAS_ROOT_API_KEY");
    if (!rootKey || !secrets.data?.walletId) {
      console.error("payments-create: conta da NOOWE ou carteira do restaurante indisponível");
      return giveUp("payments_unavailable");
    }
    if (await blockedByEnvironment(deps.rpc, rootKey, r.paymentAccountId, secrets.data?.environment)) return giveUp("environment_mismatch");
    chargeKey = rootKey;
  }

  let chargeAttempted = false;
  // Fora do try: se algo falhar depois de a cobrança existir, ela é cancelada.
  let charge: Awaited<ReturnType<PaymentDeps["provider"]["findChargeByExternalRef"]>> = null;
  try {
    const customerRow = onPlatform
      ? await deps.rpc("service_platform_card_customer", { p_user_id: user.id })
      : await deps.rpc("service_payment_customer", { p_account_id: r.paymentAccountId, p_user_id: user.id });
    let customerId: string | undefined = customerRow.data?.providerCustomerId;
    if (!customerId) {
      // O "CPF na nota" já validado serve de documento do pagador: o cliente não digita duas vezes.
      const payerDocument = DOCUMENT.test(document) ? document : receiptDocument ?? "";
      if (!DOCUMENT.test(payerDocument)) return json({ error: "payer_document_required" }, 422);
      const created = await deps.provider.createCustomer(chargeKey, {
        name: customerRow.data?.name ?? "Cliente NOOWE", cpfCnpj: payerDocument,
        email: customerRow.data?.email, mobilePhone: customerRow.data?.phone, externalReference: user.id,
      });
      customerId = created.id;
      await (onPlatform
        ? deps.rpc("service_platform_save_customer", { p_user_id: user.id, p_provider_customer_id: customerId })
        : deps.rpc("service_payment_save_customer", { p_account_id: r.paymentAccountId, p_user_id: user.id, p_provider_customer_id: customerId }));
    }
    if (consentText) {
      await rememberPayerDocument(deps, chargeKey, user.id, customerId, receiptDocument ?? (DOCUMENT.test(document) ? document : null), customerRow.data?.hasTaxDocument, consentText);
    }

    // Cartão salvo: o token só existe no servidor e só vale para o mesmo usuário (e a mesma conta onde foi criado).
    let creditCardToken: string | null = onPlatform ? platformToken : null;
    if (paymentMethodId !== null && !onPlatform) {
      const stored = await deps.rpc("service_payment_card_token", {
        p_user_id: user.id, p_payment_method_id: paymentMethodId, p_account_id: r.paymentAccountId,
      });
      creditCardToken = typeof stored.data === "string" && stored.data ? stored.data : null;
      if (!creditCardToken) return json({ error: "card_not_found" }, 404);
    }

    // Marcada antes de existir no Asaas: o aviso da conta da NOOWE encontra a cobrança já pronta para ele.
    if (onPlatform) {
      const marked = await deps.rpc("service_payment_mark_platform", { p_payment_id: r.paymentId });
      if (marked.error) throw new Error(`mark platform: ${marked.error.message}`);
    }
    // Se uma tentativa anterior caiu depois do Asaas responder, a cobrança já existe.
    charge = await deps.provider.findChargeByExternalRef(chargeKey, r.paymentId);
    chargeAttempted = true;
    if (!charge) {
      const returnUrl = deps.env("PAYMENT_RETURN_URL");
      // ADR-035: o restaurante é quem vende; a cobrança diz de qual restaurante é a compra.
      const label = await deps.rpc("service_payment_charge_label", { p_payment_id: r.paymentId });
      const description = typeof label.data === "string" && label.data
        ? label.data : purpose === "bill_share" ? "Conta da mesa NOOWE" : "Pedido NOOWE";
      charge = await deps.provider.createCharge(chargeKey, {
        customer: customerId, billingType: method === "pix" ? "PIX" : "CREDIT_CARD",
        valueCents: r.amountCents, dueDate: saoPauloDate(deps.now?.() ?? new Date()),
        externalReference: r.paymentId, description,
        successUrl: returnUrl ? `${returnUrl}?pid=${r.paymentId}` : null,
      });
    }

    // A tarifa real vem na própria cobrança. O split é definido antes de o cliente receber como pagar.
    if (typeof charge.netValue !== "number") throw new Error("Cobrança sem valor líquido");
    const split = await deps.rpc("service_payment_set_split", { p_payment_id: r.paymentId, p_net_cents: asaasValueToCents(charge.netValue) });
    if (split.error) throw new Error(`split: ${split.error.message}`);
    const splitCents: number = split.data?.splitCents ?? 0;
    if (onPlatform) {
      // Na conta da NOOWE, o split vai ao restaurante: o líquido menos a parte da NOOWE (o extrato do Dono não muda).
      const restaurantCents = asaasValueToCents(charge.netValue) - splitCents;
      if (restaurantCents <= 0) throw new Error("Parte do restaurante inválida");
      await deps.provider.setSplit(chargeKey, charge.id, secrets.data.walletId, restaurantCents);
    } else if (splitCents > 0) {
      const wallet = deps.env("NOOWE_ASAAS_WALLET_ID");
      if (!wallet) throw new Error("Carteira da NOOWE não configurada");
      await deps.provider.setSplit(chargeKey, charge.id, wallet, splitCents);
    }

    let pixPayload: string | null = null;
    let pixExpires: string | null = r.expiresAt;
    if (method === "pix") {
      let pix;
      try {
        pix = await deps.provider.getPixQrCode(chargeKey, charge.id);
      } catch (err) {
        // Sem QR não há como pagar: cancela a cobrança, libera a parcela e diz o motivo (QA PAG-04).
        if (!(err instanceof AsaasError)) throw err;
        console.error("payments-create pix qr error:", { status: err.status, body: err.body });
        const missingKey = isMissingPixKey(err);
        const reason = missingKey ? PIX_UNAVAILABLE : PIX_QR_FAILED;
        // Sem confirmar o cancelamento, a cobrança pode seguir viva: o catch de fora mantém a transação retomável.
        await deps.provider.cancelCharge(chargeKey, charge.id);
        const released = await deps.rpc("service_payment_release_failed", {
          p_payment_id: r.paymentId, p_user_id: user.id, p_reason: `${reason} (${err.message}: ${JSON.stringify(err.body ?? null).slice(0, 300)})`,
        });
        if (released.error) console.error("payments-create release pix error:", released.error.message);
        return json({ error: missingKey ? "pix_unavailable" : "pix_qr_failed", retryable: !missingKey, message: reason, paymentId: r.paymentId }, missingKey ? 422 : 502);
      }
      pixPayload = pix.payload;
      pixExpires = r.expiresAt ?? pix.expirationDate ?? null;
    }
    const attached = await deps.rpc("service_payment_attach_provider", {
      p_payment_id: r.paymentId, p_provider_ref: charge.id, p_checkout_url: charge.invoiceUrl ?? null,
      p_pix_payload: pixPayload, p_expires_at: pixExpires,
    });
    if (attached.error) throw new Error(`attach: ${attached.error.message}`);
    // Cartão salvo só é cobrado com o split definido e a referência gravada: o aviso do provedor já encontra tudo pronto.
    // O resultado volta na hora; a confirmação do pedido continua vindo só do webhook (invariante 6).
    let cardResult: "approved" | "declined" | "pending" | null = null;
    if (creditCardToken) {
      cardResult = cardOutcome(charge.status);
      if (charge.status === "PENDING") {
        try {
          cardResult = cardOutcome((await deps.provider.payWithToken(chargeKey, charge.id, creditCardToken, remoteIp)).status);
        } catch (err) {
          if (!(err instanceof AsaasError && err.status === 400)) {
            // Sem resposta clara (rede, 5xx): o webhook decide; nada é liberado às cegas.
            console.error("payments-create payWithToken error:", err instanceof AsaasError ? { status: err.status } : (err as Error).message);
            cardResult = "pending";
          } else {
            const declineReason = asaasMessage(err) ?? DECLINED_DEFAULT;
            const released = await deps.rpc("service_payment_card_declined", { p_payment_id: r.paymentId, p_user_id: user.id, p_reason: declineReason });
            if (released.error) console.error("payments-create card declined error:", released.error.message);
            await deps.provider.cancelCharge(chargeKey, charge.id).catch((e: unknown) => console.error("payments-create cancel declined:", (e as Error).message));
            return json({
              paymentId: r.paymentId, status: "failed", method, amountCents: r.amountCents, expiresAt: pixExpires,
              checkoutUrl: null, pix: null, savedCard: true, cardResult: "declined", declineReason,
            });
          }
        }
      }
    }
    return json({
      paymentId: r.paymentId, status: "pending", method, amountCents: r.amountCents, expiresAt: pixExpires,
      checkoutUrl: creditCardToken ? null : charge.invoiceUrl ?? null,
      pix: pixPayload ? { payload: pixPayload, expiresAt: pixExpires } : null,
      ...(creditCardToken ? { savedCard: true, cardResult } : {}),
    });
  } catch (err) {
    console.error("payments-create provider error:", err instanceof AsaasError ? { status: err.status, body: err.body } : err);
    // Sem cobrança no Asaas, a parcela da conta volta a ficar aberta na hora (sem esperar a varredura).
    if (!chargeAttempted && purpose === "bill_share") {
      const aborted = await deps.rpc("service_payment_abort_unsent", { p_payment_id: r.paymentId, p_error: (err as Error).message });
      if (aborted.data === true) return json({ error: "provider_unavailable", retryable: true }, 502);
    }
    const detail = err instanceof AsaasError ? `${err.message}: ${JSON.stringify(err.body ?? null).slice(0, 300)}` : (err as Error).message;
    await deps.rpc("service_payment_mark_failed", { p_payment_id: r.paymentId, p_error: detail });
    // PAG-04: o cliente não recebeu como pagar. Sem cobrança viva (recusada na criação, ou cancelada agora), a parcela é
    // liberada na hora. Sem essa certeza (5xx, rede), a cobrança segue `creating` e a mesma chave retoma.
    const refused = err instanceof AsaasError && err.status >= 400 && err.status < 500;
    const noLiveCharge = charge
      ? charge.status === "PENDING" && await deps.provider.cancelCharge(chargeKey, charge.id).then(() => true, () => false)
      : chargeAttempted && refused;
    if (noLiveCharge) {
      const missingKey = method === "pix" && isMissingPixKey(err);
      const reason = missingKey ? PIX_UNAVAILABLE : (!charge && err instanceof AsaasError && asaasMessage(err)) || (method === "pix" ? PIX_QR_FAILED : CHARGE_FAILED);
      const released = await deps.rpc("service_payment_release_failed", {
        p_payment_id: r.paymentId, p_user_id: user.id, p_reason: `${reason} (${detail})`,
      });
      if (released.error) console.error("payments-create release error:", released.error.message);
      const error = missingKey ? "pix_unavailable" : method === "pix" ? "pix_qr_failed" : "provider_unavailable";
      return json({ error, retryable: !missingKey, message: reason, paymentId: r.paymentId }, missingKey ? 422 : 502);
    }
    // Subconta sem chave Pix: não é instabilidade, repetir não adianta (QA PAG-06).
    if (method === "pix" && isMissingPixKey(err)) return json({ error: "pix_unavailable", retryable: false, paymentId: r.paymentId }, 422);
    // A cobrança segue `creating`: repetir com a mesma chave retoma de onde parou.
    return json({ error: "provider_unavailable", retryable: true, paymentId: r.paymentId }, 502);
  }
}

// O CPF da cobrança é o tomador da nota da taxa de conveniência da NOOWE. Quem já tinha cadastro no Asaas antes de guardarmos
// o CPF tem o documento lido de lá uma vez. Nunca atrapalha o pagamento.
async function rememberPayerDocument(deps: PaymentDeps, apiKey: string, userId: string, customerId: string, typed: string | null, stored: unknown, consentText: string) {
  try {
    let found = typed;
    if (!found && stored === false) found = onlyDigits((await deps.provider.getCustomer(apiKey, customerId)).cpfCnpj) || null;
    if (!found) return;
    const saved = await deps.rpc("service_customer_save_tax_document", { p_user_id: userId, p_document: found, p_source: typed ? "payment" : "provider", p_consent: true, p_consent_text: consentText });
    if (saved.error) console.error("payments-create tax document error:", saved.error);
  } catch (err) {
    console.error("payments-create tax document error:", err instanceof AsaasError ? { status: err.status } : err);
  }
}

// O Asaas recusa a cobrança/QR Pix com uma descrição citando a chave Pix ausente da conta.
function isMissingPixKey(err: unknown): boolean {
  return err instanceof AsaasError && err.status >= 400 && err.status < 500 && /chave\s+pix/i.test(JSON.stringify(err.body ?? ""));
}

const DECLINED_DEFAULT = "O cartão foi recusado. Tente outro cartão ou pague com Pix.";
const PIX_QR_FAILED = "O banco não gerou o QR do Pix agora. Tente de novo em instantes ou pague com cartão.";
const CHARGE_FAILED = "Não foi possível criar a cobrança. Tente de novo.";
const PIX_UNAVAILABLE = "Pix indisponível neste restaurante. Pague com cartão.";

function cardOutcome(status: string): "approved" | "declined" | "pending" {
  return status === "CONFIRMED" || status === "RECEIVED" ? "approved" : "pending";
}
