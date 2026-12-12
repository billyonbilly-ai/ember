"use client";

import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

const noopSubscribe = () => () => {};
const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Bottom sheet. Stays mounted (portalled to <body>) and animates via data-open,
 * so closing slides down too. When closed it is `inert` and hidden.
 */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  // Keep the latest onClose without re-running effects when the parent re-renders.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    panel?.focus({ preventScroll: true });

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key === "Tab" && panel) {
        const nodes = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (nodes.length === 0) {
          e.preventDefault();
          return;
        }
        const first = nodes[0]!;
        const last = nodes[nodes.length - 1]!;
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!isClient) return null;

  return createPortal(
    <div className="sheet-root fixed inset-0 z-50" data-open={open} inert={!open} aria-hidden={!open}>
      <div className="sheet-backdrop absolute inset-0" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="sheet-panel absolute inset-x-0 bottom-0 mx-auto flex max-w-[480px] flex-col rounded-t-[24px] bg-bg shadow-soft dark:bg-[color-mix(in_srgb,var(--bg)_55%,var(--surface))] outline-none"
        style={{ overscrollBehavior: "contain" }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="mx-auto flex h-11 w-28 shrink-0 items-center justify-center"
        >
          <span aria-hidden className="h-1.5 w-10 rounded-full bg-empty" />
        </button>
        <h2 id={titleId} className="px-6 pb-3 pt-1 text-[22px] text-text">
          {title}
        </h2>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
