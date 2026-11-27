import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, Line, RadialGradient, Stop } from "react-native-svg";
import { buildDirectory, type DirPerson } from "@/lib/society-directory";
import { buildSky, type Seat } from "@/lib/society-sky";
import type { SocietyPerson } from "@/lib/societyTypes";
import { newVisitSeed, visitRank } from "@/lib/visit-order";
import { SKY_IMAGE, SKY_SEATS } from "@/components/society/discover/skySeats";
import { Button } from "~/components/ui";
import { apiFetch } from "~/lib/api";
import { useAuth } from "~/lib/auth";
import { siteAssetUri } from "~/lib/config";
import { loadCreditsRoll } from "~/lib/feeds";
import { useLocale } from "~/lib/locale";
import { useApi } from "~/lib/useApi";
import { colors, fonts, radius, space, type } from "~/theme";

/** The website's scene (SocietySky.tsx): deep space, and no stars but the people's. */
const SCENE = "/images/society/society_space.webp";
const SCENE_X = 0.64;

/** Where a seat lands once the scene covers the box, the website's own crop (seatsOnScreen). */
function seatsIn(w: number, h: number) {
  const scale = Math.max(w / SKY_IMAGE.width, h / SKY_IMAGE.height);
  const rw = SKY_IMAGE.width * scale;
  const rh = SKY_IMAGE.height * scale;
  const ox = (w - rw) * SCENE_X;
  const oy = (h - rh) / 2;
  const area = { left: w * 0.07, right: w * 0.93, top: 36, bottom: h - 28 };
  const seats: Seat[] = [];
  for (const [sx, sy, b] of SKY_SEATS) {
    const x = ox + sx * rw;
    const y = oy + sy * rh;
    if (x >= area.left && x <= area.right && y >= area.top && y <= area.bottom) seats.push({ x, y, b });
  }
  return { seats, image: { left: ox, top: oy, width: rw, height: rh } };
}

/**
 * Society's first screen on the website, on a phone: everyone on OONA is a star, and each work
 * two or more of them made together is a constellation joining them. Who sits where comes from
 * the website's own layout (lib/society-sky.ts), with a phone's fewer, closer figures. A star
 * opens that person; a work's name opens its card, and the card opens the work.
 */
