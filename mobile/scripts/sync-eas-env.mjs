#!/usr/bin/env node
/**
 * Copies the website's public config into the app's EAS "production" environment, so a build
 * gets Firebase and the API address. The website's NEXT_PUBLIC_* values become the app's
 * EXPO_PUBLIC_* ones (they are bundled into both, so they are public, not secrets).
 *
 * From the repository root, on a computer signed in to Vercel and to Expo:
 *   npx vercel link
 *   npx vercel env pull .env.vercel.local --environment=production
 *   cd mobile && node scripts/sync-eas-env.mjs ../.env.vercel.local
 *
 * Add --dry-run to only print which names would be set.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const [file, ...flags] = process.argv.slice(2);
const dryRun = flags.includes("--dry-run");
if (!file) {
  console.error("Usage: node scripts/sync-eas-env.mjs <path to the website's env file> [--dry-run]");
  process.exit(1);
}

/** Website name → app name. */
const MAP = {
  NEXT_PUBLIC_FIREBASE_API_KEY: "EXPO_PUBLIC_FIREBASE_API_KEY",
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "EXPO_PUBLIC_FIREBASE_PROJECT_ID",
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET",
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  NEXT_PUBLIC_FIREBASE_APP_ID: "EXPO_PUBLIC_FIREBASE_APP_ID",
  NEXT_PUBLIC_FIREBASE_FIRESTORE_DATABASE_ID: "EXPO_PUBLIC_FIREBASE_FIRESTORE_DATABASE_ID",
  NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID: "EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID",
};

const env = {};
for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
  const m = raw.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (!m) continue;
  let value = m[2];
  if (/^".*"$/.test(value) || /^'.*'$/.test(value)) value = value.slice(1, -1);
  env[m[1]] = value.replace(/\\n$/, "").trim();
}

const out = {};
for (const [from, to] of Object.entries(MAP)) if (env[from]) out[to] = env[from];
out.EXPO_PUBLIC_API_BASE_URL = env.EXPO_PUBLIC_API_BASE_URL || "https://xiio.vercel.app";

const missing = Object.keys(MAP)
  .filter((k) => k.includes("FIREBASE") && !k.includes("DATABASE_ID"))
  .filter((k) => !env[k]);
if (missing.length) {
  console.error(`Missing in ${file}: ${missing.join(", ")}`);
  process.exit(1);
}

for (const [name, value] of Object.entries(out)) {
  console.log(`${dryRun ? "would set" : "setting"} ${name}`);
  if (dryRun) continue;
  execFileSync(
    "npx",
    ["eas-cli", "env:create", "--environment", "production", "--name", name, "--value", value, "--visibility", "plaintext", "--scope", "project", "--force", "--non-interactive"],
    { stdio: "inherit" }
  );
}
console.log(dryRun ? "Dry run: nothing was changed." : "Done. The next production build uses these values.");
