import { Stack } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { SignInPrompt } from "~/components/SignInPrompt";
import { Button, Loading, Message } from "~/components/ui";
import { apiFetch } from "~/lib/api";
import { appText } from "~/lib/appCopy";
import { useAuth } from "~/lib/auth";
import { API_BASE_URL } from "~/lib/config";
import { useLocale } from "~/lib/locale";
import { useApi } from "~/lib/useApi";
import { colors, radius, space, type } from "~/theme";

type ShareRow = {
  id: string;
  token: string;
  title: string;
  viewCount?: number;
  visibility: string;
  includedWorkIds?: string[];
  excludedWorkIds?: string[];
};
type EligibleWork = { workId: string; ownerUid: string; title: string; role: string; portfolioSubmissionHidden: boolean };

const linkFor = (token: string) => `${API_BASE_URL}/p/${token}`;
const workKey = (w: EligibleWork) => `${w.ownerUid}_${w.workId}`;
/** A work's own role, as credits name it (an owner's is directing). */
const roleOf = (w: EligibleWork) => (w.role === "owner" ? "director" : w.role);

/**
 * Portfolio links (website src/components/portfolio/PortfolioSharePanel.tsx): one link for each
 * place it will be sent, carrying exactly the works ticked for it, so an editing job gets the
 * editing and nothing else changes. Role chips tick one kind of work and name the link after it.
 * Links made before are listed with how many works they show and their views, to share, change
 * (same address, new works) or turn off. A credited work its owner hid stays out, and says so.
 */
