import { centsToAsaasValue } from "./money.ts";
import type {
  AsaasAccount, AsaasAccountDocument, AsaasAccountInput, AsaasAccountStatus,
  AsaasChargeInput, AsaasCustomerInput, AsaasPayment, AsaasPix, PaymentProvider,
  AsaasInvoiceInput,
  AsaasSplitRefund, AsaasTokenizeInput, AsaasCardToken,
} from "./types.ts";

// O POST /accounts levou 5,6 s no sandbox, contra 10 s do timeout padrão.
const ACCOUNT_CREATE_TIMEOUT_MS = 30_000;
const PIX_QR_TIMEOUT_MS = 15_000;
const PIX_QR_RETRIES = 2;

export class AsaasError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, body: unknown, message: string) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

// Primeira descrição de erro do Asaas (já vem em português).
export function asaasMessage(err: AsaasError): string | null {
  const d = (err.body as { errors?: { description?: unknown }[] } | null)?.errors?.[0]?.description;
  return typeof d === "string" && d.trim() ? d.trim().slice(0, 200) : null;
}

export interface AsaasClientOptions {
  /** URL fixa, ou resolvida pela chave (ver environment.ts). */
  baseUrl: string | ((apiKey: string) => string);
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxRetries?: number;
  sleep?: (ms: number) => Promise<void>;
}

