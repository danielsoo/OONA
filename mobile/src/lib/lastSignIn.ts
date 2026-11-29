import AsyncStorage from "@react-native-async-storage/async-storage";
import { LAST_SIGN_IN_KEY, parseSignInMethod, type SignInMethod } from "@/lib/lastSignInMethod";

/** The app's copy of the last sign-in method, as the website keeps one (lib/lastSignInStore.ts). */
export function saveLastSignIn(method: SignInMethod): void {
  void AsyncStorage.setItem(LAST_SIGN_IN_KEY, method).catch(() => {});
}

export async function loadLastSignIn(): Promise<SignInMethod | null> {
  try {
    return parseSignInMethod(await AsyncStorage.getItem(LAST_SIGN_IN_KEY));
  } catch {
    return null;
  }
}
