import { isCollaboratorVisible } from "@/lib/collaborator-visibility";
import { getTrackCategories } from "@/lib/portfolio-categories";
import { portfolioTrack, portfolioMediaType, trackCategoryPageEnabled, trackCategoryFallback } from "@/lib/portfolio-track";
import type { Metadata } from "next";
import Link from "@/components/portfolio-link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ProjectMedia } from "@/components/project-media";
import { formatDateRange } from "@/lib/date-range";
import { formatWorkDate, isWorkDate, projectMediaWorkDate } from "@/lib/work-date";
import { loc, locOrNull } from "@/lib/i18n/content";
import { prisma } from "@/lib/prisma";
import { projectCoverSelect, projectPoster, publicProjectWhere } from "@/lib/public-projects";
import { isPublicAdmin } from "@/lib/public-admin";
import { ProjectQuickEdit } from "@/components/project-quick-edit";
import { protectedCover } from "@/lib/protected-cover";
import { publicProjectMedia } from "@/lib/project-video-visibility";
import { ProtectedCover } from "@/components/protected-cover";
import { relatedNotices } from "@/lib/related-work";

type Props = { params: Promise<{ locale: string; id: string }> };
type PageProps = Props & { searchParams: Promise<{ media?: string | string[]; album?: string | string[]; editar?: string; recorrido?: string; fecha?: string }> };
export const dynamic = "force-dynamic";

const findProject = cache((id: string) => prisma.project.findFirst({
  where: { id, ...publicProjectWhere() },
  include: {
    collaborator: { select: { id: true, name: true, portfolioVisibility: true } },
    categories: { where: { category: { isComingSoon: false } }, include: { category: true } },
    media: {
      orderBy: [{ order: "asc" }, { id: "asc" }],
      select: {
        ...projectCoverSelect,
        url: true, groupId: true, isThumbnail: true, bakedThumbUrl: true, bakedFullUrl: true,
        altText: true, altTextEn: true, photoTitle: true, photoTitleEn: true,
        videoVertical: true, videoTitle: true, videoTitleEn: true, workDate: true,
        exifCamera: true, exifAperture: true, exifShutterSpeed: true, exifIso: true, exifFps: true,
      },
    },
    mediaGroups: { orderBy: { order: "asc" } },
  },
}));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, locale: language } = await params;
  const locale = language === "en" ? "en" : "es";
  const project = await findProject(id);
  if (!project) return {};
  const title = loc(project.title, project.titleEn, locale);
  const description = locOrNull(project.description, project.descriptionEn, locale) ?? undefined;
  const poster = projectPoster(publicProjectMedia(project.media, project.mediaGroups), "feature");
  return { title, description, openGraph: { title, description, images: poster ? [poster] : undefined } };
}

