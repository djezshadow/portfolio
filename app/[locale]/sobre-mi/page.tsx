import { isAdmin } from "@/lib/private-albums";
import { AdminEditLink } from "@/components/admin-edit-link";
import { ProtectedCover } from "@/components/protected-cover";
import { protectedCover } from "@/lib/protected-cover";
import { notFound } from "next/navigation";
import { getSiteSettings } from "@/lib/site-settings";
import { loc, locOrNull } from "@/lib/i18n/content";
import { type Locale } from "@/lib/i18n/dictionaries";
import { markdownToHtml } from "@/lib/markdown";
import { Reveal } from "@/components/reveal";
import { getProfile } from "@/lib/profile";
import { CvDownloadLink } from "@/components/cv-download-link";

export const dynamic = "force-dynamic";

export default async function AboutMePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale: Locale = rawLocale === "en" ? "en" : "es";

  const [settings, admin] = await Promise.all([getSiteSettings(), isAdmin()]);
  if (!settings.aboutEnabled) notFound();

  const profile = await getProfile();

  const title = loc(settings.aboutTitle || (locale === "en" ? "About me" : "Sobre mí"), settings.aboutTitleEn, locale);
  const content = locOrNull(settings.aboutContent, settings.aboutContentEn, locale) ?? "";
  const html = markdownToHtml(content);
  const cover = await protectedCover(settings.aboutImageUrl, "about");

  return (
    <div className="portfolio-page mx-auto max-w-3xl px-6 py-16">
      {admin && <AdminEditLink href="/admin/sobre-mi" label="Editar Sobre mí (ES y EN)" inline />}
      {(settings.aboutCustomCss || settings.aboutCustomCssNeon) && (
        // CSS propio del admin (item #21), separado por tema (pendiente
        // del PDF: "separar el CSS en dos cuadros NOIR/NEON") — cada
        // bloque se envuelve en un selector de atributo que solo
        // coincide cuando ese tema está activo en <html data-theme=...>,
        // así conviven sin pisarse.
        // eslint-disable-next-line react/no-danger
        <style
          dangerouslySetInnerHTML={{
            __html: [
              settings.aboutCustomCss && `html[data-theme="noir"] { ${settings.aboutCustomCss} }`,
              settings.aboutCustomCssNeon && `html[data-theme="neon"] { ${settings.aboutCustomCssNeon} }`,
            ]
              .filter(Boolean)
              .join("\n"),
          }}
        />
      )}

      <Reveal>
        <h1 className="text-center font-display text-4xl sm:text-5xl">{title}</h1>
      </Reveal>

      {profile.cvEnabled && (
        <Reveal delay={0.05}>
          <div className="mt-6 flex justify-center">
            <CvDownloadLink
              href={`/api/cv-pdf?locale=${locale}`}
              label={`${locale === "en" ? "Download CV" : "Descargar CV"} ↓`}
              locale={locale}
              className="inline-block rounded-full bg-[var(--accent)] px-6 py-3 font-mono text-sm text-[var(--bg)]"
            />
          </div>
        </Reveal>
      )}

      {cover && (
        <Reveal delay={0.1}>
          <div className="relative mx-auto mt-10 aspect-[4/3] w-full max-w-md overflow-hidden rounded-2xl">
            <ProtectedCover token={cover} className="absolute inset-0 h-full w-full object-cover" />
            {admin && <AdminEditLink href="/admin/sobre-mi" label="Editar foto de Sobre mí" />}
          </div>
        </Reveal>
      )}

      <Reveal delay={0.15}>
        {/* eslint-disable-next-line react/no-danger */}
        <div className="about-content mt-10" dangerouslySetInnerHTML={{ __html: html }} />
      </Reveal>

      {!content && (
        <p className="mt-8 text-center font-mono text-sm text-[var(--ink-muted)]">
          {locale === "en" ? "Nothing here yet." : "Todavía no hay contenido cargado."}
        </p>
      )}
    </div>
  );
}
