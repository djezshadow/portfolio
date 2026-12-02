"use client";

import { ViewerSwipeHandle } from "./viewer-swipe-handle";
import { useEffect, useRef } from "react";

let viewerCount = 0;
let restorePage: (() => void) | undefined;

function lockViewerBackground() {
  if (viewerCount++ === 0) {
    const { scrollX, scrollY } = window;
    const { style } = document.body;
    const previous = { position: style.position, top: style.top, left: style.left, width: style.width };
    Object.assign(style, { position: "fixed", top: `${-scrollY}px`, left: `${-scrollX}px`, width: "100%" });
    restorePage = () => {
      Object.assign(style, previous);
      window.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });
    };
  }

  return () => {
    if (--viewerCount === 0) {
      restorePage?.();
      restorePage = undefined;
    }
  };
}

export function PortfolioDialog({ title, children, onClose, closeLabel = "Cerrar", wide = false, quiet = false, className = "", swipeToClose = false, focusHeading = false, onConfirm }: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  closeLabel?: string;
  wide?: boolean;
  quiet?: boolean;
  className?: string;
  swipeToClose?: boolean;
  focusHeading?: boolean;
  onConfirm?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (focusHeading) heading.current?.setAttribute("autofocus", "");
    dialog.showModal();
    const unlock = swipeToClose ? lockViewerBackground() : undefined;
    if (focusHeading) heading.current?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      unlock?.();
    };
  }, [focusHeading, swipeToClose]);
  return (
    <dialog ref={ref} aria-label={title} onCancel={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className={`m-auto max-h-[90dvh] overflow-auto rounded-2xl bg-transparent p-0 text-[var(--ink)] backdrop:bg-black/65 ${swipeToClose ? "overscroll-contain" : ""} ${wide ? "w-[min(94vw,64rem)]" : "max-w-[min(90vw,24rem)]"} ${className}`}>
      <div className={`nav-surface rounded-2xl p-6 text-center ${quiet ? "bg-[var(--bg-elevated)]" : ""}`}>
        {swipeToClose && <ViewerSwipeHandle onClose={onClose} />}
        <h2 ref={heading} tabIndex={focusHeading ? -1 : undefined} className="mb-3 font-display text-xl">{title}</h2>
        {children}
        <button type="button" autoFocus={!focusHeading} onClick={onConfirm ?? onClose}
          className={`mt-4 min-h-10 rounded-full px-4 py-2 text-sm ${quiet ? "border border-[var(--glass-border)] text-[var(--ink)] hover:bg-[var(--glass-border)]" : "bg-[var(--accent)] text-[var(--bg)]"}`}>
          {closeLabel}
        </button>
      </div>
    </dialog>
  );
}
