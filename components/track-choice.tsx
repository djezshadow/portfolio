"use client";

import { BackLink } from "./back-link";
import { useSearchParams } from "next/navigation";
import { portfolioTrack } from "@/lib/portfolio-track";

export function TrackChoice({ locale }: { locale: "es" | "en" }) {
  const current = portfolioTrack(useSearchParams().get("recorrido"));
  if (!current) return null;
  return <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-6 sm:mb-4">
    <BackLink href={`/${locale}`} preserveTrack={false}>{locale === "en" ? "Choose Photos or Videos" : "Elegir Fotos o Videos"}</BackLink>
    <span className="text-sm text-[var(--ink-muted)]">
      {current === "fotos" ? (locale === "en" ? "Photos" : "Fotos") : "Videos"}
    </span>
  </div>;
}
