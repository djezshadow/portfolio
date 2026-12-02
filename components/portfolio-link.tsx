"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type ComponentProps } from "react";
import { portfolioHref, portfolioTrack } from "@/lib/portfolio-track";

type LinkProps = ComponentProps<typeof Link>;

function ScopedLink({ href, ...props }: LinkProps) {
  const track = portfolioTrack(useSearchParams().get("recorrido"));
  return <Link {...props} href={typeof href === "string" ? portfolioHref(href, track) : href} />;
}

export default function PortfolioLink(props: LinkProps) {
  if (typeof props.href !== "string" || !/^\/(es|en)(?:[/?#]|$)/.test(props.href)) {
    return <Link {...props} />;
  }
  return <Suspense fallback={<Link {...props} />}>
    <ScopedLink {...props} />
  </Suspense>;
}