export default async function ProjectPage({ params, searchParams }: PageProps) {
  const { id, locale: language } = await params;
  const locale = language === "en" ? "en" : "es";
  const en = locale === "en";
  const [project, admin, { media: requested, album, editar, recorrido, fecha }] = await Promise.all([findProject(id), isPublicAdmin(), searchParams]);
  if (!project) notFound();
  const track = portfolioTrack(recorrido);
  const collaborator = isCollaboratorVisible(project.collaborator, track) ? project.collaborator : null;
  const [roots, settings] = await Promise.all([
    getTrackCategories(),
    prisma.siteSettings.findUnique({ where: { id: "default" }, select: { portfolioEntranceDesign: true } }),
  ]);
  const categoryId = track ? roots[track]?.id : undefined;
  if (track && !project.categories.some(({ category }) => category.id === categoryId)) notFound();
  const workDay = isWorkDate(fecha) ? fecha : undefined;
  const displayDate = workDay ?? project.workDate;
  const groupDates = new Map(project.mediaGroups.map((group) => [group.id, group.workDate]));
  const visibleMedia = publicProjectMedia(project.media, project.mediaGroups)
    .filter((item) => !track || item.type === portfolioMediaType(track))
    .filter((item) => !workDay || (item.videoVisibility === "public" &&
      projectMediaWorkDate(item.type, item.workDate, groupDates.get(item.groupId ?? ""), project.workDate)?.toISOString().slice(0, 10) === workDay));
  const requestedGroup = project.mediaGroups.find((group) => group.id === album);
  const lockedAlbum = !workDay && track !== "videos" && requestedGroup?.visibility === "locked";
  const albumId = typeof album === "string" && (
    lockedAlbum || (album === "ungrouped" || requestedGroup?.visibility === "public") &&
      visibleMedia.some((item) => item.groupId === (album === "ungrouped" ? null : album) && item.type === "image")
  ) ? album : undefined;
  const direct = typeof requested === "string" ? visibleMedia.find((item) => item.id === requested &&
    (item.videoVisibility === "locked" || (item.type === "image" ? Boolean(item.url) : Boolean(item.videoProvider && item.videoId)))) : undefined;
  const title = loc(project.title, project.titleEn, locale);
  const role = locOrNull(project.role, project.roleEn, locale);
  const description = locOrNull(project.description, project.descriptionEn, locale);
  const behindScenes = locOrNull(project.behindScenes, project.behindScenesEn, locale);
  const category = track ? project.categories.find(({ category }) => category.id === categoryId)?.category : project.categories[0]?.category;
  const categoryTrack = track ?? (category && (["fotos", "videos"] as const).find((key) => roots[key]?.id === category.id));
  const notices = await relatedNotices(project.relatedWorks, locale, track ? [track] : ["fotos", "videos"]);
  const design = settings?.portfolioEntranceDesign;
  const fallback = categoryTrack && !trackCategoryPageEnabled(design, categoryTrack)
    ? trackCategoryFallback(locale, categoryTrack, design) : undefined;
  const backHref = fallback?.href ?? (category ? `/${locale}/categoria/${category.slug}` : `/${locale}`);
  const backLabel = fallback?.catalog
    ? categoryTrack === "fotos" ? (en ? "Albums" : "Álbumes") : (en ? "Completed work" : "Trabajos realizados")
    : !fallback && category ? loc(category.name, category.nameEn, locale) : (en ? "Home" : "Inicio");
  const poster = projectPoster([...visibleMedia].sort((a, b) => Number(b.isThumbnail) - Number(a.isThumbnail)), "feature");
  const cover = await protectedCover(poster, `project:${id}`);
  const groups = await Promise.all(project.mediaGroups.filter((group) => group.visibility !== "hidden" &&
    (visibleMedia.some((item) => item.groupId === group.id) || (!workDay && (!track || track === "fotos" && group.visibility === "locked")))).map(async (group) => ({
    id: group.id, name: loc(group.name, group.nameEn, locale),
    locked: group.visibility === "locked",
    coverToken: group.visibility === "public" ? await protectedCover(group.coverImageUrl ?? projectPoster(visibleMedia.filter((item) => item.groupId === group.id)), `group:${group.id}`) : null,
    workDate: group.workDate?.toISOString().slice(0, 10),
    editHref: admin ? `/admin/proyectos/${id}#subcategoria-${group.id}` : undefined,
  })));
  const photos = admin ? project.media.filter((item) => item.type === "image" && item.url).map((item, index) => ({
    id: item.id, label: item.altText || `Foto ${index + 1}`, selected: item.isThumbnail,
    src: item.bakedThumbUrl || `/api/media/${item.id}?w=200`,
  })) : [];
  const fields = {
    title: project.title, titleEn: project.titleEn, role: project.role, roleEn: project.roleEn,
    description: project.description, descriptionEn: project.descriptionEn,
    behindScenes: project.behindScenes, behindScenesEn: project.behindScenesEn,
  };
  return <article className="portfolio-page mx-auto max-w-6xl space-y-8 px-6 py-10 sm:space-y-12">
    <BackLink href={backHref}>{backLabel}</BackLink>
    <header className="grid items-center gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      {cover && <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-neutral-900">
        <ProtectedCover token={cover} eager className="absolute inset-0 h-full w-full object-cover" />
        {admin && <ProjectQuickEdit id={id} fields={fields} photos={photos} cover />}
      </div>}
      <div className="space-y-4">
        {admin && <ProjectQuickEdit id={id} fields={fields} photos={photos} initiallyOpen={editar === "ficha"} />}
        {role && <p className="font-mono text-xs uppercase tracking-widest text-accent">{role}</p>}
        <h1 className="break-words font-display text-4xl leading-tight sm:text-6xl">{title}</h1>
        {displayDate && <time dateTime={workDay ?? project.workDate?.toISOString().slice(0, 10)} className="block font-mono text-xs text-[var(--ink-muted)]">
          {formatWorkDate(displayDate, locale)}
        </time>}
        {workDay && <Link className="glass inline-flex min-h-11 items-center rounded-full px-4 text-sm"
          href={`/${locale}/proyecto/${id}${track ? `?recorrido=${track}` : ""}`}>
          {en ? "See the full project" : "Ver el trabajo completo"}
        </Link>}
        {description && <p className="whitespace-pre-line text-[var(--ink-muted)]">{description}</p>}
        {collaborator && <Link className="inline-flex min-h-11 items-center underline" href={`/${locale}/colaboradores/${collaborator.id}`}>
          {en ? "With" : "Con"} {collaborator.name}
        </Link>}
      </div>
    </header>
    {workDay && visibleMedia.length === 0 && <p>{en ? "There is no published work for this date." : "No hay trabajos publicados en esta fecha."}</p>}
    <ProjectMedia key={JSON.stringify([requested, album, track, workDay])} en={en} directMediaId={direct?.id} directGroupId={albumId}
      notices={notices} noticeTrack={categoryTrack} noticeWorkDate={project.workDate?.toISOString().slice(0, 10)}
      spotlight={{ videoId: project.spotlightVideoId, size: project.spotlightVideoSize, editId: admin ? id : undefined }} project={{
      title, role, description, collaboratorName: collaborator?.name,
      editHref: admin ? `/admin/proyectos/${id}#datos-proyecto` : undefined,
      dateLabel: displayDate ? formatWorkDate(displayDate, locale)
        : formatDateRange(project.dateStart, project.dateEnd, project.isOngoing, locale),
      media: visibleMedia.map(({ url, altText, altTextEn, ...media }) => ({
        ...media, url: media.type === "image" && url ? `/api/media/${media.id}` : "",
        alt: locOrNull(altText, altTextEn, locale) || undefined,
      })),
      groups,
    }} />
    {behindScenes && <section className="max-w-3xl border-t border-[var(--glass-border)] pt-6">
      <h2 className="mb-3 font-display text-3xl">{en ? "Behind the scenes" : "Detrás de cámara"}</h2>
      <p className="whitespace-pre-line text-[var(--ink-muted)]">{behindScenes}</p>
    </section>}
  </article>;
}
