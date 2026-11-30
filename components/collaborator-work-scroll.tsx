"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";

let target: string | null = null;

export function requestCollaboratorWorkTop(pathname: string) {
  target = pathname;
}

export function CollaboratorWorkScroll() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    if (target !== pathname) return;
    target = null;
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}
