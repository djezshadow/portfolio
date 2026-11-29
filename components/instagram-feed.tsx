"use client";

import { useHorizontalRail } from "@/lib/use-horizontal-rail";
import { InstagramEmbedItem } from "./instagram-embed";
import { AdminEditLink } from "./admin-edit-link";
import { ProtectedCover } from "./protected-cover";

export type InstagramPostItem = {
  id: string; url: string; caption: string | null; coverToken: string | null;
  fallbackYoutubeId: string | null; fallbackYoutubeVertical: boolean; preferYoutube: boolean;
};
export type InstagramHighlightItem = { id: string; url: string; caption: string | null; coverToken: string | null };

// El degradé exacto que usa Instagram en el aro de las Historias/Destacadas.
const RING_GRADIENT = "linear-gradient(45deg, #feda75, #fa7e1e, #d62976, #962fbf, #4f5bd5)";

function HighlightCircle({ item }: { item: InstagramHighlightItem }) {
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      data-cursor="magnetic"
      className="flex w-20 shrink-0 flex-col items-center gap-2 text-center"
    >
      <span className="rounded-full p-[3px]" style={{ background: RING_GRADIENT }}>
        {item.coverToken ? (
          <ProtectedCover
            token={item.coverToken}
            className="h-16 w-16 rounded-full border-[3px] border-[var(--bg)] object-cover"
          />
        ) : (
          <span className="flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-[var(--bg)] bg-[var(--glass-border)] text-lg">
            📷
          </span>
        )}
      </span>
      {item.caption && <span className="line-clamp-2 font-mono text-[10px] leading-tight">{item.caption}</span>}
    </a>
  );
}

export function InstagramFeed({
  title,
  handle,
  feed,
  highlights,
  labels,
  en = false,
  admin = false,
}: {
  title: string;
  handle: string | null;
  feed: InstagramPostItem[];
  highlights: InstagramHighlightItem[];
  en?: boolean;
  admin?: boolean;
  labels: { feed: string; highlights: string; followOn: string };
}) {
  const rail = useHorizontalRail();
  if (feed.length === 0 && highlights.length === 0) return null;

  return (
    <section className="pb-24">
      <div className="mb-6 flex flex-wrap items-center justify-center gap-3 text-center sm:justify-between sm:text-left">
        <h2 className="font-mono text-xs uppercase tracking-widest text-[var(--ink-muted)]">{title}</h2>
        {admin && <AdminEditLink href="/admin/instagram" label="Editar Instagram" inline />}
        {handle && (
          <a
            href={`https://instagram.com/${handle}`}
            target="_blank"
            rel="noopener noreferrer"
            data-cursor="magnetic"
            className="glass rounded-full px-4 py-1.5 font-mono text-[11px]"
          >
            {labels.followOn} @{handle}
          </a>
        )}
      </div>

      {highlights.length > 0 && (
        <div className="mb-8">
          <p className="mb-3 text-center font-mono sm:text-left text-[10px] uppercase tracking-widest text-[var(--ink-muted)]">
            {labels.highlights}
          </p>
          <div {...rail} className="horizontal-rail flex min-w-0 justify-center-safe gap-4 overflow-x-auto overscroll-x-contain pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {highlights.map((h) => (
              <div key={h.id} className="relative shrink-0">
                <HighlightCircle item={h} />
                {admin && <AdminEditLink href={`/admin/instagram#post-${h.id}`} label="Editar historia destacada" />}
              </div>
            ))}
          </div>
        </div>
      )}

      {feed.length > 0 && (
        <div>
          {highlights.length > 0 && (
            <p className="mb-3 font-mono text-[10px] uppercase tracking-widest text-[var(--ink-muted)]">
              {labels.feed}
            </p>
          )}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {feed.map((post) => (
              <div key={post.id} className="relative min-w-0">
                <InstagramEmbedItem url={post.url} caption={post.caption} coverToken={post.coverToken}
                  fallbackYoutubeId={post.fallbackYoutubeId} fallbackYoutubeVertical={post.fallbackYoutubeVertical}
                  preferYoutube={post.preferYoutube} en={en} />
                {admin && <AdminEditLink href={`/admin/instagram#post-${post.id}`} label="Editar publicación de Instagram" />}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
