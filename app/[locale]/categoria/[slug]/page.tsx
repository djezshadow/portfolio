import { isCollaboratorVisible } from "@/lib/collaborator-visibility";
import { getTrackCategories } from "@/lib/portfolio-categories";
import { portfolioTrack, portfolioMediaType, trackCategoryPageEnabled, trackCategoryFallback } from "@/lib/portfolio-track";
import { cookies } from "next/headers";
import { Suspense } from "react";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { CategoryView } from "@/components/category-view";
import { ComingSoon } from "@/components/coming-soon";
import { notFound, redirect } from "next/navigation";
import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { getDictionary, type Locale } from "@/lib/i18n/dictionaries";
import { loc, locOrNull } from "@/lib/i18n/content";
import { getVideoThumbnail } from "@/lib/video-url";
import { categoryProjectOrder, publicProjectPhotoWhere } from "@/lib/public-projects";
import { publicProjectMedia } from "@/lib/project-video-visibility";
import { protectedCover } from "@/lib/protected-cover";

function normalizeLocale(raw: string): Locale {
  return raw === "en" ? "en" : "es";
}

// Esta ruta ya es dinámica por naturaleza (lee cookies para el preview del
// admin y las categorías se crean/borran en vivo desde el CMS), así que no
// tiene sentido pre-generar rutas estáticas en build time — eso obligaba a
// consultar la base durante el build de Vercel, un paso donde a veces las
// env vars no están garantizadas de la misma forma que en runtime.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params, searchParams,
}: {
  params: Promise<{ slug: string; locale: string }>;
  searchParams: Promise<{ recorrido?: string }>;
}): Promise<Metadata> {
  const { slug, locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const category = await prisma.category.findUnique({
    where: { slug },
    include: {
      projects: {
        orderBy: categoryProjectOrder,
        where: { project: { publishedAt: { lte: new Date() }, isComingSoon: false } },
        include: { project: { include: { media: { where: publicProjectPhotoWhere } } } },
        take: 1,
      },
    },
  });

  if (!category) return {};

  if (category.isComingSoon) {
    return { title: "?", description: "…" };
  }

  const name = loc(category.name, category.nameEn, locale);
  const title = locOrNull(category.metaTitle, category.metaTitleEn, locale) || `${name} — DJEZSHADOW®`;
  const description =
    locOrNull(category.metaDescription, category.metaDescriptionEn, locale) ||
    `Proyectos de ${name} filmados y editados por DJEZSHADOW.`;
  const ogMedia = category.projects[0]?.project.media.find((m) => m.type === "image");
  const ogImage = ogMedia && `/api/media/${ogMedia.id}?w=800`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: ogImage ? [{ url: ogImage }] : undefined,
    },
  };
}

export default async function CategoryPage({
  params, searchParams,
}: {
  params: Promise<{ slug: string; locale: string }>;
  searchParams: Promise<{ recorrido?: string }>;
}) {
  const { slug, locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const dict = getDictionary(locale);

  const track = portfolioTrack((await searchParams).recorrido);
  const [roots, settings] = await Promise.all([
    getTrackCategories(),
    prisma.siteSettings.findUnique({ where: { id: "default" }, select: { portfolioEntranceDesign: true } }),
  ]);
  if (track && roots[track]?.slug !== slug) notFound();
  const categoryTrack = track ?? (["fotos", "videos"] as const).find((key) => roots[key]?.slug === slug);
  const design = settings?.portfolioEntranceDesign;
  if (categoryTrack && !trackCategoryPageEnabled(design, categoryTrack)) {
    redirect(trackCategoryFallback(locale, categoryTrack, design).href);
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const isAdmin = token ? await verifySessionToken(token) : false;

  const category = await prisma.category.findUnique({
    where: { slug },
    include: {
      style: true,
      projects: {
        orderBy: categoryProjectOrder,
        // Un visitante normal solo ve proyectos ya publicados (publishedAt <= ahora).
        // Un admin logueado ve todo, incluyendo borradores/programados (vista previa).
        where: isAdmin ? {} : { project: { publishedAt: { lte: new Date() } } },
        include: {
          project: {
            include: {
              media: { orderBy: { order: "asc" } },
              mediaGroups: { orderBy: { order: "asc" } },
              collaborator: true,
            },
          },
        },
      },
    },
  });

  if (!category) notFound();

  // Item #47: categoría "incógnita" — muestra un coming soon con pistas en vez
  // de los proyectos, salvo que seas vos mismo logueado como admin (preview).
  if (category.isComingSoon && !isAdmin) {
    const hint = locOrNull(category.easterEggMessage, category.easterEggMessageEn, locale);
    return <ComingSoon hint={hint} dict={dict} />;
  }

  const publicMediaCategory = {
    ...category,
    projects: category.projects.filter(({ project }) => !track || publicProjectMedia(project.media, project.mediaGroups).some((item) => item.type === portfolioMediaType(track)) || track === "fotos" && project.mediaGroups.some((group) => group.visibility === "locked")).map(({ project, ...entry }) => ({
      ...entry,
      project: {
        ...project,
        collaborator: isCollaboratorVisible(project.collaborator, track) ? project.collaborator : null,
        mediaGroups: project.mediaGroups.filter((group) => group.visibility !== "hidden" && (!track || group.visibility === "locked" && track === "fotos" || project.media.some((item) => item.groupId === group.id && item.type === portfolioMediaType(track) && item.videoVisibility !== "hidden" && !item.moderationHiddenAt))).map((group) =>
          group.visibility === "locked" ? { ...group, coverImageUrl: null } : group),
        media: !isAdmin && project.isComingSoon ? [] : publicProjectMedia(project.media, project.mediaGroups).filter((item) => !track || item.type === portfolioMediaType(track)).map((media) => ({
          ...media,
          url: media.type === "image" && media.url ? `/api/media/${media.id}` : "",
        })),
      },
    })),
  };
  const coverTokens = Object.fromEntries(await Promise.all(publicMediaCategory.projects.map(async ({ project }) => {
    const available = project.media.filter((item) => item.videoVisibility === "public");
    const media = available.find((item) => item.isThumbnail) ?? available[0];
    const source = media?.type === "image" && media.url
      ? `/api/project-cover/${media.id}?size=card`
      : media?.videoProvider && media.videoId ? getVideoThumbnail(media.videoProvider, media.videoId) : null;
    return [project.id, await protectedCover(source, `project:${project.id}`)];
  })));
  const groupCoverTokens = Object.fromEntries(await Promise.all(
    publicMediaCategory.projects.flatMap(({ project }) => project.mediaGroups.map(async (group) =>
      [group.id, group.visibility === "public" ? await protectedCover(group.coverImageUrl, `group:${group.id}`) : null]
    ))
  ));

  return (
    <Suspense fallback={null}>
      <CategoryView category={publicMediaCategory} coverTokens={coverTokens} groupCoverTokens={groupCoverTokens} isPreview={isAdmin} dict={dict} locale={locale} />
    </Suspense>
  );
}
