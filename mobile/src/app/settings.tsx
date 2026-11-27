import * as ImagePicker from "expo-image-picker";
import { router, Stack } from "expo-router";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { LOCALES } from "@/i18n";
import { getHandleErrorMessage, getHandleValidationError, mapHandleApiError, sanitizeHandleInput } from "@/lib/handle";
import { isValidProfileLinkInput } from "@/lib/profileLink";
import { AvatarPicker } from "~/components/AvatarPicker";
import { ChangeRequestSection } from "~/components/ChangeRequestSection";
import { SchoolAffiliation } from "~/components/SchoolAffiliation";
import { SignInPrompt } from "~/components/SignInPrompt";
import { Avatar, Button, Loading } from "~/components/ui";
import { ApiError, apiFetch } from "~/lib/api";
import { appText } from "~/lib/appCopy";
import { useAuth } from "~/lib/auth";
import { storage } from "~/lib/firebase";
import { useLocale } from "~/lib/locale";
import { unregisterPush } from "~/lib/push";
import { useApi } from "~/lib/useApi";
import { colors, radius, space, type } from "~/theme";

type ProfessionalProfile = {
  headline: string | null;
  bio: string | null;
  isDiscoverable: boolean;
  openToCollaborate: boolean;
  collaborationNote?: string | null;
  avatarUrl?: string | null;
  handle: string | null;
  displayName: string;
  profileLink: string | null;
  displayNameChangeRequest: { status?: string; requestedName?: string; reason?: string } | null;
  handleChangeRequest: { status?: string; requestedName?: string; reason?: string } | null;
};

/**
 * Settings (website /settings and /account), in the website's groups: who you are, your public
 * profile, preferences, and signing out and leaving.
 */
