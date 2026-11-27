import { NextResponse } from "next/server";
import {
  handleStripeWebhookEvent,
  verifyStripeWebhook,
} from "@/lib/payments/providers/stripe/webhook";
import { handlePaymentWebhookRequest } from "@/lib/payments/webhook-request";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;

  if (provider !== "stripe") {
    return NextResponse.json({ error: "provider_not_supported", provider }, { status: 404 });
  }

  return handlePaymentWebhookRequest(request, "stripe-signature", {
    verify: verifyStripeWebhook,
    handle: handleStripeWebhookEvent,
  });
}
