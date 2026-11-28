import { Compass } from "lucide-react";
import Link from "next/link";
import { ContinueReadingPill } from "@/components/continue-reading-pill";
import { HomeCatalog } from "@/components/home-catalog";
import { HomeRails } from "@/components/home-rails";
import { homePageSize, toHomeCard } from "@/lib/home-cards";
import { filterHomeFeed, getContentPreferences } from "@/lib/content-preferences";
import { latestHistoryByManga } from "@/lib/library";
import { getHome, getManga } from "@/lib/sources";
import { imageProxyUrl } from "@/lib/types";
import { createServerSupabaseClient, getVerifiedUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [home, prefs, user, supabase] = await Promise.all([
    getHome(), getContentPreferences(), getVerifiedUser(), createServerSupabaseClient(),
  ]);
  const history = user && supabase
    ? await supabase.from("reading_history").select("manga_id, chapter_id, page_index, scroll_percent, updated_at")
      .order("updated_at", { ascending: false }).limit(24)
    : null;
  const latest = latestHistoryByManga(history?.data ?? []).slice(0, 3);
  const reading = (await Promise.all(latest.map(async (item) => {
    const manga = await getManga(item.manga_id);
    return manga ? { ...item, title: manga.title, coverUrl: imageProxyUrl(manga.cover, manga.source, manga.coverProxyToken) } : null;
  }))).filter((item) => item !== null);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-7 sm:px-6 md:pb-12 md:pt-10">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">Tìm truyện để đọc</h1>
        <Link href="/discover" className="inline-flex items-center gap-2 rounded-full bg-primary px-3.5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-85">
          <Compass size={16} /> Khám phá
        </Link>
      </header>

      <ContinueReadingPill key={user?.id ?? "guest"} userId={user?.id ?? null} history={reading} />
      <nav aria-label="Khám phá theo thể loại" className="mt-6 flex flex-wrap gap-2">
        {[
          ["action", "Hành động"],
          ["fantasy", "Fantasy"],
          ["romance", "Tình cảm"],
          ["comedy", "Hài hước"],
          ["isekai", "Isekai"],
          ["horror", "Kinh dị"],
        ].map(([genre, label]) => (
          <Link key={genre} href={`/discover?genres=${genre}`} className="rounded-full border border-border bg-card px-3.5 py-2 text-sm font-medium transition hover:border-primary/50 hover:text-primary">
            {label}
          </Link>
        ))}
      </nav>
      <HomeCatalog initial={filterHomeFeed(home.recent, prefs).slice(0, homePageSize).map(toHomeCard)} />
      <HomeRails />
    </main>
  );
}
