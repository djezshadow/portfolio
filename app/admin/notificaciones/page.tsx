import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { ReviewPhoto } from "./review-photo";
import { ReviewWatermark } from "./review-watermark";
import { getSiteSettings } from "@/lib/site-settings";
import { isManagedBlob } from "@/lib/managed-blob";
import { watermarkPoint, watermarkPresetPoint } from "@/lib/watermark-point";
import type { WatermarkReview } from "@/lib/watermark-review";
import { moderatorHiddenContent, pendingWatermarkReview } from "@/lib/admin-notification-filters";

const dateFormat = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium", timeStyle: "short", timeZone: "America/Argentina/Buenos_Aires",
});

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ vista?: string; marca?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const { vista, marca } = await searchParams;
  const reviewed = vista === "revisadas";
  const hidden = moderatorHiddenContent;
  const [photos, pendingCount, projectMarks, privateMarks, settings] = await Promise.all([
    prisma.media.findMany({
      where: { ...hidden, moderationReviewedAt: reviewed ? { not: null } : null },
      orderBy: [{ moderationHiddenAt: "desc" }, { id: "asc" }],
      select: {
        id: true, altText: true, videoTitle: true, videoProvider: true, videoId: true, videoVertical: true, type: true, moderationHiddenAt: true, moderationHiddenBy: true,
        project: { select: { title: true } }, group: { select: { name: true } },
      },
    }),
    prisma.media.count({ where: { ...hidden, moderationReviewedAt: null } }),
    prisma.media.findMany({ where: pendingWatermarkReview, select: {
      id: true, altText: true, url: true, bakedFullUrl: true, watermarkReviewId: true, watermarkReview: true,
      watermarkEnabled: true, watermarkX: true, watermarkY: true, watermarkOpacityOverride: true, watermarkScaleOverride: true, watermarkPositionOverride: true,
      project: { select: { title: true } },
    } }),
    prisma.privatePhoto.findMany({ where: pendingWatermarkReview, select: {
      id: true, alt: true, watermarkReviewId: true, watermarkReview: true, watermarkX: true, watermarkY: true, watermarkOpacity: true, watermarkScale: true,
      album: { select: { name: true } },
    } }),
    getSiteSettings(),
  ]);
  const marks = [
    ...projectMarks.map((photo) => ({ kind: "project" as const, photo, label: photo.altText || "Foto del proyecto", title: photo.project.title,
      preview: photo.bakedFullUrl ?? `/api/media/${photo.id}?w=1600`,
      canDiscard: isManagedBlob(photo.url) && photo.watermarkEnabled && (photo.watermarkOpacityOverride ?? settings.watermarkOpacity) > 0 })),
    ...privateMarks.map((photo) => {
      const point = watermarkPoint(photo.watermarkX, photo.watermarkY);
      const params = `${point ? `&x=${point.x}&y=${point.y}` : ""}${photo.watermarkOpacity === null ? "" : `&opacity=${photo.watermarkOpacity}`}${photo.watermarkScale === null ? "" : `&scale=${photo.watermarkScale}`}`;
      return { kind: "private" as const, photo: { ...photo, watermarkEnabled: true, watermarkOpacityOverride: null, watermarkScaleOverride: null, watermarkPositionOverride: null },
        label: photo.alt || "Foto privada", title: photo.album.name, preview: `/api/album-photo/${photo.id}?preview=1${params}`, canDiscard: true };
    }),
  ].flatMap(({ photo, ...entry }) => {
    const review = photo.watermarkReview as WatermarkReview<unknown> | null;
    if (!photo.watermarkReviewId || !review) return [];
    const { watermarkReview, watermarkReviewId: version, ...editablePhoto } = photo;
    return [{ ...entry, photo: editablePhoto, review, version }];
  }).sort((a, b) => b.review.date.localeCompare(a.review.date));
  return <section className="mx-auto max-w-5xl space-y-6 px-5 py-10">
    <header className="space-y-2">
      <h1 className="font-display text-4xl">Notificaciones</h1>
      <p className="text-sm">Revisá contenido oculto y cambios de marca de agua de tus moderadores.</p>
    </header>
    {marca === "original-conservado" && <p role="status" className="text-sm">La marca quedó fija. El original sigue en Blob porque está en uso o su borrado quedó pendiente.</p>}
    <nav aria-label="Estado de revisión" className="flex flex-wrap gap-2">
      <Link href="/admin/notificaciones" aria-current={!reviewed ? "page" : undefined}
        className="rounded-full border border-current/20 px-4 py-2 text-sm aria-[current=page]:bg-current/10">Pendientes ({pendingCount + marks.length})</Link>
      <Link href="/admin/notificaciones?vista=revisadas" aria-current={reviewed ? "page" : undefined}
        className="rounded-full border border-current/20 px-4 py-2 text-sm aria-[current=page]:bg-current/10">Contenido conservado oculto</Link>
    </nav>
    {!reviewed && marks.length > 0 && <section className="space-y-3">
      <h2 className="font-display text-xl">Cambios de marca de agua</h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {marks.map(({ review, ...mark }) => <li key={mark.version} className="glass overflow-hidden rounded-2xl">
          <ReviewWatermark {...mark} defaultOpacity={settings.watermarkOpacity} defaultScale={settings.watermarkScale} defaultPoint={watermarkPresetPoint(settings.watermarkPosition)} />
          <div className="space-y-1 p-4 text-sm">
            <p className="break-words font-medium">{mark.title}{mark.kind === "private" ? " · Privado" : ""}</p>
            <p className="break-words">Modificó {review.moderator}</p>
            <time className="text-xs text-[var(--ink-muted)]" dateTime={review.date}>{dateFormat.format(new Date(review.date))}</time>
          </div>
        </li>)}
      </ul>
    </section>}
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
    </ul> : (reviewed || marks.length === 0) && <p className="text-sm">{reviewed ? "Todavía no hay contenido conservado oculto." : "No hay contenido pendiente de revisión."}</p>}
  </section>;
}
