import { Stack } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import type { AccountActivityItem } from "@/types/account-activity";
import { SignInPrompt } from "~/components/SignInPrompt";
import { Loading, Message } from "~/components/ui";
import { WorkCard } from "~/components/WorkRail";
import { apiFetch } from "~/lib/api";
import { useAuth } from "~/lib/auth";
import { useLocale } from "~/lib/locale";
import { useApi } from "~/lib/useApi";
import { colors, space, type } from "~/theme";

type Tab = "likes" | "watched";

/** Seconds, ISO text, or a serialized Firestore timestamp, as the API may send `at`. */
function activityDate(at: unknown, locale: string): string | null {
  let ms: number | null = null;
  if (typeof at === "number") ms = at;
  else if (typeof at === "string") ms = Date.parse(at) || null;
  else if (at && typeof at === "object") {
    const o = at as { seconds?: number; _seconds?: number };
    const s = o.seconds ?? o._seconds;
    if (typeof s === "number") ms = s * 1000;
  }
  return ms ? new Date(ms).toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" }) : null;
}

/** Your activity (website /account, Activity): the shorts you liked and what you watched. */
export default function ActivityScreen() {
  const { user } = useAuth();
  const { t, locale } = useLocale();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>("likes");
  const path = tab === "likes" ? "/api/me/liked-promos" : "/api/me/watch-history";
  const items = useApi(user ? `activity:${tab}:${user.uid}` : null, async () => {
    const data = await apiFetch<{ items?: AccountActivityItem[] }>(path, { auth: "required" });
    return data.items ?? [];
  });
  const cardWidth = (width - space(4) * 2 - space(3)) / 2;

  if (!user) return <SignInPrompt />;

  const meta = (item: AccountActivityItem) => {
    const parts = [t(`myWorks.section.${item.section}`)];
    if (tab === "watched" && item.target) parts.push(item.target === "promo" ? t("accountProfile.targetPromo") : t("accountProfile.targetFull"));
    const date = activityDate(item.at, locale);
    if (date) parts.push(date);
    return parts.join(" · ");
  };

  return (
    <>
      <Stack.Screen options={{ title: t("accountProfile.tabActivity") }} />
      <View style={styles.tabs}>
        {(["likes", "watched"] as const).map((id) => (
          <Pressable key={id} onPress={() => setTab(id)} style={[styles.tab, tab === id && styles.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === id }}>
            <Text style={[styles.tabText, tab === id && { color: colors.ink }]}>{t(id === "likes" ? "accountProfile.tabLikes" : "accountProfile.tabWatched")}</Text>
          </Pressable>
        ))}
      </View>
      {items.loading && !items.data ? (
        <Loading />
      ) : items.error && !items.data ? (
        <Message title={t("common.retry")} body={items.error.message} />
      ) : (
        <FlatList
          style={{ backgroundColor: colors.bg }}
          data={items.data ?? []}
          numColumns={2}
          keyExtractor={(i) => `${i.ownerUid}_${i.workId}_${i.target ?? "work"}`}
          columnWrapperStyle={{ gap: space(3) }}
          contentContainerStyle={{ padding: space(4), gap: space(5) }}
          refreshControl={<RefreshControl refreshing={items.loading} onRefresh={items.refresh} tintColor={colors.ink2} />}
          ListHeaderComponent={tab === "likes" ? <Text style={styles.note}>{t("accountProfile.likesNote")}</Text> : null}
          ListEmptyComponent={<Message title={t(tab === "likes" ? "accountProfile.likesEmpty" : "accountProfile.watchedEmpty")} />}
          renderItem={({ item }) => (
            <WorkCard
              width={cardWidth}
              item={{ key: `${item.workId}_${item.target ?? "work"}`, ownerUid: item.ownerUid, workId: item.workId, title: item.title, subtitle: meta(item), thumbnailUrl: item.thumbnailUrl ?? undefined }}
            />
          )}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", gap: space(2), paddingHorizontal: space(4), paddingTop: space(3), backgroundColor: colors.bg },
  tab: { paddingHorizontal: space(4), paddingVertical: space(2), borderRadius: 999, borderWidth: 1, borderColor: colors.line },
  tabOn: { borderColor: colors.glow, backgroundColor: "rgba(26,72,108,0.45)" },
  tabText: { ...type.small, color: colors.ink3 },
  note: { ...type.small, color: colors.ink3, marginBottom: space(2) },
});
