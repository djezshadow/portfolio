import { locales, type Locale } from "@/lib/i18n/dictionaries";
import { PortfolioAccessibilityProvider } from "@/components/portfolio-accessibility";
import { SetHtmlLang } from "@/components/set-html-lang";
import { FloatingNav } from "@/components/floating-nav";
import { Footer } from "@/components/footer";
import { RandomExifCapsule } from "@/components/random-exif-capsule";
import { Suspense } from "react";
import { PortfolioEasterEggs } from "@/components/portfolio-easter-eggs";
import { MobileViewportWidth } from "@/components/mobile-viewport-width";
import { isPublicAdmin } from "@/lib/public-admin";
import { prisma } from "@/lib/prisma";
import { SectionBackLink } from "@/components/section-back-link";
import { isMaintenanceForced } from "@/lib/site-status";
import { headers } from "next/headers";
import { FloatingPageActions } from "@/components/floating-page-actions";
import { whatsappHref } from "@/lib/whatsapp";
import { activeFestiveBanner, festivePresets, festiveSiteTheme, fullFestiveTheme, visitorTimeZone } from "@/lib/festive-title";
import { CustomCursor } from "@/components/custom-cursor";
import { getFestivePreview } from "@/lib/festive-preview";
import { closeFestivePreview } from "@/app/admin/configuracion/actions";

const compatibilityScript = `(function () {
  var path = location.pathname.match(/^\\/(es|en)(?:\\/(catalogo|categoria|proyecto|sobre-mi|contacto)(?:\\/([^/]+))?)?\\/?$/);
  if (!path) return;
  var ua = navigator.userAgent || '';
  var legacy = /SmartTV|Smart-TV|HbbTV|NetCast|Viera|BRAVIA|Tizen|Web0S|webOS|TV Safari/i.test(ua);
  if (!legacy && window.CSS && CSS.supports && CSS.supports('color', 'oklch(60% .2 260)') && CSS.supports('color', 'color-mix(in srgb, black, white)') && window.CSSLayerBlockRule && window.Promise && window.fetch) return;
  if (/(?:^|[?&])moderno=(?:1|temporal)(?:&|$)/.test(location.search) || /(?:^|;\\s*)portfolio-mode=completo(?:;|$)/.test(document.cookie)) {
    document.documentElement.setAttribute('data-legacy-full-mode', 'true');
    return;
  }
  var target = '/compat?lang=' + path[1] + location.search.replace(/^\\?/, '&');
  if (path[2] === 'proyecto' && path[3]) target += '&proyecto=' + path[3];
  if (path[2] === 'categoria' && path[3]) target += '&categoria=' + path[3];
  if (path[2] === 'sobre-mi' || path[2] === 'contacto') target += '&seccion=' + path[2];
  location.replace(target);
})();`;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale: Locale = rawLocale === "en" ? "en" : "es";
  const [admin, requestHeaders, easterEggSettings, preview] = await Promise.all([
    isPublicAdmin(),
    headers(),
    prisma.siteSettings.findUnique({
      where: { id: "default" },
      select: { konamiSoundUrl: true, photoKonamiSoundUrl: true, photoKonamiEnabled: true, randomCapsuleEnabled: true, maintenanceEnabled: true, whatsappNumber: true,
        festiveAutomatic: true, festiveEnabled: true, festivePreset: true },
    }).catch(() => null),
    getFestivePreview(),
  ]);
  const timeZone = visitorTimeZone(requestHeaders.get("x-vercel-ip-timezone"));
  const holiday = preview ? fullFestiveTheme(preview.festivePreset)
    : festiveSiteTheme(easterEggSettings?.festiveAutomatic, new Date(), timeZone)
      ?? fullFestiveTheme(activeFestiveBanner(locale, easterEggSettings, new Date(), timeZone)?.preset);
  return (
    <PortfolioAccessibilityProvider>
    <script dangerouslySetInnerHTML={{ __html: compatibilityScript }} />
    <div data-festive-theme={holiday} className="djez-public-layout djez-content-offset flex min-h-[calc(100svh-3.5rem)] w-full min-w-0 flex-col">
      {holiday && <CustomCursor decoration={festivePresets[holiday].decoration} />}
      <MobileViewportWidth />
      <SetHtmlLang locale={locale} />
      <FloatingNav locale={locale} admin={admin} />
      <div className="djez-public-content w-full min-w-0 flex-1">
        {preview && <form action={closeFestivePreview} className="relative z-10 mx-auto mt-3 flex w-fit flex-wrap items-center justify-center gap-3 rounded-full border border-[var(--glass-border)] bg-[var(--bg)] px-4 py-2 text-sm">
          <span>Vista previa festiva</span>
          <button type="submit" className="min-h-8 font-semibold underline">Salir de la vista previa</button>
        </form>}
        <SectionBackLink section="public" />
        {children}
      </div>
      <Footer locale={locale} admin={admin} />
      <FloatingPageActions en={locale === "en"} whatsapp={whatsappHref(easterEggSettings?.whatsappNumber)} />
      <style>{'.compat-return{display:none}html[data-legacy-full-mode="true"] .compat-return{display:block}'}</style>
      <div className={requestHeaders.get("x-portfolio-full-mode") === "1" ? undefined : "compat-return"} style={{ textAlign: "center", padding: "12px" }}>
        <a href={`/compat?lang=${locale}&modo=compatible`} style={{ textDecoration: "underline" }}>
          {locale === "en" ? "Back to compatibility mode" : "Volver a la versión compatible"}
        </a>
      </div>
      {easterEggSettings?.randomCapsuleEnabled !== false && <RandomExifCapsule key={locale} locale={locale} />}
      <Suspense fallback={null}><PortfolioEasterEggs locale={locale} soundUrl={easterEggSettings?.konamiSoundUrl}
        photoSoundUrl={easterEggSettings?.photoKonamiSoundUrl} photoEnabled={easterEggSettings?.photoKonamiEnabled}
        showVideoQualityNotice={!isMaintenanceForced() && easterEggSettings?.maintenanceEnabled === false} /></Suspense>
    </div>
    </PortfolioAccessibilityProvider>
  );
}
