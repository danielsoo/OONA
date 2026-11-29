import { LAST_SIGN_IN_KEY, parseSignInMethod, type SignInMethod } from "@/lib/lastSignInMethod";

/** The website's copy of the last sign-in method (the app keeps its own in AsyncStorage). */
export function saveLastSignIn(method: SignInMethod): void {
  try {
    window.localStorage.setItem(LAST_SIGN_IN_KEY, method);
  } catch {
    // Private windows and blocked storage: the badge is only a convenience.
  }
}

export function loadLastSignIn(): SignInMethod | null {
  try {
    return parseSignInMethod(window.localStorage.getItem(LAST_SIGN_IN_KEY));
  } catch {
    return null;
  }
}
