import type { ReactNode } from "react";
import { getMaintenanceCopy, getNotFoundCopy, notFoundImageFormats, type NotFoundCopySettings, type NotFoundImageLayout } from "@/lib/not-found-design";

export const notFoundHomeClass = "glass inline-block rounded-full px-6 py-2.5 font-mono text-sm";

export function NotFoundContent({ settings, imageLayout, home, locale, code = "404" }: {
  settings: (NotFoundCopySettings & { notFoundImageUrl?: string | null }) | null;
  imageLayout: NotFoundImageLayout;
  home?: ReactNode;
  locale: "es" | "en";
  code?: "404" | "503";
}) {
  const text = code === "503" ? getMaintenanceCopy(settings) : getNotFoundCopy(settings);
  const original = code === "503" ? getMaintenanceCopy(null) : getNotFoundCopy(null);
  const title = locale === "en" ? text.titleEn || original.titleEn : text.title || original.title;
  const message = locale === "en" ? text.messageEn || original.messageEn : text.message || original.message;
  const position = `${imageLayout.x}% ${imageLayout.y}%`;
  return <div className="@container mx-auto w-full max-w-2xl px-6 text-center">
    <div className="flex flex-col items-center">
      <span className="mb-4 font-mono text-xs text-accent">{code === "503" ? "503 · DJEZSHADOW" : "404 — SC-∅∅"}</span>
      {settings?.notFoundImageUrl && <div className="mb-6 max-w-full overflow-hidden rounded-2xl"
        style={{ width: `${imageLayout.width}%`, aspectRatio: notFoundImageFormats[imageLayout.format].ratio }}>
        <img src={settings.notFoundImageUrl} alt="" className={`block h-full w-full ${imageLayout.zoom < 100 ? "object-contain" : "object-cover"}`}
          style={{ objectPosition: position, transformOrigin: position, transform: `scale(${imageLayout.zoom / 100})` }} />
      </div>}
      <h1 className="mb-4 break-words font-display text-3xl @md:text-5xl">{title}</h1>
      <p className="mb-8 max-w-md whitespace-pre-line break-words font-body text-[var(--ink-muted)]">{message}</p>
      {home}
    </div>
  </div>;
}
