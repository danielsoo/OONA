import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from "@expo-google-fonts/inter";
import { PlayfairDisplay_400Regular, PlayfairDisplay_500Medium } from "@expo-google-fonts/playfair-display";
import { useFonts } from "expo-font";
import { DarkTheme, router, Stack, ThemeProvider, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "~/lib/auth";
import { LocaleProvider } from "~/lib/locale";
import { usePushNotifications } from "~/lib/push";
import { UnreadProvider } from "~/lib/unread";
import { colors, fonts } from "~/theme";

void SplashScreen.preventAutoHideAsync();

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.bg,
    card: colors.bg,
    text: colors.ink,
    border: colors.line,
  },
};

/** Sends signed-in users to the step they still owe: verify their email, or finish the profile. */
function useAuthGateRedirect() {
  const { gate, signOut } = useAuth();
  const segments = useSegments();
  const screen = segments[0];

  useEffect(() => {
    if (gate === "verify" && screen !== "verify-email") router.replace("/verify-email");
    else if (gate === "profile" && screen !== "signup") router.replace("/signup");
    else if (gate === "deleted") void signOut();
    else if (gate === "none" && screen === "verify-email") router.replace("/");
  }, [gate, screen, signOut]);
}

function RootStack() {
  const { loading } = useAuth();
  useAuthGateRedirect();
  usePushNotifications();
  // The site's faces (theme.ts `fonts`). If one fails to load, text falls back to the system face.
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    PlayfairDisplay_400Regular,
    PlayfairDisplay_500Medium,
  });
  const ready = !loading && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.ink,
        headerTitleStyle: { color: colors.ink, fontFamily: fonts.serif },
        contentStyle: { backgroundColor: colors.bg },
        headerBackButtonDisplayMode: "minimal",
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="watch/[ownerUid]/[workId]" options={{ title: "" }} />
      <Stack.Screen name="people/[handle]" options={{ title: "" }} />
      <Stack.Screen name="login" options={{ presentation: "modal", title: "" }} />
      <Stack.Screen name="signup" options={{ title: "" }} />
      <Stack.Screen name="verify-email" options={{ headerShown: false, gestureEnabled: false }} />
      <Stack.Screen name="my-works" options={{ title: "" }} />
      <Stack.Screen name="collab-invite/[token]" options={{ title: "" }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider value={navTheme}>
        <LocaleProvider>
          <AuthProvider>
            <UnreadProvider>
              <StatusBar style="light" />
              <RootStack />
            </UnreadProvider>
          </AuthProvider>
        </LocaleProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
