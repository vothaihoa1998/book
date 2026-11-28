import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { type Manga } from "@/lib/types";
import { MangaCard } from "./manga-card";

export function MangaRail({ label, title, items, href }: { label?: string; title: string; items: Manga[]; href?: string }) {
  if (!items.length) return null;

  return (
    <section aria-label={title} className="border-t border-border py-8 md:py-10">
      <div className="mb-5 flex items-end justify-between gap-4 md:mb-6">
        <div className="min-w-0">
          {label && <p className="eyebrow text-primary">{label}</p>}
          <h2 className="mt-1 break-words text-2xl font-display font-medium leading-tight text-foreground md:text-3xl">
            {title}
          </h2>
        </div>
        {href && (
          <Link href={href} className="hidden h-10 shrink-0 items-center gap-2 rounded-full border border-border bg-secondary/70 px-4 text-sm font-medium text-foreground transition hover:border-action/40 hover:bg-secondary sm:inline-flex">
            Xem tất cả <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
      </div>
      <div className="scrollbar-none -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 sm:gap-4 md:mx-0 md:px-0">
        {items.map((manga, index) => (
          <div key={`${manga.source}-${manga.sourceId}-${index}`} className="w-[128px] shrink-0 snap-start sm:w-[158px] md:w-[176px]">
            <MangaCard manga={manga} compact />
          </div>
        ))}
      </div>
      {href && (
        <Link href={href} className="mt-3 inline-flex h-10 items-center gap-2 rounded-full border border-border bg-secondary/70 px-4 text-sm font-medium text-foreground transition hover:bg-secondary sm:hidden">
          Xem tất cả <ArrowRight size={14} aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}