export function SocietySky({ width }: { width: number }) {
  const { user } = useAuth();
  const { ui } = useLocale();
  const [seed] = useState(newVisitSeed);
  const height = Math.round(Math.min(width * 1.15, 520));
  const data = useApi(`society-sky:${user?.uid ?? "guest"}`, async () => {
    const [people, works] = await Promise.all([
      apiFetch<{ people?: SocietyPerson[] }>("/api/discover/people", { auth: "optional" }).then((d) => d.people ?? []),
      loadCreditsRoll(),
    ]);
    return { people, works };
  });

  const rankOf = useMemo(() => (id: string) => visitRank(seed, id), [seed]);
  const { seats, image } = useMemo(() => seatsIn(width, height), [width, height]);
  const built = useMemo(() => {
    if (!data.data) return null;
    const { people, works } = data.data;
    const directory = buildDirectory(people, works, { rankOf });
    const newest = [...works]
      .sort((a, b) => (Date.parse(b.publishedAt ?? "") || 0) - (Date.parse(a.publishedAt ?? "") || 0))
      .map((w) => `${w.ownerUid}:${w.workId}`);
    const sky = buildSky(directory.people, seats, { maxConstellations: 4, spacing: 46, me: user?.uid ?? null, newest, rankOf });
    return { sky, byUid: new Map<string, DirPerson>(directory.people.map((p) => [p.uid, p])) };
  }, [data.data, seats, rankOf, user]);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const draw = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!built) return;
    Animated.timing(draw, { toValue: 1, duration: 1500, useNativeDriver: true }).start();
  }, [built, draw]);

  if (!built || built.sky.stars.length === 0) return <View style={{ width, height: data.loading ? height : 0, backgroundColor: colors.bg }} />;
  const { sky, byUid } = built;
  const at = new Map(sky.stars.map((s) => [s.uid, s]));
  const selected = sky.constellations.find((c) => c.work.key === selectedKey) ?? null;
  const inSelected = new Set(selected?.members ?? []);
  // A work's name sits above its figure; a person's name under their star moves above it
  // when the two would overlap.
  const workBoxes = sky.constellations.map((c) => {
    const left = Math.max(6, Math.min(width - 136, c.labelX - 65));
    const top = Math.max(6, c.labelY - 24);
    return { left, top, right: left + 130, bottom: top + 18 };
  });
  const nameAbove = (x: number, y: number) =>
    workBoxes.some((b) => x + 36 > b.left && x - 36 < b.right && y + 22 > b.top && y + 6 < b.bottom);

  return (
    <View>
      <View style={{ width, height, overflow: "hidden", backgroundColor: "#03070d" }}>
        <Image source={{ uri: siteAssetUri(SCENE) }} style={{ position: "absolute", ...image }} contentFit="cover" transition={400} />
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: draw }]}>
          <Svg width={width} height={height}>
            <Defs>
              <RadialGradient id="skystar" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#ffffff" stopOpacity={1} />
                <Stop offset="0.28" stopColor="#ffffff" stopOpacity={1} />
                <Stop offset="0.45" stopColor="#dcecff" stopOpacity={0.85} />
                <Stop offset="1" stopColor="#8fd0ff" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            {sky.constellations.flatMap((c) =>
              c.lines.map(([a, b]) => {
                const p = at.get(a);
                const q = at.get(b);
                if (!p || !q) return null;
                const on = c.work.key === selected?.work.key;
                return (
                  <Line
                    key={`${c.work.key}:${a}:${b}`}
                    x1={p.x}
                    y1={p.y}
                    x2={q.x}
                    y2={q.y}
                    stroke={on ? "rgba(214,240,255,0.9)" : "rgba(190,225,255,0.38)"}
                    strokeWidth={on ? 1.2 : 0.8}
                    strokeLinecap="round"
                  />
                );
              })
            )}
            {sky.stars.map((s) => {
              const lone = s.works.length === 0;
              const r = inSelected.has(s.uid) ? 10 : lone ? 5 : 7.5;
              return <Circle key={s.uid} cx={s.x} cy={s.y} r={r} fill="url(#skystar)" opacity={lone ? 0.7 : 1} />;
            })}
          </Svg>

          {sky.stars.map((s) => {
            const person = byUid.get(s.uid);
            if (!person) return null;
            const lone = s.works.length === 0;
            return (
              <Pressable
                key={`p:${s.uid}`}
                onPress={() => person.handle && router.push(`/people/${person.handle}`)}
                disabled={!person.handle}
                style={[styles.star, nameAbove(s.x, s.y) ? { left: s.x - 40, top: s.y - 24, paddingTop: 0 } : { left: s.x - 40, top: s.y - 10 }]}
                accessibilityRole={person.handle ? "link" : undefined}
                accessibilityLabel={person.name}
                hitSlop={4}
              >
                {lone ? null : (
                  <Text style={[styles.name, inSelected.has(s.uid) && { color: "#fff" }]} numberOfLines={1}>
                    {person.name}
                  </Text>
                )}
              </Pressable>
            );
          })}

          {sky.constellations.map((c, i) => {
            const on = c.work.key === selected?.work.key;
            return (
              <Pressable
                key={`w:${c.work.key}`}
                onPress={() => setSelectedKey(on ? null : c.work.key)}
                style={[styles.work, { left: workBoxes[i]!.left, top: workBoxes[i]!.top }]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={c.work.title}
                hitSlop={6}
              >
                <Text style={[styles.workTitle, on && { color: "#fff" }]} numberOfLines={1}>
                  {c.work.title}
                </Text>
              </Pressable>
            );
          })}
        </Animated.View>
      </View>

      {selected ? (
        <View style={styles.card}>
          <Image source={{ uri: selected.work.stillUrl }} style={styles.still} contentFit="cover" />
          <View style={{ flex: 1, gap: space(1) }}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {selected.work.title}
            </Text>
            <Text style={styles.meta} numberOfLines={2}>
              {selected.members.map((uid) => byUid.get(uid)?.name).filter(Boolean).join(" · ")}
            </Text>
            <Button label={ui("Watch")} onPress={() => router.push(`/watch/${selected.work.ownerUid}/${selected.work.workId}`)} style={{ alignSelf: "flex-start", marginTop: space(1) }} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const shadow = { textShadowColor: "rgba(0,0,0,0.9)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 };

const styles = StyleSheet.create({
  star: { position: "absolute", width: 80, height: 34, alignItems: "center", paddingTop: 16 },
  name: { fontFamily: fonts.sansMedium, fontSize: 10.5, color: "rgba(226,238,250,0.86)", ...shadow },
  work: { position: "absolute", width: 130, alignItems: "center" },
  workTitle: { fontFamily: fonts.serif, fontStyle: "italic", fontSize: 13, color: "rgba(185,237,255,0.82)", ...shadow },
  card: {
    flexDirection: "row",
    gap: space(3),
    margin: space(4),
    marginTop: -space(10),
    padding: space(3),
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: "rgba(10,23,34,0.94)",
  },
  still: { width: 96, aspectRatio: 16 / 9, borderRadius: radius.control, backgroundColor: colors.card },
  cardTitle: { fontFamily: fonts.serif, fontSize: 17, lineHeight: 21, color: colors.ink },
  meta: { ...type.small, color: colors.ink3 },
});
