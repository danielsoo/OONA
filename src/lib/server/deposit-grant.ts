/*
 * Granting the uploader deposit, written against the small slice of Firestore and Firebase Auth it
 * uses, so the tests can run it with fakes. deposit-verification.ts wires in the real Admin SDK.
 * No runtime imports, so `node --experimental-strip-types --test` can load it directly.
 */

export type GrantDepositInput = {
  uid: string;
  provider: string;
  providerEventId: string;
  amountMinor?: number;
  currency?: string;
};

export type GrantDepositResult = {
  /** "granted" the first time this payment event is seen; "already_processed" on a redelivery. */
  outcome: "granted" | "already_processed";
  /** Whether the upload claim had to be written on this call. */
  claimAdded: boolean;
};

type DocRef = { collection(name: string): CollectionRef };
type CollectionRef = { doc(id: string): DocRef };
type Tx = {
  get(ref: DocRef): Promise<{ exists: boolean }>;
  set(ref: DocRef, data: Record<string, unknown>, options?: { merge: boolean }): unknown;
};

export type DepositGrantDeps = {
  db: {
    collection(name: string): CollectionRef;
    runTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
  };
  auth: {
    getUser(uid: string): Promise<{ customClaims?: Record<string, unknown> | null }>;
    setCustomUserClaims(uid: string, claims: Record<string, unknown>): Promise<unknown>;
  };
  /** The custom claim uploads are checked against. */
  claim: string;
  /** Firestore's server timestamp sentinel (FieldValue.serverTimestamp()). */
  now: () => unknown;
};

/**
 * Record the payment event once, mark the user's billing, and make sure the upload claim is set.
 *
 * The event record and billing are written in one transaction keyed by the provider's event id,
 * so a redelivered event never writes them twice. The claim lives in Firebase Auth, outside that
 * transaction, so it is set after it, and set whenever it is missing, whatever the transaction
 * found. Otherwise a claim write that failed (a transient Auth error) would be lost for good: the
 * webhook fails, Stripe redelivers the same event, the transaction reports it already processed,
 * and the user who paid stays unable to upload. Setting a claim to the value it should have is
 * itself idempotent, so this is safe to repeat.
 */
export async function grantDepositWith(deps: DepositGrantDeps, input: GrantDepositInput): Promise<GrantDepositResult> {
  const { db, auth, claim, now } = deps;
  const eventRef = db.collection("paymentEvents").doc(input.providerEventId);
  const billingRef = db.collection("users").doc(input.uid).collection("private").doc("billing");

  const outcome = await db.runTransaction(async (tx) => {
    const existing = await tx.get(eventRef);
    if (existing.exists) return "already_processed" as const;

    tx.set(eventRef, {
      uid: input.uid,
      provider: input.provider,
      providerEventId: input.providerEventId,
      amountMinor: input.amountMinor ?? null,
      currency: input.currency ?? null,
      processedAt: now(),
    });
    tx.set(
      billingRef,
      {
        depositVerified: true,
        provider: input.provider,
        lastProviderEventId: input.providerEventId,
        updatedAt: now(),
      },
      { merge: true }
    );
    return "granted" as const;
  });

  const user = await auth.getUser(input.uid);
  const claims = user.customClaims ?? {};
  if (claims[claim] === true) return { outcome, claimAdded: false };

  await auth.setCustomUserClaims(input.uid, { ...claims, [claim]: true });
  return { outcome, claimAdded: true };
}
