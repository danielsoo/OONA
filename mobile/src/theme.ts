/**
 * Design tokens, matched to the website's current night: the night-blue page (rgb 7,17,27),
 * blue hairlines, the eyebrow and link blues, glowing pill buttons, Playfair Display titles and
 * Inter text (src/components/settings/SettingsPage.module.css, src/app/layout.tsx).
 */
export const colors = {
  bg: "#07111b",
  /** Glass panels over the night (rgba(4,13,22,.5) on the page). */
  surface: "#0a1722",
  card: "#0e1d2b",
  tabBar: "#050d15",
  tabBorder: "rgba(150,190,230,0.14)",
  /** Filled actions; the site's own pills are outlined with `glow`. */
  accent: "#2f7fc4",
  accentHover: "#3d93dc",
  tabActive: "#8fcfff",
  link: "#8fcfff",
  eyebrow: "#9bb9dc",
  glow: "rgba(119,203,255,0.86)",
  gold: "#e3c483",
  success: "#7fd99a",
  destructive: "#ff8c8c",
  ink: "#eef3fa",
  ink2: "rgba(214,228,244,0.78)",
  ink3: "rgba(196,214,236,0.62)",
  ink4: "rgba(196,214,236,0.38)",
  line: "rgba(150,190,230,0.14)",
  lineStrong: "rgba(179,206,230,0.24)",
} as const;

/** Font faces loaded in app/_layout.tsx. Each weight is its own family on iOS and Android. */
export const fonts = {
  serif: "PlayfairDisplay_400Regular",
  serifMedium: "PlayfairDisplay_500Medium",
  sans: "Inter_400Regular",
  sansMedium: "Inter_500Medium",
  sansSemiBold: "Inter_600SemiBold",
} as const;

/** Type scale: serif titles as on the site's headings, Inter for everything else. */
export const type = {
  display: { fontSize: 40, lineHeight: 46, fontFamily: fonts.serif },
  h1: { fontSize: 30, lineHeight: 36, fontFamily: fonts.serif },
  h2: { fontSize: 23, lineHeight: 29, fontFamily: fonts.serif },
  h3: { fontSize: 17, lineHeight: 24, fontFamily: fonts.sansSemiBold },
  body: { fontSize: 15, lineHeight: 22, fontFamily: fonts.sans },
  small: { fontSize: 13, lineHeight: 19, fontFamily: fonts.sans },
  micro: { fontSize: 12, lineHeight: 16, letterSpacing: 1.4, fontFamily: fonts.sansMedium },
  /** The small uppercase label above titles and rows ("NOW SHOWING ON OONA"). */
  eyebrow: { fontSize: 11, lineHeight: 15, letterSpacing: 2.6, fontFamily: fonts.sansSemiBold, textTransform: "uppercase" as const },
};

/** Fields keep a soft corner; buttons are the site's round pills. */
export const radius = { control: 10, pill: 999, card: 14 } as const;
export const space = (n: number) => n * 4;
