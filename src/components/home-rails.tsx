"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { MangaCardData } from "@/lib/types";
import { MangaRail } from "./manga-rail";

type Rail = { id: string; title: string; href?: string; showRating?: boolean; items: MangaCardData[] };

export function HomeRails() {
  const anchor = useRef<HTMLDivElement>(null);
  const [rails, setRails] = useState<Rail[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = anchor.current;
    if (!element) return;
    const controller = new AbortController();
    function load() {
      void fetch("/api/public/home?section=rails", { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error("Unable to load home collections");
          const { rails } = await response.json() as { rails: Rail[] };
          if (!controller.signal.aborted) setRails(rails);
        })
        .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      load();
    }, { rootMargin: "240px" });
    observer.observe(element);
    return () => { observer.disconnect(); controller.abort(); };
  }, []);

  return (
    <div ref={anchor} className="min-h-12">
      {rails?.map(({ id, ...rail }) => <MangaRail key={id} {...rail} />)}
      {failed && <Link href="/discover" className="mt-4 inline-block text-sm text-primary hover:underline">Khám phá thêm truyện</Link>}
    </div>
  );
}
