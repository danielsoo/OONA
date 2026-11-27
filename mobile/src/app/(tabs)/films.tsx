import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import type { WorkSection } from "@/types/work";
import { SECTIONS, SectionGrid } from "~/components/SectionGrid";
import { useLocale } from "~/lib/locale";
import { colors, space, type } from "~/theme";

/** The Films tab: Films, Series and Shows side by side, as the website's CatalogTabs. */
export default function FilmsScreen() {
  const { t } = useLocale();
  const [section, setSection] = useState<WorkSection>("movies");
  const label = (s: WorkSection) => (s === "movies" ? t("nav.films") : t(`nav.${s}`));

  const switcher = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {SECTIONS.map((s) => (
        <Pressable
          key={s}
          onPress={() => setSection(s)}
          accessibilityRole="tab"
          accessibilityState={{ selected: section === s }}
          style={[styles.tab, section === s && styles.tabOn]}
        >
          <Text style={[styles.tabText, section === s && styles.tabTextOn]}>{label(s)}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );

  return <SectionGrid key={section} section={section} header={switcher} />;
}

const styles = StyleSheet.create({
  row: { gap: space(2), paddingHorizontal: space(4) },
  tab: { paddingHorizontal: space(4), paddingVertical: space(2), borderRadius: 999, borderWidth: 1, borderColor: colors.line },
  tabOn: { borderColor: colors.glow, backgroundColor: "rgba(26,72,108,0.45)" },
  tabText: { ...type.small, color: colors.ink3 },
  tabTextOn: { color: colors.ink },
});
