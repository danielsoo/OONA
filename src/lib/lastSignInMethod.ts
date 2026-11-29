/**
 * The way someone last signed in on this device (website and app alike), so the sign-in screen
 * can mark that button "Last used". Kept on the device only: it says nothing about the account.
 */
export const SIGN_IN_METHODS = ["email", "google", "apple", "kakao", "naver"] as const;
export type SignInMethod = (typeof SIGN_IN_METHODS)[number];

/** localStorage on the website, AsyncStorage in the app. */
export const LAST_SIGN_IN_KEY = "oona:lastSignInMethod";

export function parseSignInMethod(value: unknown): SignInMethod | null {
  return typeof value === "string" && (SIGN_IN_METHODS as readonly string[]).includes(value)
    ? (value as SignInMethod)
    : null;
}
