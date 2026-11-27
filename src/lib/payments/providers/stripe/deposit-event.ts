import type Stripe from "stripe";
import type { NormalizedWebhookPayment } from "../../types";

/*
 * Stripe deposit events, kept free of runtime imports so the tests can load them directly
 * (`node --experimental-strip-types --test`): only type imports, which are erased.
 */

/**
 * The Checkout Session events we act on.
 *
 * - `checkout.session.completed`: the customer finished checkout. For cards it arrives already
 *   paid; for delayed methods (bank debits and the like) it arrives with `payment_status`
 *   "unpaid", and we must not grant on it.
 * - `checkout.session.async_payment_succeeded`: the delayed payment of such a session has now
 *   cleared. Handled so a delayed method still unlocks uploads; it only follows an unpaid
 *   `completed`, so one payment still grants once.
 *
 * `payment_intent.succeeded` is deliberately not handled: `session.ts` puts `purpose` and
 * `xiio_uid` on the Checkout Session's metadata only, which Stripe does not copy to the
 * PaymentIntent, so that event never carried a uid. Handling both would also record one payment
 * as two events with different ids.
 */
export const STRIPE_DEPOSIT_EVENT_TYPES = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
] as const;

export const UPLOADER_DEPOSIT_PURPOSE = "uploader_deposit";

/** A deposit payment from a verified Stripe event, or null when the event is not a deposit or names no user. */
export function normalizeStripeDepositEvent(event: Stripe.Event): NormalizedWebhookPayment | null {
  if (!(STRIPE_DEPOSIT_EVENT_TYPES as readonly string[]).includes(event.type)) return null;

  const session = event.data.object as Stripe.Checkout.Session;
  if (session.metadata?.purpose !== UPLOADER_DEPOSIT_PURPOSE) return null;
  const uid = session.metadata?.xiio_uid || session.client_reference_id;
  if (!uid) return null;

  return {
    uid,
    // Only money that has actually arrived. `status: "complete"` alone is not enough: a delayed
    // payment method completes checkout while still unpaid.
    succeeded: session.payment_status === "paid",
    provider: "stripe",
    providerEventId: event.id,
    amountMinor: session.amount_total ?? undefined,
    currency: session.currency ?? undefined,
  };
}

/** The part of the Stripe client that checks a webhook signature. */
export type StripeSignatureVerifier = Pick<Stripe, "webhooks">;

/** Verify a webhook's signature and parse it; throws when the header is missing or does not match the body. */
export function verifyStripeSignature(
  stripe: StripeSignatureVerifier,
  rawBody: string,
  signature: string | null,
  secret: string
): Stripe.Event {
  if (!signature) {
    throw new Error("Missing stripe-signature header");
  }
  return stripe.webhooks.constructEvent(rawBody, signature, secret);
}
