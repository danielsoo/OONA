/*
 * The payment webhook endpoint's request handling, kept free of runtime imports (and of Next.js)
 * so the tests can drive it directly; the route supplies the provider's verify and handle steps.
 */

export type WebhookSteps<E> = {
  /** Check the signature and parse the event. Throws when the request is not genuinely from the provider. */
  verify: (rawBody: string, signature: string | null) => Promise<E> | E;
  /** Act on a verified event. Throws when the work failed and the provider should retry. */
  handle: (event: E) => Promise<{ handled: boolean }>;
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/**
 * 400 when the request cannot be verified (missing or wrong signature); 500 when a verified event
 * could not be processed, so the provider sends it again; 200 otherwise. Stripe retries any
 * non-2xx, and processing is idempotent, so a retry is always safe.
 */
export async function handlePaymentWebhookRequest<E>(
  request: Request,
  signatureHeader: string,
  steps: WebhookSteps<E>,
  log: (message: string) => void = (message) => console.error(message)
): Promise<Response> {
  const rawBody = await request.text();
  const signature = request.headers.get(signatureHeader);

  let event: E;
  try {
    event = await steps.verify(rawBody, signature);
  } catch (e) {
    const message = e instanceof Error ? e.message : "webhook_verification_failed";
    log(`[payments/webhook] rejected: ${message}`);
    return json({ error: "invalid_signature" }, 400);
  }

  try {
    const { handled } = await steps.handle(event);
    return json({ received: true, handled });
  } catch (e) {
    const message = e instanceof Error ? e.message : "webhook_processing_failed";
    log(`[payments/webhook] processing failed: ${message}`);
    return json({ error: "processing_failed" }, 500);
  }
}
