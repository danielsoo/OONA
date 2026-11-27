import { Stack, useLocalSearchParams } from "expo-router";
import type { WorkSection } from "@/types/work";
import { SECTIONS, SectionGrid } from "~/components/SectionGrid";
import { useLocale } from "~/lib/locale";

/** One section's full list, opened from a home rail's "View all". */
export default function SectionScreen() {
  const params = useLocalSearchParams<{ section: string }>();
  const section: WorkSection = SECTIONS.includes(params.section as WorkSection) ? (params.section as WorkSection) : "movies";
  const { t } = useLocale();
  return (
    <>
      <Stack.Screen options={{ title: t(`nav.${section}`) }} />
      <SectionGrid section={section} />
    </>
  );
}
