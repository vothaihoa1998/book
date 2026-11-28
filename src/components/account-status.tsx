"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Check, UserRound } from "lucide-react";
import Link from "next/link";
import { IconLinkButton } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export function AccountStatus({ selected = false, onSelect }: {
  selected?: boolean;
  onSelect?: () => void;
}) {
  const pathname = usePathname();
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    let request: AbortController | undefined;
    function refresh() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      void fetch("/api/me", { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) return;
          const status = await response.json() as { signedIn: boolean; label: string | null };
          if (!controller.signal.aborted) setLabel(status.signedIn ? status.label : null);
        })
        .catch(() => {});
    }
    refresh();
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      request?.abort();
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [pathname]);

  if (!label) {
    return (
      <IconLinkButton
        href="/login"
        variant="ghost"
        className={cn(
          "relative z-10 rounded-full transition-colors duration-300 ease-in-out",
          selected
            ? "bg-transparent text-primary-foreground hover:bg-transparent hover:text-primary-foreground"
            : "text-muted-foreground hover:bg-secondary hover:text-foreground",
        )}
        onClick={onSelect}
        data-header-action="account"
        aria-label="Tài khoản"
      >
        <UserRound size={16} />
      </IconLinkButton>
    );
  }

  return (
    <Link
      href="/profile"
      onClick={onSelect}
      data-header-action="account"
      className={`group flex h-9 items-center gap-2 rounded-full px-3 text-sm font-medium transition duration-300 ease-in-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring ${
        selected
          ? "relative z-10 bg-transparent text-primary-foreground hover:bg-transparent hover:text-primary-foreground"
          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
      }`}
      aria-label={`Đã đăng nhập: ${label}`}
      title={label}
    >
      <span className="grid size-6 place-items-center rounded-full bg-background font-code text-[10px] text-foreground">
        {label.charAt(0).toUpperCase()}
      </span>
      <Check size={14} className="hidden sm:block" />
    </Link>
  );
}
