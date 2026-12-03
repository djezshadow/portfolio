"use client";

import { useEffect, useState } from "react";

export function FloatingPageActions({ en, whatsapp }: { en: boolean; whatsapp?: string }) {
  const [showTop, setShowTop] = useState(false);
  const [footerOverlap, setFooterOverlap] = useState(0);

  useEffect(() => {
    const footer = document.querySelector("[data-portfolio-footer]");
    const update = () => {
      setShowTop(window.scrollY > 12);
      const top = footer?.getBoundingClientRect().top ?? window.innerHeight;
      setFooterOverlap(Math.max(0, Math.ceil(window.innerHeight - top)));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(update) : undefined;
    observer?.observe(document.body);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, []);

  if (!showTop && !whatsapp) return null;
  const button = "nav-surface grid size-12 place-items-center rounded-full text-[var(--ink)] shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  const topLabel = en ? "Back to top" : "Volver arriba";
  const whatsappLabel = en ? "Contact via WhatsApp" : "Escribir por WhatsApp";

  return <div data-floating-page-actions className="pointer-events-none fixed inset-x-0 z-[80]"
    style={{ bottom: `calc(${footerOverlap}px + max(1rem, env(safe-area-inset-bottom, 0px)))` }}>
    {showTop && <button type="button" aria-label={topLabel} title={topLabel}
      className={`glass glass-distort pointer-events-auto absolute right-[max(1rem,env(safe-area-inset-right))] z-10 grid size-14 place-items-center rounded-full border-[var(--accent-strong)] bg-[color-mix(in_srgb,var(--bg-elevated)_72%,transparent)] text-[var(--ink)] shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:right-auto sm:left-1/2 sm:-translate-x-1/2 ${whatsapp ? "bottom-14 sm:bottom-0" : "bottom-0"}`}
      onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })}>
      <svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19V5m-6 6 6-6 6 6" />
      </svg>
    </button>}
    {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={whatsappLabel} title={whatsappLabel}
      className={`${button} pointer-events-auto absolute right-[max(1rem,env(safe-area-inset-right))] bottom-0`}>
      <svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 18.8 3.8 21l3.8-1a8.8 8.8 0 1 0-2.6-1.2Z" />
        <path d="M9 8.3 10 10l-1 1c.7 1.6 1.7 2.6 3.3 3.3l1-1 1.7 1c.3.2.4.6.2.9-.4.8-1.1 1.3-2 1.1a8.5 8.5 0 0 1-6-6c-.2-.9.3-1.6 1.1-2 .3-.2.6-.2.7 0Z" />
      </svg>
    </a>}
  </div>;
}
