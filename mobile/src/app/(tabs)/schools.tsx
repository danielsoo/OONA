import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { FlatList, Linking, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import type { SchoolListItem } from "@/types/school";
import { WorldOrb } from "~/components/WorldOrb";
import { Button, Loading, Message } from "~/components/ui";
import { apiFetch } from "~/lib/api";
import { appText } from "~/lib/appCopy";
import { API_BASE_URL } from "~/lib/config";
import { useLocale } from "~/lib/locale";
import { useApi } from "~/lib/useApi";
import { colors, fonts, space, type } from "~/theme";

/**
 * Schools on OONA (website /schools, GET /api/schools). The website shows every school as a world
 * in a 3D space; here the first three stand as worlds at the top, the rest follow as a ranking with
 * each school's world beside it, and the full space opens on the website.
 */
export default function SchoolsScreen() {
  const { t, ui, locale } = useLocale();
  const schools = useApi("schools", async () => {
    const data = await apiFetch<{ schools?: SchoolListItem[] }>("/api/schools?limit=50");
    return data.schools ?? [];
  });

  if (schools.loading && !schools.data) return <Loading />;
  if (schools.error && !schools.data) return <Message title={t("common.retry")} body={schools.error.message} />;
  const list = schools.data ?? [];
  const podium = list.slice(0, 3);
  const open = (s: SchoolListItem) => router.push(`/schools/${s.id}`);

  const header = (
    <View>
      <Text style={styles.eyebrow}>{ui("Schools on OONA")}</Text>
      <Text style={styles.lead}>{t("schools.directorySubtitle")}</Text>
      {podium.length ? (
        <View style={styles.podium}>
          {/* Second, first, third, so the brightest world stands in the middle. */}
          {[podium[1], podium[0], podium[2]].map((s, slot) =>
            s ? (
              <Pressable key={s.id} onPress={() => open(s)} style={[styles.podiumItem, slot === 1 && { marginTop: -space(4) }]} accessibilityRole="button" accessibilityLabel={s.name}>
                <WorldOrb id={s.id} size={slot === 1 ? 132 : 88} />
                <Text style={styles.podiumRank}>{list.indexOf(s) + 1}</Text>
                <Text style={styles.podiumName} numberOfLines={2}>
                  {s.name}
                </Text>
                <Text style={styles.meta}>{t("schools.workCount", { count: s.workCount ?? 0 })}</Text>
              </Pressable>
            ) : (
              <View key={slot} style={styles.podiumItem} />
            )
          )}
        </View>
      ) : null}
      <Button
        variant="secondary"
        label={appText(locale, "openSchoolsSpace")}
        onPress={() => void WebBrowser.openBrowserAsync(`${API_BASE_URL}/schools`)}
      />
      <View style={{ height: space(4) }} />
    </View>
  );

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingBottom: space(10) }}
      data={list.slice(3)}
      keyExtractor={(s) => s.id}
      refreshControl={<RefreshControl refreshing={schools.loading} onRefresh={schools.refresh} tintColor={colors.ink2} />}
      ListHeaderComponent={header}
      ListEmptyComponent={list.length ? null : <Message title={t("schools.empty")} />}
      renderItem={({ item, index }) => (
        <Pressable onPress={() => open(item)} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
          <Text style={styles.rank}>{index + 4}</Text>
          <WorldOrb id={item.id} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.meta}>{t("schools.workCount", { count: item.workCount ?? 0 })}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.ink4} />
        </Pressable>
      )}
      ListFooterComponent={
        <Text style={styles.credit} onPress={() => void Linking.openURL("https://www.solarsystemscope.com/textures/")}>
          {appText(locale, "planetMapsCredit")}
        </Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  eyebrow: { ...type.eyebrow, color: colors.eyebrow, paddingHorizontal: space(4), paddingTop: space(4) },
  lead: { ...type.body, color: colors.ink3, paddingHorizontal: space(4), paddingTop: space(2) },
  podium: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", paddingHorizontal: space(3), paddingTop: space(10), paddingBottom: space(6) },
  podiumItem: { flex: 1, alignItems: "center", gap: space(1) },
  podiumRank: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 26, color: colors.ink, marginTop: space(2) },
  podiumName: { ...type.small, color: colors.ink, textAlign: "center", fontFamily: fonts.sansMedium, paddingHorizontal: space(1) },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space(3),
    paddingHorizontal: space(4),
    paddingVertical: space(3),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rank: { fontFamily: fonts.serif, fontSize: 17, color: colors.ink3, width: 28, textAlign: "center" },
  name: { ...type.body, color: colors.ink, fontFamily: fonts.sansMedium },
  meta: { ...type.small, color: colors.ink3, textAlign: "center" },
  credit: { ...type.small, fontSize: 11, color: colors.ink4, textAlign: "center", padding: space(5) },
});
