import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { ReviewPhoto } from "./review-photo";

const dateFormat = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium", timeStyle: "short", timeZone: "America/Argentina/Buenos_Aires",
});

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const reviewed = (await searchParams).vista === "revisadas";
  const hidden = { moderationHiddenAt: { not: null }, moderationHiddenBy: { not: null } };
  const [photos, pendingCount] = await Promise.all([
    prisma.media.findMany({
      where: { ...hidden, moderationReviewedAt: reviewed ? { not: null } : null },
      orderBy: [{ moderationHiddenAt: "desc" }, { id: "asc" }],
      select: {
        id: true, altText: true, videoTitle: true, videoProvider: true, videoId: true, videoVertical: true, type: true, moderationHiddenAt: true, moderationHiddenBy: true,
        project: { select: { title: true } }, group: { select: { name: true } },
      },
    }),
    prisma.media.count({ where: { ...hidden, moderationReviewedAt: null } }),
  ]);
  return <section className="mx-auto max-w-5xl space-y-6 px-5 py-10">
    <header className="space-y-2">
      <h1 className="font-display text-4xl">Notificaciones</h1>
      <p className="text-sm">Revisá las fotos y videos que ocultaron tus moderadores.</p>
    </header>
    <nav aria-label="Estado de revisión" className="flex flex-wrap gap-2">
      <Link href="/admin/notificaciones" aria-current={!reviewed ? "page" : undefined}
        className="rounded-full border border-current/20 px-4 py-2 text-sm aria-[current=page]:bg-current/10">Pendientes ({pendingCount})</Link>
      <Link href="/admin/notificaciones?vista=revisadas" aria-current={reviewed ? "page" : undefined}
        className="rounded-full border border-current/20 px-4 py-2 text-sm aria-[current=page]:bg-current/10">Contenido conservado oculto</Link>
    </nav>
    {photos.length ? <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {photos.map((photo) => photo.moderationHiddenAt && <li key={photo.id} className="glass overflow-hidden rounded-2xl">
        <ReviewPhoto id={photo.id} label={photo.videoTitle || photo.altText || (photo.type === "video" ? "Video oculto" : "Foto oculta")} video={photo.type === "video" ? { provider: photo.videoProvider, id: photo.videoId, vertical: photo.videoVertical } : undefined} version={photo.moderationHiddenAt.toISOString()}
          title={photo.project.title} reviewed={reviewed} />
        <div className="space-y-1 px-4 pb-4 text-sm">
          <p className="break-words font-medium">{photo.project.title}{photo.group ? ` · ${photo.group.name}` : ""}</p>
          <p className="break-words">Ocultó {photo.moderationHiddenBy}</p>
          <time className="text-xs text-[var(--ink-muted)]" dateTime={photo.moderationHiddenAt.toISOString()}>
            {dateFormat.format(photo.moderationHiddenAt)}
          </time>
        </div>
      </li>)}
    </ul> : <p className="text-sm">{reviewed ? "Todavía no hay contenido conservado oculto." : "No hay contenido pendiente de revisión."}</p>}
  </section>;
}
