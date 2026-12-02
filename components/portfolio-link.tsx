"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ComponentProps } from "react";
import { portfolioHref, portfolioTrack } from "@/lib/portfolio-track";

export default function PortfolioLink({ href, ...props }: ComponentProps<typeof Link>) {
  const track = portfolioTrack(useSearchParams().get("recorrido"));
  return <Link {...props} href={typeof href === "string" ? portfolioHref(href, track) : href} />;
}
