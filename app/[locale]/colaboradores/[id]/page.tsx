import { isAdmin } from "@/lib/private-albums";
import { AdminEditLink } from "@/components/admin-edit-link";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WorkTile, type WorkCard } from "@/components/selected-work";
import { prisma } from "@/lib/prisma";
import { projectPoster, publicProjectWhere, toWorkCard, workCardSelect } from "@/lib/public-projects";
import { loc, locOrNull } from "@/lib/i18n/content";

export const dynamic = "force-dynamic";

export default async function CollaboratorWork({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale: language, id } = await params;
  const locale = language === "en" ? "en" : "es";
  const en = locale === "en";
  const admin = await isAdmin();
  const collaborator = await prisma.collaborator.findUnique({
    where: { id },
    select: {
      name: true,
      projects: {
        where: publicProjectWhere(),
        orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
        select: {
          ...workCardSelect,
          media: {
            select: { ...workCardSelect.media.select, groupId: true, videoTitle: true, videoTitleEn: true, workDate: true, videoVertical: true },
            orderBy: [{ order: "asc" }, { id: "asc" }],
          },
          mediaGroups: { orderBy: [{ order: "asc" }, { id: "asc" }], select: {
            id: true, name: true, nameEn: true, workDate: true, coverImageUrl: true,
          } },
        },
      },
    },
  });
  if (!collaborator) notFound();
  return <main className="portfolio-page mx-auto max-w-6xl space-y-7 px-6 py-12">
    <Link className="inline-flex min-h-11 items-center text-sm text-accent hover:underline" href={`/${locale}/colaboradores`}>
      {en ? "All collaborators" : "Todos los colaboradores"}
    </Link>
    {admin && <div><AdminEditLink href={`/admin/colaboradores/${id}`} label="Editar colaborador" inline /></div>}
    <h1 className="break-words font-display text-4xl sm:text-6xl">{en ? "Projects with" : "Trabajos con"} {collaborator.name}</h1>
    {collaborator.projects.length ? collaborator.projects.map((project) => {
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
      for (const group of [...project.mediaGroups, { id: "ungrouped", name: en ? "Photos" : "Fotos", nameEn: null, workDate: null, coverImageUrl: null }]) {
        const photos = project.media.filter((media) => media.type === "image" && media.groupId === (group.id === "ungrouped" ? null : group.id));
        if (!photos.length) continue;
        works.push({ key: group.id, card: {
          id: project.id, title: loc(group.name, group.nameEn, locale), role: en ? "Photo album" : "Álbum de fotos",
          poster: group.coverImageUrl ?? projectPoster(photos), video: false, groupId: group.id,
          coverOwner: group.id === "ungrouped" ? `project:${project.id}` : `group:${group.id}`, editCoverHref: editHref,
          workDate: group.workDate?.toISOString().slice(0, 10),
        } });
      }
      works.sort((a, b) => (b.card.workDate ?? "").localeCompare(a.card.workDate ?? ""));
      return <section key={project.id} className="space-y-4">
        <h2 className="font-display text-2xl"><Link className="hover:underline" href={`/${locale}/proyecto/${project.id}`}>{base.title}</Link></h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {works.length ? works.map(({ key, card }) => <WorkTile key={key} work={card} locale={locale} admin={admin} />)
            : <WorkTile work={base} locale={locale} admin={admin} />}
        </div>
      </section>;
    }) : <p>{en ? "No published projects with this collaborator yet." : "Todavía no hay trabajos publicados con este colaborador."}</p>}
  </main>;
}
