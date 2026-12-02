import { notFound } from "next/navigation";
import { AdminEditLink } from "@/components/admin-edit-link";
import { isPublicAdmin } from "@/lib/public-admin";
import { BackLink } from "@/components/back-link";
import { WorkTile, type WorkCard } from "@/components/selected-work";
import { trackCategoryId } from "@/lib/portfolio-categories";
import { portfolioMediaType, portfolioTrack } from "@/lib/portfolio-track";
import { prisma } from "@/lib/prisma";
import { toWorkCard, workCardSelect } from "@/lib/public-projects";
import { locOrNull } from "@/lib/i18n/content";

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
  const [projects, settings, admin] = await Promise.all([prisma.project.findMany({
    where: {
      publishedAt: { lte: new Date() },
      ...(track === "videos" ? { isComingSoon: false } : {}),
      categories: { some: { categoryId, category: { isComingSoon: false } } },
    },
    select: {
      ...workCardSelect,
      workDate: true,
      isComingSoon: true,
      comingSoonHint: true,
      comingSoonHintEn: true,
      media: {
        ...workCardSelect.media,
        where: { ...workCardSelect.media.where, type: portfolioMediaType(track) },
        select: { ...workCardSelect.media.select, workDate: true },
      },
      mediaGroups: { where: { visibility: "locked" }, select: { id: true }, take: 1 },
    },
  }),
    track === "fotos" ? prisma.siteSettings.findUnique({ where: { id: "default" }, select: { photoCurrentAlbums: true } }) : null,
    track === "fotos" ? isPublicAdmin() : false,
  ]);
  const entries = projects.flatMap((project) => {
    if (!project.isComingSoon && !project.media.length && !(track === "fotos" && project.mediaGroups.length)) return [];
    const card: WorkCard = { ...toWorkCard(project, locale), track };
    if (project.isComingSoon) {
      card.poster = null;
      card.pausedMessage = locOrNull(project.comingSoonHint, project.comingSoonHintEn, locale) ?? "";
    }
    const date = track === "videos"
      ? project.media.reduce((latest, { workDate }) => workDate && (!latest || workDate > latest) ? workDate : latest, project.workDate)
      : project.workDate;
    return [{ key: project.id, date, card }];
  });
  const byId = new Map(entries.map((entry) => [entry.key, entry]));
  const savedCurrent = settings?.photoCurrentAlbums;
  const current = Array.isArray(savedCurrent) ? [...new Set(savedCurrent)].flatMap((id) => {
    const entry = typeof id === "string" ? byId.get(id) : undefined;
    return entry ? [entry] : [];
  }) : [];
  const currentIds = new Set(current.map(({ key }) => key));
  const years = new Map<number, typeof entries>();
  for (const entry of entries.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0))) {
    if (currentIds.has(entry.key)) continue;
    const year = entry.date?.getUTCFullYear() ?? 0;
    const items = years.get(year) ?? [];
    items.push(entry);
    years.set(year, items);
  }
  const title = track === "fotos" ? (en ? "Albums" : "Álbumes") : (en ? "Completed work" : "Trabajos realizados");
  return <main className="portfolio-page mx-auto max-w-6xl space-y-8 px-6 py-12">
    <BackLink href={`/${locale}?recorrido=${track}`}>{en ? "Home" : "Inicio"}</BackLink>
    <h1 className="font-display text-4xl sm:text-6xl">{title}</h1>
    {admin && <AdminEditLink href="/admin/recorridos?recorrido=fotos#actualidad" label="Editar Actualidad" inline />}
    {current.length > 0 && <section className="space-y-3">
      <h2 className="border-b border-[var(--glass-border)] pb-2 text-xl">{en ? "Ongoing" : "Actualidad"}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {current.map(({ key, card }) => <WorkTile key={key} work={card} locale={locale} />)}
      </div>
    </section>}
    {[...years].map(([year, items]) => <section key={year} className="space-y-3">
      <h2 className="border-b border-[var(--glass-border)] pb-2 text-xl">{year || (en ? "Undated" : "Sin fecha")}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ key, date, card }) => <WorkTile key={key} work={{ ...card, workDate: date?.toISOString().slice(0, 10) }} locale={locale} />)}
      </div>
    </section>)}
    {!entries.length && <p>{en ? "No published work yet." : "Todavía no hay trabajos publicados."}</p>}
  </main>;
}
