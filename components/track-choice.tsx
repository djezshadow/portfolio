"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { portfolioTrack } from "@/lib/portfolio-track";

export function TrackChoice({ locale }: { locale: "es" | "en" }) {
  const current = portfolioTrack(useSearchParams().get("recorrido"));
  if (!current) return null;
  return <nav aria-label={locale === "en" ? "Portfolio sections" : "Recorridos del portfolio"}
    className="mx-auto flex w-fit items-center gap-1 rounded-full px-1 py-1 text-sm glass sm:mb-4">
    {(["fotos", "videos"] as const).map((track) => <Link key={track} href={`/${locale}?recorrido=${track}`}
      aria-current={current === track ? "page" : undefined} className="flex min-h-10 items-center rounded-full px-4 aria-[current=page]:bg-black/15">
      {track === "fotos" ? (locale === "en" ? "Photos" : "Fotos") : "Videos"}
    </Link>)}
  </nav>;
}
