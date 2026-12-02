import { includedInTrack, instagramInTrack, portfolioMediaType, type PortfolioTrack } from "@/lib/portfolio-track";
import { trackCategoryId } from "@/lib/portfolio-categories";
import { prisma } from "@/lib/prisma";
import { projectCoverSelect, projectPoster, publicProjectWhere, visibleProjectMediaWhere } from "@/lib/public-projects";

export type AutoSourceType = "project" | "category" | "instagram";

export type AutoCandidate = {
  sourceType: AutoSourceType;
  sourceId: string;
  title: string;
  titleEn: string | null;
  description: string | null;
  descriptionEn: string | null;
  date: Date;
  /// Ruta relativa (sin locale) para lo interno, URL completa para
  /// Instagram (que siempre abre afuera).
  href: string;
  external: boolean;
  imageUrl: string | null;
  /// Marca visual para proyectos incluidos en la selección de Inicio.
  featured: boolean;
};

const LIMIT_PER_SOURCE = 8;

/**
 * Junta lo último de Project/Category/InstagramPost, SIN aplicar
 * overrides todavía — se usa tal cual en el admin (para poder ocultar
 * o corregir cualquiera de estos), y con overrides aplicados para el
 * público (ver getPublicUpdatesFeed más abajo).
 */
export async function getAutoCandidates(track?: PortfolioTrack): Promise<AutoCandidate[]> {
  const categoryId = track ? await trackCategoryId(track) : undefined;
  const [projects, categories, instagramPosts] = await Promise.all([
    prisma.project.findMany({
      where: { ...publicProjectWhere(), ...(track ? { categories: { some: { categoryId, category: { isComingSoon: false } } }, media: { some: { ...visibleProjectMediaWhere, videoVisibility: "public", type: portfolioMediaType(track) } } } : {}) },
      orderBy: { publishedAt: "desc" },
      take: LIMIT_PER_SOURCE,
      include: {
        categories: { where: { categoryId, category: { isComingSoon: false } }, include: { category: true }, take: 1 },
        // Portada si está marcada, si no la primera imagen — mismo
        // criterio que se usa en el resto del sitio para elegir la
        // miniatura de un proyecto.
        media: { where: { ...visibleProjectMediaWhere, videoVisibility: "public", ...(track ? { type: portfolioMediaType(track) } : {}) }, select: projectCoverSelect, orderBy: [{ isThumbnail: "desc" }, { order: "asc" }], take: 1 },
      },
    }),
    prisma.category.findMany({
      where: { isComingSoon: false, id: categoryId },
      orderBy: { createdAt: "desc" },
      take: LIMIT_PER_SOURCE,
    }),
    prisma.instagramPost.findMany({
      orderBy: { createdAt: "desc" },
      take: LIMIT_PER_SOURCE,
    }),
  ]);

  const projectItems: AutoCandidate[] = projects.map((p) => {
    const firstCat = p.categories[0]?.category;
    return {
      sourceType: "project",
      sourceId: p.id,
      title: p.title,
      titleEn: p.titleEn,
      description: firstCat ? `Nuevo proyecto en ${firstCat.name}` : "Nuevo proyecto",
      descriptionEn: firstCat ? `New project in ${firstCat.nameEn || firstCat.name}` : "New project",
      date: p.publishedAt ?? p.createdAt,
      href: `/proyecto/${p.id}`,
      external: false,
      imageUrl: projectPoster(p.media),
      featured: p.featured,
    };
  });

  const categoryItems: AutoCandidate[] = categories.map((c) => ({
    sourceType: "category",
    sourceId: c.id,
    title: c.name,
    titleEn: c.nameEn,
    description: "Nueva categoría",
    descriptionEn: "New category",
    date: c.createdAt,
    href: `/categoria/${c.slug}`,
    external: false,
    imageUrl: c.coverImageUrl,
    featured: false,
  }));

  // OJO: `title` de InstagramPost es una etiqueta PRIVADA para
  // orientarte en el admin (así se documentó cuando se agregó) — nunca
  // la usamos como texto público por default acá, para no filtrar algo
  // que pensaste como nota interna. Si en un caso puntual SÍ querés que
  // se vea, podés pisarlo a mano con el override en /admin/novedades.
  const instagramItems: AutoCandidate[] = instagramPosts.filter((post) => !track || instagramInTrack(post, track)).map((post) => ({
    sourceType: "instagram",
    sourceId: post.id,
    title: "Nuevo post de Instagram",
    titleEn: "New Instagram post",
    description: post.caption,
    descriptionEn: post.captionEn || post.caption,
    date: post.createdAt,
    href: post.url,
    external: true,
    // Solo las destacadas tienen portada propia (coverImageUrl) — los
    // posts de feed se embeben enteros, no tienen una imagen local acá.
    imageUrl: post.coverImageUrl,
    featured: false,
  }));

  return [...projectItems, ...categoryItems, ...instagramItems].sort((a, b) => b.date.getTime() - a.date.getTime());
}

