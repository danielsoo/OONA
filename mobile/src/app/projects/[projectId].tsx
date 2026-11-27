import Ionicons from "@expo/vector-icons/Ionicons";
import { randomUUID } from "expo-crypto";
import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { ProjectDetail, ProjectMilestone, ProjectStatus } from "@/types/project";
import { SignInPrompt } from "~/components/SignInPrompt";
import { Avatar, Button, Loading, Message } from "~/components/ui";
import { apiFetch } from "~/lib/api";
import { useAuth } from "~/lib/auth";
import { useLocale } from "~/lib/locale";
import { PROJECT_STATUS_LABEL, PROJECT_STATUSES } from "~/lib/projects";
import { useApi } from "~/lib/useApi";
import { colors, radius, space, type } from "~/theme";

/** The website's workspace tabs (src/components/projects/ProjectWorkspace.tsx). */
const TABS = ["overview", "members", "milestones", "files", "credits", "activity"] as const;
type Tab = (typeof TABS)[number];

/**
 * Project workspace (website /projects/[projectId]): an overview with quick actions and counts,
 * then members, milestones, files, credits and activity as tabs. Only the owner edits.
 */
export default function ProjectScreen() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const { user } = useAuth();
  const { ui } = useLocale();
  const detail = useApi(user ? `project:${projectId}` : null, () =>
    apiFetch<{ project: ProjectDetail }>(`/api/me/projects/${encodeURIComponent(projectId)}`, { auth: "required" })
  );
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("development");
  const [milestone, setMilestone] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");

  const project = detail.data?.project;
  const completed = useMemo(() => project?.milestones.filter((m) => m.complete).length ?? 0, [project]);
  useEffect(() => {
    if (!project || editing) return;
    setTitle(project.title);
    setDescription(project.description ?? "");
    setCategory(project.category ?? "");
    setStatus(project.status);
  }, [project, editing]);

  if (!user) return <SignInPrompt />;
  if (detail.loading && !detail.data) return <Loading />;
  if (!project) return <Message title={ui("Project unavailable")} body={detail.error?.message} />;
  const isOwner = project.ownerUid === user.uid;

  async function patch(body: Record<string, unknown>): Promise<boolean> {
    setBusy(true);
    setNotice(null);
    try {
      await apiFetch(`/api/me/projects/${encodeURIComponent(projectId)}`, { method: "PATCH", auth: "required", json: body });
      await detail.refresh();
      return true;
    } catch (e) {
      setNotice((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings() {
    if (await patch({ title: title.trim(), description, category, status })) setEditing(false);
  }

  async function addMilestone() {
    if (!project || !milestone.trim()) return;
    const next: ProjectMilestone = { id: randomUUID(), title: milestone.trim(), complete: false };
    if (await patch({ milestones: [...project.milestones, next] })) setMilestone("");
  }

  async function requestReview() {
    if (!project?.workId) {
      setNotice(ui("Upload and connect a work before requesting review."));
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await apiFetch(`/api/me/works/${encodeURIComponent(project.workId)}/submit-for-review`, { method: "POST", auth: "required" });
      setNotice(ui("The work was sent for review."));
    } catch {
      setNotice(ui("Review could not be requested yet. Check the work details first."));
    } finally {
      setBusy(false);
    }
  }

  const studio = () => (project?.workId ? router.push(`/edit-work/${project.workId}`) : router.push("/upload"));
  const nextMilestone = project.milestones.find((m) => !m.complete);

  function toggleMilestone(id: string) {
    if (!project || !isOwner) return;
    void patch({ milestones: project.milestones.map((m) => (m.id === id ? { ...m, complete: !m.complete } : m)) });
  }

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: space(4), gap: space(3), paddingBottom: space(12) }} keyboardShouldPersistTaps="handled">
      <Stack.Screen
        options={{
          title: ui("Project workspace"),
          headerRight: isOwner
            ? () => (
                <Text onPress={() => setEditing((v) => !v)} style={{ ...type.small, color: colors.accentHover }}>
                  {editing ? ui("Cancel") : ui("⚙ Project settings")}
                </Text>
              )
            : undefined,
        }}
      />

      {editing ? (
        <View style={{ gap: space(2) }}>
          <Text style={styles.label}>{ui("PROJECT TITLE")}</Text>
          <TextInput value={title} onChangeText={setTitle} maxLength={120} style={styles.input} />
          <Text style={styles.label}>{ui("DESCRIPTION")}</Text>
          <TextInput value={description} onChangeText={setDescription} maxLength={1000} multiline style={[styles.input, styles.multiline]} />
          <Text style={styles.label}>{ui("CATEGORY")}</Text>
          <TextInput value={category} onChangeText={setCategory} maxLength={80} style={styles.input} />
          <Text style={styles.label}>{ui("STATUS")}</Text>
          <View style={styles.chips}>
            {PROJECT_STATUSES.map((s) => (
              <Pressable key={s} onPress={() => setStatus(s)} style={[styles.chip, status === s && styles.chipActive]} accessibilityState={{ selected: status === s }}>
                <Text style={[styles.meta, status === s && { color: colors.ink }]}>{ui(PROJECT_STATUS_LABEL[s])}</Text>
              </Pressable>
            ))}
          </View>
          <Button label={busy ? ui("Saving…") : ui("Save changes")} disabled={busy || !title.trim()} onPress={saveSettings} />
        </View>
      ) : (
        <View style={{ gap: space(1) }}>
          <Text style={styles.meta}>
            {project.category || "OONA"} · {ui(PROJECT_STATUS_LABEL[project.status] ?? "Development")}
          </Text>
          <Text style={styles.title}>{project.title}</Text>
          <Text style={styles.body}>
            {project.description || ui("A shared place for your team to shape the work, exchange feedback, and bring the next version to life.")}
          </Text>
        </View>
      )}

      {project.coverUrl ? <Image source={{ uri: project.coverUrl }} style={styles.cover} contentFit="cover" /> : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {TABS.map((x) => (
          <Pressable key={x} onPress={() => setTab(x)} style={[styles.chip, tab === x && styles.chipActive]} accessibilityRole="tab" accessibilityState={{ selected: tab === x }}>
            <Text style={[styles.meta, tab === x && { color: colors.ink }]}>{ui(x[0]!.toUpperCase() + x.slice(1))}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {notice ? <Text style={[styles.meta, { color: colors.link }]}>{notice}</Text> : null}

      {tab === "overview" ? (
        <View style={{ gap: space(3) }}>
          <View style={{ gap: space(2) }}>
            {isOwner ? <Button label={ui("↥ Upload version")} onPress={studio} /> : null}
            {isOwner ? <Button variant="secondary" label={ui("▤ Request review")} loading={busy} onPress={() => void requestReview()} /> : null}
            {project.workId ? <Button variant="secondary" label={ui("Open work")} onPress={() => router.push(`/watch/${project.ownerUid}/${project.workId}`)} /> : null}
            {project.roomId ? <Button variant="secondary" label={ui("⌁ Open project chat")} onPress={() => router.push(`/messages/rooms/${project.roomId}`)} /> : null}
          </View>
          <View style={styles.stats}>
            <Stat label={ui("PROJECT MEMBERS")} value={String(project.members.length)} action={ui("Manage members →")} onPress={() => setTab("members")}>
              <View style={{ flexDirection: "row" }}>
                {project.members.slice(0, 4).map((m, i) => (
                  <View key={m.uid} style={{ marginLeft: i ? -8 : 0 }}>
                    <Avatar uri={m.avatarUrl} name={m.displayName} size={26} />
                  </View>
                ))}
              </View>
            </Stat>
            <Stat
              label={ui("MILESTONES")}
              value={`${completed} / ${project.milestones.length}`}
              note={nextMilestone ? ui("Next: {title}", { title: nextMilestone.title }) : ui("No milestones scheduled")}
              action={ui("View milestones →")}
              onPress={() => setTab("milestones")}
            >
              <View style={styles.progress}>
                <View style={[styles.progressFill, { width: `${project.milestones.length ? (completed / project.milestones.length) * 100 : 0}%` }]} />
              </View>
            </Stat>
            <Stat label={ui("FILES")} value={project.workId ? "1" : "0"} note={ui("Versions, project assets and supporting files.")} action={ui("View files →")} onPress={() => setTab("files")} />
            <Stat
              label={ui("CREDITS")}
              value={project.members.length > 1 ? ui("In progress") : ui("Pending")}
              note={project.members.length > 1 ? ui("{count} roles recorded", { count: project.members.length }) : ui("Invite collaborators to confirm roles")}
              action={ui("Review credits →")}
              onPress={() => setTab("credits")}
            />
          </View>
        </View>
      ) : null}

      {tab === "milestones" ? (
        <Panel title={ui("Milestones")} intro={ui("Keep the production moving without turning the workspace into a dashboard.")}>
          {project.milestones.length === 0 ? <Text style={styles.meta}>{ui("No milestones yet.")}</Text> : null}
          {project.milestones.map((m) => (
            <Pressable
              key={m.id}
              onPress={() => toggleMilestone(m.id)}
              disabled={!isOwner || busy}
              style={styles.milestone}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: m.complete, disabled: !isOwner }}
            >
              <Ionicons name={m.complete ? "checkmark-circle" : "ellipse-outline"} size={22} color={m.complete ? colors.success : colors.ink3} />
              <Text style={[styles.body, m.complete && { textDecorationLine: "line-through", color: colors.ink3 }]}>{m.title}</Text>
            </Pressable>
          ))}
          {isOwner ? (
            <View style={{ flexDirection: "row", gap: space(2) }}>
              <TextInput value={milestone} onChangeText={setMilestone} placeholder={ui("Add a milestone")} placeholderTextColor={colors.ink4} style={[styles.input, { flex: 1 }]} />
              <Button variant="secondary" label={ui("Add")} disabled={busy || !milestone.trim()} onPress={addMilestone} />
            </View>
          ) : null}
        </Panel>
      ) : null}

      {tab === "members" ? (
        <Panel title={ui("Project members")} intro={ui("Everyone currently able to enter this workspace.")}>
          {project.members.map((m) => (
            <Pressable key={m.uid} onPress={() => m.handle && router.push(`/people/${m.handle}`)} style={styles.member}>
              <Avatar uri={m.avatarUrl} name={m.displayName} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.body}>{m.displayName}</Text>
                <Text style={styles.meta}>
                  {m.role}
                  {m.handle ? ` · @${m.handle}` : ""}
                </Text>
              </View>
              {m.handle ? <Ionicons name="chevron-forward" size={18} color={colors.ink3} /> : null}
            </Pressable>
          ))}
          <Button variant="secondary" label={ui("Find a collaborator →")} onPress={() => router.push("/society")} />
        </Panel>
      ) : null}

      {tab === "files" ? (
        <Panel title={ui("Project files")} intro={ui("Versions and supporting files stay attached to the work.")}>
          <View style={styles.file}>
            <Ionicons name="film-outline" size={22} color={colors.ink2} />
            <View style={{ flex: 1 }}>
              <Text style={styles.body}>{project.workId ? ui("Connected OONA work") : ui("No work connected yet")}</Text>
              <Text style={styles.meta}>{project.workId ? ui("Open the work studio to manage video versions and artwork.") : ui("Upload the first version to begin.")}</Text>
            </View>
          </View>
          {isOwner ? <Button variant="secondary" label={`${project.workId ? ui("Open studio") : ui("Upload")} →`} onPress={studio} /> : null}
        </Panel>
      ) : null}

      {tab === "credits" ? (
        <Panel title={ui("Credits")} intro={ui("Roles from the invitation remain visible to the whole team.")}>
          {project.members.map((m) => (
            <View key={m.uid} style={styles.creditRow}>
              <Text style={styles.body}>{m.displayName}</Text>
              <Text style={styles.meta}>{m.role}</Text>
            </View>
          ))}
          {project.workId && isOwner ? (
            <Button variant="secondary" label={ui("Edit official work credits →")} onPress={() => router.push(`/edit-work/${project.workId}`)} />
          ) : null}
        </Panel>
      ) : null}

      {tab === "activity" ? (
        <Panel title={ui("Activity")} intro={ui("A quiet record of the project’s important changes.")}>
          <ActivityLine text={ui("Project workspace created")} />
          {project.members.slice(1).map((m) => (
            <ActivityLine key={m.uid} text={ui("{name} joined the project", { name: m.displayName })} />
          ))}
          {project.workId ? <ActivityLine text={ui("A work was connected to this project")} /> : null}
        </Panel>
      ) : null}
    </ScrollView>
  );
}

function Panel({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space(3), marginTop: space(2) }}>
      <View style={{ gap: space(1) }}>
        <Text style={styles.section}>{title}</Text>
        <Text style={styles.meta}>{intro}</Text>
      </View>
      {children}
    </View>
  );
}

