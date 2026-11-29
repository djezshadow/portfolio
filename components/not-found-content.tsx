import type { ReactNode } from "react";
import { notFoundImageFormats, type NotFoundImageLayout } from "@/lib/not-found-design";

export const notFoundHomeClass = "glass inline-block rounded-full px-6 py-2.5 font-mono text-sm";

export function NotFoundContent({ settings, imageLayout, home }: {
  settings: {
    notFoundTitle?: string | null; notFoundTitleEn?: string | null; notFoundMessage?: string | null;
    notFoundMessageEn?: string | null; notFoundImageUrl?: string | null;
  } | null;
  imageLayout: NotFoundImageLayout;
  home: ReactNode;
}) {
  const custom = !!(settings?.notFoundTitle || settings?.notFoundTitleEn || settings?.notFoundMessage || settings?.notFoundMessageEn);
  const title = custom ? settings?.notFoundTitle : "Escena no encontrada";
  const titleEn = custom ? settings?.notFoundTitleEn : "Scene not found";
  const message = custom ? settings?.notFoundMessage : "Esta toma no quedó en el corte final. El link puede estar roto o la página ya no existe.";
  const messageEn = custom ? settings?.notFoundMessageEn : "This shot didn’t make the final cut. The link may be broken or the page no longer exists.";
  const position = `${imageLayout.x}% ${imageLayout.y}%`;
  return <div className="@container mx-auto w-full max-w-2xl px-6 text-center">
    <div className="flex flex-col items-center">
      <span className="mb-4 font-mono text-xs text-accent">404 — SC-∅∅</span>
      {settings?.notFoundImageUrl && <div className="mb-6 max-w-full overflow-hidden rounded-2xl"
        style={{ width: `${imageLayout.width}%`, aspectRatio: notFoundImageFormats[imageLayout.format].ratio }}>
        <img src={settings.notFoundImageUrl} alt="" className="block h-full w-full object-cover"
          style={{ objectPosition: position, transformOrigin: position, transform: `scale(${imageLayout.zoom / 100})` }} />
      </div>}
      {(title || titleEn) && <h1 className="mb-4 break-words font-display text-3xl @md:text-5xl">
        {title && <span className="block">{title}</span>}
        {titleEn && <span lang="en" className="block text-[var(--ink-muted)]">{titleEn}</span>}
      </h1>}
      {(message || messageEn) && <div className="mb-8 max-w-md space-y-2 font-body text-[var(--ink-muted)]">
        {message && <p className="whitespace-pre-line break-words">{message}</p>}
        {messageEn && <p lang="en" className="whitespace-pre-line break-words">{messageEn}</p>}
      </div>}
      {home}
    </div>
  </div>;
}
