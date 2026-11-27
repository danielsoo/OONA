import assert from "node:assert/strict";
import { describe, it } from "node:test";
import Stripe from "stripe";
import { verifyStripeSignature } from "./providers/stripe/deposit-event.ts";
import { handlePaymentWebhookRequest } from "./webhook-request.ts";

// A test-mode client: signature checks are local, so nothing is sent to Stripe.
const stripe = new Stripe("sk_test_oona_webhook_tests");
const secret = "whsec_test_oona";
const payload = JSON.stringify({ id: "evt_test_1", object: "event", type: "checkout.session.completed", data: { object: {} } });

function post(headers: Record<string, string> = {}) {
  return new Request("https://oona.test/api/payments/webhooks/stripe", { method: "POST", body: payload, headers });
}

function run(request: Request, handle = async () => ({ handled: true })) {
  let handledCalls = 0;
  const response = handlePaymentWebhookRequest(
    request,
    "stripe-signature",
    {
      verify: (raw, signature) => verifyStripeSignature(stripe, raw, signature, secret),
      handle: async () => {
        handledCalls++;
        return handle();
      },
    },
    () => {}
  );
  return { response, calls: () => handledCalls };
}

describe("payment webhook request", () => {
  it("rejects a request without a signature header with 400", async () => {
    const r = run(post());
    assert.equal((await r.response).status, 400);
    assert.equal(r.calls(), 0);
  });

  it("rejects a wrong signature with 400", async () => {
    const forged = stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_someone_else" });
    const r = run(post({ "stripe-signature": forged }));
    assert.equal((await r.response).status, 400);
    assert.equal(r.calls(), 0);
  });

  it("rejects a body changed after signing with 400", async () => {
    const header = stripe.webhooks.generateTestHeaderString({ payload: payload.replace("evt_test_1", "evt_test_2"), secret });
    const r = run(post({ "stripe-signature": header }));
    assert.equal((await r.response).status, 400);
  });

  it("accepts a correctly signed event", async () => {
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
    const r = run(post({ "stripe-signature": header }));
    const response = await r.response;
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { received: true, handled: true });
    assert.equal(r.calls(), 1);
  });

  it("answers 500 when a verified event fails to process, so Stripe retries it", async () => {
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
    const r = run(post({ "stripe-signature": header }), async () => {
      throw new Error("auth/internal-error");
    });
    assert.equal((await r.response).status, 500);
  });
});
