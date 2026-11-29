"use client";

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    instgrm?: { Embeds: { process: () => void } };
  }
}

function processEmbeds() {
  if (window.instgrm) {
    window.instgrm.Embeds.process();
    return;
  }
  if (document.getElementById("instagram-embed-script")) return;
  const script = document.createElement("script");
  script.id = "instagram-embed-script";
  script.src = "https://www.instagram.com/embed.js";
  script.async = true;
  script.addEventListener("load", () => window.instgrm?.Embeds.process(), { once: true });
  script.addEventListener("error", () => script.remove(), { once: true });
  document.body.appendChild(script);
}

export function InstagramEmbedItem({ url, caption, en = false }: { url: string; caption?: string | null; en?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setNear(true);
      observer.disconnect();
    }, { rootMargin: "250px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (near) processEmbeds();
  }, [near, url]);

  return (
    <div ref={ref} className="instagram-embed min-w-0 overflow-hidden rounded-2xl">
      {near && <blockquote key={url} className="instagram-media" data-instgrm-permalink={url}
        data-instgrm-version="14" style={{ margin: 0, width: "100%" }} />}
      {caption && <p className="mt-2 text-sm text-[var(--ink-muted)]">{caption}</p>}
      <a href={url} target="_blank" rel="noopener noreferrer"
        className="mt-2 inline-flex min-h-10 items-center rounded-lg border border-[var(--glass-border)] px-3 text-sm hover:underline">
        {en ? "Open on Instagram" : "Abrir en Instagram"} ↗
      </a>
    </div>
  );
}
