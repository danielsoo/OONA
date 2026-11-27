import { useCallback, useMemo, useState } from "react";
import { RefreshControl, ScrollView } from "react-native";
import { router } from "expo-router";
import { uniqueCatalogItems } from "@/lib/showcaseCatalog";
import { newVisitSeed, visitRank } from "@/lib/visit-order";
import { CreditsRoll } from "~/components/CreditsRoll";
import { CreatorsRail, SchoolsRail, ShortsRail } from "~/components/HomeExtras";
import { Loading, Message } from "~/components/ui";
import { WorkRail } from "~/components/WorkRail";
import { toRailItem } from "~/lib/catalog";
import { useAuth } from "~/lib/auth";
import { discoverPeople } from "~/lib/discovery";
import { loadCatalog, loadContinueWatching, loadCreditsRoll, loadPromoShorts, loadTopSchools } from "~/lib/feeds";
import { useLocale } from "~/lib/locale";
import { useApi } from "~/lib/useApi";
import { colors, space } from "~/theme";

/** Six works, as the website's first-screen strip. */
const NOW_SHOWING_MAX = 6;

/**
 * Home, as the website's (src/components/home/CreditsFirstHome.tsx, CinematicHomePage.tsx): the
 * credits roll first, "Now showing on OONA" under it, then Continue Watching, Trending, Fresh
 * Shorts, Creators to Watch and Schools Across OONA. Films, Series and Shows have the Films tab.
 */
export default function HomeScreen() {
  const { t, ui } = useLocale();
  const { user } = useAuth();
  const [seed] = useState(newVisitSeed);

  const catalog = useApi("catalog", async () => {
    const [movies, series, entertainment] = await Promise.all([
      loadCatalog("movies"),
      loadCatalog("series"),
      loadCatalog("entertainment"),
    ]);
    return uniqueCatalogItems([...movies, ...series, ...entertainment]);
  });
  // Secondary feeds: a failure just hides its part of the page.
  const credits = useApi("credits-roll", loadCreditsRoll);
  const continueWatching = useApi(user ? `continue:${user.uid}` : null, loadContinueWatching);
  const shorts = useApi(`promo-shorts:${user?.uid ?? "guest"}`, loadPromoShorts);
  const creators = useApi("home-creators", () => discoverPeople({}));
  const schools = useApi("home-schools", () => loadTopSchools(6));

  const refresh = useCallback(() => {
    for (const feed of [catalog, credits, continueWatching, shorts, creators, schools]) void feed.refresh();
  }, [catalog, credits, continueWatching, shorts, creators, schools]);

  const all = catalog.data;
  // Which six, and their order, is shuffled once per visit (as on the website) and stays put.
  const nowShowing = useMemo(
    () => [...(all ?? [])].sort((a, b) => visitRank(seed, a.id) - visitRank(seed, b.id)).slice(0, NOW_SHOWING_MAX),
    [all, seed]
  );
  const trending = useMemo(() => [...(all ?? [])].sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0)).slice(0, 12), [all]);

  if (catalog.loading && !all && credits.loading) return <Loading />;
  if (catalog.error && !all) return <Message title={t("common.retry")} body={catalog.error.message} />;

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: space(4), paddingBottom: space(10) }}
      refreshControl={<RefreshControl refreshing={catalog.loading} onRefresh={refresh} tintColor={colors.ink2} />}
    >
      {credits.data && credits.data.length > 0 ? <CreditsRoll works={credits.data} /> : null}
      <WorkRail title={ui("Now showing on OONA")} items={nowShowing.map(toRailItem)} />
      <WorkRail
        title={ui("Continue Watching")}
        items={(continueWatching.data ?? []).slice(0, 12).map((item) => ({ ...toRailItem(item), progressPercent: item.progressPercent }))}
        seeAll={{ label: ui("View all"), onPress: () => router.push("/my-list") }}
      />
      <WorkRail title={ui("Trending on OONA")} items={trending.map(toRailItem)} />
      <ShortsRail title={ui("Fresh Shorts")} items={shorts.data ?? []} />
      <CreatorsRail
        title={ui("Creators to Watch")}
        people={creators.data ?? []}
        seeAllLabel={ui("View all")}
        onSeeAll={() => router.push("/society")}
      />
      <SchoolsRail title={ui("Schools Across OONA")} schools={schools.data ?? []} seeAllLabel={ui("View all")} onSeeAll={() => router.push("/schools")} />
    </ScrollView>
  );
}