function Stat({
  label,
  value,
  note,
  action,
  onPress,
  children,
}: {
  label: string;
  value: string;
  note?: string;
  action: string;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Pressable onPress={onPress} style={styles.stat} accessibilityRole="button">
      <Text style={styles.eyebrow}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      {children}
      {note ? <Text style={styles.meta} numberOfLines={2}>{note}</Text> : null}
      <Text style={[styles.meta, { color: colors.link }]}>{action}</Text>
    </Pressable>
  );
}

function ActivityLine({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space(3) }}>
      <View style={styles.dot} />
      <Text style={styles.body}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { width: "100%", aspectRatio: 16 / 9, borderRadius: radius.card, backgroundColor: colors.card },
  tabs: { gap: space(2), paddingVertical: space(1) },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: space(3) },
  stat: { flexBasis: "47%", flexGrow: 1, gap: space(2), padding: space(4), borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  eyebrow: { ...type.eyebrow, color: colors.eyebrow },
  statValue: { ...type.h2, color: colors.ink },
  progress: { height: 4, borderRadius: 2, backgroundColor: colors.line, overflow: "hidden" },
  progressFill: { height: 4, backgroundColor: colors.glow },
  file: { flexDirection: "row", alignItems: "center", gap: space(3), padding: space(4), borderRadius: radius.card, borderWidth: 1, borderColor: colors.line },
  creditRow: { flexDirection: "row", justifyContent: "space-between", gap: space(3), paddingVertical: space(2), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.glow },
  title: { ...type.h2, color: colors.ink },
  section: { ...type.h3, color: colors.ink, marginTop: space(2) },
  body: { ...type.body, color: colors.ink, flexShrink: 1 },
  meta: { ...type.small, color: colors.ink3 },
  label: { ...type.small, color: colors.ink2, marginTop: space(2), letterSpacing: 0.5 },
  milestone: { flexDirection: "row", alignItems: "center", gap: space(3), paddingVertical: space(2) },
  member: { flexDirection: "row", alignItems: "center", gap: space(3), paddingVertical: space(2) },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space(2) },
  chip: { paddingHorizontal: space(3), paddingVertical: space(2), borderRadius: 999, borderWidth: 1, borderColor: colors.line },
  chipActive: { borderColor: colors.glow, backgroundColor: "rgba(26,72,108,0.45)" },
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
  multiline: { minHeight: 110, paddingTop: space(3), textAlignVertical: "top" },
});
