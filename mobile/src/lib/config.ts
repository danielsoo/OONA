/** Values bundled from EXPO_PUBLIC_* variables (see .env.example). */
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || "https://xiio.vercel.app").replace(/\/$/, "");

/**
 * An image address the app can load. The website stores some images as paths on itself, such as
 * the profile picture presets ("/images/avatars/film-reel.webp"); those resolve against the site.
 */
export function siteAssetUri(uri: string): string {
  return uri.startsWith("/") && !uri.startsWith("//") ? `${API_BASE_URL}${uri}` : uri;
}

/**
 * The website's Firebase web app (project xiio-9d86b, "XIIO" web app in the Firebase console),
 * so the app signs in to the same accounts. These are public: the website ships the same values
 * in its pages. EXPO_PUBLIC_* variables override them (for another project).
 */
export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "AIzaSyABisw0KcR0mAy5w7TOBZeQkouy0NLxWz4",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || "xiio-9d86b.firebaseapp.com",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "xiio-9d86b",
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || "xiio-9d86b.firebasestorage.app",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "851921350051",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || "1:851921350051:web:cd1c68f21f90e2a1a97e16",
};

/** The website's named Firestore database ("xiio", docs/school-email-registry.md). */
export const firestoreDatabaseId = process.env.EXPO_PUBLIC_FIREBASE_FIRESTORE_DATABASE_ID?.trim() || "xiio";

/** The "OONA iOS" app in the same Firebase project (GoogleService-Info.plist); public identifiers. */
const GOOGLE_IOS_CLIENT_ID = "851921350051-ft8mnl8givsd7mgbgr1h7jkq8l06aurv.apps.googleusercontent.com";

export const googleSignInConfig = {
  /** Firebase > Authentication > Google > Web SDK configuration > Web client ID. */
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || "851921350051-elbrq16sht3ngike43820sniojpmo5f0.apps.googleusercontent.com",
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || GOOGLE_IOS_CLIENT_ID,
  /** The native module is linked by the config plugin, which app.config.ts always adds now. */
  enabled: true,
};