// Cliente REST do Asaas v3. Só GET/DELETE são repetidos em 5xx/429: repetir um POST de
// criação poderia duplicar a cobrança, então quem cria recupera por externalReference.
export class AsaasClient implements PaymentProvider {
  private fetchImpl: typeof fetch;
  private timeoutMs: number;
  private maxRetries: number;
  private sleep: (ms: number) => Promise<void>;
  private opts: AsaasClientOptions;
  constructor(opts: AsaasClientOptions) {
    this.opts = opts;
    this.fetchImpl = opts.fetchImpl ?? fetch;
    this.timeoutMs = opts.timeoutMs ?? 10_000;
    this.maxRetries = opts.maxRetries ?? 2;
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  private async request<T>(apiKey: string, method: string, path: string, body?: unknown, timeoutMs = this.timeoutMs, maxRetries = this.maxRetries): Promise<T> {
    const retriable = method === "GET" || method === "DELETE";
    for (let attempt = 0; ; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const base = typeof this.opts.baseUrl === "function" ? this.opts.baseUrl(apiKey) : this.opts.baseUrl;
        const res = await this.fetchImpl(`${base}${path}`, {
          method,
          headers: { access_token: apiKey, "Content-Type": "application/json", "User-Agent": "noowe-payments/1.0" },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await res.text();
        const parsed = text ? JSON.parse(text) : null;
        if (res.ok) return parsed as T;
        if (retriable && (res.status >= 500 || res.status === 429) && attempt < maxRetries) {
          await this.sleep(200 * 2 ** attempt);
          continue;
        }
        throw new AsaasError(res.status, parsed, `Asaas ${method} ${path} -> ${res.status}`);
      } catch (err) {
        if (err instanceof AsaasError) throw err;
        if (retriable && attempt < maxRetries) { await this.sleep(200 * 2 ** attempt); continue; }
        throw new AsaasError(0, null, `Asaas ${method} ${path} falhou: ${(err as Error).message}`);
      } finally {
        clearTimeout(timer);
      }
    }
  }

  createCustomer(apiKey: string, input: AsaasCustomerInput) {
    return this.request<{ id: string }>(apiKey, "POST", "/customers", {
      name: input.name, cpfCnpj: input.cpfCnpj, email: input.email ?? undefined,
      mobilePhone: input.mobilePhone ?? undefined, externalReference: input.externalReference,
      notificationDisabled: true,
    });
  }

  getCustomer(apiKey: string, id: string) {
    return this.request<{ id: string; cpfCnpj?: string | null }>(apiKey, "GET", `/customers/${encodeURIComponent(id)}`);
  }

  createCharge(apiKey: string, input: AsaasChargeInput) {
    return this.request<AsaasPayment>(apiKey, "POST", "/payments", {
      customer: input.customer,
      billingType: input.billingType,
      value: centsToAsaasValue(input.valueCents),
      dueDate: input.dueDate,
      externalReference: input.externalReference,
      description: input.description,
      callback: input.successUrl ? { successUrl: input.successUrl, autoRedirect: true } : undefined,
    });
  }

  async findChargeByExternalRef(apiKey: string, externalReference: string) {
    const res = await this.request<{ data: AsaasPayment[] }>(
      apiKey, "GET", `/payments?externalReference=${encodeURIComponent(externalReference)}&limit=1`);
    return res.data?.[0] ?? null;
  }

  getCharge(apiKey: string, id: string) {
    return this.request<AsaasPayment>(apiKey, "GET", `/payments/${encodeURIComponent(id)}`);
  }

  // O QR do Pix do sandbox demora ou volta 400 "invalid_action" logo depois da criação (QA PAG-04, 27–29/11):
  // tenta de novo antes de desistir. É GET, então repetir não cria nada.
  async getPixQrCode(apiKey: string, id: string) {
    for (let attempt = 0; ; attempt++) {
      try {
        // Sem a repetição interna do request: tentativas aninhadas (3×3×15 s) estouravam o limite da Edge Function.
        return await this.request<AsaasPix>(apiKey, "GET", `/payments/${encodeURIComponent(id)}/pixQrCode`, undefined, PIX_QR_TIMEOUT_MS, 0);
      } catch (err) {
        const transient = err instanceof AsaasError && (err.status === 0 || err.status === 400 || err.status >= 500);
        if (!transient || attempt >= PIX_QR_RETRIES) throw err;
        await this.sleep(1000 * 2 ** attempt);
      }
    }
  }

  // Split em cobrança pendente: o valor só é conhecido depois de ler o líquido na criação (ADR-031).
  async setSplit(apiKey: string, id: string, walletId: string, cents: number) {
    await this.request<AsaasPayment>(apiKey, "PUT", `/payments/${encodeURIComponent(id)}`, {
      split: cents > 0 ? [{ walletId, fixedValue: centsToAsaasValue(cents) }] : [],
    });
  }

  payWithToken(apiKey: string, id: string, creditCardToken: string, remoteIp: string | null) {
    return this.request<AsaasPayment>(apiKey, "POST", `/payments/${encodeURIComponent(id)}/payWithCreditCard`, { creditCardToken, remoteIp });
  }

  // O número e o CVV só passam por aqui a caminho do Asaas; o retorno é token, bandeira e final.
  tokenizeCard(apiKey: string, input: AsaasTokenizeInput) {
    return this.request<AsaasCardToken>(apiKey, "POST", "/creditCard/tokenizeCreditCard", {
      customer: input.customer, creditCard: input.creditCard, creditCardHolderInfo: input.holderInfo, remoteIp: input.remoteIp,
    });
  }

  async cancelCharge(apiKey: string, id: string) {
    await this.request<unknown>(apiKey, "DELETE", `/payments/${encodeURIComponent(id)}`);
  }

  // splitRefunds devolve o split da carteira indicada (valor em centavos aqui, em reais no Asaas). Sem ele, o split fica com quem recebeu.
  async refund(apiKey: string, id: string, valueCents: number, description?: string, splitRefunds?: AsaasSplitRefund[]) {
    await this.request<unknown>(apiKey, "POST", `/payments/${encodeURIComponent(id)}/refund`, {
      value: centsToAsaasValue(valueCents), description,
      splitRefunds: splitRefunds?.length ? splitRefunds.map((s) => ({ id: s.id, value: centsToAsaasValue(s.value) })) : undefined,
    });
  }

  async findCustomerByDocument(apiKey: string, cpfCnpj: string) {
    const res = await this.request<{ data: { id: string }[] }>(
      apiKey, "GET", `/customers?cpfCnpj=${encodeURIComponent(cpfCnpj)}&limit=1`);
    return res.data?.[0] ?? null;
  }

  async findInvoiceByExternalRef(apiKey: string, externalReference: string) {
    const res = await this.request<{ data: { id: string }[] }>(
      apiKey, "GET", `/invoices?externalReference=${encodeURIComponent(externalReference)}&limit=1`);
    return res.data?.[0] ?? null;
  }

  scheduleInvoice(apiKey: string, input: AsaasInvoiceInput) {
    return this.request<{ id: string }>(apiKey, "POST", "/invoices", {
      payment: input.payment ?? undefined, customer: input.customer ?? undefined, value: centsToAsaasValue(input.valueCents), deductions: 0, effectiveDate: input.effectiveDate,
      serviceDescription: input.serviceDescription, observations: input.observations,
      municipalServiceId: input.municipalServiceId ?? undefined, municipalServiceCode: input.municipalServiceCode ?? undefined,
      municipalServiceName: input.municipalServiceName, externalReference: input.externalReference, taxes: input.taxes,
    });
  }

  // A apiKey só volta nesta resposta: um timeout curto aqui perderia a subconta recém-criada.
  createAccount(rootApiKey: string, input: AsaasAccountInput) {
    return this.request<AsaasAccount>(rootApiKey, "POST", "/accounts", {
      name: input.name, email: input.email, cpfCnpj: input.cpfCnpj, companyType: input.companyType,
      mobilePhone: input.mobilePhone, incomeValue: centsToAsaasValue(input.incomeCents),
      address: input.address, addressNumber: input.addressNumber, province: input.province, postalCode: input.postalCode,
      webhooks: [{
        name: "NOOWE pagamentos", url: input.webhook.url, email: input.webhook.email, enabled: true, interrupted: false,
        apiVersion: 3, sendType: "SEQUENTIALLY", authToken: input.webhook.authToken, events: input.webhook.events,
      }],
    }, ACCOUNT_CREATE_TIMEOUT_MS);
  }

  async findAccountByDocument(rootApiKey: string, cpfCnpj: string) {
    const res = await this.request<{ data: { id: string }[] }>(
      rootApiKey, "GET", `/accounts?cpfCnpj=${encodeURIComponent(cpfCnpj)}&limit=1`);
    return res.data?.[0] ?? null;
  }

  getAccountStatus(apiKey: string) {
    return this.request<AsaasAccountStatus>(apiKey, "GET", "/myAccount/status");
  }

  async listAccountDocuments(apiKey: string) {
    const res = await this.request<{ data: AsaasAccountDocument[] }>(apiKey, "GET", "/myAccount/documents");
    return res.data ?? [];
  }
}
