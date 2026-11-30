import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound, redirect } from "next/navigation";
import { getPhotoModerator, moderatablePhoto } from "@/lib/photo-moderator";
import { prisma } from "@/lib/prisma";
import { publicProjectWhere } from "@/lib/public-projects";
import { ModeratorPhotoGrid } from "../photo-grid";

const pageSize = 36;

export default async function ModeratorGallery({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ album?: string; pagina?: string }>;
}) {
  const moderator = await getPhotoModerator();
  if (!moderator) redirect("/moderator");
  const [{ id }, { album, pagina }] = await Promise.all([params, searchParams]);
  const project = await prisma.project.findFirst({
    where: { id, ...publicProjectWhere(), media: { some: moderatablePhoto() } },
    select: { title: true, mediaGroups: {
      where: { visibility: "public", media: { some: moderatablePhoto() } },
      orderBy: [{ order: "asc" }, { id: "asc" }],
      select: { id: true, name: true },
    } },
  });
  if (!project) notFound();
  const group = album === "sin-album" ? null : project.mediaGroups.find((item) => item.id === album)?.id;
  const where = { ...moderatablePhoto(), projectId: id, groupId: group };
  const photoCount = await prisma.media.count({ where });
  const pageCount = Math.max(1, Math.ceil(photoCount / pageSize));
  const page = Math.min(pageCount, Math.max(1, Math.floor(Number(pagina) || 1)));
  const photos = await prisma.media.findMany({
    where, orderBy: [{ order: "asc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize,
    select: { id: true, altText: true, moderationHiddenAt: true, moderationHiddenBy: true },
  });
  const filters = [{ id: "", name: "Todas" }, ...project.mediaGroups, { id: "sin-album", name: "Sin álbum" }];
  const href = (filter: string, targetPage = 1) => `/moderator/${id}?${new URLSearchParams({ album: filter, pagina: String(targetPage) })}`;

  return <>
    <div><BackLink href="/moderator">Galerías</BackLink></div>
    <h1 className="break-words font-display text-4xl">{project.title}</h1>
    {project.mediaGroups.length > 0 && <nav aria-label="Álbumes" className="flex flex-wrap gap-2">
      {filters.map((filter) => <Link key={filter.id} href={href(filter.id)}
        aria-current={filter.id === (group === null ? "sin-album" : group ?? "") ? "page" : undefined}
        className="rounded-full border border-current/20 px-4 py-2 text-sm aria-[current=page]:bg-current/10">{filter.name}</Link>)}
    </nav>}
    {photos.length ? <ModeratorPhotoGrid key={`${id}:${group}:${page}`} projectId={id}
      offset={(page - 1) * pageSize} total={photoCount}
      photos={photos.map((photo, index) => {
        const hidden = Boolean(photo.moderationHiddenAt);
        return {
          id: photo.id, label: photo.altText || `Foto ${(page - 1) * pageSize + index + 1}`,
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