export type ResolvedUpdateItem = {
  showDetail: boolean;
  key: string; // `${sourceType}:${sourceId}` o `manual:${id}`
  title: string;
  description: string | null;
  date: Date;
  href: string;
  external: boolean;
  imageUrl: string | null;
  featured: boolean;
};

/**
 * Versión PÚBLICA: candidatos automáticos con overrides aplicados
 * (ocultos afuera, textos corregidos donde corresponda) + las entradas
 * manuales en el orden definido en el panel, seguidas por las automáticas
 * en orden cronológico inverso.
 * `locale` resuelve qué idioma mostrar.
 */
export async function getPublicUpdatesFeed(locale: string, limit = 12, track?: PortfolioTrack): Promise<ResolvedUpdateItem[]> {
  const isEn = locale === "en";

  const [candidates, overrides, manual] = await Promise.all([
    getAutoCandidates(track),
    prisma.updateFeedOverride.findMany(),
    prisma.updateLogEntry.findMany({ where: { date: { lte: new Date() } }, orderBy: [{ order: "asc" }, { id: "asc" }] }),
  ]);

  const overrideMap = new Map(overrides.map((o) => [`${o.sourceType}:${o.sourceId}`, o]));

  const autoResolved: ResolvedUpdateItem[] = candidates
    .map((c) => {
      const override = overrideMap.get(`${c.sourceType}:${c.sourceId}`);
      if (override?.hidden) return null;
      const title =
        (isEn ? override?.titleOverrideEn : override?.titleOverride) ||
        override?.titleOverride ||
        (isEn && c.titleEn ? c.titleEn : c.title);
      const description =
        (isEn ? override?.descriptionOverrideEn : override?.descriptionOverride) ||
        override?.descriptionOverride ||
        (isEn ? c.descriptionEn : c.description);
      return {
        key: `${c.sourceType}:${c.sourceId}`,
        title,
        description: description ?? null,
        showDetail: Boolean(override?.descriptionOverride || override?.descriptionOverrideEn),
        date: c.date,
        href: c.href,
        external: c.external,
        imageUrl: override?.imageUrlOverride || c.imageUrl,
        featured: c.featured,
      };
    })
    .filter((x): x is ResolvedUpdateItem => x !== null);

  const manualResolved: ResolvedUpdateItem[] = manual.filter((entry) => !track || includedInTrack(entry.portfolioTrack, track)).map((e) => ({
    key: `manual:${e.id}`,
    showDetail: true,
    title: isEn && e.titleEn ? e.titleEn : e.title,
    description: (isEn ? e.descriptionEn || e.description : e.description) ?? null,
    date: e.date,
    href: e.linkUrl ?? "",
    external: !!e.linkUrl && /^https?:/i.test(e.linkUrl),
    imageUrl: e.imageUrl,
    featured: false,
  }));

  return [...manualResolved, ...autoResolved.sort((a, b) => b.date.getTime() - a.date.getTime())].slice(0, limit);
}
