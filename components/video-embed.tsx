"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { getVideoThumbnail } from "@/lib/video-url";

type VideoEmbedProps = {
  provider: "youtube" | "vimeo";
  videoId: string;
  title?: string;
  vertical?: boolean | null;
  fitViewer?: boolean;
};

/**
 * En vez de incrustar el iframe pesado de entrada, mostramos la miniatura
 * real (YouTube la sirve gratis por URL, sin API key) con un botón de play
 * encima, y solo montamos el iframe al click (item #12: lazy loading).
 * Suma: link para abrir en la app nativa (mobile), y detección de video
 * vertical (Shorts) vía oEmbed si el formato no fue guardado.
 */
export function VideoEmbed({ provider, videoId, title = "Proyecto", vertical, fitViewer = false }: VideoEmbedProps) {
  const [playing, setPlaying] = useState(false);
  const [detectedVertical, setDetectedVertical] = useState(false);
  const isVertical = vertical ?? detectedVertical;

  useEffect(() => {
    if (provider !== "youtube" || vertical != null) return;
    let cancelled = false;
    fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.height && data?.width && data.height > data.width) {
          setDetectedVertical(true);
        }
      })
      .catch(() => {
        // si falla, seguimos asumiendo horizontal (comportamiento de siempre)
      });
    return () => {
      cancelled = true;
    };
  }, [provider, videoId, vertical]);

  const embedSrc =
    provider === "youtube"
      ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`
      : `https://player.vimeo.com/video/${videoId}?autoplay=1`;

  const watchUrl =
    provider === "youtube"
      ? `https://www.youtube.com/watch?v=${videoId}`
      : `https://vimeo.com/${videoId}`;

  const thumbnailUrl = getVideoThumbnail(provider, videoId);
  const external = <a href={watchUrl} target="_blank" rel="noopener noreferrer"
    className="absolute bottom-3 left-4 rounded-full bg-black/65 px-3 py-1 font-mono text-xs text-white">
    {provider === "youtube" ? "YouTube" : "Vimeo"} ↗
  </a>;

  const frameClass = clsx(
    "relative mx-auto shrink-0 overflow-hidden rounded-2xl bg-black",
    isVertical
      ? `aspect-[9/16] ${fitViewer ? "w-[min(100%,56.25cqh)]" : "w-[min(100%,45dvh)]"}`
      : `aspect-video ${fitViewer ? "w-[min(100%,177.77cqh)]" : "w-full"}`
  );

  if (playing) {
    return (
      <div className={frameClass}>
        <iframe
          src={embedSrc}
          title={title}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          className="h-full w-full"
        />
        {external}
      </div>
    );
  }

  return (
    <div className={frameClass}>
      <button
        onClick={() => setPlaying(true)}
        data-cursor="magnetic"
        className="absolute inset-0 flex items-center justify-center"
        aria-label={`Reproducir ${title}`}
        style={
          thumbnailUrl
            ? { backgroundImage: `url(${thumbnailUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
            : undefined
        }
      >
        <span className="absolute inset-0 bg-black/25 transition-colors hover:bg-black/10" />
        <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-[var(--accent)] text-xl text-[var(--bg)] shadow-lg">
          ▶
        </span>
      </button>

      {external}
    </div>
  );
}
