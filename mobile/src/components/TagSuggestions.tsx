import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { apiFetch } from "~/lib/api";
import { colors, space, type } from "~/theme";

/** The word being typed: whatever follows the last comma, space or #. */
function lastToken(text: string): string {
  const parts = text.split(/[,#\s]+/);
  return (parts[parts.length - 1] ?? "").trim();
}

/**
 * Tags already used on published works, matching the one being typed (website tag suggestions,
 * GET /api/tags/suggest). Tapping one completes the word in the field.
 */
export function TagSuggestions({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const [items, setItems] = useState<string[]>([]);
  const token = lastToken(value);

  useEffect(() => {
    if (token.length < 1) {
      setItems([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      apiFetch<{ items?: string[] }>(`/api/tags/suggest?q=${encodeURIComponent(token)}`, { auth: "required" })
        .then((d) => !cancelled && setItems((d.items ?? []).filter((tag) => tag.toLowerCase() !== token.toLowerCase())))
        .catch(() => !cancelled && setItems([]));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [token]);

  if (items.length === 0) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.row}>
      {items.map((tag) => (
        <Pressable
          key={tag}
          onPress={() => {
            const head = value.slice(0, value.length - token.length);
            onChange(`${head}${tag}, `);
          }}
          style={styles.chip}
          accessibilityRole="button"
        >
          <Text style={styles.text}>#{tag}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: space(2), paddingVertical: space(1) },
  chip: { paddingHorizontal: space(3), paddingVertical: space(2), borderRadius: 999, borderWidth: 1, borderColor: colors.line },
  text: { ...type.small, color: colors.link },
});
