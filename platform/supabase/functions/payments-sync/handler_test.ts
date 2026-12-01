import { test } from "node:test";
import assert from "node:assert/strict";
import { handleSync } from "./handler.ts";
import type { PaymentDeps } from "../_shared/payments/deps.ts";

const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PAY = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

function setup(chargeStatus: string, local: any = { paymentId: PAY, customerId: USER, provider: "asaas", providerRef: "pay_1", status: "pending", paymentAccountId: "acct" }, env: (n: string) => string | undefined = () => undefined) {
  const calls: { fn: string; args: any }[] = [];
  const deps: PaymentDeps = {
    rpc: async (fn, args) => {
      calls.push({ fn, args });
      if (fn === "service_payment_get") return { data: local, error: null };
      if (fn === "service_payment_account_secrets") return { data: { apiKey: "ak" }, error: null };
      return { data: null, error: null };
    },
    getUser: async () => ({ id: USER }),
    provider: { getCharge: async () => ({ id: "pay_1", status: chargeStatus, value: 20.5 }) } as any,
    env,
  };
  return { deps, applied: () => calls.filter((c) => c.fn === "service_payment_apply_event") };
}
const req = (body: any) => new Request("https://f/payments-sync", { method: "POST", headers: { authorization: "Bearer t" }, body: JSON.stringify(body) });

test("cobrança paga no Asaas e webhook perdido: sync confirma com id determinístico", async () => {
  const { deps, applied } = setup("RECEIVED");
  const res = await handleSync(req({ paymentId: PAY }), deps);
  assert.equal(res.status, 200);
  assert.equal(applied().length, 1);
  assert.equal(applied()[0].args.p_provider_event_id, `sync:${PAY}:RECEIVED`);
  assert.equal(applied()[0].args.p_amount_cents, 2050);
});

test("ainda pendente: nada é aplicado", async () => {
  const { deps, applied } = setup("PENDING");
  await handleSync(req({ paymentId: PAY }), deps);
  assert.equal(applied().length, 0);
});

test("pagamento de outro usuário: 404; já concluído: não consulta o provedor", async () => {
  const other = setup("RECEIVED", { paymentId: PAY, customerId: "outro", provider: "asaas", providerRef: "p", status: "pending" });
  assert.equal((await handleSync(req({ paymentId: PAY }), other.deps)).status, 404);
  const done = setup("RECEIVED", { paymentId: PAY, customerId: USER, provider: "asaas", providerRef: "p", status: "completed" });
  await handleSync(req({ paymentId: PAY }), done.deps);
  assert.equal(done.applied().length, 0);
});

test("cobrança na conta da NOOWE: reconsulta com a chave raiz e confirma", async () => {
  const keys: string[] = [];
  const { deps, applied } = setup("RECEIVED", { paymentId: PAY, customerId: USER, provider: "asaas", providerRef: "pay_1", status: "pending", chargeAccount: "platform" },
    (n) => (n === "ASAAS_ROOT_API_KEY" ? "root-key" : undefined));
  deps.provider = { getCharge: async (k: string) => { keys.push(k); return { id: "pay_1", status: "RECEIVED", value: 20.5 }; } } as any;
  assert.equal((await handleSync(req({ paymentId: PAY }), deps)).status, 200);
  assert.deepEqual(keys, ["root-key"]);
  assert.equal(applied().length, 1);
});

test("chamada do banco (service role): reconsulta pagamento de qualquer cliente; token errado continua 401", async () => {
  const env = (n: string) => (n === "SUPABASE_SERVICE_ROLE_KEY" ? "svc" : undefined);
  const ok = setup("RECEIVED", { paymentId: PAY, customerId: "outro", provider: "asaas", providerRef: "p", status: "pending", paymentAccountId: "acct" }, env);
  ok.deps.getUser = async () => null;
  const res = await handleSync(new Request("https://f/payments-sync", { method: "POST", headers: { authorization: "Bearer svc" }, body: JSON.stringify({ paymentId: PAY }) }), ok.deps);
  assert.equal(res.status, 200);
  assert.equal(ok.applied().length, 1);
  const bad = setup("RECEIVED", undefined, env);
  bad.deps.getUser = async () => null;
  assert.equal((await handleSync(req({ paymentId: PAY }), bad.deps)).status, 401);
});
