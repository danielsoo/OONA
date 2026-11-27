import { Image } from "expo-image";
import { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { LOOK, hash, kindOf, toneFor } from "@/components/school/space/worldLook";
import { siteAssetUri } from "~/lib/config";

type RGB = [number, number, number];
const srgb = (v: number) => Math.round(255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
const rgba = (c: RGB, a = 1) => `rgba(${c.map(srgb).join(",")},${a})`;

/**
 * A school's world, as the website draws it in the schools space (worldLook.ts): the same real
 * surface map for its kind, seen as a disc lit from the upper left (the same light as the
 * website's ranking chip), darkening into night toward the lower right, with a thin edge of air. No three.js on the phone; the
 * map is the same file the website serves, so the look stays in step with it.
 */
export function WorldOrb({ id, size }: { id: string; size: number }) {
  const gid = `world${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const look = LOOK[kindOf(id)];
  const tone = toneFor(id);
  const [deep, mid] = look.chip.map((c) => c.map((v, i) => v * tone[i]!) as RGB);
  // Each world shows a different longitude of its map, so two of a kind still differ.
  const turn = (hash(id + "#turn") % 1000) / 1000;
  const air = look.air ? rgba(look.air as RGB, 0.5 * (look.airStrength ?? 1)) : null;
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.disc, { width: size, height: size, borderRadius: size / 2, backgroundColor: rgba(deep!) }]}>
        <Image
          source={{ uri: siteAssetUri(`/images/schools/worlds/${look.map}.webp`) }}
          style={{ position: "absolute", top: -size * 0.15, height: size * 1.3, width: size * 2.6, left: -turn * size * 1.6 }}
          contentFit="cover"
          transition={300}
        />
        {look.clouds ? (
          <Image
            source={{ uri: siteAssetUri(`/images/schools/worlds/${look.clouds}.webp`) }}
            style={{ position: "absolute", top: -size * 0.15, height: size * 1.3, width: size * 2.6, left: -((turn + 0.37) % 1) * size * 1.6, opacity: 0.55 }}
            contentFit="cover"
          />
        ) : null}
        {/* Its natural colour pulled together a little, as a long lens mutes it. */}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: rgba(mid!, 0.14) }]} />
        {/* Lit from the upper left: full day around the sun-facing point, night past the terminator, a darker limb. */}
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id={gid} cx="34%" cy="30%" r="82%" fx="30%" fy="26%">
              <Stop offset="0" stopColor="#fffaf0" stopOpacity={0.12} />
              <Stop offset="0.38" stopColor="#02060c" stopOpacity={0} />
              <Stop offset="0.62" stopColor="#02060c" stopOpacity={0.55 + 0.1 * look.limb} />
              <Stop offset="0.8" stopColor="#02060c" stopOpacity={0.93} />
              <Stop offset="1" stopColor="#02060c" stopOpacity={1} />
            </RadialGradient>
          </Defs>
          <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${gid})`} />
        </Svg>
      </View>
      {air ? <View pointerEvents="none" style={[styles.air, { width: size, height: size, borderRadius: size / 2, borderColor: air }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  disc: { overflow: "hidden" },
  air: { position: "absolute", top: 0, left: 0, borderWidth: 1, borderRightColor: "transparent", borderBottomColor: "transparent" },
});
