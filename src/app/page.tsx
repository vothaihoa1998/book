import Link from "next/link";
import { ArrowDownRight, ArrowRight, BookOpen, Sparkles } from "lucide-react";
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
    <main className="mx-auto max-w-7xl px-4 pb-24 pt-5 sm:px-6 sm:pt-8 md:pb-12">
      <section id="explore" aria-labelledby="home-title" className="grain relative isolate overflow-hidden rounded-[2rem] border border-border bg-card shadow-[var(--shadow-soft)]">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-32 size-[28rem] rounded-full bg-action/10 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 h-px w-2/3 bg-gradient-to-r from-action/70 via-action/20 to-transparent" />
        <div className="relative grid items-center gap-8 px-5 py-7 sm:px-8 sm:py-9 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)] lg:gap-10 lg:px-11 lg:py-11">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full border border-action/25 bg-action/10 px-3 py-1.5 meta-mono text-primary">
              <Sparkles size={13} aria-hidden="true" />
              INKRAIL <span className="text-muted-foreground">/</span> KHÁM PHÁ
            </p>
            <h1 id="home-title" className="editorial-title mt-5 max-w-3xl text-[2.75rem] sm:text-6xl lg:text-[4.25rem]">
              {isExploring ? (
                state.q ? <>Tìm <span className="text-primary">“{state.q}”</span></> : "Khám phá truyện"
              ) : (
                <>Thế giới truyện,<br className="hidden sm:block" /> <span className="text-primary">mở ra mỗi ngày.</span></>
              )}
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              {isExploring
                ? "Tinh chỉnh kết quả theo thể loại, trạng thái và gu đọc của bạn."
                : "Từ chương mới cập nhật đến bộ truyện tiếp theo bạn sẽ mê — tìm thấy tất cả ở đây."}
            </p>
            {!isExploring && (
              <>
                <InstantSearch
                  className="mt-6 max-w-2xl"
                  filters={state}
                  searchPath="/"
                  placeholder="Tìm tên truyện, tác giả..."
                  inputClassName="!h-12 !rounded-full !pl-11 !text-sm"
                />
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <Link href="/?source=mangadex&sort=popular" className="ink-cta inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold shadow-[var(--shadow-soft)]">
                    Khám phá series <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                  <Link href="#genres" className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-secondary/70 px-4 text-sm font-medium transition hover:bg-control-hover">
                    Chọn thể loại <ArrowDownRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </>
            )}
          </div>

          <div className="relative mx-auto h-[270px] w-full max-w-[390px] sm:h-[310px]">
            <div aria-hidden="true" className="absolute right-5 top-7 h-[82%] w-[78%] rotate-[-9deg] rounded-[1.75rem] border border-border bg-secondary shadow-[var(--shadow-soft)]" />
            <div aria-hidden="true" className="absolute right-3 top-4 h-[82%] w-[78%] rotate-[5deg] rounded-[1.75rem] border border-border bg-background" />
            <div className="absolute inset-x-5 bottom-3 top-2 overflow-hidden rounded-[1.75rem] bg-action p-5 text-action-foreground shadow-[var(--shadow-lift)] sm:inset-x-8 sm:p-6">
              <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 size-44 rounded-full border border-action-foreground/15" />
              <div aria-hidden="true" className="pointer-events-none absolute -right-2 -top-4 size-28 rounded-full border border-action-foreground/15" />
              <div className="relative flex h-full flex-col justify-between">
                <div className="flex items-center justify-between gap-3">
                  <span className="meta-mono text-action-foreground/70">THƯ VIỆN INKRAIL</span>
                  <span className="grid size-9 place-items-center rounded-full bg-action-foreground/10">
                    <BookOpen size={17} aria-hidden="true" />
                  </span>
                </div>
                <div>
                  <p className="font-display text-6xl leading-none tabular-nums sm:text-7xl">
                    {allSeries?.meta.total !== undefined ? allSeries.meta.total.toLocaleString("vi-VN") : "—"}
                  </p>
                  <p className="mt-2 max-w-[15rem] text-sm font-medium text-action-foreground/75">
                    {allSeries?.meta.total !== undefined ? "bộ truyện trong danh mục MangaDex" : "tìm bộ truyện tiếp theo của bạn"}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-action-foreground/15 pt-3">
                  <span className="text-xs font-medium text-action-foreground/70">Manga · Manhwa · Manhua</span>
                  <Link href="/?source=mangadex&sort=popular" aria-label="Mở danh sách All series" className="grid size-9 shrink-0 place-items-center rounded-full bg-action-foreground text-action transition-transform hover:scale-105">
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="genres" aria-labelledby="genres-title" className="mt-9 sm:mt-11">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">CHỌN GU ĐỌC</p>
            <h2 id="genres-title" className="mt-1 font-display text-2xl sm:text-3xl">Khám phá theo thể loại</h2>
          </div>
          <span className="meta-mono shrink-0 text-muted-foreground">{DISCOVER_GENRES.length} thể loại</span>
        </div>
        <nav aria-label="Thể loại truyện" className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
          {DISCOVER_GENRES.map(({ value, label }) => {
            const selected = state.genres.includes(value);
            const genres = selected ? state.genres.filter((genre) => genre !== value) : [...state.genres, value];
            return (
              <Link
                key={value}
                href={discoverSearchHref(state.q, { ...state, genres, page: 1 }, "/")}
                aria-current={selected ? "page" : undefined}
                className={`shrink-0 snap-start rounded-full border px-4 py-2.5 text-sm font-medium transition duration-200 ${
                  selected ? "border-action bg-action text-action-foreground shadow-[var(--shadow-soft)]" : "border-border bg-secondary/70 text-foreground hover:-translate-y-0.5 hover:border-action/40 hover:bg-secondary"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </section>

      {isExploring && results ? (
        <section aria-labelledby="results-title" className="mt-8 border-t border-border pt-7 sm:mt-10 sm:pt-9">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">{isAllSeries ? "THƯ VIỆN TRUYỆN" : "DANH SÁCH ĐƯỢC LỌC"}</p>
              <h2 id="results-title" className="mt-1 font-display text-3xl sm:text-4xl">{isAllSeries ? "All series" : state.q ? `Kết quả cho “${state.q}”` : "Kết quả khám phá"}</h2>
            </div>
            {isAllSeries && results.meta.total !== undefined && (
              <p className="rounded-full border border-border bg-secondary/70 px-4 py-2 text-sm text-muted-foreground">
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
                <section id="all-series" aria-labelledby="all-series-title" className="mt-12 rounded-[2rem] border border-border bg-card/45 px-4 py-6 sm:px-6 sm:py-8">
                  <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="eyebrow">MỞ RỘNG THẾ GIỚI ĐỌC</p>
                      <h2 id="all-series-title" className="mt-1 font-display text-3xl sm:text-4xl">All series</h2>
                    </div>
                    {allSeries.meta.total !== undefined && (
                      <p className="rounded-full border border-border bg-secondary/70 px-4 py-2 text-sm text-muted-foreground">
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
