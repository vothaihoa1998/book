import { filterHomeFeed, getContentPreferences } from "@/lib/content-preferences";
import { toHomeCard } from "@/lib/home-cards";
import { getHome, getHomeCollections, getTopRatedManga } from "@/lib/sources";

export async function GET(request: Request) {
  const section = new URL(request.url).searchParams.get("section");
  if (section !== "recent" && section !== "rails") return new Response(null, { status: 400 });

  const prefs = await getContentPreferences();
  const headers = { "Cache-Control": "private, no-store" };
  if (section === "recent") {
    const home = await getHome();
    return Response.json(filterHomeFeed(home.recent, prefs).map(toHomeCard), { headers });
  }

  const rated = await getTopRatedManga().catch(() => []);
  const [home, collections] = await Promise.all([getHome(), getHomeCollections()]);

  return Response.json({ rails: [
    { id: "rated", title: "Truyện hay nhất", showRating: true, items: filterHomeFeed(rated, prefs).slice(0, 12).map(toHomeCard) },
    { id: "following", title: "Đang được theo dõi", href: "/discover?source=mangadex&sort=popular", items: filterHomeFeed(home.trending, prefs).slice(0, 12).map(toHomeCard) },
    ...collections.map(({ id, title, href, items }) => ({
      id, title, href, items: filterHomeFeed(items, prefs).map(toHomeCard),
    })),
  ] }, { headers });
}
