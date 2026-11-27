import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, Stack } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { PersonRow } from "~/components/PersonRow";
import { WorkCard } from "~/components/WorkRail";
import { searchPeople, type PersonCard } from "~/lib/discovery";
import { loadCatalog, loadTopSchools } from "~/lib/feeds";
import { useLocale } from "~/lib/locale";
import { useApi } from "~/lib/useApi";
import { colors, radius, space, type } from "~/theme";

/** Recent searches kept on the device, as the website keeps them in the browser (SearchPage.tsx). */
const RECENT_KEY = "oona:recentSearches";
const MAX_RECENT = 8;

async function loadRecent(): Promise<string[]> {
  try {
    const parsed = JSON.parse((await AsyncStorage.getItem(RECENT_KEY)) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

async function saveRecent(term: string): Promise<string[]> {
  const trimmed = term.trim();
  const existing = await loadRecent();
  if (!trimmed) return existing;
  const next = [trimmed, ...existing.filter((s) => s.toLowerCase() !== trimmed.toLowerCase())].slice(0, MAX_RECENT);
  await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {});
  return next;
}

/**
 * Search (website /search): titles are matched on the catalog feeds, schools on the schools list,
 * people through GET /api/discover/people?q=, 300ms after typing stops; recent searches show
 * before anything is typed.
 */
export default function SearchScreen() {
  const { t } = useLocale();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [people, setPeople] = useState<PersonCard[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const schools = useApi("search-schools", () => loadTopSchools(50));

  useEffect(() => {
    void loadRecent().then(setRecent);
  }, []);
  const remember = () => void saveRecent(query).then(setRecent);

  const catalog = useApi("search-catalog", async () => {
    const [m, s, e] = await Promise.all([loadCatalog("movies", 30), loadCatalog("series", 30), loadCatalog("entertainment", 30)]);
    return [...m, ...s, ...e];
  });

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim().toLowerCase()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (debounced.length < 2) {
      setPeople([]);
      return;
    }
    let cancelled = false;
    searchPeople(debounced)
      .then((p) => !cancelled && setPeople(p))
      .catch(() => !cancelled && setPeople([]));
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  const schoolResults = useMemo(
    () =>
      debounced
        ? (schools.data ?? []).filter((s) => s.name.toLowerCase().includes(debounced) || (s.shortName ?? "").toLowerCase().includes(debounced)).slice(0, 10)
        : [],
    [schools.data, debounced]
  );

  const titles = useMemo(
    () => (debounced ? (catalog.data ?? []).filter((w) => w.title.toLowerCase().includes(debounced)).slice(0, 20) : []),
    [catalog.data, debounced]
  );

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: space(10) }}>
      <Stack.Screen options={{ title: t("search.title") }} />
      <View style={{ padding: space(4) }}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t("search.placeholder")}
          placeholderTextColor={colors.ink4}
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={remember}
          style={styles.input}
        />
      </View>

      {!debounced ? (
        recent.length > 0 ? (
          <View style={{ paddingHorizontal: space(4), gap: space(3) }}>
            <Text style={styles.label}>{t("search.recentLabel")}</Text>
            <View style={styles.recentRow}>
              {recent.map((term) => (
                <Pressable key={term} onPress={() => setQuery(term)} style={styles.recent} accessibilityRole="button">
                  <Text style={styles.recentText}>{term}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          <Text style={styles.prompt}>{t("search.prompt")}</Text>
        )
      ) : null}
      {debounced && titles.length === 0 && people.length === 0 && schoolResults.length === 0 ? <Text style={styles.prompt}>{t("search.noResults")}</Text> : null}

      {titles.length > 0 ? (
        <View style={{ marginBottom: space(6) }}>
          <Text style={styles.section}>{t("search.titlesLabel")}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space(4), gap: space(3) }}>
            {titles.map((w) => (
              <WorkCard
                key={`${w.ownerUid}:${w.workId}`}
                item={{ key: w.workId, ownerUid: w.ownerUid, workId: w.workId, title: w.title, subtitle: w.director, thumbnailUrl: w.thumbnailUrl }}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {schoolResults.length > 0 ? (
        <View style={{ marginBottom: space(6) }}>
          <Text style={styles.section}>{t("ui.search.schools")}</Text>
          {schoolResults.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => {
                remember();
                router.push(`/schools/${s.id}`);
              }}
              style={styles.schoolRow}
              accessibilityRole="button"
            >
              <Text style={styles.schoolName} numberOfLines={1}>{s.name}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {people.length > 0 ? (
        <View>
          <Text style={styles.section}>{t("search.peopleLabel")}</Text>
          {people.map((p) => (
            <PersonRow key={p.uid} person={p} />
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  input: {
    ...type.body,
    color: colors.ink,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    paddingHorizontal: space(4),
    minHeight: 48,
  },
  prompt: { ...type.body, color: colors.ink3, textAlign: "center", padding: space(8) },
  section: { ...type.eyebrow, color: colors.eyebrow, paddingHorizontal: space(4), marginBottom: space(3) },
  label: { ...type.eyebrow, color: colors.eyebrow },
  recentRow: { flexDirection: "row", flexWrap: "wrap", gap: space(2) },
  recent: { paddingHorizontal: space(4), paddingVertical: space(2), borderRadius: 999, borderWidth: 1, borderColor: colors.line },
  recentText: { ...type.small, color: colors.ink2 },
  schoolRow: { paddingHorizontal: space(4), paddingVertical: space(3), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  schoolName: { ...type.body, color: colors.ink },
});
