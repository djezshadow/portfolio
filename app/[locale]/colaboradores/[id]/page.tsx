import { isAdmin } from "@/lib/private-albums";
import { AdminEditLink } from "@/components/admin-edit-link";
import { trackCategoryId } from "@/lib/portfolio-categories";
import { portfolioTrack, portfolioMediaType } from "@/lib/portfolio-track";
import { BackLink } from "@/components/back-link";
import { CollaboratorWorkScroll } from "@/components/collaborator-work-scroll";
import { notFound } from "next/navigation";
import { WorkTile, type WorkCard } from "@/components/selected-work";
import { prisma } from "@/lib/prisma";
import { projectPoster, publicProjectWhere, toWorkCard, workCardSelect } from "@/lib/public-projects";
import { loc, locOrNull } from "@/lib/i18n/content";
import { formatWorkDate } from "@/lib/work-date";

export const dynamic = "force-dynamic";

export default async function CollaboratorWork({ params, searchParams }: { params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ recorrido?: string }> }) {
  const { locale: language, id } = await params;
  const locale = language === "en" ? "en" : "es";
  const en = locale === "en";
  const track = portfolioTrack((await searchParams).recorrido);
  const admin = await isAdmin();
  const collaborator = await prisma.collaborator.findUnique({
    where: { id },
    select: {
      name: true,
      projects: {
        where: { ...publicProjectWhere(), ...(track ? { categories: { some: { categoryId: await trackCategoryId(track), category: { isComingSoon: false } } } } : {}) },
        orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
        select: {
          ...workCardSelect,
          workDate: true,
          media: {
            where: { ...workCardSelect.media.where, ...(track ? { type: portfolioMediaType(track) } : {}) },
            select: { ...workCardSelect.media.select, groupId: true, videoTitle: true, videoTitleEn: true, workDate: true, videoVertical: true },
            orderBy: [{ order: "asc" }, { id: "asc" }],
          },
          mediaGroups: { where: { visibility: { not: "hidden" } }, orderBy: [{ order: "asc" }, { id: "asc" }], select: {
            id: true, name: true, nameEn: true, workDate: true, coverImageUrl: true, visibility: true,
          } },
        },
      },
    },
  });
  if (!collaborator) notFound();
  const works = collaborator.projects.flatMap((project) => {
      const base = toWorkCard(project, locale);
      const editHref = `/admin/proyectos/${project.id}`;
      const videos = project.media.filter((media) => media.type === "video" && media.videoVisibility !== "hidden");
      const works: { key: string; card: WorkCard }[] = [];
      for (const [index, video] of videos.entries()) {
        const locked = video.videoVisibility === "locked";
        if (!locked && (!video.videoProvider || !video.videoId)) continue;
        const group = project.mediaGroups.find(({ id }) => id === video.groupId);
        const title = locOrNull(video.videoTitle, video.videoTitleEn, locale) ||
          (videos.length === 1 ? base.title : `${group ? loc(group.name, group.nameEn, locale) : "Video"} ${index + 1}`);
        works.push({ key: video.id, card: {
          id: project.id, title, role: locked ? (en ? "🔒 Coming soon" : "🔒 Próximamente") : "Video",
          poster: locked ? null : projectPoster([video]), video: true, locked, mediaId: video.id,
          editCoverHref: `${editHref}#portada-proyecto`,
          workDate: (video.workDate ?? group?.workDate)?.toISOString().slice(0, 10),
          videoPlayback: !locked && video.videoProvider && video.videoId
            ? { provider: video.videoProvider, videoId: video.videoId, vertical: video.videoVertical ?? undefined } : undefined,
        } });
      }
      for (const group of track === "videos" ? [] : [...project.mediaGroups, { id: "ungrouped", name: en ? "Photos" : "Fotos", nameEn: null, workDate: null, coverImageUrl: null, visibility: "public" }]) {
        const locked = group.visibility === "locked";
        const photos = project.media.filter((media) => media.type === "image" && media.groupId === (group.id === "ungrouped" ? null : group.id));
        if (!photos.length && !locked) continue;
        works.push({ key: `${project.id}:album:${group.id}`, card: {
          id: project.id, title: loc(group.name, group.nameEn, locale), role: en ? "Photo album" : "Álbum de fotos",
          poster: locked ? null : group.coverImageUrl ?? projectPoster(photos), video: false, groupId: group.id, locked,
          coverOwner: locked ? undefined : group.id === "ungrouped" ? `project:${project.id}` : `group:${group.id}`, editCoverHref: editHref,
          workDate: group.workDate?.toISOString().slice(0, 10),
        } });
      }
      return works.length || track ? works : [{ key: project.id, card: {
        ...base, workDate: project.workDate?.toISOString().slice(0, 10),
      } }];
  });
  const byDate = new Map<string, typeof works>();
  for (const work of works) {
    const date = work.card.workDate ?? "";
    const group = byDate.get(date) ?? [];
    group.push(work);
    byDate.set(date, group);
  }
  const dates = [...byDate.keys()].sort((a, b) => b.localeCompare(a));

  return <main className="portfolio-page mx-auto max-w-6xl space-y-7 px-6 py-12">
    <CollaboratorWorkScroll />
    <BackLink href={`/${locale}/colaboradores`}>
      {en ? "All collaborators" : "Todos los colaboradores"}
    </BackLink>
    {admin && <div><AdminEditLink href={`/admin/colaboradores/${id}`} label="Editar colaborador" inline /></div>}
    <h1 className="break-words font-display text-4xl sm:text-6xl">{en ? "Projects with" : "Trabajos con"} {collaborator.name}</h1>
    {dates.length ? dates.map((date) => <section key={date} className="space-y-3">
      <h2 className="border-b border-[var(--glass-border)] pb-2 font-display text-xl">
        {date ? <time dateTime={date}>{formatWorkDate(date, locale)}</time> : (en ? "Undated" : "Sin fecha")}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {byDate.get(date)?.map(({ key, card }) => <WorkTile key={key} work={{ ...card, workDate: undefined }} locale={locale} admin={admin} />)}
      </div>
    </section>) : <p>{en ? "No published projects with this collaborator yet." : "Todavía no hay trabajos publicados con este colaborador."}</p>}
  </main>;
}
