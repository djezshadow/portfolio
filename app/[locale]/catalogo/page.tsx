import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { WorkTile, type WorkCard } from "@/components/selected-work";
import { trackCategoryId } from "@/lib/portfolio-categories";
import { portfolioMediaType, portfolioTrack } from "@/lib/portfolio-track";
import { prisma } from "@/lib/prisma";
import { projectPoster, publicProjectWhere, toWorkCard, workCardSelect } from "@/lib/public-projects";
import { loc } from "@/lib/i18n/content";

export default async function Catalog({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ recorrido?: string }>;
}) {
  const [{ locale: language }, { recorrido }] = await Promise.all([params, searchParams]);
  const locale = language === "en" ? "en" : "es";
  const en = locale === "en";
  const track = portfolioTrack(recorrido);
  if (!track) notFound();
  const categoryId = await trackCategoryId(track);
  if (!categoryId) notFound();
  const projects = await prisma.project.findMany({
    where: { ...publicProjectWhere(), categories: { some: { categoryId, category: { isComingSoon: false } } } },
    select: {
      ...workCardSelect,
      workDate: true,
      media: {
        ...workCardSelect.media,
        where: { ...workCardSelect.media.where, type: portfolioMediaType(track) },
        select: { ...workCardSelect.media.select, groupId: true, workDate: true },
      },
      mediaGroups: { where: { visibility: { not: "hidden" } }, select: { id: true, name: true, nameEn: true, workDate: true, coverImageUrl: true, visibility: true } },
    },
  });
  const entries = projects.flatMap((project) => {
    const card: WorkCard = { ...toWorkCard(project, locale), track };
    const groups = track === "fotos" ? project.mediaGroups.flatMap((group) => {
      const photos = project.media.filter((item) => item.groupId === group.id);
      const locked = group.visibility === "locked";
      return photos.length || locked ? [{ key: group.id, date: group.workDate ?? project.workDate,
        card: { ...card, title: loc(group.name, group.nameEn, locale), groupId: group.id, locked, poster: locked ? null : group.coverImageUrl ?? projectPoster(photos), coverOwner: locked ? undefined : `group:${group.id}` } }] : [];
    }) : [];
    const remaining = track === "fotos" ? project.media.filter((item) => !item.groupId) : project.media;
    const projectCard = remaining.length ? [{ key: project.id,
      date: track === "videos" ? remaining.reduce((latest, { workDate }) => workDate && (!latest || workDate > latest) ? workDate : latest, project.workDate) : project.workDate,
      card }] : [];
    return [...projectCard, ...groups];
  });
  const years = new Map<number, typeof entries>();
  for (const entry of entries.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0))) {
    const year = entry.date?.getUTCFullYear() ?? 0;
    const items = years.get(year) ?? [];
    items.push(entry);
    years.set(year, items);
  }
  const title = track === "fotos" ? (en ? "Albums" : "Álbumes") : (en ? "Completed work" : "Trabajos realizados");
  return <main className="portfolio-page mx-auto max-w-6xl space-y-8 px-6 py-12">
    <BackLink href={`/${locale}?recorrido=${track}`}>{en ? "Home" : "Inicio"}</BackLink>
    <h1 className="font-display text-4xl sm:text-6xl">{title}</h1>
    {[...years].map(([year, items]) => <section key={year} className="space-y-3">
      <h2 className="border-b border-[var(--glass-border)] pb-2 text-xl">{year || (en ? "Undated" : "Sin fecha")}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ key, date, card }) => <WorkTile key={key} work={{ ...card, workDate: date?.toISOString().slice(0, 10) }} locale={locale} />)}
      </div>
    </section>)}
    {!entries.length && <p>{en ? "No published work yet." : "Todavía no hay trabajos publicados."}</p>}
  </main>;
}
