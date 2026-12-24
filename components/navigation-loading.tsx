"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function NavigationBadge({ pending = false }: { pending?: boolean }) {
  const en = /^\/en(?:\/|$)/.test(usePathname() ?? "");
  return <div role="status" aria-live="polite"
    className={`${pending ? "djez-route-pending " : ""}pointer-events-none fixed inset-0 z-[360] grid place-items-center p-4`}>
    <div className="djez-loading-card flex min-w-40 flex-col items-center gap-3 rounded-2xl border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-7 py-5 text-[var(--ink)] shadow-2xl">
      <span aria-hidden="true" className="djez-loading-festive-symbol" />
      <div aria-hidden="true" className="djez-loading-frames flex h-5 items-center gap-1.5 text-accent">
        <span /><span /><span />
      </div>
      <p className="font-mono text-sm font-medium tracking-wide">
        {en ? "Loading…" : "Cargando…"}
      </p>
    </div>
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
