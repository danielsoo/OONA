import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { defaultAspectRatioForSection } from "@/lib/works/aspect-ratio";
import type { WorkCredit } from "@/types/credits";
import { WORK_ASPECT_RATIOS, type VideoAspectRatio, type WorkDoc, type WorkSection } from "@/types/work";
import { CreditTagger } from "~/components/CreditTagger";
import { TagSuggestions } from "~/components/TagSuggestions";
import { Button, Loading, Message } from "~/components/ui";
import { apiFetch } from "~/lib/api";
import { useLocale } from "~/lib/locale";
import { pickMedia, sendCollabInvite, tusUpload, type CreditDraft, type InviteDraft } from "~/lib/upload";
import { useApi } from "~/lib/useApi";
import { colors, radius, space, type } from "~/theme";

const SECTIONS: WorkSection[] = ["movies", "series", "entertainment"];

type RevisionWork = WorkDoc & {
  revisionReviewStatus?: string;
  pendingRevision?: Partial<WorkDoc> & {
    platformStatus?: string;
    proposedCategory?: string;
    proposedTags?: string[];
    proposedAspectRatio?: VideoAspectRatio;
    streamStatus?: string;
  };
};

/**
 * Edit a published work (website /uploader/works/[id]/edit): its details, section, aspect ratio
 * and director, a replacement video, and its credits. Details and video are saved as a revision
 * that goes live after review, as on the website; credits save straight away.
 */
