import type { ExpoConfig } from "expo/config";

/**
 * OONA native app (iOS + Android).
 *
 * Secrets and per-environment values come from EXPO_PUBLIC_* variables
 * (see .env.example). The Google Sign-In config plugin needs the iOS URL
 * scheme from GoogleService-Info.plist, so it is only added once that value
 * is set; until then Google sign-in is hidden in the app.
 */
// REVERSED_CLIENT_ID of the "OONA iOS" app in GoogleService-Info.plist (a public identifier).
const googleIosUrlScheme =
  process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME || "com.googleusercontent.apps.851921350051-ft8mnl8givsd7mgbgr1h7jkq8l06aurv";
/** Website host whose links open the app (served files: src/app/.well-known/*). */
const appLinkHost = process.env.APP_LINK_HOST || "xiio.vercel.app";
// Trailing slashes: Android matches by prefix, so "/p" alone would also catch "/people" or "/privacy".
const appLinkPaths = ["/watch/", "/people/", "/collab-invite/", "/messages/", "/p/", "/projects/"];

const plugins: ExpoConfig["plugins"] = [
  "expo-router",
  [
    "expo-splash-screen",
    {
      image: "./assets/splash-icon.png",
      imageWidth: 220,
      resizeMode: "contain",
      backgroundColor: "#07111b",
    },
  ],
  "expo-video",
  "expo-secure-store",
  "expo-font",
  "expo-localization",
  "expo-apple-authentication",
  ["expo-notifications", { color: "#3D7DFF" }],
  [
    "expo-image-picker",
    {
      photosPermission: "OONA opens your photo library so you can choose films, trailers and images to upload.",
      cameraPermission: "OONA uses the camera when you choose to record a video or take a profile photo.",
      microphonePermission: "OONA uses the microphone when you record a video to upload.",
    },
  ],
];

if (googleIosUrlScheme) {
  plugins.push(["@react-native-google-signin/google-signin", { iosUrlScheme: googleIosUrlScheme }]);
}

const config: ExpoConfig = {
  name: "OONA",
  slug: "oona",
  scheme: "oona",
  version: "1.0.0",
  orientation: "default",
  icon: "./assets/icon.png",
  userInterfaceStyle: "dark",
  backgroundColor: "#07111b",
  ios: {
    // Store identifier: cannot change after the first App Store upload.
    bundleIdentifier: "com.younsoopark.oona",
    supportsTablet: true,
    usesAppleSignIn: true,
    associatedDomains: [`applinks:${appLinkHost}`],
    config: { usesNonExemptEncryption: false },
  },
  android: {
    // Store identifier: cannot change after the first Play upload.
    package: "com.younsoopark.oona",
    adaptiveIcon: {
      backgroundColor: "#07111b",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: appLinkPaths.map((pathPrefix) => ({ scheme: "https", host: appLinkHost, pathPrefix })),
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
  },
  plugins,
  // The EAS project @yountory/oona (builds and push tokens); EAS_PROJECT_ID overrides.
  owner: "yountory",
  extra: { eas: { projectId: process.env.EAS_PROJECT_ID || "a6163e1e-1116-4ca7-8cf5-06b998516e9a" } },
  experiments: {
    typedRoutes: true,
  },
};

export default config;
