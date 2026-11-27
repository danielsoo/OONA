import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type Stripe from "stripe";
import { normalizeStripeDepositEvent } from "./deposit-event.ts";

const sessionEvent = (
  session: Partial<Stripe.Checkout.Session>,
  type: string = "checkout.session.completed",
  id = "evt_test_1"
) =>
  ({
    id,
    type,
    data: {
      object: {
        object: "checkout.session",
        status: "complete",
        payment_status: "paid",
        amount_total: 100,
        currency: "usd",
        client_reference_id: null,
        metadata: { purpose: "uploader_deposit", xiio_uid: "user_1" },
        ...session,
      },
    },
  }) as unknown as Stripe.Event;

describe("normalizeStripeDepositEvent", () => {
  it("normalizes a paid deposit checkout", () => {
    assert.deepEqual(normalizeStripeDepositEvent(sessionEvent({})), {
      uid: "user_1",
      succeeded: true,
      provider: "stripe",
      providerEventId: "evt_test_1",
      amountMinor: 100,
      currency: "usd",
    });
  });

  it("ignores a checkout for another purpose", () => {
    assert.equal(normalizeStripeDepositEvent(sessionEvent({ metadata: { purpose: "tip", xiio_uid: "user_1" } })), null);
    assert.equal(normalizeStripeDepositEvent(sessionEvent({ metadata: {} })), null);
  });

  it("ignores a deposit that names no user", () => {
    assert.equal(normalizeStripeDepositEvent(sessionEvent({ metadata: { purpose: "uploader_deposit" } })), null);
  });

  it("falls back to client_reference_id for the user", () => {
    const n = normalizeStripeDepositEvent(sessionEvent({ metadata: { purpose: "uploader_deposit" }, client_reference_id: "user_2" }));
    assert.equal(n?.uid, "user_2");
  });

  it("does not count a completed but unpaid checkout (a delayed payment method)", () => {
    const n = normalizeStripeDepositEvent(sessionEvent({ status: "complete", payment_status: "unpaid" }));
    assert.equal(n?.succeeded, false);
  });

  it("counts the delayed payment once it succeeds", () => {
    const n = normalizeStripeDepositEvent(sessionEvent({ payment_status: "paid" }, "checkout.session.async_payment_succeeded", "evt_async"));
    assert.equal(n?.succeeded, true);
    assert.equal(n?.providerEventId, "evt_async");
  });

  it("ignores payment_intent.succeeded, whose metadata never carries the deposit", () => {
    const event = {
      id: "evt_pi",
      type: "payment_intent.succeeded",
      data: { object: { object: "payment_intent", amount: 100, currency: "usd", metadata: { purpose: "uploader_deposit", xiio_uid: "user_1" } } },
    } as unknown as Stripe.Event;
    assert.equal(normalizeStripeDepositEvent(event), null);
  });

  it("ignores a failed delayed payment", () => {
    assert.equal(normalizeStripeDepositEvent(sessionEvent({ payment_status: "unpaid" }, "checkout.session.async_payment_failed")), null);
  });
});
