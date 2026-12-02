import { trackCategoryPageEnabled } from "@/lib/portfolio-track";
import { getTrackCategories } from "@/lib/portfolio-categories";
import { TrackChoice } from "@/components/track-choice";
import { Suspense } from "react";
import { LocaleLink } from "@/components/locale-link";
import { AdminEditLink } from "./admin-edit-link";
import { prisma } from "@/lib/prisma";
import { loc, locOrNull } from "@/lib/i18n/content";
import { getDictionary, type Locale } from "@/lib/i18n/dictionaries";
import { PortfolioAccessibility } from "./portfolio-accessibility";
import { ThemeToggle } from "@/components/theme-toggle";
import { SiteLogo } from "@/components/site-logo";
import { MobileNav } from "@/components/mobile-nav";
import { NavLinksDesktop } from "@/components/nav-links-desktop";
import { getSiteSettings } from "@/lib/site-settings";
import { getProfile } from "@/lib/profile";

export async function FloatingNav({ locale, admin = false }: { locale: Locale; admin?: boolean }) {
  const dict = getDictionary(locale);
  const otherLocale = locale === "es" ? "en" : "es";
  let categories: {
    slug: string;
    name: string;
    nameEn: string | null;
    isComingSoon: boolean;
    comingSoonHint: string | null;
    comingSoonHintEn: string | null;
  }[] = [];
  let logos = {
    logoNoirUrl: null as string | null,
    logoNeonUrl: null as string | null,
    logoFloating: false,
    logoSize: 64,
    logoSizeMobile: 40,
  };
  let cvEnabled = false;
  let entranceSettings: Awaited<ReturnType<typeof getSiteSettings>> | undefined;
  let navOrder: string[] = [];
  let navLabels: Record<string, { es?: string; en?: string }> = {};
  let colaboradoresInNav = true;
  let customLinks: { id: string; label: string; labelEn: string | null; url: string }[] = [];

  try {
    categories = await prisma.category.findMany({
      where: { showInNav: true },
      orderBy: { order: "asc" },
      select: { slug: true, name: true, nameEn: true, isComingSoon: true, comingSoonHint: true, comingSoonHintEn: true },
    });
  } catch {
    // sin DB disponible, la nav igual muestra Home + Contacto
  }

  let navProjects: {
    id: string;
    title: string;
    titleEn: string | null;
    isComingSoon: boolean;
    comingSoonHint: string | null;
    comingSoonHintEn: string | null;
    categorySlugs: string[];
  }[] = [];
  try {
    const rows = await prisma.project.findMany({
      where: { showInNav: true, publishedAt: { lte: new Date() } },
      orderBy: { order: "asc" },
      select: {
        id: true,
        title: true,
        titleEn: true,
        isComingSoon: true,
        comingSoonHint: true,
        comingSoonHintEn: true,
        categories: { where: { category: { isComingSoon: false } }, select: { category: { select: { slug: true } } } },
      },
    });
    navProjects = rows.map((p) => ({
      id: p.id,
      title: p.title,
      titleEn: p.titleEn,
      isComingSoon: p.isComingSoon,
      comingSoonHint: p.comingSoonHint,
      comingSoonHintEn: p.comingSoonHintEn,
      categorySlugs: p.categories.map(({ category }) => category.slug),
    }));
  } catch {
    // sin DB disponible, sin accesos directos de proyecto
  }

  try {
    const settings = await getSiteSettings();
    entranceSettings = settings;
    logos = settings;
    colaboradoresInNav = settings.colaboradoresInNav;
    if (settings.navOrder) {
      try {
        navOrder = JSON.parse(settings.navOrder);
      } catch {
        // JSON inválido — se usa el orden natural
      }
    }
    if (settings.navLabels) {
      try {
        navLabels = JSON.parse(settings.navLabels);
      } catch {
        // JSON inválido — se usan los defaults
      }
    }
  } catch {
    // sin DB disponible, se usa el wordmark de texto
  }

  try {
    customLinks = await prisma.customNavLink.findMany({ orderBy: { order: "asc" } });
  } catch {
    // sin DB disponible, sin links custom
  }

  try {
    const profile = await getProfile();
    cvEnabled = profile.cvEnabled;
  } catch {
    // sin DB disponible, no se muestra el link de CV
  }

  function labelFor(key: string, fallback: string) {
    const override = navLabels[key]?.[locale];
    return override && override.trim() ? override : fallback;
  }

  const roots = await getTrackCategories().catch(() => null);
  const tracksFor = (slugs: string[]) => (["fotos", "videos"] as const).filter((track) => {
    const slug = roots?.[track]?.slug;
    return slug !== undefined && slugs.includes(slug);
  });
  const rawDesign = entranceSettings?.portfolioEntranceDesign;
  const design = rawDesign && typeof rawDesign === "object" && !Array.isArray(rawDesign) ? rawDesign : {};
  const catalogLinks = (["fotos", "videos"] as const).flatMap((track) => {
    if (!entranceSettings?.splitPortfolioEnabled || design[track === "fotos" ? "showPhotoCatalog" : "showVideoCatalog"] === false) return [];
    const label = track === "fotos" ? (locale === "en" ? "Albums" : "Álbumes") : (locale === "en" ? "Completed work" : "Trabajos realizados");
    const key = `catalog:${track}`;
    return [{ key, tracks: [track], requireTrack: true, href: `/${locale}/catalogo?recorrido=${track}`, label: labelFor(key, label) }];
  });
  const links = [
    { key: "home", href: `/${locale}`, label: labelFor("home", locale === "en" ? "Home" : "Inicio") },
    ...catalogLinks,
    { key: "privado", href: `/${locale}/privado`, label: labelFor("privado", locale === "en" ? "Private" : "Privado") },
    ...categories.filter((c) => tracksFor([c.slug]).every((track) => trackCategoryPageEnabled(design, track))).map((c) => ({
      key: `category:${c.slug}`,
      tracks: tracksFor([c.slug]),
      href: `/${locale}/categoria/${c.slug}`,
      label: loc(c.name, c.nameEn, locale),
      isComingSoon: c.isComingSoon,
      hint: locOrNull(c.comingSoonHint, c.comingSoonHintEn, locale),
    })),
    ...navProjects
      .filter((p) => p.categorySlugs.length)
      .map((p) => ({
        key: `project:${p.id}`,
        tracks: tracksFor(p.categorySlugs),
        href: `/${locale}/proyecto/${p.id}`,
        label: loc(p.title, p.titleEn, locale),
        isComingSoon: p.isComingSoon,
        hint: locOrNull(p.comingSoonHint, p.comingSoonHintEn, locale),
      })),
    { key: "about", href: `/${locale}/sobre-mi`, label: labelFor("about", dict.nav.about) },
    ...(colaboradoresInNav
      ? [{ key: "colaboradores", href: `/${locale}/colaboradores`, label: labelFor("colaboradores", locale === "en" ? "Collaborators" : "Colaboradores") }]
      : []),
    { key: "contacto", href: `/${locale}/contacto`, label: labelFor("contacto", dict.nav.contact) },
    ...(cvEnabled ? [{ key: "cv", href: `/api/cv-pdf?locale=${locale}`, label: labelFor("cv", "CV"), emphasis: true, isCv: true }] : []),
    ...customLinks.map((c) => ({
      key: `custom:${c.id}`,
      href: c.url,
      label: loc(c.label, c.labelEn, locale),
    })),
  ];

  // Orden custom del navbar (item nuevo: "dejame elegir el orden") — los
  // items sin posición guardada (categorías/proyectos nuevos) quedan al
  // final, en su orden natural.
  if (navOrder.length > 0) {
    links.sort((a, b) => {
      const ia = navOrder.indexOf(a.key);
      const ib = navOrder.indexOf(b.key);
      if (ia === -1 && ib === -1) return 0;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }

  return (
    <div data-floating-nav>
      <Suspense fallback={null}><TrackChoice locale={locale} /></Suspense>
      {/* Logo de todas las páginas: en flujo en celular y fijo en escritorio. */}
      {logos.logoFloating && (
        <>
          <div className="relative mx-auto flex w-full max-w-6xl justify-center px-6 pb-10 pt-2 sm:hidden">
            <SiteLogo
              locale={locale}
              noirLogoUrl={logos.logoNoirUrl}
              neonLogoUrl={logos.logoNeonUrl}
              size={logos.logoSizeMobile}
              plain
            />
            {admin && <div className="relative w-10"><AdminEditLink href="/admin/configuracion#logos" label="Editar logo" /></div>}
          </div>
          <div className="fixed left-4 top-14 z-[100] hidden sm:flex">
            <SiteLogo
              locale={locale}
              noirLogoUrl={logos.logoNoirUrl}
              neonLogoUrl={logos.logoNeonUrl}
              size={logos.logoSize}
              plain
            />
            {admin && <AdminEditLink href="/admin/configuracion#logos" label="Editar logo" />}
          </div>
        </>
      )}

      {/* Links centrales: solo en desktop — en celular viven en el sidebar. */}
      <nav data-portfolio-main-menu className="fixed inset-x-0 top-14 z-[100] mx-auto hidden w-fit max-w-[calc(100%-min(42vw,13rem)*2)] items-center gap-1 rounded-full px-2 py-2 font-mono text-sm sm:flex nav-surface">
        <div className="flex items-center gap-1 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <Suspense fallback={null}><NavLinksDesktop links={links} locale={locale} /></Suspense>
        </div>
      </nav>

      {/* EN/ES + tema: arriba a la derecha en desktop. En celular se
          reemplaza por el botón de hamburguesa que abre el sidebar. */}
      <div className="fixed right-4 top-14 z-[100] hidden items-center gap-2 sm:flex">
        <LocaleLink
          locale={otherLocale}
          data-cursor="magnetic"
          className="nav-surface rounded-full px-3 py-2 font-mono text-sm text-[var(--ink-muted)] transition-colors hover:text-accent"
        >
          {otherLocale.toUpperCase()}
        </LocaleLink>
        <PortfolioAccessibility en={locale === "en"} />
        <ThemeToggle />
      </div>

      <div data-portfolio-main-menu className="fixed right-4 top-14 z-[100] sm:hidden">
        <Suspense fallback={null}><MobileNav
          links={links}
          otherLocale={otherLocale}
          otherLocaleLabel={otherLocale.toUpperCase()}
        /></Suspense>
      </div>
    </div>
  );
}
