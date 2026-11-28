import type { Manga, MangaCardData } from "./types";

export function toHomeCard({
  id, title, originalTitle, source, cover, coverProxyToken, releaseYear, lastChapter, rating, updatedAt, format,
}: Manga): MangaCardData {
  return { id, title, originalTitle, source, cover, coverProxyToken, releaseYear, lastChapter, rating, updatedAt, format, genres: [] };
}
