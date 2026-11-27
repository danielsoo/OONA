import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { grantDepositWith, type DepositGrantDeps } from "./deposit-grant.ts";

/** In-memory stand-ins for the Firestore and Auth calls grantDepositWith makes. */
function fakes() {
  const docs = new Map<string, Record<string, unknown>>();
  const writes: string[] = [];
  const ref = (path: string) => ({ path, collection: (name: string) => col(`${path}/${name}`) });
  const col = (path: string) => ({ doc: (id: string) => ref(`${path}/${id}`) });
  type Ref = ReturnType<typeof ref>;

  const db: DepositGrantDeps["db"] = {
    collection: (name) => col(name),
    async runTransaction(fn) {
      const staged: [string, Record<string, unknown>, boolean][] = [];
      const out = await fn({
        get: async (r) => ({ exists: docs.has((r as Ref).path) }),
        set: (r, data, options) => staged.push([(r as Ref).path, data, !!options?.merge]),
      });
      for (const [path, data, merge] of staged) {
        docs.set(path, merge ? { ...docs.get(path), ...data } : data);
        writes.push(path);
      }
      return out;
    },
  };

  const claims = new Map<string, Record<string, unknown>>();
  const auth = {
    setCalls: 0,
    failNextSet: false,
    async getUser(uid: string) {
      return { customClaims: claims.get(uid) ?? null };
    },
    async setCustomUserClaims(uid: string, next: Record<string, unknown>) {
      auth.setCalls++;
      if (auth.failNextSet) {
        auth.failNextSet = false;
        throw new Error("auth/internal-error");
      }
      claims.set(uid, next);
    },
  };

  const deps: DepositGrantDeps = { db, auth, claim: "depositVerified", now: () => "NOW" };
  return { docs, writes, claims, auth, deps };
}

const input = { uid: "user_1", provider: "stripe", providerEventId: "evt_1", amountMinor: 100, currency: "usd" };
const BILLING = "users/user_1/private/billing";
const EVENT = "paymentEvents/evt_1";

describe("grantDepositWith", () => {
  it("records the event, marks billing and sets the claim, keeping the user's other claims", async () => {
    const f = fakes();
    f.claims.set("user_1", { role: "creator" });
    const result = await grantDepositWith(f.deps, input);

    assert.deepEqual(result, { outcome: "granted", claimAdded: true });
    assert.equal(f.docs.get(EVENT)?.uid, "user_1");
    assert.equal(f.docs.get(BILLING)?.depositVerified, true);
    assert.deepEqual(f.claims.get("user_1"), { role: "creator", depositVerified: true });
  });

  it("writes billing and the claim only once when the same event arrives twice", async () => {
    const f = fakes();
    await grantDepositWith(f.deps, input);
    const second = await grantDepositWith(f.deps, input);

    assert.deepEqual(second, { outcome: "already_processed", claimAdded: false });
    assert.equal(f.writes.filter((p) => p === BILLING).length, 1);
    assert.equal(f.writes.filter((p) => p === EVENT).length, 1);
    assert.equal(f.auth.setCalls, 1);
  });

  it("sets the claim on the retry when setting it failed the first time", async () => {
    const f = fakes();
    f.auth.failNextSet = true;

    // First delivery: the transaction commits, then the claim write fails, so the webhook fails.
    await assert.rejects(grantDepositWith(f.deps, input), /auth\/internal-error/);
    assert.equal(f.docs.has(EVENT), true);
    assert.equal(f.claims.get("user_1")?.depositVerified, undefined);

    // Stripe redelivers the same event: already processed, but the claim is restored.
    const retry = await grantDepositWith(f.deps, input);
    assert.deepEqual(retry, { outcome: "already_processed", claimAdded: true });
    assert.equal(f.claims.get("user_1")?.depositVerified, true);
    assert.equal(f.writes.filter((p) => p === BILLING).length, 1);
  });
});
