"use client";

import { useEffect, useRef, useState } from "react";
import { ProtectedCover } from "./protected-cover";
import { ReelTrigger } from "./reel-trigger";

declare global {
  interface Window {
    instgrm?: { Embeds: { process: () => void } };
  }
}

let processingScheduled = false;

function processEmbeds() {
  if (window.instgrm) {
    if (processingScheduled) return;
    processingScheduled = true;
    requestAnimationFrame(() => {
      processingScheduled = false;
      window.instgrm?.Embeds.process();
    });
    return;
  }
  if (document.getElementById("instagram-embed-script")) return;
  const script = document.createElement("script");
  script.id = "instagram-embed-script";
  script.src = "https://www.instagram.com/embed.js";
  script.async = true;
  script.addEventListener("load", processEmbeds, { once: true });
  script.addEventListener("error", () => script.remove(), { once: true });
  document.body.appendChild(script);
}

export function InstagramEmbedItem({ url, caption, coverToken, fallbackYoutubeId, en = false }: {
  url: string; caption?: string | null; coverToken?: string | null; fallbackYoutubeId?: string | null; en?: boolean;
}) {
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

  return (
    <div ref={ref} className="instagram-embed relative min-w-0 overflow-hidden rounded-2xl">
      <InstagramPreview key={url} url={url} caption={caption} coverToken={coverToken}
        fallbackYoutubeId={fallbackYoutubeId} near={near} en={en} />
    </div>
  );
}

function InstagramPreview({ url, caption, coverToken, fallbackYoutubeId, near, en }: {
  url: string; caption?: string | null; coverToken?: string | null; fallbackYoutubeId?: string | null; near: boolean; en: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [waiting, setWaiting] = useState(true);
  const label = en ? "Open on Instagram" : "Abrir en Instagram";

  useEffect(() => {
    const container = host.current;
    if (!container || !near) return;
    const placeholder = document.createElement("blockquote");
    placeholder.className = "instagram-media";
    placeholder.dataset.instgrmPermalink = url;
    placeholder.dataset.instgrmVersion = "14";
    placeholder.style.margin = "0";
    placeholder.style.width = "100%";
    container.appendChild(placeholder);

    const resize = new ResizeObserver(update);
    const mutations = new MutationObserver(update);
    let observed: HTMLIFrameElement | null = null;
    // Instagram can insert an iframe that stays collapsed if the post is unavailable.
    function update() {
      const iframe = container?.querySelector("iframe") ?? null;
      if (iframe !== observed) {
        resize.disconnect();
        observed = iframe;
        if (iframe) resize.observe(iframe);
      }
      setExpanded(!!iframe && iframe.getBoundingClientRect().height >= 96);
    }
    mutations.observe(container, { childList: true, subtree: true, attributes: true });
    processEmbeds();
    const timeout = window.setTimeout(() => setWaiting(false), 7000);
    return () => {
      window.clearTimeout(timeout);
      mutations.disconnect();
      resize.disconnect();
      container.replaceChildren();
    };
  }, [near, url, attempt]);

  return <>
    <div ref={host} inert={!expanded} aria-hidden={!expanded}
      className={expanded ? undefined : "pointer-events-none absolute inset-x-0 top-0 opacity-0"}
      aria-busy={near && !expanded && waiting} />
    {!expanded && (
      <a href={url} target="_blank" rel="noopener noreferrer"
        className="glass relative isolate grid min-h-40 place-items-center overflow-hidden rounded-xl p-5 text-center text-sm hover:underline">
        {coverToken && <ProtectedCover token={coverToken} className="absolute inset-0 -z-10 h-full w-full object-cover" />}
        <span className={coverToken ? "rounded-full bg-black/75 px-4 py-2 text-white" : undefined}>{label} ↗</span>
      </a>
    )}
    {caption && <p className="mt-2 text-sm text-[var(--ink-muted)]">{caption}</p>}
    {near && !expanded && !waiting && (
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {fallbackYoutubeId && <ReelTrigger video={{ provider: "youtube", videoId: fallbackYoutubeId }} en={en}
          label={en ? "Play YouTube version" : "Reproducir versión de YouTube"} />}
        <button type="button" className="min-h-11 px-3 text-sm underline underline-offset-4"
        onClick={() => {
          setWaiting(true);
          setAttempt((previous) => previous + 1);
        }}>
        {en ? "Retry preview" : "Reintentar vista previa"}
        </button>
      </div>
    )}
    {expanded && <a href={url} target="_blank" rel="noopener noreferrer"
      className="mt-2 inline-flex min-h-10 items-center rounded-lg border border-[var(--glass-border)] px-3 text-sm hover:underline">
      {label} ↗
    </a>}
  </>;
}
