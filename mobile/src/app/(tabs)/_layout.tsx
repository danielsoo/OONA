import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { Pressable, View } from "react-native";
import type { ComponentProps } from "react";
import type { ColorValue } from "react-native";
import { Avatar } from "~/components/ui";
import { useAuth } from "~/lib/auth";
import { useLocale } from "~/lib/locale";
import { useUnread } from "~/lib/unread";
import { colors, fonts } from "~/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

function icon(outline: IconName, filled: IconName) {
  return ({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) => (
    <Ionicons name={focused ? filled : outline} color={color as string} size={size} />
  );
}

/** Search, notifications and the account, kept in the header as on the website. */
function HeaderActions() {
  const { t } = useLocale();
  const { user, profile } = useAuth();
  const unread = useUnread();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 18, marginRight: 16 }}>
      <Pressable accessibilityLabel={t("nav.search")} onPress={() => router.push("/search")} hitSlop={8}>
        <Ionicons name="search-outline" size={22} color={colors.ink} />
      </Pressable>
      <Pressable accessibilityLabel={t("topBar.notifications")} onPress={() => router.push("/notifications")} hitSlop={8}>
        <Ionicons name="notifications-outline" size={22} color={colors.ink} />
        {unread.notifications > 0 ? <View style={badge} accessibilityLabel={String(unread.notifications)} /> : null}
      </Pressable>
      <Pressable accessibilityLabel={t("nav.me")} onPress={() => router.push("/me")} hitSlop={8}>
        {user ? (
          <Avatar uri={profile?.avatarUrl ?? user.photoURL} name={profile?.displayName ?? user.displayName ?? user.email ?? "?"} size={28} />
        ) : (
          <Ionicons name="person-circle-outline" size={26} color={colors.ink} />
        )}
      </Pressable>
    </View>
  );
}

const badge = { position: "absolute" as const, top: -1, right: -2, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.link, borderWidth: 1.5, borderColor: colors.bg };

function BackButton() {
  return (
    <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={8} style={{ marginLeft: 12 }}>
      <Ionicons name="chevron-back" size={26} color={colors.ink} />
    </Pressable>
  );
}

/**
 * The website's phone tab bar (src/lib/appNav.ts MOBILE_TABS): Home, Films, Upload, Society,
 * Schools. Notifications and the account sit in the header. The shorts feed, notifications and
 * the account stay in this navigator without a tab, so the tab bar remains under them.
 */
export default function TabLayout() {
  const { t, ui } = useLocale();

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontFamily: fonts.serif, fontSize: 20 },
        headerShadowVisible: false,
        headerRight: () => <HeaderActions />,
        tabBarActiveTintColor: colors.tabActive,
        tabBarInactiveTintColor: "rgba(214,228,244,0.5)",
        tabBarLabelStyle: { fontFamily: fonts.sansMedium, fontSize: 11 },
        tabBarStyle: { backgroundColor: colors.tabBar, borderTopColor: colors.tabBorder },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: ui("Home"), headerTitle: "OONA", tabBarIcon: icon("home-outline", "home") }} />
      <Tabs.Screen name="films" options={{ title: ui("Films"), tabBarIcon: icon("film-outline", "film") }} />
      <Tabs.Screen name="upload" options={{ title: t("nav.upload"), tabBarIcon: icon("add-circle-outline", "add-circle") }} />
      <Tabs.Screen name="society" options={{ title: ui("Society"), tabBarIcon: icon("people-outline", "people") }} />
      <Tabs.Screen name="schools" options={{ title: ui("Schools"), tabBarIcon: icon("school-outline", "school") }} />

      <Tabs.Screen name="discover" options={{ href: null, title: t("nav.shorts"), headerLeft: () => <BackButton /> }} />
      <Tabs.Screen
        name="notifications"
        options={{ href: null, title: t("topBar.notifications"), headerLeft: () => <BackButton />, headerRight: () => null }}
      />
      <Tabs.Screen name="me" options={{ href: null, title: t("nav.me"), headerLeft: () => <BackButton />, headerRight: () => null }} />
    </Tabs>
  );
}
