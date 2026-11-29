"use client";

import { useEffect, useState } from "react";
import { PortfolioDialog } from "./portfolio-dialog";

const storageKey = "djezshadow:video-quality-notice";
let shownInThisPage = false;

export function VideoQualityNotice({ en }: { en: boolean }) {
  const [device, setDevice] = useState<"mobile" | "desktop" | null>(null);

  useEffect(() => {
    if (shownInThisPage) return;
    try {
      if (window.localStorage.getItem(storageKey) === "seen") return;
      window.localStorage.setItem(storageKey, "seen");
    } catch {
      // Keep the notice to one display per page when persistent storage is unavailable.
    }
    shownInThisPage = true;
    setDevice(window.matchMedia("(pointer: coarse), (max-width: 640px)").matches ? "mobile" : "desktop");
  }, []);

  if (!device) return null;

  return (
    <PortfolioDialog title={en ? "Watch in high quality" : "Mirá los videos en alta calidad"}
      closeLabel={en ? "Got it" : "Entendido"} onClose={() => setDevice(null)}>
      <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
        {device === "mobile"
          ? (en ? "On mobile, we recommend opening the video in the YouTube app to choose the highest available quality."
            : "En el celu, te recomiendo abrir el video en la app de YouTube para elegir la calidad más alta disponible.")
          : (en ? "In the embedded player, open Settings → Quality and choose the highest resolution available."
            : "En el reproductor, tocá el engranaje, entrá en Calidad y elegí la resolución más alta disponible.")}
      </p>
    </PortfolioDialog>
  );
}
