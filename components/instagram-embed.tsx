"use client";

import { useEffect, useRef, useState } from "react";
import { ProtectedCover } from "./protected-cover";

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

type EmbedProps = {
  url: string;
  caption?: string | null;
  coverToken?: string | null;
  fallbackYoutubeId?: string | null;
  fallbackYoutubeVertical?: boolean;
  preferYoutube?: boolean;
  en?: boolean;
};

export function InstagramEmbedItem(props: EmbedProps) {
  const { url, fallbackYoutubeId, preferYoutube } = props;
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || (preferYoutube && fallbackYoutubeId)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setNear(true);
      observer.disconnect();
    }, { rootMargin: "250px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [preferYoutube, fallbackYoutubeId]);

  return (
    <div ref={ref} className="instagram-embed relative min-w-0 overflow-hidden rounded-2xl">
      <InstagramPreview key={url} {...props} near={near} />
    </div>
  );
}

function InstagramPreview({
  url, caption, coverToken, fallbackYoutubeId, fallbackYoutubeVertical, preferYoutube, near, en,
}: EmbedProps & { near: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [waiting, setWaiting] = useState(true);
  const label = en ? "Open on Instagram" : "Abrir en Instagram";
  const playYoutubeFirst = !!fallbackYoutubeId && !!preferYoutube;
  const showYoutube = !!fallbackYoutubeId && (playYoutubeFirst || (near && !expanded && !waiting));

  useEffect(() => {
    const container = host.current;
    if (!container || !near || playYoutubeFirst) return;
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
    function hasPreview() {
      return (container?.querySelector("iframe")?.getBoundingClientRect().height ?? 0) >= 96;
    }
    // Instagram can insert an iframe that stays collapsed if the post is unavailable.
    function update() {
      const iframe = container?.querySelector("iframe") ?? null;
      if (iframe !== observed) {
        resize.disconnect();
        observed = iframe;
        if (iframe) resize.observe(iframe);
      }
      setExpanded(hasPreview());
    }
    mutations.observe(container, { childList: true, subtree: true, attributes: true });
    processEmbeds();
    const timeout = window.setTimeout(() => {
      if (fallbackYoutubeId && !hasPreview()) {
        // Keep a late Instagram response from interrupting the YouTube player.
        mutations.disconnect();
        resize.disconnect();
        container.replaceChildren();
        setExpanded(false);
      }
      setWaiting(false);
    }, 7000);
    return () => {
      window.clearTimeout(timeout);
      mutations.disconnect();
      resize.disconnect();
      container.replaceChildren();
    };
  }, [near, url, attempt, fallbackYoutubeId, playYoutubeFirst]);

  return <>
    {!playYoutubeFirst && <div ref={host} inert={!expanded} aria-hidden={!expanded}
      className={expanded ? undefined : "pointer-events-none absolute inset-x-0 top-0 opacity-0"}
      aria-busy={near && !expanded && waiting} />}
    {showYoutube && (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(fallbackYoutubeId)}?playsinline=1&rel=0`}
        title={en ? "YouTube video" : "Video de YouTube"}
        loading="lazy"
        allow="encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
        className={`block w-full rounded-xl bg-black ${fallbackYoutubeVertical ? "aspect-[9/16]" : "aspect-video"}`}
      />
    )}
    {!expanded && !showYoutube && (
      <a href={url} target="_blank" rel="noopener noreferrer"
        className="glass relative isolate grid min-h-40 place-items-center overflow-hidden rounded-xl p-5 text-center text-sm hover:underline">
        {coverToken && <ProtectedCover token={coverToken} className="absolute inset-0 -z-10 h-full w-full object-cover" />}
        <span className={coverToken ? "rounded-full bg-black/75 px-4 py-2 text-white" : undefined}>{label} ↗</span>
      </a>
    )}
    {caption && <p className="mt-2 text-sm text-[var(--ink-muted)]">{caption}</p>}
    {near && !expanded && !waiting && !showYoutube && (
      <button type="button" className="mt-2 min-h-11 px-3 text-sm underline underline-offset-4"
        onClick={() => {
          setWaiting(true);
          setAttempt((previous) => previous + 1);
        }}>
        {en ? "Retry preview" : "Reintentar vista previa"}
      </button>
    )}
    {(expanded || showYoutube) && <a href={url} target="_blank" rel="noopener noreferrer"
      className="mt-2 inline-flex min-h-10 items-center rounded-lg border border-[var(--glass-border)] px-3 text-sm hover:underline">
      {label} ↗
    </a>}
  </>;
}
