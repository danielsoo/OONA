import { router, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { formatDmTime } from "@/lib/dm/formatDmTime";
import { SignInPrompt } from "~/components/SignInPrompt";
import { Avatar, Button, Loading, Message } from "~/components/ui";
import { useAuth } from "~/lib/auth";
import { searchPeople, type PersonCard } from "~/lib/discovery";
import { useLocale } from "~/lib/locale";
import { loadInbox, openThreadWith } from "~/lib/messages";
import { useApi } from "~/lib/useApi";
import { usePolling } from "~/lib/usePolling";
import { colors, fonts, radius, space, type } from "~/theme";

type Row = {
  key: string;
  href: string;
  title: string;
  avatarUrl: string | null;
  preview: string;
  mine: boolean;
  at: string | null;
  unread: boolean;
  /** For search: the other person's handle, when there is one. */
  handle: string | null;
  /** Who wrote last (null before anyone has), for Requests. */
  lastSenderUid: string | null;
};

type Tab = "messages" | "groups" | "requests" | "invites";

/** Start a conversation with anyone (website DmNewMessageModal): search people, open the thread. */
function NewMessageSheet({ visible, myUid, onClose }: { visible: boolean; myUid: string; onClose: () => void }) {
  const { t } = useLocale();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PersonCard[]>([]);
  const [searching, setSearching] = useState(false);
  const [starting, setStarting] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    const q = query.trim();
    if (q.length < 1) {
      setResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      searchPeople(q)
        .then((people) => !cancelled && setResults(people.filter((p) => p.uid !== myUid).slice(0, 12)))
        .catch(() => !cancelled && setResults([]))
        .finally(() => !cancelled && setSearching(false));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, visible, myUid]);

  async function start(person: PersonCard) {
    if (starting) return;
    setStarting(person.uid);
    try {
      const threadId = await openThreadWith(person.uid);
      onClose();
      setQuery("");
      router.push(`/messages/${threadId}`);
    } catch {
      /* stay open to try again */
    } finally {
      setStarting(null);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: space(4), gap: space(3) }}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>{t("dm.newMessage.title")}</Text>
          <Text style={styles.link} onPress={onClose}>{t("common.cancel")}</Text>
        </View>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t("dm.newMessage.searchPlaceholder")}
          placeholderTextColor={colors.ink4}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.search}
        />
        <FlatList
          data={results}
          keyExtractor={(p) => p.uid}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            query.trim() ? <Text style={styles.preview}>{searching ? t("common.loading") : t("dm.newMessage.noResults")}</Text> : null
          }
          renderItem={({ item }) => (
            <Pressable onPress={() => void start(item)} style={styles.row} accessibilityRole="button">
              <Avatar uri={item.avatarUrl} name={item.displayName} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.title} numberOfLines={1}>{item.displayName}</Text>
                <Text style={styles.preview}>@{item.handle}</Text>
              </View>
              <Text style={styles.link}>{starting === item.uid ? t("dm.newMessage.starting") : t("dm.newMessage.start")}</Text>
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

/**
 * Inbox (website /messages): All for one-to-one conversations, Projects for group rooms,
 * Requests for conversations where the other person wrote last, and Invites; with search and a
 * way to start a conversation with anyone.
 */
export default function InboxScreen() {
  const { user } = useAuth();
  const { t, locale } = useLocale();
  const inbox = useApi(user ? `inbox:${user.uid}` : null, loadInbox);
  usePolling(inbox.refresh, 15000, Boolean(user));
  const [tab, setTab] = useState<Tab>("messages");
  const [search, setSearch] = useState("");
  const [composing, setComposing] = useState(false);

  if (!user) return <SignInPrompt />;
  if (inbox.loading && !inbox.data) return <Loading />;
  if (inbox.error && !inbox.data) return <Message title={t("common.retry")} body={inbox.error.message} />;

  const threads: Row[] = (inbox.data?.threads ?? []).map((th) => ({
    key: `t:${th.threadId}`,
    href: `/messages/${th.threadId}`,
    title: th.otherDisplayName,
    avatarUrl: th.otherAvatarUrl,
    preview: th.lastMessagePreview,
    mine: th.lastSenderUid === user.uid,
    at: th.lastMessageAt,
    unread: th.unread,
    handle: th.otherHandle,
    lastSenderUid: th.lastSenderUid ?? null,
  }));
  const rooms: Row[] = (inbox.data?.rooms ?? []).map((r) => ({
    key: `r:${r.roomId}`,
    href: `/messages/rooms/${r.roomId}`,
    title: r.name,
    avatarUrl: r.memberPreview[0]?.avatarUrl ?? null,
    preview: r.lastMessagePreview,
    mine: r.lastSenderUid === user.uid,
    at: r.lastMessageAt,
    unread: r.unread,
    handle: null,
    lastSenderUid: r.lastSenderUid ?? null,
  }));
  const byTab =
    tab === "groups"
      ? rooms
      : tab === "requests"
        ? threads.filter((r) => r.lastSenderUid !== null && !r.mine)
        : threads;
  const q = search.trim().toLowerCase();
  const rows = (q ? byTab.filter((r) => [r.title, r.handle ?? "", r.preview].some((v) => v.toLowerCase().includes(q))) : byTab).sort((a, b) =>
    (b.at ?? "").localeCompare(a.at ?? "")
  );

  const tabs: Tab[] = ["messages", "groups", "requests", "invites"];

  return (
    <>
      <Stack.Screen
        options={{
          title: t("dm.inboxTitle"),
          headerRight: () => (
            <Text onPress={() => setComposing(true)} style={[styles.link, { marginRight: 4 }]} accessibilityRole="button">
              {t("dm.inbox.newMessage")}
            </Text>
          ),
        }}
      />
      <NewMessageSheet visible={composing} myUid={user.uid} onClose={() => setComposing(false)} />
      <FlatList
        style={{ backgroundColor: colors.bg }}
        data={rows}
        keyExtractor={(r) => r.key}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={inbox.loading} onRefresh={inbox.refresh} tintColor={colors.ink2} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
              {tabs.map((id) => (
                <Pressable
                  key={id}
                  onPress={() => (id === "invites" ? router.push("/invites") : setTab(id))}
                  style={[styles.chip, tab === id && styles.chipOn]}
                  accessibilityState={{ selected: tab === id }}
                >
                  <Text style={[styles.chipText, tab === id && { color: colors.ink }]}>{t(`dm.tabs.${id}`)}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={t("dm.inbox.searchPlaceholder")}
              placeholderTextColor={colors.ink4}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.search}
            />
            {tab === "groups" ? <Button label={t("dm.rooms.newRoom")} variant="secondary" onPress={() => router.push("/messages/new-room")} /> : null}
          </View>
        }
        ListEmptyComponent={
          tab === "requests" ? (
            <Message title={t("dm.tabs.requestsEmpty")} />
          ) : (
            <Message title={t("dm.inbox.emptyTitle")} body={t("dm.inbox.emptyLead")} />
          )
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(item.href as never)} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
            <Avatar uri={item.avatarUrl} name={item.title} size={48} />
            <View style={{ flex: 1 }}>
              <View style={styles.topLine}>
                <Text style={[styles.title, item.unread && { fontFamily: fonts.sansSemiBold }]} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.time}>{formatDmTime(item.at, locale)}</Text>
              </View>
              <Text style={[styles.preview, item.unread && { color: colors.ink }]} numberOfLines={1}>
                {item.mine ? `${t("dm.inbox.youPrefix")} ` : ""}
                {item.preview}
              </Text>
            </View>
            {item.unread ? <View style={styles.dot} /> : null}
          </Pressable>
        )}
      />
    </>
  );
}

const styles = StyleSheet.create({
  header: { padding: space(4), gap: space(3) },
  chip: { paddingHorizontal: space(4), paddingVertical: space(2), borderRadius: 999, borderWidth: 1, borderColor: colors.line },
  chipOn: { borderColor: colors.glow, backgroundColor: "rgba(26,72,108,0.45)" },
  chipText: { ...type.small, color: colors.ink3 },
  search: { ...type.body, color: colors.ink, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: space(4), minHeight: 44 },
  link: { ...type.small, color: colors.link },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space(2) },
  sheetTitle: { ...type.h2, color: colors.ink },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space(3),
    paddingHorizontal: space(4),
    paddingVertical: space(3),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  topLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space(2) },
  title: { ...type.body, color: colors.ink, flex: 1 },
  time: { ...type.small, color: colors.ink4 },
  preview: { ...type.small, color: colors.ink3, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.link },
});