export default function EditWorkScreen() {
  const { workId } = useLocalSearchParams<{ workId: string }>();
  const { t, locale } = useLocale();
  const data = useApi(`revision:${workId}`, () => apiFetch<{ work: RevisionWork }>(`/api/me/works/${workId}/revision`, { auth: "required" }));
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState("");
  const [section, setSection] = useState<WorkSection>("movies");
  const [aspect, setAspect] = useState<VideoAspectRatio>("16:9");
  const [director, setDirector] = useState("");
  const [videoProgress, setVideoProgress] = useState<number | null>(null);
  const creditsData = useApi(`work-credits:${workId}`, () =>
    apiFetch<{ credits: (WorkCredit & { handle: string | null })[] }>(`/api/me/works/${workId}/credits`, { auth: "required" })
  );
  const [credits, setCredits] = useState<CreditDraft[]>([]);
  const [invites, setInvites] = useState<InviteDraft[]>([]);
  const [creditsBusy, setCreditsBusy] = useState(false);
  const [creditsMessage, setCreditsMessage] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!creditsData.data) return;
    setCredits(
      creditsData.data.credits
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((c) => ({ userId: c.userId, handle: c.handle ?? "", displayName: c.displayName ?? c.handle ?? "", role: c.role }))
    );
  }, [creditsData.data]);
  const [busy, setBusy] = useState<"save" | "submit" | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    const w = data.data?.work;
    if (!w) return;
    const rev = w.pendingRevision;
    setTitle(rev?.title ?? w.title ?? "");
    setDescription(rev?.description ?? w.description ?? "");
    setCategory(rev?.proposedCategory ?? w.approvedCategory ?? "");
    setTags((rev?.proposedTags ?? w.approvedTags ?? []).join(", "));
    const sec = (rev?.section ?? w.section) as WorkSection;
    setSection(SECTIONS.includes(sec) ? sec : "movies");
    setAspect(rev?.proposedAspectRatio ?? w.approvedAspectRatio ?? w.proposedAspectRatio ?? defaultAspectRatioForSection(sec));
    setDirector(rev?.director ?? w.director ?? "");
  }, [data.data]);

  if (data.loading && !data.data) return <Loading />;
  const work = data.data?.work;
  if (!work) return <Message title={t("myWorks.errorGeneric")} body={data.error?.message} />;

  const pending = work.revisionReviewStatus === "pending";

  async function save(): Promise<boolean> {
    await apiFetch(`/api/me/works/${workId}/revision`, {
      method: "PATCH",
      auth: "required",
      json: {
        title: title.trim(),
        description: description.trim(),
        section,
        aspectRatio: aspect,
        director: director.trim() || undefined,
        contentCategory: category.trim() || undefined,
        tags: tags.split(/[,#\s]+/).map((s) => s.trim()).filter(Boolean),
      },
    });
    return true;
  }

  async function run(kind: "save" | "submit") {
    setBusy(kind);
    setMessage(null);
    try {
      await save();
      if (kind === "submit") {
        await apiFetch(`/api/me/works/${workId}/revision/submit`, { method: "POST", auth: "required", json: {} });
        setMessage({ text: t("workRevision.submitted"), ok: true });
        await data.refresh();
      } else {
        setMessage({ text: t("workRevision.metadataSaved"), ok: true });
      }
    } catch (err) {
      setMessage({ text: (err as Error).message || t("myWorks.errorGeneric"), ok: false });
    } finally {
      setBusy(null);
    }
  }

  async function replaceVideo() {
    const file = await pickMedia("videos");
    if (!file) return;
    setMessage(null);
    setVideoProgress(0);
    try {
      const session = await apiFetch<{ tusEndpoint?: string }>(`/api/me/works/${workId}/revision/video`, {
        method: "POST",
        auth: "required",
        json: { uploadLength: file.fileSize },
      });
      if (!session.tusEndpoint) throw new Error(t("uploader.errorNoUploadUrl"));
      await tusUpload(file, session.tusEndpoint, setVideoProgress);
      setMessage({ text: t("workRevision.videoUploading"), ok: true });
      await data.refresh();
    } catch (err) {
      setMessage({ text: (err as Error).message || t("myWorks.errorGeneric"), ok: false });
    } finally {
      setVideoProgress(null);
    }
  }

  /** Credits replace the list as a whole (PUT), as the website's credit editor does; email invites go out after. */
  async function saveCredits() {
    setCreditsBusy(true);
    setCreditsMessage(null);
    try {
      await apiFetch(`/api/me/works/${workId}/credits`, {
        method: "PUT",
        auth: "required",
        json: { credits: credits.map((c, i) => ({ userId: c.userId, role: c.role, sortOrder: i })) },
      });
      for (const inv of invites) await sendCollabInvite(workId, inv, locale);
      setInvites([]);
      await creditsData.refresh();
      setCreditsMessage({ text: t("profile.edit.saved"), ok: true });
    } catch (err) {
      setCreditsMessage({ text: (err as Error).message || t("myWorks.errorGeneric"), ok: false });
    } finally {
      setCreditsBusy(false);
    }
  }

  const chip = (on: boolean) => [styles.chip, on && styles.chipOn];

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: space(4), gap: space(2), paddingBottom: space(12) }}>
      <Stack.Screen options={{ title: t("workRevision.title") }} />
      <Text style={styles.hint}>{pending ? t("workRevision.revisionPending") : t("workRevision.hint")}</Text>

      <Text style={styles.label}>{t("uploader.uploadTitleLabel")}</Text>
      <TextInput value={title} onChangeText={setTitle} editable={!pending} maxLength={200} style={styles.input} />
      <Text style={styles.label}>{t("uploader.uploadDescriptionLabel")}</Text>
      <TextInput
        value={description}
        onChangeText={setDescription}
        editable={!pending}
        multiline
        style={[styles.input, { minHeight: 120, paddingTop: space(3), textAlignVertical: "top" }]}
      />
      <Text style={styles.label}>{t("uploader.uploadSectionLabel")}</Text>
      <View style={styles.chips}>
        {SECTIONS.map((s) => (
          <Pressable
            key={s}
            disabled={pending}
            onPress={() => {
              setSection(s);
              setAspect(defaultAspectRatioForSection(s));
            }}
            style={chip(section === s)}
          >
            <Text style={[styles.chipText, section === s && { color: colors.ink }]}>{t(`nav.${s}`)}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.label}>{t("uploader.uploadAspectRatioLabel")}</Text>
      <View style={styles.chips}>
        {WORK_ASPECT_RATIOS.map((r) => (
          <Pressable key={r} disabled={pending} onPress={() => setAspect(r)} style={chip(aspect === r)}>
            <Text style={[styles.chipText, aspect === r && { color: colors.ink }]}>{r}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.label}>{t("uploader.uploadDirectorLabel")}</Text>
      <TextInput value={director} onChangeText={setDirector} editable={!pending} maxLength={120} style={styles.input} />
      <Text style={styles.label}>{t("uploader.uploadCategoryLabel")}</Text>
      <TextInput value={category} onChangeText={setCategory} editable={!pending} style={styles.input} />
      <Text style={styles.label}>{t("uploader.uploadTagsLabel")}</Text>
      <TextInput value={tags} onChangeText={setTags} editable={!pending} autoCapitalize="none" style={styles.input} />
      {!pending ? <TagSuggestions value={tags} onChange={setTags} /> : null}

      {message ? <Text style={[styles.hint, { color: message.ok ? colors.success : colors.destructive }]}>{message.text}</Text> : null}
      {!pending ? (
        <>
          <Button variant="secondary" label={t("workRevision.saveMetadata")} loading={busy === "save"} disabled={busy !== null} onPress={() => run("save")} style={{ marginTop: space(3) }} />
          <Button label={t("workRevision.submitReview")} loading={busy === "submit"} disabled={busy !== null} onPress={() => run("submit")} />
        </>
      ) : null}

      <Text style={styles.section}>{t("workRevision.newVideoLabel")}</Text>
      {work.pendingRevision?.streamStatus ? (
        <Text style={styles.hint}>{t(work.pendingRevision.streamStatus === "ready" ? "workRevision.videoReady" : "workRevision.videoUploading")}</Text>
      ) : null}
      <Button
        variant="secondary"
        label={videoProgress !== null ? `${Math.round(videoProgress * 100)}%` : t("workRevision.replaceVideo")}
        disabled={pending || videoProgress !== null || busy !== null}
        onPress={() => void replaceVideo()}
      />

      <Text style={styles.section}>{t("watch.tabs.credits")}</Text>
      <CreditTagger credits={credits} invites={invites} onChangeCredits={setCredits} onChangeInvites={setInvites} />
      {creditsMessage ? <Text style={[styles.hint, { color: creditsMessage.ok ? colors.success : colors.destructive }]}>{creditsMessage.text}</Text> : null}
      <Button variant="secondary" label={t("profile.edit.save")} loading={creditsBusy} disabled={!creditsData.data} onPress={() => void saveCredits()} />

      <Button variant="secondary" label={t("workRevision.backToWorks")} onPress={() => router.back()} style={{ marginTop: space(6) }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  label: { ...type.small, color: colors.ink2, marginTop: space(2) },
  section: { ...type.h3, color: colors.ink, marginTop: space(8) },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space(2) },
  chip: { paddingHorizontal: space(3), paddingVertical: space(2), borderRadius: 999, borderWidth: 1, borderColor: colors.line },
  chipOn: { borderColor: colors.glow, backgroundColor: "rgba(26,72,108,0.45)" },
  chipText: { ...type.small, color: colors.ink3 },
  hint: { ...type.small, color: colors.ink3 },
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
});
