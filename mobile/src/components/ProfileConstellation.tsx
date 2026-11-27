import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";
import { hashString } from "@/lib/society-sky";
import { Avatar } from "~/components/ui";
import { colors, fonts } from "~/theme";

export type ConstellationPerson = { uid: string; name: string; role: string; href: string | null };
export type ConstellationWork = { key: string; title: string; role: string; watchPath: string; people: ConstellationPerson[] };

/**
 * The website's ProfileConstellation (src/components/society/ProfileConstellation.tsx), with the
 * same geometry: the person in the middle, a branch out to each work they made, and at its tip
 * the people they made it with. Works open where they play; people open their profiles.
 */
const WORKS_MAX = 12;
const STAGGER_FROM = 7;
const RING = 19;
const RING_NEAR = 25;
const RING_FAR = 37;
const PEOPLE_RING = 38;
const PER_WORK = 4;
/** Labels on a phone are narrower than the website's, so the sky keeps its shape. */
const KNOT_W = 104;
const PERSON_W = 96;

type Spot = { x: number; y: number };
const at = (angle: number, r: number): Spot => ({ x: 50 + Math.cos(angle) * r, y: 50 + Math.sin(angle) * r });
const curve = (a: Spot, b: Spot, bow = 0.14) =>
  `M${a.x},${a.y} Q${(a.x + b.x) / 2 + (b.y - a.y) * bow},${(a.y + b.y) / 2 - (b.x - a.x) * bow} ${b.x},${b.y}`;

/** "/watch/a/b" and "/people/x" are the same paths in the app. */
const go = (href: string) => router.push(href as never);

