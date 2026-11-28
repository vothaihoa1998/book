"use client";

import { BookOpen } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { latestHistoryByManga } from "@/lib/library";
import { readRecentReading, type SavedReading } from "@/lib/reading-progress";

export function ContinueReadingPill({ history, userId }: { history: (SavedReading & { coverUrl: string })[]; userId: string | null }) {
  const [local, setLocal] = useState<SavedReading[]>([]);

  useEffect(() => {
    const load = () => setLocal(readRecentReading(userId));
    const frame = requestAnimationFrame(load);
    window.addEventListener("pageshow", load);
    window.addEventListener("storage", load);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pageshow", load);
      window.removeEventListener("storage", load);
    };
  }, [userId]);

  const items = latestHistoryByManga([...history, ...local]).slice(0, 3);
  const [covers, setCovers] = useState<Record<string, string>>({});
  const knownCovers = new Map(history.map((item) => [item.manga_id, item.coverUrl]));
  const query = new URLSearchParams(items
    .filter((item) => !knownCovers.has(item.manga_id) && !Object.hasOwn(covers, item.manga_id))
    .map((item) => ["id", item.manga_id])).toString();

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    void fetch(`/api/public/cover?${query}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const result: Record<string, string> = await response.json();
        if (!controller.signal.aborted) setCovers((previous) => ({ ...previous, ...result }));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [query]);

  if (!items.length) return null;

  return (
    <section aria-labelledby="continue-heading" className="mt-9 sm:mt-11">
      <div className="mb-4">
        <p className="eyebrow">QUAY LẠI MẠCH TRUYỆN</p>
        <h2 id="continue-heading" className="mt-1 font-display text-2xl sm:text-3xl">Tiếp tục đọc</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const cover = knownCovers.get(item.manga_id) ?? covers[item.manga_id];
          const progress = Math.min(100, Math.max(0, Number.isFinite(item.scroll_percent) ? item.scroll_percent : 0));
          const completed = progress === 100;
          return (
            <Link
              key={item.manga_id}
              href={`/read/${encodeURIComponent(item.chapter_id)}?resume=1`}
              className="group grid min-w-0 grid-cols-[62px_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-border bg-card/80 p-3 transition duration-200 hover:-translate-y-0.5 hover:border-action/40 hover:bg-card hover:shadow-[var(--shadow-soft)] sm:grid-cols-[68px_minmax(0,1fr)]"
            >
              <span aria-hidden="true" className="relative grid aspect-[2/3] place-items-center overflow-hidden rounded-xl bg-surface-strong text-primary">
                {cover ? <Image src={cover} alt="" fill sizes="(min-width: 640px) 64px, 58px" unoptimized className="object-cover" /> : <BookOpen size={18} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm font-semibold leading-snug">{item.title}</span>
                <span className="mt-1.5 block text-xs text-muted-foreground">
                  Trang {item.page_index + 1} · {Math.round(progress)}%
                  {completed && <span className="font-medium text-primary"> · Đã đọc xong</span>}
                </span>
                <span
                  role="progressbar"
                  aria-label={`Tiến độ đọc ${item.title}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress)}
                  aria-valuetext={completed ? "Đã đọc xong" : `${Math.round(progress)}%`}
                  className="mt-2 block h-2 overflow-hidden rounded-full bg-foreground/20"
                >
                  <span className={`block h-full rounded-full transition-[width] duration-300 ${completed ? "bg-primary" : "bg-white"}`} style={{ width: `${progress}%` }} />
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
