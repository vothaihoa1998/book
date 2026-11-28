import Image from "next/image";
import { BookOpen, Star } from "lucide-react";
import { imageProxyUrl, type Manga } from "@/lib/types";
import { cn } from "@/lib/utils";

export function MangaCover({
  manga,
  priority = false,
  eager = false,
  decorative = false,
  className,
  topBadgeContent,
  showRating = false,
}: {
  manga: Manga;
  priority?: boolean;
  eager?: boolean;
  decorative?: boolean;
  className?: string;
  topBadgeContent?: { left: string; right: string };
  showRating?: boolean;
}) {
  const rating = typeof manga.rating === "number" && Number.isFinite(manga.rating) && manga.rating > 0
    ? manga.rating
    : null;

  return (
    <div className={cn("grain relative aspect-[2/3] overflow-hidden rounded-[2px] bg-surface-strong", className)}>
      {manga.cover ? (
        <Image
          src={imageProxyUrl(manga.cover, manga.source, manga.coverProxyToken)}
          alt={decorative ? "" : `Bìa truyện ${manga.title}`}
          fill
          unoptimized
          preload={priority}
          loading={priority ? undefined : eager ? "eager" : "lazy"}
          sizes={priority ? "(min-width: 1024px) 420px, 72vw" : "(min-width: 1024px) 220px, 45vw"}
          className="object-cover transition duration-300 group-hover:scale-[1.025]"
        />
      ) : (
        <div aria-hidden={decorative || undefined} className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-muted-foreground">
          <BookOpen size={36} strokeWidth={1.4} />
          <span className="font-display text-2xl font-medium text-foreground">{manga.title}</span>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 border border-foreground/10" />
      {showRating && rating !== null && (
        <div className="pointer-events-none absolute right-2 top-2 flex items-center gap-1 rounded-[var(--radius-control)] bg-background/88 px-2 py-1 text-primary backdrop-blur">
          <Star size={11} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
          <span className="meta-mono text-[11px] font-semibold text-foreground">{rating.toFixed(1)}</span>
        </div>
      )}
      {topBadgeContent && (
        <div className="pointer-events-none absolute inset-x-2 bottom-2 flex items-center justify-between gap-2">
          {topBadgeContent.left && <span className="meta-mono min-w-0 rounded-[var(--radius-control)] bg-background/88 px-2.5 py-1 text-foreground backdrop-blur">
            {topBadgeContent.left}
          </span>}
          {topBadgeContent.right && <span className="meta-mono ml-auto min-w-0 rounded-[var(--radius-control)] bg-background/88 px-2.5 py-1 text-foreground backdrop-blur text-right">
            {topBadgeContent.right}
          </span>}
        </div>
      )}
    </div>
  );
}
