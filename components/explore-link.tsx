"use client";

import type { ReactNode } from "react";

export function ExploreLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  return (
    <a href={href} className={className} onClick={(event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const section = document.getElementById(href.slice(1));
      if (!section || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      event.preventDefault();
      if (location.hash !== href) history.pushState(null, "", href);
      section.focus({ preventScroll: true });
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }}>
      {children}
    </a>
  );
}
