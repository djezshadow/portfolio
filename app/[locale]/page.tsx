import { portfolioHomeSettings } from "@/lib/portfolio-home-settings";
import { getTrackCategories, trackCategoryId } from "@/lib/portfolio-categories";
import { isPublicAdmin } from "@/lib/public-admin";
import { protectedCover } from "@/lib/protected-cover";
import { AdminEditLink } from "@/components/admin-edit-link";
import { readSelectedEntries, readSelectedWorkCueSize, readSelectedWorkFullscreen, readSelectedWorkLayout, readSelectedWorkScale, type SelectedEntry, type SelectedWorkCueSize, type SelectedWorkLayout } from "@/lib/selected-entries";
import { SelectedWork, type WorkCard } from "@/components/selected-work";
import { ReelTrigger } from "@/components/reel-trigger";
import { categoryProjectOrder, projectPoster, publicProjectWhere, toWorkCard, workCardSelect } from "@/lib/public-projects";
import { parseVideoUrl, type ParsedVideo } from "@/lib/video-url";
import type { ReactNode } from "react";
import { Carousel, type CarouselItem, type CarouselPreset, type CarouselStyleConfig } from "@/components/carousel";
import { Reveal } from "@/components/reveal";
import { CollaboratorCard } from "@/components/collaborator-card";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n/dictionaries";
import { loc, locOrNull } from "@/lib/i18n/content";
import { getSiteSettings } from "@/lib/site-settings";
import { activeFestiveBanner, festiveTitle, visitorTimeZone } from "@/lib/festive-title";
import { headers } from "next/headers";
import { getFestivePreview } from "@/lib/festive-preview";
import { FestiveBanner } from "@/components/festive-banner";
import { SiteLogo } from "@/components/site-logo";
import { getProfile } from "@/lib/profile";
import { CvDownloadLink } from "@/components/cv-download-link";
import { getCollaboratorTypes } from "@/lib/collaborator-types";
import { InstagramFeed, type InstagramPostItem } from "@/components/instagram-feed";
import { UpdatesFeed, type UpdateFeedItem } from "@/components/updates-feed";
import { getPublicUpdatesFeed } from "@/lib/updates-feed";

// Sin esto, Vercel puede servir una versión en caché vieja de la home
// después de guardar cambios en Configuración (hero, carrusel, portadas de
// categoría) — es la causa de "cambio el estilo del carrusel y no pasa
// nada". El resto de las páginas que dependen de SiteSettings ya la tenían.
//
// Había intentado hacer esto togglable con una variable de entorno
// (OPTIMIZE_ISR) para ISR — Next.js NO lo permite: `revalidate`/
// `dynamic` son "route segment config" y los analiza de forma estática
// (sin ejecutar el archivo), así que solo aceptan un valor literal
// escrito directo, nunca un ternario ni nada calculado en tiempo de
// build o de request. Por eso quedó reventado el build. Vuelve a la
// versión de siempre — la otra optimización (lib/site-settings.ts) no
// tiene este problema porque es una función común, no config de ruta.
export const dynamic = "force-dynamic";

import { instagramInTrack, portfolioMediaType, portfolioTrack, type PortfolioTrack } from "@/lib/portfolio-track";
import { publicCollaboratorWhere } from "@/lib/collaborator-visibility";
import NativeLink from "next/link";
import { ProtectedCover } from "@/components/protected-cover";
import { PortfolioAccessibility } from "@/components/portfolio-accessibility";
import { ThemeToggle } from "@/components/theme-toggle";

async function getFeaturedCategories(locale: Locale, admin: boolean): Promise<{ items: CarouselItem[]; live: boolean }> {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { order: "asc" },
      include: { _count: { select: { projects: { where: { project: { publishedAt: { lte: new Date() }, isComingSoon: false } } } } } },
    });
    if (categories.length === 0) return { items: [], live: false };

    const items = await Promise.all(categories.map(async (c, i) => {
      return {
        id: c.id,
        code: `SC-${String(i + 1).padStart(2, "0")}`,
        title: loc(c.name, c.nameEn, locale),
        subtitle: `${c._count.projects} ${locale === "en" ? "projects" : "proyectos"}`,
        coverToken: await protectedCover(c.coverImageUrl, `category:${c.id}`),
        editHref: admin ? `/admin/categorias/${c.id}#portada` : undefined,
        coverTextDark: c.coverTextDark,
        href: c.isComingSoon ? undefined : `/${locale}/categoria/${c.slug}`,
        isComingSoon: c.isComingSoon,
        hint: locOrNull(c.comingSoonHint, c.comingSoonHintEn, locale),
      };
    }));
    return { items, live: true };
  } catch {
    return { items: [], live: false };
  }
}

