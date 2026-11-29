"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function NavigationBadge({ pending = false }: { pending?: boolean }) {
  return <div role="status" aria-live="polite"
    className={`${pending ? "djez-route-pending " : ""}pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-[360] flex items-center gap-2.5 rounded-xl border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-3 py-2 font-mono text-xs tracking-wide text-[var(--ink)] shadow-lg`}>
    <span aria-hidden="true" className="size-4 rounded-full border-2 border-[var(--glass-border)] border-t-[var(--accent)] motion-safe:animate-spin" />
    <span className="djez-loading-es">Cargando…</span>
    <span className="djez-loading-en">Loading…</span>
  </div>;
}

export function NavigationLoading() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [busy, setBusy] = useState(false);
  const target = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    target.current = null;
    clearTimeout(timer.current);
    setBusy(false);
  }, [pathname, search]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!anchor || anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || !/^\/(es|en)(?:\/|$)/.test(url.pathname)) return;
      const destination = url.pathname + url.search;
      if (destination === window.location.pathname + window.location.search) return;
      if (target.current === destination) {
        event.preventDefault();
        return;
      }
      target.current = destination;
      setBusy(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        target.current = null;
        setBusy(false);
      }, 15000);
    }
    function resetOnRestore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      target.current = null;
      clearTimeout(timer.current);
      setBusy(false);
    }
    document.addEventListener("click", onClick, true);
    window.addEventListener("pageshow", resetOnRestore);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("pageshow", resetOnRestore);
      clearTimeout(timer.current);
    };
  }, []);

  return busy ? <NavigationBadge pending /> : null;
}