export function ProfileConstellation({
  name,
  seed,
  avatarUrl,
  works,
  size,
  peopleMax = 14,
}: {
  name: string;
  seed: string;
  avatarUrl?: string | null;
  works: ConstellationWork[];
  size: number;
  peopleMax?: number;
}) {
  const [lit, setLit] = useState<string | null>(null);
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 700, useNativeDriver: true }).start();
  }, [fade]);

  const shown = works.slice(0, WORKS_MAX);
  const n = shown.length;
  if (n === 0) return null;
  const turn = ((hashString(seed) % 360) * Math.PI) / 180;
  const stagger = n >= STAGGER_FROM;
  const perWork = stagger ? 0 : PER_WORK;
  const u = size / 100;

  const placed = new Map<string, number>();
  const tips: ConstellationPerson[][] = shown.map(() => []);
  for (let round = 0; round < perWork && placed.size < peopleMax; round += 1) {
    shown.forEach((work, wi) => {
      if (placed.size >= peopleMax) return;
      const next = work.people.find((p) => !placed.has(p.uid));
      if (next && tips[wi]!.length === round) {
        tips[wi]!.push(next);
        placed.set(next.uid, wi);
      }
    });
  }

  const ringOf = (wi: number) => (!stagger ? RING : wi % 2 === 0 ? RING_NEAR : RING_FAR);
  const knots = shown.map((_, wi) => {
    const angle = turn + (wi / Math.max(1, n)) * Math.PI * 2;
    return { angle, ...at(angle, ringOf(wi)) };
  });
  const span = n > 1 ? Math.min(((Math.PI * 2) / n) * 0.62, Math.PI * 0.55) : Math.PI * 1.1;
  const spots = new Map<string, Spot & { wi: number }>();
  tips.forEach((people, wi) => {
    const step = Math.min(span / Math.max(1, people.length), 0.5);
    people.forEach((p, j) => {
      const angle = knots[wi]!.angle + (j - (people.length - 1) / 2) * step;
      spots.set(p.uid, { ...at(angle, PEOPLE_RING), wi });
    });
  });
  const echoes = shown
    .flatMap((work, wi) => work.people.filter((p) => spots.has(p.uid) && spots.get(p.uid)!.wi !== wi).map((p) => ({ wi, uid: p.uid })))
    .slice(0, 4);
  const isLit = (wi: number, uid?: string) => lit === `w${wi}` || (!!uid && lit === uid);
  const line = (on: boolean, trunk = false) => ({
    stroke: on ? "rgba(214,240,255,0.92)" : trunk ? "rgba(210,236,255,0.6)" : "rgba(190,225,255,0.34)",
    strokeWidth: (trunk ? 0.28 : 0.18) * Math.max(1, 360 / size),
    strokeLinecap: "round" as const,
    fill: "none",
  });
  const core = size * 0.25;

  return (
    <Animated.View style={{ width: size, height: size, alignSelf: "center", opacity: fade }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="cstar" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#ffffff" stopOpacity={1} />
            <Stop offset="0.3" stopColor="#ffffff" stopOpacity={1} />
            <Stop offset="0.45" stopColor="#e4ecf8" stopOpacity={0.92} />
            <Stop offset="1" stopColor="#96d6ff" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={17} stroke="rgba(150,200,245,0.14)" strokeWidth={1 / u} fill="none" />
        {echoes.map(({ wi, uid }) => (
          <Path key={`echo:${wi}:${uid}`} d={curve(knots[wi]!, spots.get(uid)!, 0.2)} {...line(false)} stroke="rgba(190,225,255,0.16)" strokeDasharray="0.5 0.7" />
        ))}
        {knots.map((k, wi) => (
          <Path key={`t:${shown[wi]!.key}`} d={curve({ x: 50, y: 50 }, k, 0.1)} {...line(isLit(wi), true)} />
        ))}
        {tips.flatMap((people, wi) => people.map((p) => <Path key={`b:${wi}:${p.uid}`} d={curve(knots[wi]!, spots.get(p.uid)!)} {...line(isLit(wi, p.uid))} />))}
        {knots.map((k, wi) => (
          <Circle key={`k:${shown[wi]!.key}`} cx={k.x} cy={k.y} r={4.5 / u} fill="rgba(7,17,27,0.9)" stroke="rgba(200,232,255,0.85)" strokeWidth={1 / u} />
        ))}
        {[...spots].map(([uid, s]) => (
          <Circle key={`s:${uid}`} cx={s.x} cy={s.y} r={(lit === uid ? 9 : 6) / u} fill="url(#cstar)" />
        ))}
        {avatarUrl ? null : <Circle cx={50} cy={50} r={14 / u} fill="url(#cstar)" />}
      </Svg>

      {avatarUrl ? (
        <View style={[styles.core, { width: core, height: core, borderRadius: core / 2, left: size / 2 - core / 2, top: size / 2 - core / 2 }]}>
          <Avatar uri={avatarUrl} name={name} size={core - 2} />
        </View>
      ) : null}

      {shown.map((work, wi) => {
        const k = knots[wi]!;
        const px = -Math.sin(k.angle);
        const py = Math.cos(k.angle);
        const flip = py > 0 || (py === 0 && px < 0) ? -1 : 1;
        const anchor = Math.abs(px) > Math.abs(py) ? (px * flip > 0 ? "start" : "end") : py * flip < 0 ? "above" : "below";
        const more = work.people.filter((p) => placed.get(p.uid) !== wi && !echoes.some((e) => e.wi === wi && e.uid === p.uid)).length;
        const x = (k.x + px * flip * 2.5) * u;
        const y = (k.y + py * flip * 2.5) * u;
        const w = stagger ? KNOT_W - 18 : KNOT_W;
        const place =
          anchor === "start"
            ? { left: x + 6, top: y - 16, alignItems: "flex-start" as const }
            : anchor === "end"
              ? { left: x - 6 - w, top: y - 16, alignItems: "flex-end" as const }
              : anchor === "above"
                ? { left: x - w / 2, top: y - 38, alignItems: "center" as const }
                : { left: x - w / 2, top: y + 4, alignItems: "center" as const };
        const align = anchor === "start" ? "left" : anchor === "end" ? "right" : "center";
        return (
          <Pressable
            key={work.key}
            onPress={() => go(work.watchPath)}
            onPressIn={() => setLit(`w${wi}`)}
            onPressOut={() => setLit(null)}
            style={[styles.knot, { width: w }, place]}
            accessibilityRole="link"
            accessibilityLabel={work.title}
            hitSlop={6}
          >
            <Text style={[styles.knotTitle, stagger && { fontSize: 12 }, { textAlign: align }]} numberOfLines={2}>
              {work.title}
            </Text>
            <Text style={[styles.knotRole, { textAlign: align }]} numberOfLines={1}>
              {[work.role, more > 0 ? `+${more}` : ""].filter(Boolean).join(" · ")}
            </Text>
          </Pressable>
        );
      })}

      {[...spots].map(([uid, s]) => {
        const p = tips[s.wi]!.find((x) => x.uid === uid)!;
        const left = s.x < 50;
        return (
          <Pressable
            key={uid}
            disabled={!p.href}
            onPress={() => p.href && go(p.href)}
            onPressIn={() => setLit(uid)}
            onPressOut={() => setLit(null)}
            style={[styles.person, { top: s.y * u - 14, width: PERSON_W }, left ? { left: s.x * u - 12 - PERSON_W, alignItems: "flex-end" } : { left: s.x * u + 12 }]}
            accessibilityRole={p.href ? "link" : undefined}
            accessibilityLabel={p.name}
            hitSlop={8}
          >
            <Text style={[styles.personName, left && { textAlign: "right" }]} numberOfLines={1}>
              {p.name}
            </Text>
            {p.role ? (
              <Text style={[styles.personRole, left && { textAlign: "right" }]} numberOfLines={1}>
                {p.role}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

const shadow = { textShadowColor: "rgba(0,0,0,0.85)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 };

const styles = StyleSheet.create({
  core: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(160,215,255,0.5)",
    backgroundColor: colors.card,
    shadowColor: "#6dc4ff",
    shadowOpacity: 0.35,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 0 },
  },
  knot: { position: "absolute", gap: 1 },
  knotTitle: { fontFamily: fonts.serif, fontStyle: "italic", fontSize: 14, lineHeight: 17, color: "rgba(236,242,250,0.92)", ...shadow },
  knotRole: { fontFamily: fonts.sans, fontSize: 9, letterSpacing: 0.8, textTransform: "uppercase", color: "rgba(185,237,255,0.62)", ...shadow },
  person: { position: "absolute" },
  personName: { fontFamily: fonts.sansMedium, fontSize: 11.5, color: "#eef3fa", ...shadow },
  personRole: { fontFamily: fonts.sans, fontSize: 9.5, color: "rgba(190,208,230,0.6)", ...shadow },
});
