import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { buildRollLines, rollLength, shuffleForVisit } from "@/lib/credits-roll";
import type { CreditsRollPerson, CreditsRollWork } from "@/types/creditsRoll";
import { useLocale } from "~/lib/locale";
import { colors, fonts, radius, space, type } from "~/theme";

/** The website's roll (src/components/credits/CreditsHome.tsx): seven names in view, one step every 2.2 s. */
const LINES_SHOWN = 7;
const SECONDS_PER_LINE = 2.2;
const LINE_H = 44;
/** Lines kept rendered on each side of the centre; the rest of a long roll is not drawn. */
const LINE_WINDOW = 5;

function useReduceMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

/**
 * The home's first screen, as on the website: "Stay for the credits", a 16:9 screen showing the
 * work of the name at the centre, and the roll of confirmed credits under it, one name stepping
 * into the centre at a time and round again. Every work gets a turn (credits-roll.ts).
 */
export function CreditsRoll({ works }: { works: CreditsRollWork[] }) {
  const { t, ui } = useLocale();
  const reduceMotion = useReduceMotion();
  // A fresh order for each visit, as on the website, kept while the screen is up.
  const { byId, lines } = useMemo(() => {
    const shuffled = shuffleForVisit(works);
    return { byId: new Map(shuffled.map((w) => [w.workId, w])), lines: buildRollLines(shuffled, rollLength(shuffled)) };
  }, [works]);

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const offset = useRef(new Animated.Value(0)).current;
  const loops = lines.length > LINES_SHOWN;

  useEffect(() => {
    if (reduceMotion || paused || lines.length < 2) return;
    const timer = setInterval(() => {
      setIndex((i) => (loops ? i + 1 : (i + 1) % lines.length));
    }, SECONDS_PER_LINE * 1000);
    return () => clearInterval(timer);
  }, [reduceMotion, paused, lines.length, loops]);

  useEffect(() => {
    Animated.timing(offset, {
      toValue: -index * LINE_H,
      duration: reduceMotion || (!loops && index === 0) ? 0 : 900,
      easing: Easing.bezier(0.3, 0, 0.2, 1),
      useNativeDriver: true,
    }).start();
  }, [index, offset, reduceMotion, loops]);

  if (lines.length === 0) return null;
  const lineAt = (position: number) => lines[((position % lines.length) + lines.length) % lines.length]!;
  const line = lineAt(index);
  const work = byId.get(line.workId)!;

  const roleLabel = (person: CreditsRollPerson) => {
    const role = t(`watch.creditRole.${person.role}`);
    const character = person.characterName?.trim();
    return character && character !== person.displayName.trim() ? `${role} · ${character}` : role;
  };
  const openPerson = (person: CreditsRollPerson, owner: CreditsRollWork) => {
    if (person.profileHref) router.push(person.profileHref as never);
    else router.push(`/watch/${owner.ownerUid}/${owner.workId}`);
  };

  const positions = Array.from({ length: LINE_WINDOW * 2 + 1 }, (_, k) => index - LINE_WINDOW + k).filter(
    (p) => loops || (p >= 0 && p < lines.length)
  );

  return (
    <View style={styles.wrap} accessibilityLabel={ui("Credits roll")}>
      <Text style={styles.eyebrow}>{ui("Stay for the credits")}</Text>

      <Pressable onPress={() => router.push(`/watch/${work.ownerUid}/${work.workId}`)} accessibilityRole="button" accessibilityLabel={work.title}>
        <View style={styles.screen}>
          <Image source={{ uri: work.stillUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={600} />
          <View style={styles.screenShade} />
          <View style={styles.card}>
            <Text style={styles.kicker} numberOfLines={1}>{roleLabel(line.credit)}</Text>
            <Text style={styles.cardName} numberOfLines={1}>{line.credit.displayName}</Text>
            <Text style={styles.cardWork} numberOfLines={1}>{work.title}</Text>
          </View>
        </View>
      </Pressable>

      <View style={styles.roll}>
        <View style={styles.centreLine} pointerEvents="none" />
        <Animated.View style={{ transform: [{ translateY: offset }], top: (LINES_SHOWN * LINE_H) / 2 - LINE_H / 2 }}>
          {positions.map((position) => {
            const l = lineAt(position);
            const owner = byId.get(l.workId)!;
            const distance = Math.abs(position - index);
            const opacity = distance === 0 ? 1 : distance === 1 ? 0.6 : distance <= 3 ? 0.34 : 0.2;
            return (
              <Pressable
                key={position}
                onPress={() => openPerson(l.credit, owner)}
                style={[styles.line, { top: position * LINE_H, opacity }]}
                accessibilityRole="link"
              >
                <Text style={styles.role} numberOfLines={1}>{roleLabel(l.credit)}</Text>
                <View style={{ flex: 1.3 }}>
                  <Text style={[styles.name, distance === 0 && styles.nameOn]} numberOfLines={1}>{l.credit.displayName}</Text>
                  <Text style={styles.workTitle} numberOfLines={1}>{owner.title}</Text>
                </View>
              </Pressable>
            );
          })}
        </Animated.View>
      </View>

      {reduceMotion ? null : (
        <Pressable onPress={() => setPaused((p) => !p)} style={styles.pause} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.pauseText}>{paused ? ui("Play the credits") : ui("Pause the credits")}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space(4), marginBottom: space(8) },
  eyebrow: { ...type.eyebrow, color: colors.eyebrow, marginBottom: space(3) },
  screen: { width: "100%", aspectRatio: 16 / 9, borderRadius: radius.card, overflow: "hidden", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  screenShade: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(4,10,16,0.28)" },
  card: { position: "absolute", left: space(4), right: space(4), bottom: space(3) },
  kicker: { ...type.eyebrow, color: colors.eyebrow },
  cardName: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, color: colors.ink },
  cardWork: { fontFamily: fonts.serif, fontSize: 14, lineHeight: 19, color: colors.ink2, fontStyle: "italic" },
  roll: { height: LINES_SHOWN * LINE_H, overflow: "hidden", marginTop: space(4) },
  centreLine: { position: "absolute", left: 0, right: 0, top: (LINES_SHOWN * LINE_H) / 2 - LINE_H / 2, height: LINE_H, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  line: { position: "absolute", left: 0, right: 0, height: LINE_H, flexDirection: "row", alignItems: "center", gap: space(3) },
  role: { flex: 1, ...type.small, color: colors.ink3, textAlign: "right" },
  name: { ...type.body, color: colors.ink2 },
  nameOn: { color: colors.ink, fontFamily: fonts.sansSemiBold },
  workTitle: { fontFamily: fonts.serif, fontSize: 12, lineHeight: 15, color: colors.ink4 },
  pause: { alignSelf: "center", marginTop: space(2), paddingHorizontal: space(4), paddingVertical: space(2), borderRadius: 999, borderWidth: 1, borderColor: colors.lineStrong },
  pauseText: { ...type.small, color: colors.ink2 },
});
