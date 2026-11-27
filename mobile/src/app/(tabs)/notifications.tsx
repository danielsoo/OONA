import { router, useNavigation } from "expo-router";
import { useLayoutEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, SectionList, StyleSheet, Text, View } from "react-native";
import type { NotificationListItem, NotificationType } from "@/types/notification";
import { formatDmTime } from "@/lib/dm/formatDmTime";
import { SignInPrompt } from "~/components/SignInPrompt";
import { Avatar, Loading, Message } from "~/components/ui";
import { appText } from "~/lib/appCopy";
import { useAuth } from "~/lib/auth";
import { loadNotifications, markAllNotificationsRead } from "~/lib/feeds";
import { useLocale } from "~/lib/locale";
import { useUnread } from "~/lib/unread";
import { useApi } from "~/lib/useApi";
import { colors, space, type } from "~/theme";

/** Routes that already exist in the app; anything else stays on this screen for now. */
function openTarget(path: string, type?: string) {
  if (type?.startsWith("business_invite")) {
    router.push("/invites");
    return;
  }
  if (["/watch/", "/people/", "/messages", "/collab-invite/"].some((prefix) => path.startsWith(prefix))) {
    router.push(path as never);
  }
}

type FilterId = "all" | "collaborations" | "connections" | "works" | "system";

/** The website's categories (src/app/notifications/page.tsx). */
function categoryFor(type: NotificationType): Exclude<FilterId, "all"> {
  if (type.startsWith("business_invite")) return "collaborations";
  if (type === "new_follower") return "connections";
  if (type === "work_approve" || type === "work_reject") return "works";
  return "system";
}

function isRecent(createdAt: string | null | undefined): boolean {
  if (!createdAt) return true;
  const time = Date.parse(createdAt);
  return Number.isNaN(time) || Date.now() - time < 24 * 60 * 60 * 1000;
}

/** Notifications (website /notifications): by category, today and earlier, marked read on request. */
export default function NotificationsScreen() {
  const { user } = useAuth();
  const { t, ui, locale } = useLocale();
  const unread = useUnread();
  const navigation = useNavigation();
  const list = useApi(user ? `notifications:${user.uid}` : null, () => loadNotifications());
  const [filter, setFilter] = useState<FilterId>("all");
  const [marking, setMarking] = useState(false);
  const items = useMemo(() => list.data ?? [], [list.data]);
  const anyUnread = items.some((n) => !n.read);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () =>
        anyUnread ? (
          <Text
            onPress={async () => {
              if (marking) return;
              setMarking(true);
              try {
                await markAllNotificationsRead();
                await list.refresh();
                unread.refresh();
              } catch {
                /* keep the list as it is */
              } finally {
                setMarking(false);
              }
            }}
            style={{ ...type.small, color: colors.link, marginRight: 16, opacity: marking ? 0.5 : 1 }}
          >
            ✓ {t("notifications.markAllRead")}
          </Text>
        ) : null,
    });
  }, [navigation, anyUnread, marking, list, unread, t]);

  if (!user) return <SignInPrompt />;
  if (list.loading && !list.data) return <Loading />;
  if (list.error && !list.data) return <Message title={t("common.retry")} body={list.error.message} />;

  const filters: { id: FilterId; label: string }[] = [
    { id: "all", label: appText(locale, "filterAll") },
    { id: "collaborations", label: ui("Collaborations") },
    { id: "connections", label: ui("Connections") },
    { id: "works", label: appText(locale, "filterWorks") },
    { id: "system", label: appText(locale, "filterSystem") },
  ];
  const shown = items.filter((n) => filter === "all" || categoryFor(n.type) === filter);
  const sections = [
    { title: ui("Today"), data: shown.filter((n) => isRecent(n.createdAt)) },
    { title: ui("Earlier this week"), data: shown.filter((n) => !isRecent(n.createdAt)) },
  ].filter((s) => s.data.length > 0);

  const row = (item: NotificationListItem) => (
    <Pressable onPress={() => openTarget(item.targetPath, item.type)} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <Avatar uri={item.actorAvatarUrl} name={item.actorDisplayName} size={40} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.text, !item.read && { color: colors.ink }]} numberOfLines={2}>
          {t(`notifications.items.${item.type}`, {
            workTitle: item.workTitle ?? "",
            actorName: item.actorDisplayName ?? "",
            preview: item.messagePreview ?? "",
            roomName: item.roomName ?? "",
          })}
        </Text>
        {item.createdAt ? <Text style={styles.time}>{formatDmTime(item.createdAt, locale)}</Text> : null}
      </View>
      {!item.read ? <View style={styles.dot} /> : null}
    </Pressable>
  );

  return (
    <SectionList
      style={{ backgroundColor: colors.bg }}
      sections={sections}
      keyExtractor={(item) => item.id}
      stickySectionHeadersEnabled={false}
      refreshControl={<RefreshControl refreshing={list.loading} onRefresh={list.refresh} tintColor={colors.ink2} />}
      ListHeaderComponent={
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {filters.map((f) => (
            <Pressable key={f.id} onPress={() => setFilter(f.id)} style={[styles.chip, filter === f.id && styles.chipOn]} accessibilityState={{ selected: filter === f.id }}>
              <Text style={[styles.chipText, filter === f.id && { color: colors.ink }]}>{f.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      }
      renderSectionHeader={({ section }) => <Text style={styles.group}>{section.title}</Text>}
      renderItem={({ item }) => row(item)}
      ListEmptyComponent={<Message title={t("notifications.empty")} />}
    />
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space(3),
    paddingHorizontal: space(4),
    paddingVertical: space(3),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  text: { ...type.body, color: colors.ink2 },
  time: { ...type.small, color: colors.ink4, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.link },
  filters: { gap: space(2), paddingHorizontal: space(4), paddingVertical: space(3) },
  chip: { paddingHorizontal: space(3), paddingVertical: space(2), borderRadius: 999, borderWidth: 1, borderColor: colors.line },
  chipOn: { borderColor: colors.glow, backgroundColor: "rgba(26,72,108,0.45)" },
  chipText: { ...type.small, color: colors.ink3 },
  group: { ...type.eyebrow, color: colors.eyebrow, paddingHorizontal: space(4), paddingTop: space(4), paddingBottom: space(2) },
});
