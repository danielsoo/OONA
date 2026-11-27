import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { SchoolSuggestion } from "@/types/school";
import { apiFetch } from "~/lib/api";
import { useLocale } from "~/lib/locale";
import { colors, radius, space, type } from "~/theme";

export type PickedSchool = { id: string; name: string } | null;

/** Find a school by name (website SchoolPicker, GET /api/schools/suggest); the chosen one shows as a chip. */
export function SchoolPicker({ value, onChange, disabled = false }: { value: PickedSchool; onChange: (school: PickedSchool) => void; disabled?: boolean }) {
  const { t } = useLocale();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SchoolSuggestion[]>([]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      apiFetch<{ items?: SchoolSuggestion[] }>(`/api/schools/suggest?q=${encodeURIComponent(q)}`, { auth: "required" })
        .then((d) => !cancelled && setResults(d.items ?? []))
        .catch(() => !cancelled && setResults([]));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  if (value) {
    return (
      <Pressable onPress={() => onChange(null)} disabled={disabled} style={styles.chip} accessibilityRole="button">
        <Text style={styles.chipText}>{value.name} ✕</Text>
      </Pressable>
    );
  }
  return (
    <View style={{ gap: space(2) }}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t("uploader.schoolPickerPlaceholder")}
        placeholderTextColor={colors.ink4}
        editable={!disabled}
        autoCorrect={false}
        style={styles.input}
      />
      <Text style={styles.hint}>{t("uploader.schoolPickerHint")}</Text>
      {results.slice(0, 6).map((s) => (
        <Pressable
          key={s.id}
          onPress={() => {
            onChange({ id: s.id, name: s.name });
            setQuery("");
          }}
          style={{ paddingVertical: space(2) }}
          accessibilityRole="button"
        >
          <Text style={{ ...type.body, color: colors.ink }}>{s.name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { alignSelf: "flex-start", paddingHorizontal: space(4), paddingVertical: space(2), borderRadius: 999, borderWidth: 1, borderColor: colors.glow, backgroundColor: "rgba(26,72,108,0.45)" },
  chipText: { ...type.small, color: colors.ink },
  hint: { ...type.small, color: colors.ink3 },
  input: { ...type.body, color: colors.ink, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: space(4), minHeight: 48 },
});
