import Link from "next/link";
import { SelectedWorkForm } from "@/components/admin/selected-work-form";
import { getVideoThumbnail } from "@/lib/video-url";
import { readSelectedEntries, readSelectedWorkCueSize, readSelectedWorkFullscreen, readSelectedWorkLayout, readSelectedWorkScale } from "@/lib/selected-entries";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/site-settings";
import { trackCategoryId } from "@/lib/portfolio-categories";
import { instagramInTrack, portfolioMediaType, portfolioTrack } from "@/lib/portfolio-track";

export const dynamic = "force-dynamic";

export default async function DestacadosPage({ searchParams }: { searchParams: Promise<{ recorrido?: string }> }) {
  const track = portfolioTrack((await searchParams).recorrido);
  const [settings, categoryId] = await Promise.all([getSiteSettings(), track ? trackCategoryId(track) : undefined]);
  const [projects, instagram] = await Promise.all([
    prisma.project.findMany({ select: {
      id: true, title: true, publishedAt: true, isComingSoon: true,
      collaborator: { select: { name: true } },
      categories: { select: { category: { select: { id: true, name: true } } } },
      media: { orderBy: [{ order: "asc" }, { id: "asc" }], select: {
        id: true, type: true, url: true, isThumbnail: true, bakedThumbUrl: true, altText: true, videoId: true, videoProvider: true,
        group: { select: { name: true } },
      } },
    }, orderBy: { title: "asc" } }).catch(() => []),
    prisma.instagramPost.findMany({ where: { section: "feed" }, select: { id: true, title: true, url: true, coverImageUrl: true, portfolioTrack: true, fallbackYoutubeId: true }, orderBy: { order: "asc" } }).catch(() => []),
  ]);
  const selection = (track === "fotos" ? settings.photoSelectedWork : track === "videos" ? settings.videoSelectedWork : null) ?? settings.selectedWorkEntries;
  const scopedEntries = readSelectedEntries(selection).filter((entry) => {
    if (!track) return true;
    if (entry.kind === "youtube") return track === "videos";
    if (entry.kind === "instagram") return instagram.some((post) => post.id === entry.value && instagramInTrack(post, track));
    return projects.some((project) => project.id === entry.value && project.categories.some(({ category }) => category.id === categoryId) && project.media.some((item) => item.type === portfolioMediaType(track)));
  }).map((entry) => {
    if (!track || entry.kind !== "project" || !entry.mediaId) return entry;
    const target = projects.find((project) => project.id === entry.value)?.media.find((item) => item.id === entry.mediaId);
    return target?.type === portfolioMediaType(track) ? entry : { ...entry, mediaId: undefined };
  });

  return <div className="mx-auto max-w-2xl px-6 py-16">
      <h1 id="trabajos-seleccionados" className="mb-4 scroll-mt-28 font-display text-3xl">{track === "fotos" ? "Destacados de Fotos" : track === "videos" ? "Destacados de Videos" : "Trabajos seleccionados"}</h1>
      <nav className="mb-3 flex flex-wrap gap-4 text-sm underline">
        <Link href="/admin/destacados" aria-current={!track ? "page" : undefined} className={!track ? "font-bold" : undefined}>Selección general</Link>
        <Link href="/admin/destacados?recorrido=fotos" aria-current={track === "fotos" ? "page" : undefined} className={track === "fotos" ? "font-bold" : undefined}>Destacados de Fotos</Link>
        <Link href="/admin/destacados?recorrido=videos" aria-current={track === "videos" ? "page" : undefined} className={track === "videos" ? "font-bold" : undefined}>Destacados de Videos</Link>
      </nav>
      <p className="mb-4 text-sm text-[var(--ink-muted)]">
        {track ? `Estos cambios se aplican al inicio de ${track === "fotos" ? "Fotos" : "Videos"} al guardar.`
          : "La selección general se usa en el inicio general y en los recorridos que todavía no tienen destacados propios. Para cambiar Fotos o Videos por separado, elegí su pestaña."}
      </p>
      <SelectedWorkForm key={`selected-work-${track ?? "general"}`} track={track} entries={scopedEntries}
        layout={readSelectedWorkLayout(selection)}
        cueSize={readSelectedWorkCueSize(selection)}
        fullscreen={readSelectedWorkFullscreen(selection)}
        scale={readSelectedWorkScale(selection, track)}
        projects={projects.filter((project) => !track || project.categories.some(({ category }) => category.id === categoryId) && project.media.some((item) => item.type === portfolioMediaType(track))).map((project) => {
          const photos = project.media.filter((item) => item.type === "image" && item.url);
          const cover = photos.find((item) => item.isThumbnail) ?? photos[0];
          return {
          id: project.id, label: project.title, editUrl: `/admin/proyectos/${project.id}`,
          detail: [
            project.categories.map(({ category }) => category.name).join(", "), project.collaborator?.name,
            !project.publishedAt ? "Borrador" : project.publishedAt > new Date() ? "Programado" : project.isComingSoon ? "Próximamente" : "Publicado",
          ].filter(Boolean).join(" · "),
          poster: cover ? cover.bakedThumbUrl || `/api/media/${cover.id}?w=200` : null,
          media: project.media.flatMap((item, index) => {
            if (track && item.type !== portfolioMediaType(track)) return [];
            if (item.type === "image" && !item.url || item.type === "video" && (!item.videoId || !item.videoProvider)) return [];
            const detail = item.type === "image" ? item.altText : `${item.videoProvider} · ${item.videoId}`;
            return [{ id: item.id, photo: item.type === "image", poster: item.type === "image" ? item.bakedThumbUrl || `/api/media/${item.id}?w=350` : item.videoProvider && item.videoId ? getVideoThumbnail(item.videoProvider, item.videoId) : null, label: [`${item.type === "image" ? "Foto" : "Video"} ${index + 1}`, item.group?.name, detail].filter(Boolean).join(" · ") }];
          }),
        }; })}
        instagram={instagram.filter((post) => !track || instagramInTrack(post, track)).map((post) => ({
          id: post.id, label: post.title || "Publicación de Instagram", detail: post.url,
          poster: post.coverImageUrl, editUrl: `/admin/instagram#post-${post.id}`, originalUrl: post.url,
        }))} />
      <p className="mt-2 text-sm text-[var(--ink-muted)]">Podés cargar publicaciones y elegir su portada en <a href="/admin/instagram" className="underline">Admin → Instagram</a>.</p>

  </div>;
}
