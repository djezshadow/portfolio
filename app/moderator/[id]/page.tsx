import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getPhotoModerator } from "@/lib/photo-moderator";
import { prisma } from "@/lib/prisma";
import { publicProjectWhere } from "@/lib/public-projects";
import { SubmitButton } from "@/components/admin/submit-button";
import { setPhotoHidden } from "../actions";

const pageSize = 36;

export default async function ModeratorGallery({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ album?: string; pagina?: string }>;
}) {
  const moderator = await getPhotoModerator();
  if (!moderator) redirect("/moderator");
  const [{ id }, { album, pagina }] = await Promise.all([params, searchParams]);
  const project = await prisma.project.findFirst({
    where: { id, ...publicProjectWhere(), media: { some: { type: "image" } } },
    select: { title: true, mediaGroups: {
      where: { media: { some: { type: "image" } } },
      orderBy: [{ order: "asc" }, { id: "asc" }],
      select: { id: true, name: true },
    } },
  });
  if (!project) notFound();
  const group = album === "sin-album" ? null : project.mediaGroups.find((item) => item.id === album)?.id;
  const where = { projectId: id, type: "image" as const, groupId: group, project: publicProjectWhere() };
  const pageCount = Math.max(1, Math.ceil(await prisma.media.count({ where }) / pageSize));
  const page = Math.min(pageCount, Math.max(1, Math.floor(Number(pagina) || 1)));
  const photos = await prisma.media.findMany({
    where, orderBy: [{ order: "asc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize,
    select: { id: true, altText: true, moderationHiddenAt: true, moderationHiddenBy: true },
  });
  const filters = [{ id: "", name: "Todas" }, ...project.mediaGroups, { id: "sin-album", name: "Sin álbum" }];
  const href = (filter: string, targetPage = 1) => `/moderator/${id}?${new URLSearchParams({ album: filter, pagina: String(targetPage) })}`;

  return <>
    <Link href="/moderator" className="inline-flex min-h-11 items-center text-sm underline">← Galerías</Link>
    <h1 className="break-words font-display text-4xl">{project.title}</h1>
    {project.mediaGroups.length > 0 && <nav aria-label="Álbumes" className="flex flex-wrap gap-2">
      {filters.map((filter) => <Link key={filter.id} href={href(filter.id)}
        aria-current={filter.id === (group === null ? "sin-album" : group ?? "") ? "page" : undefined}
        className="rounded-full border border-current/20 px-4 py-2 text-sm aria-[current=page]:bg-current/10">{filter.name}</Link>)}
    </nav>}
    {photos.length ? <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {photos.map((photo, index) => {
        const hidden = Boolean(photo.moderationHiddenAt);
        const label = photo.altText || `Foto ${(page - 1) * pageSize + index + 1}`;
        return <li key={photo.id} className="glass overflow-hidden rounded-xl">
          <img src={`/moderator/foto/${photo.id}`} alt={label} loading="lazy" decoding="async"
            className={`aspect-[4/3] w-full object-contain ${hidden ? "opacity-50" : ""}`} />
          <form action={setPhotoHidden.bind(null, id, photo.id, !hidden)} className="flex flex-wrap items-center justify-between gap-2 p-2 sm:p-3">
            {hidden && <span className="text-xs">Oculta</span>}
            {(!hidden || photo.moderationHiddenBy === moderator.username) &&
              <SubmitButton>{hidden ? "Deshacer" : "Ocultar"}</SubmitButton>}
          </form>
        </li>;
      })}
    </ul> : <p>Este álbum está vacío.</p>}
    {pageCount > 1 && <nav aria-label="Páginas de fotos" className="flex flex-wrap items-center gap-4 text-sm">
      {page > 1 && <Link className="underline" href={href(album ?? "", page - 1)}>Anterior</Link>}
      <span>Página {page} de {pageCount}</span>
      {page < pageCount && <Link className="underline" href={href(album ?? "", page + 1)}>Siguiente</Link>}
    </nav>}
  </>;
}
