import { FieldValue } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb } from "@/lib/server/firebase-admin";
import { DEPOSIT_VERIFIED_CLAIM } from "@/lib/payments/constants";
import {
  grantDepositWith,
  type DepositGrantDeps,
  type GrantDepositInput,
  type GrantDepositResult,
} from "@/lib/server/deposit-grant";

export type { GrantDepositInput, GrantDepositResult };

/**
 * Idempotent: the same providerEventId is recorded once, and the upload claim is set whenever it
 * is missing, including on a redelivery after an earlier attempt failed to set it (see
 * deposit-grant.ts). Only call from verified payment webhooks (never from client).
 */
export async function grantDepositVerified(input: GrantDepositInput): Promise<GrantDepositResult> {
  const auth = getAdminAuth();
  const db = getAdminDb();
  if (!auth || !db) {
    throw new Error("Firebase Admin not configured");
  }
  return grantDepositWith(
    {
      // The Admin SDK's Firestore and Auth, seen through the slice grantDepositWith uses.
      db: db as unknown as DepositGrantDeps["db"],
      auth,
      claim: DEPOSIT_VERIFIED_CLAIM,
      now: () => FieldValue.serverTimestamp(),
    },
    input
  );
}

export async function hasDepositVerifiedClaim(uid: string): Promise<boolean> {
  const auth = getAdminAuth();
  if (!auth) return false;
  try {
    const user = await auth.getUser(uid);
    const claims = user.customClaims ?? {};
    return claims[DEPOSIT_VERIFIED_CLAIM] === true || claims.uploaderDepositVerified === true;
  } catch {
    return false;
  }
}
