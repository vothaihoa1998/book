"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export type SheetProps = {
  open: boolean;
  onClose: () => void;
  /** Title for accessibility (rendered as <h2> by caller). */
  ariaLabel?: string;
  ariaLabelledBy?: string;
  /** Called when drag-down dismisses the sheet. */
  children: React.ReactNode;
  header?: React.ReactNode;
  overlay?: React.ReactNode;
  /** Footer area (e.g. action buttons). Stays fixed at bottom of sheet. */
  footer?: React.ReactNode;
  /** Max height class. Default h-[60vh] — bỏ toggle snap, đơn giản hoá UI. */
  maxHeightClass?: string;
  /** Optional positioning and sizing styles for a specific sheet. */
  panelClassName?: string;
  /** Open from the right on wider screens and from the bottom on phones. */
  placement?: "bottom" | "responsive-right";
  /** Whether the decorative handle can dismiss the sheet by dragging. */
  draggable?: boolean;
};

/**
 * Bottom sheet primitive — portal, click-outside dismiss, Esc close,
 * body scroll lock, drag handle, swipe-down to dismiss.
 *
 * Phase G2: dùng cho chapter filter, discover filter, mobile search.
 * Phase R-feedback: bỏ snap toggle 60/90% — mặc định 60vh.
 */
export function Sheet({
  open,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  children,
  header,
  overlay,
  footer,
  maxHeightClass = "max-h-[60vh]",
  panelClassName,
  placement = "bottom",
  draggable = true,
}: SheetProps) {
  const opensOnRight = placement === "responsive-right";
  const dragYRef = useRef(0);
  const dragStartY = useRef(0);
  const dragActive = useRef(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const sheet = sheetRef.current;
    if (!sheet) return;
    const originalFocus = document.activeElement;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sheet.focus({ preventScroll: true });

    function onKey(e: KeyboardEvent) {
      if (document.querySelector("[data-reader-reset-dialog]")) return;
      if (e.key === "Escape") {
        closeRef.current();
      }
      if (e.key !== "Tab") return;
      const focusable = Array.from(sheet!.querySelectorAll<HTMLElement>(
        "a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex='0']",
      )).filter((element) => element.tabIndex >= 0 && element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable.at(-1);
      const active = document.activeElement;
      if (!first || !last) {
        e.preventDefault();
      } else if (e.shiftKey && (active === first || active === sheet)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || active === sheet)) {
        e.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      if (originalFocus instanceof HTMLElement && originalFocus.isConnected) originalFocus.focus({ preventScroll: true });
    };
  }, [open]);

  // Drag-down to dismiss
  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragActive.current = true;
    dragStartY.current = e.clientY;
    (e.target as Element).setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!dragActive.current) return;
    const dy = e.clientY - dragStartY.current;
    if (dy > 0) dragYRef.current = dy;
    else dragYRef.current = 0;
    if (sheetRef.current) sheetRef.current.style.transform = `translateY(${dragYRef.current}px)`;
  }
  function onPointerUp(e: React.PointerEvent) {
    if (!dragActive.current) return;
    dragActive.current = false;
    const dy = e.clientY - dragStartY.current;
    if (sheetRef.current) sheetRef.current.style.transform = "";
    if (dy > 120) onClose();
    (e.target as Element).releasePointerCapture?.(e.pointerId);
  }

  if (!open) return null;
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[60]">
      {/* Click-outside scrim */}
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
        className={cn(
          "absolute inset-0 cursor-default rounded-none! transition-opacity",
          opensOnRight ? "bg-black/15" : "bg-black/40 backdrop-blur-sm",
        )}
      />
      {/* Sheet */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        tabIndex={-1}
        className={cn(
          "absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-3xl border-t border-border bg-popover text-foreground shadow-[0_-12px_40px_rgba(0,0,0,0.18)] outline-none transition-transform duration-200 ease-out",
          maxHeightClass,
          opensOnRight && "md:inset-x-auto md:inset-y-0 md:right-0 md:h-dvh md:max-h-dvh md:w-[420px] md:rounded-none md:border-l md:border-t-0",
          panelClassName,
        )}
      >
        {/* Drag handle (only area you can drag from) */}
        <div
          className={cn(
            "flex shrink-0 items-center justify-center py-2.5",
            draggable && "cursor-grab touch-none active:cursor-grabbing",
            opensOnRight && "md:invisible",
          )}
          aria-hidden="true"
          onPointerDown={draggable ? onPointerDown : undefined}
          onPointerMove={draggable ? onPointerMove : undefined}
          onPointerUp={draggable ? onPointerUp : undefined}
          onPointerCancel={draggable ? onPointerUp : undefined}
        >
          <span className="block h-1 w-9 rounded-full bg-muted-foreground/40" />
        </div>
        <button type="button" aria-label="Đóng" onClick={onClose} className="absolute right-3 top-2 z-20 grid size-11 place-items-center rounded-xl text-muted-foreground transition hover:bg-control-hover hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus-ring">
          <X size={16} />
        </button>

        {header}

        {/* Scrollable content */}
        <div data-sheet-content className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-4 pb-4 pt-1">{children}</div>

        {/* Footer (action buttons) */}
        {footer && (
          <div className="shrink-0 border-t border-border bg-popover px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-2.5">
            {footer}
          </div>
        )}
        {overlay}
      </div>
    </div>,
    document.body,
  );
}
