import { normalizeGenres, normalizeSearchParams } from "@/lib/sources/search-utils";
import type { MangaSearchFilters, MangaSearchParams } from "@/lib/types";

export type DiscoverState = MangaSearchFilters & { view: "grid" | "list" };
export type SearchParamValues = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function parseDiscoverState(raw: SearchParamValues): DiscoverState {
  return {
    ...normalizeSearchParams({
      q: first(raw.q),
      source: first(raw.source) as MangaSearchParams["source"],
      status: first(raw.status) as MangaSearchParams["status"],
      sort: first(raw.sort) as MangaSearchParams["sort"],
      year: first(raw.year),
      releaseYear: first(raw.releaseYear),
      language: first(raw.language),
      format: first(raw.format),
      page: Number(first(raw.page)),
      genres: normalizeGenres(raw.genres),
    }),
    view: first(raw.view) === "list" ? "list" : "grid",
  };
}
