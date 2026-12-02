"use client";

import { useState } from "react";
import { PortfolioDialog } from "./portfolio-dialog";
import type { ParsedVideo } from "@/lib/video-url";

export function ReelTrigger({ video, en, label: customLabel, cover = false }: { video: ParsedVideo; en: boolean; label?: string; cover?: boolean }) {
  const [open, setOpen] = useState(false);
  const label = customLabel ?? (en ? "Play showreel" : "Ver reel");
  const youtube = video.provider === "youtube";
  const id = encodeURIComponent(video.videoId);
  const src = youtube
    ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`
    : `https://player.vimeo.com/video/${id}?autoplay=1`;
  const watchUrl = youtube ? `https://www.youtube.com/watch?v=${id}` : `https://vimeo.com/${id}`;
  return <>
    <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
      className={cover
        ? "absolute inset-0 z-10 cursor-pointer rounded-[inherit] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
        : "relative z-20 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 font-medium text-black focus-visible:outline-2 focus-visible:outline-offset-4"}>
      {cover ? <span className="sr-only">{label}</span> : <><span aria-hidden="true">▶</span>{label}</>}
    </button>
    {open && <PortfolioDialog swipeToClose title={label} closeLabel={en ? "Close" : "Cerrar"} onClose={() => setOpen(false)} wide>
      <iframe src={src} title={label} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen
        className={video.vertical ? "mx-auto block aspect-[9/16] w-[min(100%,38dvh)] rounded-xl bg-black"
          : "aspect-video w-full rounded-xl bg-black"} />
      <a href={watchUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm text-accent underline">
        {en ? "Open on" : "Abrir en"} {youtube ? "YouTube" : "Vimeo"}
      </a>
    </PortfolioDialog>}
  </>;
}
