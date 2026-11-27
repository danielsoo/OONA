import type Stripe from "stripe";
import { grantDepositVerified } from "@/lib/server/deposit-verification";
import { getStripe } from "./client";
import { normalizeStripeDepositEvent, verifyStripeSignature } from "./deposit-event";

export { normalizeStripeDepositEvent } from "./deposit-event";

export async function verifyStripeWebhook(
  rawBody: string,
  signature: string | null
): Promise<Stripe.Event> {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) {
    throw new Error("Stripe webhook not configured");
  }
  return verifyStripeSignature(stripe, rawBody, signature, secret);
}

export async function handleStripeWebhookEvent(event: Stripe.Event): Promise<{ handled: boolean }> {
  const normalized = normalizeStripeDepositEvent(event);
  if (!normalized || !normalized.succeeded) {
    return { handled: false };
  }

  await grantDepositVerified({
    uid: normalized.uid,
    provider: normalized.provider,
    providerEventId: normalized.providerEventId,
    amountMinor: normalized.amountMinor,
    currency: normalized.currency,
  });

  return { handled: true };
}
