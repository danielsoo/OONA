import type { Locale } from "@/i18n";
import { ApiError } from "~/lib/api";
import { appText } from "~/lib/appCopy";

/**
 * What to tell someone whose upload failed. The upload routes answer 403 "deposit_required" when
 * the uploader deposit is switched on and this account has not completed it; the server's own
 * message is Korean only and says nothing about where to go, so the app says it in the user's
 * language. Payment stays on the website: the app does not sell or link to it.
 */
export function uploadErrorMessage(err: unknown, locale: Locale, fallback: string): string {
  if (err instanceof ApiError && err.code === "deposit_required") return appText(locale, "depositRequired");
  return (err as Error | undefined)?.message || fallback;
}
