"use client";

import { useSearchParams } from "next/navigation";
import { KonamiEasterEgg } from "./konami-easter-egg";
import { VideoQualityNotice } from "./video-quality-notice";

export function PortfolioEasterEggs({ locale, soundUrl, photoSoundUrl, photoEnabled, showVideoQualityNotice }: {
  locale: "es" | "en"; soundUrl?: string | null; photoSoundUrl?: string | null; photoEnabled?: boolean;
  showVideoQualityNotice: boolean;
}) {
  const photo = useSearchParams().get("recorrido") === "fotos";
  return <>
    {(!photo || photoEnabled !== false) && <KonamiEasterEgg key={photo ? "fotos" : "general"} locale={locale}
      photo={photo} soundUrl={photo ? photoSoundUrl : soundUrl} />}
    {!photo && showVideoQualityNotice && <VideoQualityNotice en={locale === "en"} />}
  </>;
}
