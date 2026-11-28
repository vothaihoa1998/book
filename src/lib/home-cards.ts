import type { Manga, MangaCardData } from "./types";

export const homePageSize = 3;

export function toHomeCard({
  id, title, originalTitle, source, cover, coverProxyToken, releaseYear, lastChapter, rating, updatedAt, format,
}: Manga): MangaCardData {
  return { id, title, originalTitle, source, cover, coverProxyToken, releaseYear, lastChapter, rating, updatedAt, format, genres: [] };
}
