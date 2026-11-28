"use client";

import { ArrowDownRight, ArrowLeft, ArrowRight, BookOpen, Grid2X2, List } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MangaCard } from "@/components/manga-card";
import { MangaCover } from "@/components/manga-cover";
import { SelectField } from "@/components/ui/select-field";
import { relativeTime } from "@/lib/format-time";
import { mangaFormatLabels, type MangaCardData, type MangaFormat } from "@/lib/types";
import { cn } from "@/lib/utils";

export function HomeCatalog({ initial }: { initial: MangaCardData[] }) {
  const [format, setFormat] = useState<MangaFormat | "all">("all");
  const [grid, setGrid] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  useEffect(() => {
    const viewport = matchMedia("(max-width: 639px)");
    const resize = () => setPageSize(viewport.matches ? 3 : 6);
    const frame = requestAnimationFrame(resize);
    viewport.addEventListener("change", resize);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("change", resize);
    };
  }, []);
  const [archive, setArchive] = useState<MangaCardData[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const recent = archive ?? initial;
  const formats = Object.keys(mangaFormatLabels) as MangaFormat[];
  const matches = format === "all" ? recent : recent.filter((item) => item.format === format);
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const activePage = Math.min(page, pages);
  const shown = matches.slice((activePage - 1) * pageSize, activePage * pageSize);

  async function loadArchive() {
    if (archive || loading) return;
    setLoading(true);
    setLoadFailed(false);
    try {
      const response = await fetch("/api/public/home?section=recent");
      if (!response.ok) throw new Error("Unable to load more titles");
      const items = await response.json() as MangaCardData[];
      setArchive(items);
      return items;
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }

  async function nextPage() {
    if (activePage < pages) {
      setPage(activePage + 1);
      return;
    }
    const items = await loadArchive();
    if (items && items.filter((item) => format === "all" || item.format === format).length > activePage * pageSize) {
      setPage(activePage + 1);
    }
  }

  return (
    <div className="mt-8 space-y-10 md:mt-10 md:space-y-12">
      <section aria-labelledby="updates-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="updates-heading" className="font-display text-[2rem] leading-none sm:text-[2.5rem]">Mới cập nhật</h2>
          </div>
          <div className="flex items-center gap-2">
            {initial.length > 0 && (
              <SelectField
                aria-label="Lọc loại truyện mới cập nhật"
                value={format}
                className="w-fit"
                triggerClassName="h-9 min-w-32 w-fit rounded-lg bg-card px-2.5"
                options={[
                  { value: "all", label: "Mọi loại", disabled: loading },
                  ...formats.map((value) => ({ value, label: mangaFormatLabels[value], disabled: loading })),
                ]}
                onValueChange={(value) => {
                  if (value !== null && (value === "all" || Object.hasOwn(mangaFormatLabels, value))) {
                    setFormat(value as MangaFormat | "all");
                    setPage(1);
                    if (value !== "all") void loadArchive();
                  }
                }}
              />
            )}
            <div className="flex rounded-lg border border-border bg-card p-0.5" aria-label="Kiểu hiển thị">
              <button type="button" aria-label="Dạng danh sách" aria-pressed={!grid} onClick={() => setGrid(false)} className={cn("rounded-md p-2", !grid && "bg-secondary text-primary")}><List size={16} /></button>
              <button type="button" aria-label="Dạng lưới" aria-pressed={grid} onClick={() => setGrid(true)} className={cn("rounded-md p-2", grid && "bg-secondary text-primary")}><Grid2X2 size={16} /></button>
            </div>
          </div>
        </div>

        {shown.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
            {loading ? "Đang tải truyện mới…" : "Chưa có truyện mới để hiển thị."}
          </p>
        ) : grid ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {shown.map((item, index) => <MangaCard key={item.id} manga={item} compact eager={index < 3} />)}
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((item, index) => <UpdateCard key={item.id} manga={item} eager={index < 3} />)}
          </div>
        )}

        {(pages > 1 || (archive === null && initial.length > 0)) && (
          <nav aria-label="Phân trang truyện mới" className="mt-3 flex items-center justify-end gap-3 text-sm">
            <button type="button" aria-label="Trang cập nhật trước" disabled={activePage <= 1} onClick={() => setPage(activePage - 1)} className="rounded-lg border border-border p-2 disabled:opacity-35"><ArrowLeft size={14} /></button>
            <span className="meta-mono" aria-live="polite">{archive ? `${activePage} / ${pages}` : activePage}</span>
            <button type="button" aria-label="Trang cập nhật sau" disabled={loading || (archive !== null && activePage >= pages)} onClick={nextPage} className="rounded-lg border border-border p-2 disabled:opacity-35"><ArrowRight size={14} /></button>
          </nav>
        )}
        {loadFailed && <p role="status" className="mt-2 text-right text-sm text-muted-foreground">Chưa tải được trang tiếp theo. Hãy thử lại.</p>}
      </section>
    </div>
  );
}

function UpdateCard({ manga, eager }: { manga: MangaCardData; eager: boolean }) {
  return (
    <Link href={`/manga/${encodeURIComponent(manga.id)}`} className="group grid min-w-0 grid-cols-[58px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card p-2.5 transition hover:border-primary/40 sm:grid-cols-[64px_minmax(0,1fr)_auto]">
      <MangaCover decorative manga={manga} eager={eager} className="rounded-md" />
      <div className="min-w-0 space-y-1.5">
        <p className="meta-mono text-[10px]">{manga.format ? mangaFormatLabels[manga.format] : manga.source === "sample" ? "Mẫu" : manga.source === "mangadex" ? "MangaDex" : "OTruyen"}</p>
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug">{manga.title}</h3>
        {manga.originalTitle && <p className="line-clamp-1 text-xs text-muted-foreground">{manga.originalTitle}</p>}
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {manga.lastChapter && <span className="inline-flex items-center gap-1 text-primary"><BookOpen size={12} /> Ch. {manga.lastChapter}</span>}
          <span>{relativeTime(manga.updatedAt)}</span>
        </p>
      </div>
      <ArrowDownRight size={15} className="text-muted-foreground group-hover:text-primary" aria-hidden="true" />
    </Link>
  );
}