export default function SettingsScreen() {
  const { user, profile, refreshGate, signOut } = useAuth();
  const { t, ui, locale, setLocale } = useLocale();
  const loaded = useApi(user ? `pro-profile:${user.uid}` : null, () =>
    apiFetch<ProfessionalProfile>("/api/me/professional-profile", { auth: "required" })
  );
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [handle, setHandle] = useState("");
  const [handleError, setHandleError] = useState<string | null>(null);
  const [discoverable, setDiscoverable] = useState(true);
  const [openToCollab, setOpenToCollab] = useState(false);
  const [collabNote, setCollabNote] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [profileLink, setProfileLink] = useState("");

  useEffect(() => {
    if (!loaded.data) return;
    setHeadline(loaded.data.headline ?? "");
    setBio(loaded.data.bio ?? "");
    setProfileLink(loaded.data.profileLink ?? "");
    setDiscoverable(loaded.data.isDiscoverable);
    setOpenToCollab(loaded.data.openToCollaborate);
    setCollabNote(loaded.data.collaborationNote ?? "");
    setAvatarUrl(loaded.data.avatarUrl ?? user?.photoURL ?? null);
  }, [loaded.data, user?.photoURL]);

  if (!user) return <SignInPrompt />;
  if (loaded.loading && !loaded.data) return <Loading />;
  // No handle yet: it can be set here once, as on the website; after that only by request.
  const canSetHandle = !!loaded.data && !loaded.data.handle;

  /** The picture goes through the same PATCH as the website, which checks it is the user's own upload or a preset. */
  async function saveAvatar(url: string) {
    await apiFetch("/api/me/professional-profile", { method: "PATCH", auth: "required", json: { avatarUrl: url } });
    setAvatarUrl(url);
    setPickerOpen(false);
    await refreshGate();
    setMessage({ text: t("profile.photo.photoUpdated"), ok: true });
  }

  async function uploadPhoto() {
    if (!user || !storage) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images", allowsEditing: true, aspect: [1, 1], quality: 0.85 });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    setPhotoBusy(true);
    try {
      // Same Storage path as the website's uploadUserProfileAvatar.
      const ext = (asset.fileName?.split(".").pop() ?? "jpg").toLowerCase();
      const safeExt = ["jpg", "jpeg", "png", "webp", "gif"].includes(ext) ? ext : "jpg";
      const storageRef = ref(storage, `users/${user.uid}/profile/avatar.${safeExt}`);
      const blob = await (await fetch(asset.uri)).blob();
      await uploadBytes(storageRef, blob, { contentType: asset.mimeType ?? "image/jpeg" });
      await saveAvatar(await getDownloadURL(storageRef));
    } catch {
      setMessage({ text: t("profile.photo.uploadFailed"), ok: false });
    } finally {
      setPhotoBusy(false);
    }
  }

  async function pickPreset(src: string) {
    setPhotoBusy(true);
    try {
      await saveAvatar(src);
    } catch {
      setMessage({ text: t("profile.photo.uploadFailed"), ok: false });
    } finally {
      setPhotoBusy(false);
    }
  }

  async function save() {
    if (!isValidProfileLinkInput(profileLink)) {
      setMessage({ text: t("profile.edit.profileLinkInvalid"), ok: false });
      return;
    }
    const newHandle = canSetHandle ? handle.trim() : "";
    if (newHandle) {
      const invalid = getHandleValidationError(newHandle, t);
      if (invalid) {
        setHandleError(invalid);
        return;
      }
    }
    setSaving(true);
    setMessage(null);
    setHandleError(null);
    try {
      await apiFetch("/api/me/professional-profile", {
        method: "PATCH",
        auth: "required",
        json: {
          ...(newHandle ? { handle: newHandle } : {}),
          headline,
          bio,
          profileLink: profileLink.trim() || null,
          isDiscoverable: discoverable,
          openToCollaborate: openToCollab,
          collaborationNote: openToCollab ? collabNote : "",
        },
      });
      await Promise.all([refreshGate(), loaded.refresh()]);
      setMessage({ text: t("profile.edit.saved"), ok: true });
    } catch (err) {
      const handleCode = err instanceof ApiError ? mapHandleApiError(err.code) : null;
      if (handleCode) setHandleError(getHandleErrorMessage(handleCode, t));
      else setMessage({ text: (err as Error).message, ok: false });
    } finally {
      setSaving(false);
    }
  }

  async function afterRequest() {
    await Promise.all([refreshGate(), loaded.refresh()]);
  }

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: space(4), gap: space(3), paddingBottom: space(12) }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: t("settings.title") }} />
      <AvatarPicker
        visible={pickerOpen}
        current={avatarUrl}
        busy={photoBusy}
        onUpload={uploadPhoto}
        onPick={pickPreset}
        onClose={() => setPickerOpen(false)}
      />

      {/* Who you are: the profile others see, and the names on your credits. */}
      <Text style={styles.group}>{ui("Who you are")}</Text>
      <Pressable onPress={() => setPickerOpen(true)} style={{ alignItems: "center", gap: space(2), marginBottom: space(2) }} accessibilityRole="button">
        <Avatar uri={avatarUrl} name={loaded.data?.displayName || user.displayName || "?"} size={88} />
        <Text style={styles.link}>{appText(locale, "changePhoto")}</Text>
      </Pressable>

      {canSetHandle ? (
        <>
          <Text style={styles.label}>{appText(locale, "handleLabel")}</Text>
          <TextInput
            value={handle}
            onChangeText={(v) => {
              setHandle(sanitizeHandleInput(v));
              setHandleError(null);
            }}
            placeholder="handle"
            placeholderTextColor={colors.ink4}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={30}
            style={[styles.input, handleError ? { borderColor: colors.destructive } : null]}
          />
          <Text style={[styles.hint, handleError ? { color: colors.destructive } : null]}>{handleError ?? t("profile.edit.handleHint")}</Text>
        </>
      ) : null}

      <Text style={styles.label}>{t("profile.edit.headline")}</Text>
      <TextInput value={headline} onChangeText={setHeadline} placeholder={t("profile.edit.headlinePlaceholder")} placeholderTextColor={colors.ink4} maxLength={200} style={styles.input} />
      <Text style={styles.label}>{t("profile.edit.bio")}</Text>
      <TextInput
        value={bio}
        onChangeText={setBio}
        placeholder={t("profile.edit.bioPlaceholder")}
        placeholderTextColor={colors.ink4}
        multiline
        maxLength={2000}
        style={[styles.input, { minHeight: 120, paddingTop: space(3), textAlignVertical: "top" }]}
      />
      <Text style={styles.label}>{t("profile.edit.profileLink")}</Text>
      <TextInput
        value={profileLink}
        onChangeText={setProfileLink}
        placeholder="https://"
        placeholderTextColor={colors.ink4}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        maxLength={2048}
        style={styles.input}
      />
      <Text style={styles.hint}>{t("profile.edit.profileLinkHint")}</Text>

      {/* Who can find you, and whether you're looking. */}
      <Text style={[styles.section, { marginTop: space(4) }]}>{t("profile.edit.boothTitle")}</Text>
      <Text style={styles.hint}>{t("profile.edit.boothHint")}</Text>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>{t("profile.edit.discoverable")}</Text>
        <Switch value={discoverable} onValueChange={setDiscoverable} trackColor={{ true: colors.accent }} />
      </View>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>{t("profile.edit.openToCollaborate")}</Text>
        <Switch value={openToCollab} onValueChange={setOpenToCollab} trackColor={{ true: colors.accent }} />
      </View>
      {openToCollab ? (
        <TextInput
          value={collabNote}
          onChangeText={setCollabNote}
          placeholder={t("profile.edit.collaborationNotePlaceholder")}
          placeholderTextColor={colors.ink4}
          maxLength={200}
          style={styles.input}
        />
      ) : null}

      {message ? <Text style={[styles.hint, { color: message.ok ? colors.success : colors.destructive }]}>{message.text}</Text> : null}
      <Button label={t("profile.edit.save")} loading={saving} onPress={save} />

      <View style={{ marginTop: space(6) }}>
        <SchoolAffiliation uid={user.uid} />
      </View>

      <Text style={[styles.section, { marginTop: space(6) }]}>{t("portfolio.share.title")}</Text>
      <Text style={styles.hint}>{t("portfolio.share.hint")}</Text>
      <Button variant="secondary" label={t("portfolio.share.title")} onPress={() => router.push("/portfolio-links")} />

      <ChangeRequestSection
        kind="displayName"
        currentValue={loaded.data?.displayName}
        pending={loaded.data?.displayNameChangeRequest}
        onSubmitted={afterRequest}
      />
      {canSetHandle ? null : (
        <ChangeRequestSection kind="handle" currentValue={loaded.data?.handle} pending={loaded.data?.handleChangeRequest} onSubmitted={afterRequest} />
      )}
      <ChangeRequestSection
        kind="director"
        currentValue={profile?.defaultDirectorName}
        pending={profile?.directorNameChangeRequest}
        onSubmitted={afterRequest}
      />

      {/* How the app behaves for you. */}
      <Text style={[styles.group, styles.groupGap]}>{ui("Preferences")}</Text>
      <Text style={styles.section}>{t("settings.language")}</Text>
      <Text style={styles.hint}>{t("settings.languageHint")}</Text>
      <View style={styles.segment}>
        {LOCALES.map((l) => (
          <Pressable key={l.code} onPress={() => setLocale(l.code)} style={[styles.segmentItem, locale === l.code && styles.segmentActive]}>
            <Text style={[styles.hint, locale === l.code && { color: colors.ink }]}>{l.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[styles.group, styles.groupGap]}>{ui("Signing out and leaving")}</Text>
      <Button
        variant="secondary"
        label={appText(locale, "signOut")}
        onPress={async () => {
          await unregisterPush();
          await signOut();
          router.replace("/");
        }}
      />
      <Text style={[styles.hint, { marginTop: space(3) }]}>{t("settings.deleteAccount.hint")}</Text>
      <Button variant="secondary" label={t("settings.deleteAccount.link")} onPress={() => router.push("/delete-account")} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  group: { ...type.eyebrow, color: colors.eyebrow, marginTop: space(2) },
  groupGap: { marginTop: space(8) },
  section: { ...type.h3, color: colors.ink },
  label: { ...type.small, color: colors.ink2, marginTop: space(2) },
  hint: { ...type.small, color: colors.ink3 },
  link: { ...type.small, color: colors.accentHover },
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
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: space(2) },
  switchLabel: { ...type.body, color: colors.ink, flex: 1 },
  segment: { flexDirection: "row", borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, overflow: "hidden" },
  segmentItem: { flex: 1, paddingVertical: space(3), alignItems: "center" },
  segmentActive: { backgroundColor: colors.card },
});
