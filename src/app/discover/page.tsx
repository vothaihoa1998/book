import type { Metadata } from "next";
import { DiscoverResults } from "@/components/discover-results";
import { parseDiscoverState } from "@/lib/discover-state";
import { discoverSearchHref } from "@/lib/search-links";
import { searchMangaWithMeta } from "@/lib/sources";
import { absoluteUrl } from "@/lib/utils";
import { headers } from "next/headers";
import { hashIdentifier, trustedHeadersIp } from "@/lib/upstream";
import { getVerifiedUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Props = PageProps<"/discover">;

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const state = parseDiscoverState(await searchParams);
  return {
    title: state.q ? `Tìm ${state.q}` : "Khám phá truyện",
    description: "Tìm truyện theo ngôn ngữ, thể loại, tình trạng và năm phát hành.",
    alternates: { canonical: absoluteUrl(discoverSearchHref(state.q, state, "/discover")) },
  };
}

export default async function DiscoverPage({ searchParams }: Props) {
  const state = parseDiscoverState(await searchParams);
  const [headerList, user] = await Promise.all([headers(), getVerifiedUser()]);
  const identity = hashIdentifier(user?.id ?? trustedHeadersIp(headerList) ?? "anonymous");
  const { results, meta } = await searchMangaWithMeta({ ...state, requestIdentity: identity });
  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6 md:pb-16 md:pt-10">
      <h1 className="break-words font-display text-5xl leading-tight">{state.q ? `Tìm “${state.q}”` : "Khám phá truyện"}</h1>
      <DiscoverResults
        key={discoverSearchHref(state.q, state, "/discover")}
        state={state}
        results={results}
        hasMore={meta.hasMore}
        total={meta.total}
        searchPath="/discover"
      />
    </main>
  );
}