async function getTrackProjects(categoryId: string, track: PortfolioTrack, locale: Locale, admin: boolean, options: {
  selection: unknown; groups: unknown; limit: unknown;
}) {
  const selectedProjects = Array.isArray(options.selection) ? new Set(options.selection) : null;
  const selectedGroups = track === "fotos" && selectedProjects && Array.isArray(options.groups) ? options.groups : [];
  const limit = typeof options.limit === "number" && Number.isInteger(options.limit) && options.limit >= 1 && options.limit <= 5
    ? options.limit : 5;
  try {
    const rows = await prisma.projectCategory.findMany({
      where: { categoryId, category: { isComingSoon: false }, project: publicProjectWhere() },
      orderBy: categoryProjectOrder,
      select: { project: { select: {
        ...workCardSelect, media: { ...workCardSelect.media,
          where: { ...workCardSelect.media.where, type: portfolioMediaType(track) },
          select: { ...workCardSelect.media.select, groupId: true } },
        mediaGroups: {
          where: { id: { in: selectedGroups }, visibility: "public" },
          select: { id: true, name: true, nameEn: true, coverImageUrl: true },
          orderBy: [{ order: "asc" }, { id: "asc" }],
        },
      } } },
    });
    const cards = rows.flatMap(({ project }) => {
      const href = `/${locale}/proyecto/${project.id}?recorrido=${track}`;
      const editor = `/admin/proyectos/${project.id}?recorrido=${track}`;
      const subtitle = locOrNull(project.role, project.roleEn, locale) ?? undefined;
      const albums = project.mediaGroups.flatMap((group) => {
        const photo = projectPoster(project.media.filter((item) => item.groupId === group.id));
        if (!photo) return [];
        return [{
          id: group.id, title: loc(group.name, group.nameEn, locale), subtitle: loc(project.title, project.titleEn, locale),
          poster: group.coverImageUrl ?? photo, owner: `group:${group.id}`, href: `${href}&album=${encodeURIComponent(group.id)}`,
          editHref: admin ? `${editor}#subcategoria-${group.id}` : undefined,
        }];
      });
      if (!project.media.length || (selectedProjects && !selectedProjects.has(project.id))) return albums;
      return [{
        id: project.id, title: loc(project.title, project.titleEn, locale), subtitle, href,
        poster: projectPoster(project.media), owner: `project:${project.id}`,
        editHref: admin ? `${editor}#portada-proyecto` : undefined,
      }, ...albums];
    });
    const items: CarouselItem[] = await Promise.all(cards.slice(0, limit).map(async ({ poster, owner, ...card }, index) => ({
      ...card, code: String(index + 1).padStart(2, "0"),
      coverToken: await protectedCover(poster, owner),
    })));
    return { items, live: items.length > 0 };
  } catch (error) {
    console.error("No se pudieron cargar los proyectos del recorrido", track, error);
    return { items: [], live: false };
  }
}

