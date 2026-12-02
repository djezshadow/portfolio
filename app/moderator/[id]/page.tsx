import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound, redirect } from "next/navigation";
import { getPhotoModerator, moderatablePhoto } from "@/lib/photo-moderator";
import { prisma } from "@/lib/prisma";
import { publicProjectWhere } from "@/lib/public-projects";
import { isWatermarkPermanent } from "@/lib/watermark-source";
import { isManagedBlob } from "@/lib/managed-blob";
import { ModeratorPhotoGrid } from "../photo-grid";
import { getSiteSettings } from "@/lib/site-settings";

const pageSize = 36;

export default async function ModeratorGallery({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ album?: string; pagina?: string; recorrido?: string }>;
}) {
  const moderator = await getPhotoModerator();
  if (!moderator) redirect("/moderator");
  const [{ id }, { album, pagina, recorrido }] = await Promise.all([params, searchParams]);
  const video = recorrido === "videos";
  const mediaWhere = moderatablePhoto(video ? "video" : "image");
  const project = await prisma.project.findFirst({
    where: { id, ...publicProjectWhere(), media: { some: mediaWhere } },
    select: { title: true, mediaGroups: {
      where: { visibility: "public", media: { some: mediaWhere } },
      orderBy: [{ order: "asc" }, { id: "asc" }],
      select: { id: true, name: true },
    } },
  });
  if (!project) notFound();
  const group = album === "sin-album" ? null : project.mediaGroups.find((item) => item.id === album)?.id;
  const where = { ...mediaWhere, projectId: id, groupId: group };
  const photoCount = await prisma.media.count({ where });
  const settings = await getSiteSettings();
  const pageCount = Math.max(1, Math.ceil(photoCount / pageSize));
  const page = Math.min(pageCount, Math.max(1, Math.floor(Number(pagina) || 1)));
  const photos = await prisma.media.findMany({
    where, orderBy: [{ order: "asc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize,
    select: { id: true, altText: true, videoTitle: true, videoProvider: true, videoId: true, videoVertical: true, moderationHiddenAt: true, moderationHiddenBy: true, url: true, bakedFullUrl: true, watermarkEnabled: true, watermarkX: true, watermarkY: true, watermarkOpacityOverride: true, watermarkScaleOverride: true, watermarkPositionOverride: true },
  });
  const filters = [{ id: "", name: "Todo" }, ...project.mediaGroups, { id: "sin-album", name: "Sin álbum" }];
  const href = (filter: string, targetPage = 1) => `/moderator/${id}?${new URLSearchParams({ album: filter, pagina: String(targetPage), recorrido: video ? "videos" : "fotos" })}`;

  return <>
    <div><BackLink href={`/moderator?recorrido=${video ? "videos" : "fotos"}`}>Galerías</BackLink></div>
    <h1 className="break-words font-display text-4xl">{project.title}</h1>
    <nav aria-label="Tipo de contenido" className="flex gap-4 text-sm underline">
      <Link href={video ? "/moderator?recorrido=fotos" : href("")} aria-current={!video ? "page" : undefined}>Fotos</Link>
      <Link href={video ? href("") : "/moderator?recorrido=videos"} aria-current={video ? "page" : undefined}>Videos</Link>
    </nav>
    {project.mediaGroups.length > 0 && <nav aria-label="Álbumes" className="flex flex-wrap gap-2">
      {filters.map((filter) => <Link key={filter.id} href={href(filter.id)}
        aria-current={filter.id === (group === null ? "sin-album" : group ?? "") ? "page" : undefined}
        className="rounded-full border border-current/20 px-4 py-2 text-sm aria-[current=page]:bg-current/10">{filter.name}</Link>)}
    </nav>}
    {photos.length ? <ModeratorPhotoGrid key={`${id}:${group}:${page}:${video}`} projectId={id} video={video}
      offset={(page - 1) * pageSize} total={photoCount}
      defaultOpacity={settings.watermarkOpacity} defaultScale={settings.watermarkScale}
      photos={photos.map((photo, index) => {
        const hidden = Boolean(photo.moderationHiddenAt);
        return {
          id: photo.id, label: (video ? photo.videoTitle : photo.altText) || `${video ? "Video" : "Foto"} ${(page - 1) * pageSize + index + 1}`,
          videoProvider: photo.videoProvider, videoId: photo.videoId, vertical: photo.videoVertical,
          watermark: video ? undefined : {
            id: photo.id, permanent: isWatermarkPermanent(photo) || !isManagedBlob(photo.url),
            watermarkEnabled: photo.watermarkEnabled, watermarkX: photo.watermarkX, watermarkY: photo.watermarkY,
            watermarkOpacityOverride: photo.watermarkOpacityOverride, watermarkScaleOverride: photo.watermarkScaleOverride, watermarkPositionOverride: photo.watermarkPositionOverride,
          },
          hidden, canUndo: photo.moderationHiddenBy === moderator.username,
        };
      })} /> : <p>Este álbum está vacío.</p>}
    {pageCount > 1 && <nav aria-label="Páginas de fotos" className="flex flex-wrap items-center gap-4 text-sm">
      {page > 1 && <Link className="underline" href={href(album ?? "", page - 1)}>Anterior</Link>}
      <span>Página {page} de {pageCount}</span>
      {page < pageCount && <Link className="underline" href={href(album ?? "", page + 1)}>Siguiente</Link>}
    </nav>}
  </>;
}