export default function PortfolioLinksScreen() {
  const { user, profile } = useAuth();
  const { t, ui, locale } = useLocale();
  const data = useApi(user ? `portfolio-shares:${user.uid}` : null, () =>
    apiFetch<{ shares?: ShareRow[]; eligibleWorks?: EligibleWork[] }>("/api/me/portfolio-shares", { auth: "required" })
  );
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [title, setTitle] = useState("");
  const [byRole, setByRole] = useState<string | null>(null);
  const [editing, setEditing] = useState<ShareRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const works = useMemo(() => data.data?.eligibleWorks ?? [], [data.data]);
  const shares = (data.data?.shares ?? []).filter((s) => s.visibility === "active");
  const lockedOut = useCallback((w: EligibleWork) => w.portfolioSubmissionHidden && w.ownerUid !== user?.uid, [user?.uid]);
  const allPicks = useCallback((list: EligibleWork[]) => new Set(list.filter((w) => !w.portfolioSubmissionHidden).map(workKey)), []);

  // Everything ticked to start, except what is hidden.
  useEffect(() => {
    if (!editing) setPicked(allPicks(works));
  }, [works, allPicks]); // eslint-disable-line react-hooks/exhaustive-deps -- only when the list arrives

  if (!user) return <SignInPrompt />;
  if (data.loading && !data.data) return <Loading />;
  if (!data.data) return <Message title={t("portfolio.share.loadError")} body={data.error?.message} />;

  const roleLabel = (role: string) => {
    const key = `watch.creditRole.${role.toLowerCase()}`;
    return t(key) === key ? role : t(key);
  };
  const choosable = works.filter((w) => !lockedOut(w));
  const pickedWorks = choosable.filter((w) => picked.has(workKey(w)));
  const roles = [...new Set(choosable.map(roleOf))].map((role) => ({ role, count: choosable.filter((w) => roleOf(w) === role).length }));
  const name = (profile?.displayName ?? user.displayName ?? "").trim();
  const suggestedTitle = name
    ? byRole
      ? ui("{name} — {role}", { name, role: roleLabel(byRole).toLowerCase() })
      : ui("{name} — selected work", { name })
    : byRole
      ? roleLabel(byRole)
      : ui("My portfolio");

  const toggle = (key: string) => {
    setByRole(null);
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const pickRole = (role: string) => {
    setByRole(role);
    setPicked(new Set(choosable.filter((w) => roleOf(w) === role).map(workKey)));
  };
  const pickAll = (all: boolean) => {
    setByRole(null);
    setPicked(all ? new Set(choosable.map(workKey)) : new Set());
  };

  // A link from before this model only left some works out; it shows what it shows now.
  const startEdit = (share: ShareRow) => {
    const included = share.includedWorkIds ?? [];
    const excluded = new Set(share.excludedWorkIds ?? []);
    setPicked(
      new Set(
        choosable
          .filter((w) => (included.length ? included.includes(w.workId) : !excluded.has(w.workId) && !w.portfolioSubmissionHidden))
          .map(workKey)
      )
    );
    setTitle(share.title);
    setByRole(null);
    setEditing(share);
    setErr(null);
  };
  const stopEdit = () => {
    setEditing(null);
    setTitle("");
    setByRole(null);
    setPicked(allPicks(works));
  };

  async function submit() {
    if (pickedWorks.length === 0) return;
    setBusy(true);
    setErr(null);
    const json = { title: title.trim() || suggestedTitle, includedWorkIds: pickedWorks.map((w) => w.workId), excludedWorkIds: [] };
    try {
      if (editing) {
        await apiFetch(`/api/me/portfolio-shares/${encodeURIComponent(editing.id)}`, { method: "PATCH", auth: "required", json });
        setEditing(null);
      } else {
        const res = await apiFetch<{ token?: string; shareUrl?: string }>("/api/me/portfolio-shares", { method: "POST", auth: "required", json });
        const url = res.token ? linkFor(res.token) : res.shareUrl;
        if (url) void Share.share({ url, message: url });
      }
      setTitle("");
      setByRole(null);
      await data.refresh();
    } catch (e) {
      setErr(editing ? ui("Couldn't save the link.") : (e as Error).message || t("portfolio.share.createError"));
    } finally {
      setBusy(false);
    }
  }

  function turnOff(share: ShareRow) {
    Alert.alert(ui("Turn this link off for good?"), share.title, [
      { text: ui("Keep it"), style: "cancel" },
      {
        text: ui("Turn off"),
        style: "destructive",
        onPress: async () => {
          if (editing?.id === share.id) stopEdit();
          try {
            await apiFetch(`/api/me/portfolio-shares/${encodeURIComponent(share.id)}`, { method: "DELETE", auth: "required" });
            await data.refresh();
          } catch (e) {
            setErr((e as Error).message);
          }
        },
      },
    ]);
  }

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: space(4), gap: space(3), paddingBottom: space(12) }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: ui("Share your portfolio") }} />
      <Text style={styles.hint}>
        {ui("Make a link for each place you send it, with only the works that fit: your editing for an editing job, your camera work for a DP role. Anyone can open it, no account needed, and your profile stays as it is.")}
      </Text>

      {works.length === 0 ? (
        <Text style={styles.hint}>{t("portfolio.share.noPublishedWorks")}</Text>
      ) : (
        <>
          {editing ? (
            <View style={styles.editing}>
              <Text style={styles.body}>{ui("Changing “{title}”", { title: editing.title })}</Text>
              <Text style={styles.link} onPress={stopEdit}>{t("common.cancel")}</Text>
            </View>
          ) : null}

          <Text style={styles.label}>{ui("Pick by role")}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
            {roles.map(({ role, count }) => (
              <Pressable key={role} onPress={() => pickRole(role)} style={[styles.chip, byRole === role && styles.chipOn]} accessibilityState={{ selected: byRole === role }}>
                <Text style={[styles.chipText, byRole === role && { color: colors.ink }]}>
                  {roleLabel(role)} {count}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.row}>
            <Text style={styles.hint}>{ui("{count} of {total} works", { count: pickedWorks.length, total: choosable.length })}</Text>
            <View style={{ flexDirection: "row", gap: space(4) }}>
              <Text style={styles.link} onPress={() => pickAll(true)}>{ui("Pick all")}</Text>
              <Text style={styles.link} onPress={() => pickAll(false)}>{ui("Clear all")}</Text>
            </View>
          </View>

          {works.map((w) => {
            const locked = lockedOut(w);
            return (
              <View key={workKey(w)} style={[styles.row, styles.work, locked && { opacity: 0.5 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.body} numberOfLines={1}>{w.title}</Text>
                  <Text style={styles.hint}>{locked ? ui("Hidden by its owner") : roleLabel(roleOf(w))}</Text>
                </View>
                <Switch value={!locked && picked.has(workKey(w))} disabled={locked} onValueChange={() => toggle(workKey(w))} trackColor={{ true: colors.accent }} />
              </View>
            );
          })}

          <Text style={styles.hint}>{ui("Only the works you tick are on this link. Your profile and your other links stay as they are.")}</Text>
          <Text style={styles.label}>{ui("Title, shown at the top of the page")}</Text>
          <TextInput value={title} onChangeText={setTitle} placeholder={suggestedTitle} placeholderTextColor={colors.ink4} maxLength={200} style={styles.input} />
          {err ? <Text style={[styles.hint, { color: colors.destructive }]}>{err}</Text> : null}
          <Button
            label={busy ? ui(editing ? "Saving…" : "Making the link…") : ui(editing ? "Save changes" : "Make the link")}
            loading={busy}
            disabled={busy || pickedWorks.length === 0}
            onPress={() => void submit()}
          />
        </>
      )}

      {shares.length > 0 ? (
        <>
          <Text style={[styles.section, { marginTop: space(6) }]}>{ui("Your links")}</Text>
          {shares.map((s) => {
            const count = s.includedWorkIds?.length ?? 0;
            return (
              <View key={s.id} style={styles.share}>
                <Text style={styles.body} numberOfLines={1}>{s.title}</Text>
                <Text style={styles.hint}>
                  {[count ? ui("{count} works", { count }) : null, ui("{count} views", { count: s.viewCount ?? 0 })].filter(Boolean).join(" · ")}
                </Text>
                <View style={{ flexDirection: "row", gap: space(5), marginTop: space(1) }}>
                  <Text style={styles.link} onPress={() => void Share.share({ url: linkFor(s.token), message: linkFor(s.token) })}>{appText(locale, "share")}</Text>
                  <Text style={styles.link} onPress={() => startEdit(s)}>{ui("Change works")}</Text>
                  <Text style={[styles.link, { color: colors.destructive }]} onPress={() => turnOff(s)}>{ui("Turn off")}</Text>
                </View>
              </View>
            );
          })}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  section: { ...type.h3, color: colors.ink },
  label: { ...type.eyebrow, color: colors.eyebrow, marginTop: space(2) },
  body: { ...type.body, color: colors.ink },
  hint: { ...type.small, color: colors.ink3 },
  link: { ...type.small, color: colors.link },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space(3) },
  work: { paddingVertical: space(2), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  editing: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: space(3), borderRadius: radius.card, borderWidth: 1, borderColor: colors.glow },
  chip: { paddingHorizontal: space(3), paddingVertical: space(2), borderRadius: 999, borderWidth: 1, borderColor: colors.line },
  chipOn: { borderColor: colors.glow, backgroundColor: "rgba(26,72,108,0.45)" },
  chipText: { ...type.small, color: colors.ink3 },
  share: { gap: space(1), padding: space(3), borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  input: { ...type.body, color: colors.ink, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: space(4), minHeight: 48 },
});
