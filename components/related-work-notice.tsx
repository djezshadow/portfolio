"use client";

import { useState } from "react";
import type { RelatedNotice } from "@/lib/related-work";

export function RelatedWorkNotice({ notice, en }: { notice: RelatedNotice; en: boolean }) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  const label = notice.destination === "instagram" ? (en ? "View on Instagram" : "Ver en Instagram")
    : notice.destination === "videos" ? (en ? "See related video work" : "Ver trabajo relacionado en video")
    : (en ? "See related photos" : "Ver fotos relacionadas");
  return <aside className="nav-surface flex max-w-full shrink-0 items-center justify-between gap-2 rounded-xl border px-3">
    <a href={notice.href} {...(notice.destination === "instagram" ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="inline-flex min-h-11 min-w-0 items-center gap-2 text-sm underline underline-offset-4">
      {label} <span aria-hidden="true">↗</span>
    </a>
    <button type="button" aria-label={en ? "Dismiss suggestion" : "Cerrar aviso"} onClick={() => setDismissed(true)}
      className="grid size-11 shrink-0 place-items-center rounded-full text-lg">×</button>
  </aside>;
}
