import Link from "next/link";
import { ContinueReadingPill } from "@/components/continue-reading-pill";
import { DiscoverResults } from "@/components/discover-results";
import { InstantSearch } from "@/components/instant-search";
import { HomeCatalog } from "@/components/home-catalog";
import { MangaRail } from "@/components/manga-rail";
import { filterHomeFeed, getContentPreferences } from "@/lib/content-preferences";
import { parseDiscoverState } from "@/lib/discover-state";
import { latestHistoryByManga } from "@/lib/library";
import { discoverSearchHref } from "@/lib/search-links";
import { getHome, getHomeCollections, getManga, searchMangaWithMeta } from "@/lib/sources";
import { DISCOVER_GENRES } from "@/lib/sources/search-utils";
import { imageProxyUrl } from "@/lib/types";
import { createServerSupabaseClient, getVerifiedUser } from "@/lib/supabase/server";
import { headers } from "next/headers";
import { hashIdentifier, trustedHeadersIp } from "@/lib/upstream";

export const dynamic = "force-dynamic";

type Props = PageProps<"/">;

export default async function HomePage({ searchParams }: Props) {
  const raw = await searchParams;
  const state = parseDiscoverState(raw);
  const allSeriesState = parseDiscoverState({ source: "mangadex", sort: "popular" });
  const isAllSeries = state.source === "mangadex" && !state.q && state.sort === "popular" &&
    state.status === "all" && state.year === "all" && state.releaseYear === "all" &&
    state.language === "all" && state.format === "all" && state.genres.length === 0;
  const isExploring = ["q", "source", "status", "sort", "year", "releaseYear", "language", "format", "genres", "page", "view"]
    .some((key) => raw[key] !== undefined);
  const [prefs, user, headerList] = await Promise.all([getContentPreferences(), getVerifiedUser(), headers()]);
  const identity = hashIdentifier(user?.id ?? trustedHeadersIp(headerList) ?? "anonymous");

  const [home, collections, allSeries] = isExploring
    ? [null, [], null]
    : await Promise.all([
      getHome(),
      getHomeCollections(),
      searchMangaWithMeta({ ...allSeriesState, requestIdentity: identity }),
    ]);
  const supabase = !isExploring && user ? await createServerSupabaseClient() : null;
  const history = user && supabase
    ? await supabase.from("reading_history").select("manga_id, chapter_id, page_index, scroll_percent, updated_at")
      .order("updated_at", { ascending: false }).limit(24)
    : null;
  const latest = latestHistoryByManga(history?.data ?? []).slice(0, 3);
  const reading = (await Promise.all(latest.map(async (item) => {
    const manga = await getManga(item.manga_id);
    return manga ? { ...item, title: manga.title, coverUrl: imageProxyUrl(manga.cover, manga.source, manga.coverProxyToken) } : null;
  }))).filter((item) => item !== null);

  let results: Awaited<ReturnType<typeof searchMangaWithMeta>> | null = null;
  if (isExploring) {
    results = await searchMangaWithMeta({ ...state, requestIdentity: identity });
  }

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-7 sm:px-6 md:pb-12 md:pt-10">
      <section id="explore" aria-labelledby="home-title" className="relative overflow-hidden rounded-3xl border border-border bg-card px-4 py-6 sm:px-7 sm:py-8">
        <div className="pointer-events-none absolute -right-20 -top-28 size-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative max-w-3xl">
          <p className="meta-mono text-primary">INKRAIL · KHÁM PHÁ</p>
          <h1 id="home-title" className="mt-2 font-display text-4xl leading-[1.05] sm:text-5xl">
            {isExploring ? state.q ? `Tìm “${state.q}”` : "Khám phá truyện" : "Một thế giới truyện, ngay đây."}
          </h1>
          <p className="mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">
            Tìm theo tên, thể loại hoặc chọn bộ lọc — tất cả ngay trên trang chủ.
          </p>
          {!isExploring && (
            <InstantSearch
              className="mt-5 max-w-2xl"
              filters={state}
              searchPath="/"
              placeholder="Tìm tên truyện..."
              inputClassName="!h-12 !pl-11 !text-sm"
            />
          )}
        </div>
      </section>

      <section aria-labelledby="genres-title" className="mt-6">
        <h2 id="genres-title" className="mb-3 text-sm font-semibold text-muted-foreground">Khám phá theo thể loại</h2>
        <nav aria-label="Thể loại truyện" className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          {DISCOVER_GENRES.map(({ value, label }) => {
            const selected = state.genres.includes(value);
            const genres = selected ? state.genres.filter((genre) => genre !== value) : [...state.genres, value];
            return (
              <Link
                key={value}
                href={discoverSearchHref(state.q, { ...state, genres, page: 1 }, "/")}
                aria-current={selected ? "page" : undefined}
                className={`shrink-0 snap-start rounded-full border px-3.5 py-2 text-sm font-medium transition-colors ${
                  selected ? "border-primary bg-selected text-selected-foreground" : "border-border bg-chip text-chip-text hover:bg-control-hover"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </section>

      {isExploring && results ? (
        <section aria-labelledby="results-title" className="mt-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="results-title" className="font-display text-3xl">{isAllSeries ? "All series" : state.q ? `Kết quả cho “${state.q}”` : "Kết quả khám phá"}</h2>
            {isAllSeries && results.meta.total !== undefined && (
              <p className="text-sm text-muted-foreground">
                Tổng <span className="font-semibold tabular-nums text-foreground">{results.meta.total.toLocaleString("vi-VN")}</span> bộ truyện
              </p>
            )}
          </div>
          <DiscoverResults
            key={discoverSearchHref(state.q, state, "/")}
            state={state}
            results={results.results}
            hasMore={results.meta.hasMore}
            total={results.meta.total}
            searchPath="/"
          />
        </section>
      ) : (
        <>
          <ContinueReadingPill key={user?.id ?? "guest"} userId={user?.id ?? null} history={reading} />
          {home && (
            <>
              <HomeCatalog recent={filterHomeFeed(home.recent, prefs)} trending={filterHomeFeed(home.trending, prefs)} />
              {collections.map((collection) => (
                <MangaRail key={collection.id} title={collection.title} href={collection.href} items={filterHomeFeed(collection.items, prefs)} />
              ))}
              {allSeries && (
                <section id="all-series" aria-labelledby="all-series-title" className="mt-10 border-t border-border pt-7">
                  <div className="mb-1 flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h2 id="all-series-title" className="font-display text-3xl sm:text-4xl">All series</h2>
                    </div>
                    {allSeries.meta.total !== undefined && (
                      <p className="text-sm text-muted-foreground">
                        Tổng <span className="font-semibold tabular-nums text-foreground">{allSeries.meta.total.toLocaleString("vi-VN")}</span> bộ truyện
                      </p>
                    )}
                  </div>
                  <DiscoverResults
                    key={discoverSearchHref("", allSeriesState, "/")}
                    state={allSeriesState}
                    results={allSeries.results}
                    hasMore={allSeries.meta.hasMore}
                    total={allSeries.meta.total}
                    searchPath="/"
                    showSearch={false}
                  />
                </section>
              )}
            </>
          )}
        </>
      )}

    </main>
  );
}