export default async function Home({ params, searchParams }: {
  params: Promise<{ locale: string }>; searchParams: Promise<{ recorrido?: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale: Locale = rawLocale === "en" ? "en" : "es";
  const dict = getDictionary(locale);
  const admin = await isPublicAdmin();
  const [query, settings, preview] = await Promise.all([searchParams, getSiteSettings().catch(() => null), getFestivePreview()]);
  const timeZone = visitorTimeZone((await headers()).get("x-vercel-ip-timezone"));
  const greeting = preview
    ? { title: festiveTitle(locale, preview, new Date(), timeZone), preset: preview.festivePreset, design: preview.festiveDesign }
    : activeFestiveBanner(locale, settings, new Date(), timeZone);
  const festiveHeading = greeting?.title && <FestiveBanner title={greeting.title} preset={greeting.preset} design={greeting.design} />;
  const track = portfolioTrack(query.recorrido);
  if (settings?.splitPortfolioEnabled && !track) {
    const [{ items: covers }, roots] = await Promise.all([getFeaturedCategories(locale, admin), getTrackCategories().catch(() => null)]);
    const saved = settings.portfolioEntranceDesign;
    const design = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    const privatePosition = design.privatePosition;
    const privateLink = design.showPrivate === true && <NativeLink href={`/${locale}/privado`} className="glass glass-distort flex min-h-11 w-fit shrink-0 items-center self-center rounded-full px-5 text-sm">{locale === "en" ? "Private" : "Privado"}</NativeLink>;
    const choices = (["fotos", "videos"] as const).map((kind) => {
      const cover = covers.find((item) => item.id === roots?.[kind]?.id);
      const custom = design[kind === "fotos" ? "photoCover" : "videoCover"];
      return { kind, cover, custom: typeof custom === "string" ? custom : null, label: kind === "fotos" ? (locale === "en" ? "Photos" : "Fotos") : "Videos" };
    });
    return <section data-portfolio-entrance className="portfolio-page mx-auto max-w-6xl px-5 py-8 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-center gap-3 sm:hidden">
        <NativeLink className="glass rounded-full px-4 py-2 text-sm" href={locale === "en" ? "/es" : "/en"}>{locale === "en" ? "ES" : "EN"}</NativeLink>
        <PortfolioAccessibility en={locale === "en"} />
        <ThemeToggle />
      </div>
      {festiveHeading}
      <div className={`flex flex-col gap-4 ${privatePosition === "left" || privatePosition === "right" ? "sm:flex-row" : ""}`}>
      {(privatePosition === "left" || privatePosition === "top") && privateLink}
      <div className={`grid flex-1 gap-4 ${design.layout === "stack" ? "" : "sm:grid-cols-2"}`}>
        {choices.map(({ kind, cover, custom, label }) => <NativeLink key={kind} href={`/${locale}?recorrido=${kind}`}
          className={`group relative isolate flex overflow-hidden rounded-3xl bg-neutral-900 p-5 text-white sm:p-8 ${design.style === "minimal" ? "items-center justify-center" : design.style === "cinema" ? "items-end" : "glass glass-distort items-end"} ${design.size === "small" ? "min-h-40 sm:min-h-[30svh]" : design.size === "large" ? "min-h-72 sm:min-h-[70svh]" : "min-h-56 sm:min-h-[min(60svh,42rem)]"}`}>
          {custom && <img src={custom} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />}
          {!custom && cover?.coverToken && <ProtectedCover token={cover.coverToken} eager className="absolute inset-0 -z-20 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />}
          <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
          <span className={`flex items-center gap-4 rounded-full px-5 py-2 font-display text-2xl ${design.style === "cinema" ? "bg-black/65" : design.style === "minimal" ? "bg-black/35" : "border border-white/25 bg-black/25 backdrop-blur-md"}`}>{label}<span aria-hidden="true">↗</span></span>
        </NativeLink>)}
      </div>
      {privatePosition !== "left" && privatePosition !== "top" && privateLink}
      </div>
      {admin && <div className="mt-4"><AdminEditLink href="/admin/recorridos" label="Editar recorridos" inline /></div>}
    </section>;
  }
  const categoryId = track ? await trackCategoryId(track) : undefined;
  const entrance = settings?.portfolioEntranceDesign;
  const design = entrance && typeof entrance === "object" && !Array.isArray(entrance) ? entrance : {};
  const { items, live } = track
    ? await getTrackProjects(categoryId ?? "", track, locale, admin, {
        selection: design[track === "fotos" ? "photoCatalogProjects" : "videoCatalogProjects"],
        groups: design.photoCarouselGroups,
        limit: design[track === "fotos" ? "photoCarouselLimit" : "videoCarouselLimit"],
      })
    : await getFeaturedCategories(locale, admin);
  const projectSectionTitle = track === "fotos" ? (locale === "en" ? "Albums" : "Álbumes")
    : track === "videos" ? (locale === "en" ? "Completed work" : "Trabajos realizados")
    : (locale === "en" ? "Categories" : "Categorías");

  let heroTitle1: string = dict.hero.title1;
  let heroTitle2Hidden = false;
  let heroTitle2: string = dict.hero.title2;
  let heroSubtitle: string = dict.hero.subtitle;
  let heroKicker: string = dict.hero.reel;
  let heroKickerShowTimecode = true;
  let carouselPreset: CarouselPreset = "cards";
  let carouselStyle: CarouselStyleConfig = {};
  let homeAlign: "left" | "center" | "right" = "left";
  let embeddedLogo: { noirUrl: string | null; neonUrl: string | null; size: number; sizeMobile: number } | null = null;
  let cvEnabled = false;
  let instagramEnabled = false;
  let instagramHandle: string | null = null;
  let instagramTitle: string = "";
  let updatesFeedEnabled = false;
  let updatesFeedTitle: string = "";
  let updatesFeedVisible: number = 3;
  let reel: ParsedVideo | null = null;
  let selectedEntries: SelectedEntry[] = [];
  let selectedWorkLayout: SelectedWorkLayout = "editorial";
  let selectedWorkCueSize: SelectedWorkCueSize = "medium";
  let selectedWorkFullscreen = true;
  let selectedWorkScale = readSelectedWorkScale(null, track);
  let homeSectionOrder: string | null = null;
  try {
    const profile = await getProfile();
    if (!settings) throw new Error("Configuración no disponible");
    const selection = (track === "fotos" ? settings.photoSelectedWork : track === "videos" ? settings.videoSelectedWork : null) ?? settings.selectedWorkEntries;
    cvEnabled = profile.cvEnabled;
    const homeSettings = portfolioHomeSettings(settings, track);
    reel = track === "fotos" ? null : parseVideoUrl(homeSettings.showreelUrl ?? "");
    selectedEntries = readSelectedEntries(selection);
    selectedWorkLayout = readSelectedWorkLayout(selection);
    selectedWorkCueSize = readSelectedWorkCueSize(selection);
    selectedWorkFullscreen = readSelectedWorkFullscreen(selection);
    selectedWorkScale = readSelectedWorkScale(selection, track);
    heroTitle1 = locOrNull(homeSettings.heroTitle1, homeSettings.heroTitle1En, locale) || dict.hero.title1;
    heroTitle2Hidden = homeSettings.heroTitle2Hidden;
    heroTitle2 = locOrNull(homeSettings.heroTitle2, homeSettings.heroTitle2En, locale) || dict.hero.title2;
    heroSubtitle = locOrNull(homeSettings.heroSubtitle, homeSettings.heroSubtitleEn, locale) || dict.hero.subtitle;
    heroKicker = locOrNull(homeSettings.heroKicker, homeSettings.heroKickerEn, locale) || dict.hero.reel;
    heroKickerShowTimecode = homeSettings.heroKickerShowTimecode;
    const validPresets: CarouselPreset[] = ["cards", "minimal", "stack", "filmstrip", "editorial", "marquee", "split", "polaroid"];
    if (validPresets.includes(homeSettings.carouselPreset as CarouselPreset)) {
      carouselPreset = homeSettings.carouselPreset as CarouselPreset;
    }
    carouselStyle = {
      itemSize: (homeSettings.carouselItemSize as "sm" | "md" | "lg") || "md",
      gap: homeSettings.carouselGap,
      background: (homeSettings.carouselBackground as "transparent" | "surface") || "transparent",
      shadow: homeSettings.carouselShadow,
      glass: homeSettings.carouselGlass,
      align: ["left", "center", "right"].includes(homeSettings.carouselAlign)
        ? (homeSettings.carouselAlign as "left" | "center" | "right")
        : "left",
    };
    if (["left", "center", "right"].includes(homeSettings.homeAlign)) {
      homeAlign = homeSettings.homeAlign as "left" | "center" | "right";
    }
    if (!settings.logoFloating) {
      embeddedLogo = {
        noirUrl: settings.logoNoirUrl,
        neonUrl: settings.logoNeonUrl,
        size: settings.logoSize,
        sizeMobile: settings.logoSizeMobile,
      };
    }
    if (settings.instagramFeedEnabled) {
      instagramEnabled = true;
      instagramHandle = settings.instagramHandle;
      instagramTitle = locOrNull(settings.instagramFeedTitle, settings.instagramFeedTitleEn, locale) || dict.instagram.label;
    }
    if (settings.updatesFeedEnabled) {
      updatesFeedEnabled = true;
      updatesFeedTitle =
        locOrNull(settings.updatesFeedTitle, settings.updatesFeedTitleEn, locale) ||
        (locale === "en" ? "What's new" : "Novedades");
      updatesFeedVisible = settings.updatesFeedVisible;
    }
    homeSectionOrder = homeSettings.homeSectionOrder;
  } catch {
    // sin DB disponible, seguimos con los textos por defecto del diccionario
  }

  let work: WorkCard[] = [];
  try {
    if (selectedEntries.length) {
      const projectIds = selectedEntries.filter(({ kind }) => kind === "project").map(({ value }) => value);
      const instagramIds = selectedEntries.filter(({ kind }) => kind === "instagram").map(({ value }) => value);
      const [projects, instagram] = await Promise.all([
        projectIds.length ? prisma.project.findMany({
          where: { ...publicProjectWhere(), id: { in: projectIds }, ...(track ? { categories: { some: { categoryId, category: { isComingSoon: false } } } } : {}) }, select: { ...workCardSelect, media: { ...workCardSelect.media, where: { ...workCardSelect.media.where, ...(track ? { type: portfolioMediaType(track) } : {}) } } },
        }) : [],
        instagramIds.length ? prisma.instagramPost.findMany({
          where: { id: { in: instagramIds }, section: "feed" }, select: { id: true, url: true, coverImageUrl: true, fallbackYoutubeId: true, portfolioTrack: true },
        }) : [],
      ]);
      work = selectedEntries.flatMap<WorkCard>((entry, index) => {
        const selectedTitle = locale === "en" ? entry.titleEn || entry.title : entry.title;
        if (entry.kind === "project") {
          const project = projects.find(({ id }) => id === entry.value);
          if (!project || track && !project.media.length) return [];
          const card = toWorkCard(project, locale, index === 0 ? "feature" : undefined);
          const target = project.media.find(({ id, videoVisibility }) => id === entry.mediaId && videoVisibility === "public");
          const coverPhoto = project.media.find(({ id, type, videoVisibility }) => id === entry.coverMediaId && type === "image" && videoVisibility === "public");
          const photoHighlight = track === "fotos" ? coverPhoto ?? target : undefined;
          return [{
            ...card, title: selectedTitle || card.title,
            mediaId: (photoHighlight ?? target)?.id,
            workDate: entry.workDate,
            editCoverHref: `/admin/destacados${track ? `?recorrido=${track}` : ""}#seleccion-${index + 1}`,
            video: target ? target.type === "video" : card.video,
            poster: entry.coverUrl ?? (coverPhoto && projectPoster([coverPhoto], index === 0 ? "feature" : "card"))
              ?? (target && projectPoster([target], index === 0 ? "feature" : "card")) ?? card.poster,
            coverOwner: `selected${track ? `-${track}` : ""}:project:${entry.value}`,
            inheritedCoverOwner: entry.coverUrl || coverPhoto || target ? undefined : `project:${project.id}`,
          }];
        }
        if (entry.kind === "instagram") {
          const post = instagram.find(({ id }) => id === entry.value);
          if (!post || track && !instagramInTrack(post, track)) return [];
          return [{ id: `instagram:${post.id}`, workDate: entry.workDate, title: selectedTitle || (locale === "en" ? "Instagram post" : "Publicación de Instagram"),
            editCoverHref: `/admin/destacados${track ? `?recorrido=${track}` : ""}#seleccion-${index + 1}`, role: "Instagram", poster: entry.coverUrl ?? post.coverImageUrl,
            coverOwner: `selected${track ? `-${track}` : ""}:instagram:${entry.value}`, inheritedCoverOwner: entry.coverUrl ? undefined : `instagram:${post.id}`,
            video: false, source: { kind: "instagram", url: post.url } }];
        }
        if (track === "fotos") return [];
        const video = parseVideoUrl(entry.value);
        if (video?.provider !== "youtube") return [];
        return [{ id: `youtube:${video.videoId}`, workDate: entry.workDate, title: selectedTitle || (locale === "en" ? "Selected video" : "Video seleccionado"),
          editCoverHref: `/admin/destacados${track ? `?recorrido=${track}` : ""}#seleccion-${index + 1}`, role: "YouTube", video: true, poster: entry.coverUrl ?? `https://img.youtube.com/vi/${video.videoId}/hqdefault.jpg`,
          coverOwner: `selected${track ? `-${track}` : ""}:youtube:${video.videoId}`,
          source: { kind: "youtube", videoId: video.videoId } }];
      });
    }
  } catch {
    // The rest of the homepage remains available when the selection cannot load.
  }

  let instagramFeedPosts: InstagramPostItem[] = [];
  let instagramHighlightPosts: { id: string; url: string; caption: string | null; coverToken: string | null }[] = [];
  if (instagramEnabled) {
    try {
      const posts = await prisma.instagramPost.findMany({ orderBy: { order: "asc" } });
      const relevant = track ? posts.filter((post) => instagramInTrack(post, track)) : posts;
      instagramFeedPosts = await Promise.all(relevant.filter((p) => p.section === "feed").map(async (post) => ({
        id: post.id, url: post.url, caption: locale === "en" ? post.captionEn || post.caption : post.caption,
        coverToken: await protectedCover(post.coverImageUrl, `instagram:${post.id}`).catch(() => null),
        fallbackYoutubeId: track === "fotos" ? null : post.fallbackYoutubeId,
        fallbackYoutubeVertical: post.fallbackYoutubeVertical,
        preferYoutube: track !== "fotos" && post.preferYoutube,
      })));
      instagramHighlightPosts = await Promise.all(relevant.filter((p) => p.section === "highlight").map(async (post) => ({
        id: post.id, url: post.url, caption: locale === "en" ? post.captionEn || post.caption : post.caption, coverToken: await protectedCover(post.coverImageUrl, `instagram:${post.id}`),
      })));
    } catch {
      // sin DB disponible
    }
  }

  let updateItems: UpdateFeedItem[] = [];
  if (updatesFeedEnabled) {
    try {
      updateItems = await Promise.all((await getPublicUpdatesFeed(locale, 12, track)).map(async ({ imageUrl, ...item }) => ({
        ...item, imageToken: await protectedCover(imageUrl),
      })));
    } catch {
      // sin DB disponible
    }
  }

  let collaborators: {
    id: string;
    name: string;
    logoUrl: string | null;
    type: string;
    instagram: string | null;
    website: string | null;
    participants: {
      id: string;
      name: string | null;
      role: string | null;
      roleEn: string | null;
      instagram: string | null;
      website: string | null;
    }[];
  }[] = [];
  let collaboratorTypes: { slug: string; name: string; nameEn: string | null }[] = [];
  try {
    [collaborators, collaboratorTypes] = await Promise.all([
      prisma.collaborator.findMany({
        orderBy: { name: "asc" },
        where: publicCollaboratorWhere(track),
        select: {
          id: true,
          name: true,
          logoUrl: true,
          type: true,
          instagram: true,
          website: true,
          participants: {
            orderBy: { order: "asc" },
            select: { id: true, name: true, role: true, roleEn: true, instagram: true, website: true },
          },
        },
      }),
      getCollaboratorTypes(),
    ]);
  } catch {
    // sin DB disponible
  }
  // Cada tipo de relación tiene su propia sección en la home, en el
  // orden en que están definidos (mismo criterio que /colaboradores) —
  // ya no son solo "Clientes"/"Colaboradores" fijos.
  const collaboratorSections = collaboratorTypes
    .map((t) => ({
      key: t.slug,
      title: loc(t.name, t.nameEn, locale),
      list: collaborators.filter((c) => c.type === t.slug),
    }))
    .filter((s) => s.list.length > 0);

  const heroSection = (
    <section
      key="hero"
      className={`home-hero flex min-h-[70vh] flex-col items-center justify-center gap-6 text-center ${
        homeAlign === "center"
          ? ""
          : homeAlign === "right"
            ? "sm:items-end sm:text-right"
            : "sm:items-start sm:text-left"
      }`}
    >
      {admin && <AdminEditLink href={`/admin/configuracion${track ? `?recorrido=${track}` : ""}#inicio`} label="Editar textos de Inicio" inline />}
      <Reveal>
        <span className="font-mono text-xs text-accent">
          {heroKicker.toUpperCase()}
          {heroKickerShowTimecode && " — 00:00:00:00"}
        </span>
      </Reveal>
      <Reveal delay={0.1}>
        <h1 className="font-display text-[clamp(2.25rem,10vw,3rem)] leading-[1.05] [overflow-wrap:anywhere] sm:text-7xl">
          {heroTitle1}
          {!heroTitle2Hidden && <><br />{heroTitle2}</>}
        </h1>
      </Reveal>
      <Reveal delay={0.2}>
        <p className="max-w-md font-body text-[var(--ink-muted)]">{heroSubtitle}</p>
      </Reveal>
      {work.length === 0 && reel && <ReelTrigger video={reel} en={locale === "en"} />}
    </section>
  );

  const categoriasSection = (
    <section key="categorias" id="categorias" aria-labelledby="categories-heading" className="scroll-mt-28 pb-24">
      <Reveal>
        <div className="mb-5 flex flex-col items-center gap-2 text-center">
          <h2 id="categories-heading" className="font-mono text-xs font-medium uppercase tracking-widest">
            {projectSectionTitle}
          </h2>
          {!live && (
            <span className="font-mono text-[10px] text-[var(--ink-muted)]">{track
              ? (locale === "en" ? "No published work yet." : "Todavía no hay trabajos publicados.")
              : (locale === "en" ? "No categories available." : "No hay categorías disponibles.")}</span>
          )}
        </div>
      </Reveal>

      {admin && <div className="mb-3 flex justify-center sm:justify-start">
        {track && <AdminEditLink href={`/admin/recorridos?recorrido=${track}#carrusel`} label="Elegir tarjetas" inline />}
        <AdminEditLink href={`/admin/configuracion${track ? `?recorrido=${track}` : ""}#alineacion-categorias`} label="Editar carrusel" inline />
      </div>}
      <Carousel
        items={items}
        preset={carouselPreset}
        style={carouselStyle}
        comingSoonLabel={locale === "en" ? "Coming soon" : "Próximamente"}
      />

      {track && <div className="mt-5 flex justify-center">
        <NativeLink href={`/${locale}/catalogo?recorrido=${track}`} className="glass rounded-full px-5 py-3 text-sm">{locale === "en" ? "See more" : "Ver más"}</NativeLink>
      </div>}
      <div
        className={`mt-8 flex flex-wrap justify-center gap-3 ${
          homeAlign === "center" ? "" : homeAlign === "right" ? "sm:justify-end" : "sm:justify-start"
        }`}
      >
        <CvDownloadLink
          href={`/api/reel-pdf?locale=${locale}`}
          label={locale === "en" ? "Download portfolio PDF" : "Descargar dossier PDF"}
          locale={locale}
          fileLabel={{ es: "el dossier", en: "the portfolio PDF" }}
          className="glass inline-block rounded-full px-5 py-2 font-mono text-xs"
        />
        {cvEnabled && (
          <CvDownloadLink
            href={`/api/cv-pdf?locale=${locale}`}
            label={`${locale === "en" ? "Download CV" : "Descargar CV"} ↓`}
            locale={locale}
            className="inline-block rounded-full bg-[var(--accent)] px-5 py-2 font-mono text-xs text-[var(--bg)]"
          />
        )}
      </div>
    </section>
  );

  const colaboradoresSection =
    collaborators.length > 0 ? (
      <section key="colaboradores" className="pb-24">
        {admin && <AdminEditLink href="/admin/colaboradores" label="Editar colaboradores" inline />}
        <h2 className="mb-12 text-center font-display text-2xl sm:text-3xl">
          {locale === "en" ? "Who I've worked with" : "Con quién trabajé"}
        </h2>

        {collaboratorSections.map((s, i) => (
          <div key={s.key} className={i < collaboratorSections.length - 1 ? "mb-14" : ""}>
            <p className="mb-6 text-center font-mono text-xs uppercase tracking-widest text-[var(--ink-muted)]">
              {s.title}
            </p>
            <div className="flex flex-wrap items-start justify-center gap-x-10 gap-y-8">
              {s.list.map((c) => (
                <CollaboratorCard key={c.id} collaborator={c} locale={locale} admin={admin} />
              ))}
            </div>
          </div>
        ))}
      </section>
    ) : null;

  const instagramSection =
    instagramEnabled && (instagramFeedPosts.length > 0 || instagramHighlightPosts.length > 0) ? (
      <InstagramFeed
        key="instagram"
        admin={admin}
        title={instagramTitle}
        en={locale === "en"}
        handle={instagramHandle}
        feed={instagramFeedPosts}
        highlights={instagramHighlightPosts}
        labels={{ feed: dict.instagram.feed, highlights: dict.instagram.highlights, followOn: dict.instagram.followOn }}
      />
    ) : null;

  const novedadesSection =
    updatesFeedEnabled && updateItems.length > 0 ? (
      <UpdatesFeed
        key="novedades"
        admin={admin}
        title={updatesFeedTitle}
        items={updateItems}
        locale={locale}
        visibleCount={updatesFeedVisible}
      />
    ) : null;

  // Pedido: "dejame acomodar el lugar de novedades también" — ahora
  // Novedades es una sección más del orden, ya no queda fija.
  const sectionsByKey: Record<string, ReactNode> = {
    novedades: novedadesSection,
    hero: heroSection,
    categorias: categoriasSection,
    colaboradores: colaboradoresSection,
    instagram: instagramSection,
  };
  const sectionLabels: Partial<Record<string, string>> = {
    categorias: projectSectionTitle,
    novedades: updatesFeedTitle,
    colaboradores: locale === "en" ? "Who I've worked with" : "Con quién trabajé",
    instagram: instagramTitle,
  };
  const defaultOrder = ["seleccion", "hero", "categorias", "novedades", "colaboradores", "instagram"];
  const savedOrder = homeSectionOrder ? homeSectionOrder.split(",").filter((k) => defaultOrder.includes(k)) : [];
  // Por si en el futuro se agrega una sección nueva y el orden guardado
  // es de antes de que existiera, la agregamos al final para que nunca
  // desaparezca silenciosamente.
  const ordered = savedOrder.includes("seleccion") ? savedOrder : ["seleccion", ...savedOrder];
  const finalOrder = [...new Set([...(work.length ? [] : ["hero"]), ...ordered, ...defaultOrder])].filter((key) =>
    key === "seleccion" ? work.length > 0 : !!sectionsByKey[key]
  );

  const fullscreenOpening = selectedWorkFullscreen && finalOrder[0] === "seleccion";

  function renderSection(key: string, index: number) {
    const next = finalOrder[index + 1];
    return <div key={key} id={`home-section-${key}`} tabIndex={-1} className={`home-section-${key} min-w-0 scroll-mt-24`}>
      {key === "seleccion"
        ? <SelectedWork work={work} locale={locale} reel={reel} admin={admin} layout={selectedWorkLayout}
            cueSize={selectedWorkCueSize} fullscreen={fullscreenOpening} scale={selectedWorkScale}
            nextSection={next ? { id: `home-section-${next}`, label: sectionLabels[next] } : undefined} />
        : sectionsByKey[key]}
    </div>;
  }

  return (
    <div className="portfolio-page mx-auto max-w-6xl px-6">
      <div className={fullscreenOpening ? "home-selected-opening" : undefined}>
      {festiveHeading}
      {embeddedLogo && (embeddedLogo.noirUrl || embeddedLogo.neonUrl) && (
        <Reveal>
          {/* Logo "deslizable" (modo no-fijo): esquina superior izquierda
              en desktop, centrado arriba en mobile — en las dos casos
              debajo de la barra de timecode, y en las dos scrollea con
              el resto del contenido (a diferencia del modo fijo, que
              vive en FloatingNav). */}
          <div className="relative flex justify-center pb-10 pt-2 sm:hidden">
            {admin && <AdminEditLink href="/admin/configuracion#logos" label="Editar logo" />}
            <SiteLogo
              locale={locale}
              noirLogoUrl={embeddedLogo.noirUrl}
              neonLogoUrl={embeddedLogo.neonUrl}
              size={embeddedLogo.sizeMobile}
              plain
            />
          </div>
          <div className="relative hidden pb-4 pt-14 sm:block">
            {admin && <AdminEditLink href="/admin/configuracion#logos" label="Editar logo" />}
            <SiteLogo
              locale={locale}
              noirLogoUrl={embeddedLogo.noirUrl}
              neonLogoUrl={embeddedLogo.neonUrl}
              size={embeddedLogo.size}
              plain
            />
          </div>
        </Reveal>
      )}

      {fullscreenOpening && renderSection("seleccion", 0)}
      </div>
      {finalOrder.map((key, index) => fullscreenOpening && index === 0 ? null : renderSection(key, index))}
    </div>
  );
}
