import { Image } from "expo-image";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AVATAR_PRESET_GROUPS } from "@/lib/avatarPresets";
import { Button } from "~/components/ui";
import { siteAssetUri } from "~/lib/config";
import { useLocale } from "~/lib/locale";
import { colors, space, type } from "~/theme";

/**
 * The website's profile photo dialog (src/components/account/AvatarChangeDialog.tsx): upload a
 * photo, or pick one of the drawn presets. The preset paths are the server's allowlist
 * (src/lib/avatarPresets.ts), so the chosen string is saved exactly as it is.
 */
export function AvatarPicker({
  visible,
  current,
  busy,
  onUpload,
  onPick,
  onClose,
}: {
  visible: boolean;
  current: string | null;
  busy: boolean;
  onUpload: () => void;
  onPick: (presetSrc: string) => void;
  onClose: () => void;
}) {
  const { t, ui } = useLocale();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.body}>
        <Text style={styles.title}>{t("profile.photo.title")}</Text>
        <Button label={ui("Upload a photo")} onPress={onUpload} loading={busy} />
        <Text style={styles.hint}>{t("profile.photo.hint")}</Text>

        {AVATAR_PRESET_GROUPS.map((group) => (
          <View key={group.id} style={{ gap: space(3) }}>
            <Text style={styles.group}>{ui(group.label)}</Text>
            <View style={styles.grid}>
              {group.presets.map((preset) => {
                const on = current === preset.src;
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => onPick(preset.src)}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={ui(preset.label)}
                    accessibilityState={{ selected: on }}
                    style={[styles.preset, on && styles.presetOn]}
                  >
                    <Image source={{ uri: siteAssetUri(preset.src) }} style={styles.presetImage} contentFit="cover" />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}

        <Button variant="secondary" label={t("profile.edit.cancel")} onPress={onClose} />
      </ScrollView>
    </Modal>
  );
}

const SIZE = 84;

const styles = StyleSheet.create({
  body: { padding: space(5), gap: space(5), paddingBottom: space(12) },
  title: { ...type.h2, color: colors.ink },
  hint: { ...type.small, color: colors.ink3, marginTop: -space(3) },
  group: { ...type.eyebrow, color: colors.eyebrow },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space(3) },
  preset: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 2, borderColor: "transparent", overflow: "hidden" },
  presetOn: { borderColor: colors.glow },
  presetImage: { width: "100%", height: "100%", backgroundColor: colors.card },
});
