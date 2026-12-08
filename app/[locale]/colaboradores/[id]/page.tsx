import { isPublicAdmin } from "@/lib/public-admin";
import { AdminEditLink } from "@/components/admin-edit-link";
import { getTrackCategories } from "@/lib/portfolio-categories";
import { portfolioTrack, type PortfolioTrack } from "@/lib/portfolio-track";
import { BackLink } from "@/components/back-link";
import { CollaboratorWorkScroll } from "@/components/collaborator-work-scroll";
import { publicCollaboratorWhere } from "@/lib/collaborator-visibility";
import { notFound } from "next/navigation";
import { WorkTile, type WorkCard } from "@/components/selected-work";
import { prisma } from "@/lib/prisma";
import { projectPoster, publicProjectWhere, toWorkCard, workCardSelect } from "@/lib/public-projects";
import { loc, locOrNull } from "@/lib/i18n/content";
import { formatWorkDate } from "@/lib/work-date";
import { InstagramEmbedItem } from "@/components/instagram-embed";
import { protectedCover } from "@/lib/protected-cover";

export const dynamic = "force-dynamic";

export default async function CollaboratorWork({ params, searchParams }: { params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ recorrido?: string }> }) {
  const { locale: language, id } = await params;
  const locale = language === "en" ? "en" : "es";
  const en = locale === "en";
  const track = portfolioTrack((await searchParams).recorrido);
  const admin = await isPublicAdmin();
  const roots = await getTrackCategories();
  const rootIds = [roots.fotos?.id, roots.videos?.id].filter((value): value is string => Boolean(value));
  const collaborator = await prisma.collaborator.findFirst({
    where: { id, ...publicCollaboratorWhere(track) },
    select: {
      name: true,
      instagramCollaborations: {
        where: { post: { section: "feed", ...(track && { OR: [
          { portfolioTrack: null }, { portfolioTrack: { in: [track, "ambos"] } },
        ] }) } },
        orderBy: [{ post: { order: "asc" } }, { postId: "asc" }],
        select: { post: { select: {
          id: true, url: true, caption: true, captionEn: true, coverImageUrl: true,
          fallbackYoutubeId: true, fallbackYoutubeVertical: true, preferYoutube: true,
        } } },
      },
      projects: {
        where: { ...publicProjectWhere(), ...(track ? { categories: { some: {
          categoryId: { in: rootIds }, category: { isComingSoon: false },
        } } } : {}) },
        orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
        select: {
          ...workCardSelect,
          workDate: true,
          categories: { where: { category: { isComingSoon: false } }, select: { categoryId: true } },
          media: {
            where: workCardSelect.media.where,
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
  const instagramPosts = await Promise.all(collaborator.instagramCollaborations.map(async ({ post }) => ({
    id: post.id,
    url: post.url,
    caption: locOrNull(post.caption, post.captionEn, locale),
    coverToken: await protectedCover(post.coverImageUrl, `instagram:${post.id}`).catch(() => null),
    fallbackYoutubeId: track === "fotos" ? null : post.fallbackYoutubeId,
    fallbackYoutubeVertical: post.fallbackYoutubeVertical,
    preferYoutube: track !== "fotos" && post.preferYoutube,
  })));
  const works = collaborator.projects.flatMap((project) => {
      const base = toWorkCard(project, locale);
      const editHref = `/admin/proyectos/${project.id}`;
      const inTrack = (kind: PortfolioTrack) => project.categories.some(({ categoryId }) => categoryId === roots[kind]?.id);
      const videos = !track || inTrack("videos")
        ? project.media.filter((media) => media.type === "video") : [];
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
          track: inTrack("videos") ? "videos" : undefined,
          editCoverHref: `${editHref}#portada-proyecto`,
          workDate: (video.workDate ?? group?.workDate ?? project.workDate)?.toISOString().slice(0, 10),
          videoPlayback: !locked && video.videoProvider && video.videoId
            ? { provider: video.videoProvider, videoId: video.videoId, vertical: video.videoVertical ?? undefined } : undefined,
        } });
      }
      const albums = !track || inTrack("fotos")
        ? [...project.mediaGroups, { id: "ungrouped", name: en ? "Photos" : "Fotos", nameEn: null, workDate: null, coverImageUrl: null, visibility: "public" }] : [];
      for (const group of albums) {
        const locked = group.visibility === "locked";
        const photos = project.media.filter((media) => media.type === "image" && media.groupId === (group.id === "ungrouped" ? null : group.id));
        if (!photos.length && !locked) continue;
        works.push({ key: `${project.id}:album:${group.id}`, card: {
          id: project.id, title: loc(group.name, group.nameEn, locale), role: en ? "Photo album" : "Álbum de fotos",
          poster: locked ? null : group.coverImageUrl ?? projectPoster(photos), video: false, groupId: group.id, locked,
          track: inTrack("fotos") ? "fotos" : undefined,
          coverOwner: locked ? undefined : group.id === "ungrouped" ? `project:${project.id}` : `group:${group.id}`, editCoverHref: editHref,
          workDate: (group.workDate ?? project.workDate)?.toISOString().slice(0, 10),
        } });
      }
      return works.length || track ? works : [{ key: project.id, card: {
        ...base, workDate: project.workDate?.toISOString().slice(0, 10),
      } }];
  });
  const orderedTracks = track === "videos" ? [true, false] : [false, true];
  const sections = orderedTracks.map((video) => {
    const byDate = new Map<string, typeof works>();
    for (const work of works) {
      if (work.card.video !== video) continue;
      const date = work.card.workDate ?? "";
      const group = byDate.get(date) ?? [];
      group.push(work);
      byDate.set(date, group);
    }
    return { video, byDate, dates: [...byDate.keys()].sort((a, b) => b.localeCompare(a)) };
  }).filter(({ dates }) => dates.length);

  return <main className="portfolio-page mx-auto max-w-6xl space-y-7 px-6 py-12">
    <CollaboratorWorkScroll />
    <BackLink href={`/${locale}/colaboradores`}>
      {en ? "All collaborators" : "Todos los colaboradores"}
    </BackLink>
    {admin && <div><AdminEditLink href={`/admin/colaboradores/${id}`} label="Editar colaborador" inline /></div>}
    <h1 className="break-words font-display text-4xl sm:text-6xl">{en ? "Projects with" : "Trabajos con"} {collaborator.name}</h1>
    {sections.map(({ video, byDate, dates }) => <section key={video ? "videos" : "fotos"} className="space-y-5">
      <h2 className="font-display text-2xl">{video ? "Videos" : (en ? "Photo albums" : "Álbumes de fotos")}</h2>
      {dates.map((date) => <div key={date} className="space-y-3">
        <h3 className="border-b border-[var(--glass-border)] pb-2 font-display text-xl">
          {date ? <time dateTime={date}>{formatWorkDate(date, locale)}</time> : (en ? "Undated" : "Sin fecha")}
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {byDate.get(date)?.map(({ key, card }) => <WorkTile key={key} work={{ ...card, workDate: undefined }} locale={locale} admin={admin} sizing={card.videoPlayback?.vertical ? "aspect-[9/16] max-w-72 self-start" : undefined} />)}
        </div>
      </div>)}
    </section>)}
    {instagramPosts.length > 0 && <section className="space-y-5">
      <h2 className="font-display text-2xl">Instagram</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {instagramPosts.map(({ id: postId, ...post }) => <div key={postId} className="relative min-w-0">
          <InstagramEmbedItem {...post} en={en} />
          {admin && <AdminEditLink href={`/admin/instagram#post-${postId}`} label="Editar publicación de Instagram" />}
        </div>)}
      </div>
    </section>}
    {!sections.length && !instagramPosts.length && <p>{en ? "No published projects with this collaborator yet." : "Todavía no hay trabajos publicados con este colaborador."}</p>}
  </main>;
}
