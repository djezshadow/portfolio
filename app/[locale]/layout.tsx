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
  const [admin, easterEggSettings] = await Promise.all([
    isPublicAdmin(),
    prisma.siteSettings.findUnique({
      where: { id: "default" },
      select: { konamiSoundUrl: true, photoKonamiSoundUrl: true, photoKonamiEnabled: true, randomCapsuleEnabled: true, maintenanceEnabled: true },
    }).catch(() => null),
  ]);
  return (
    <PortfolioAccessibilityProvider>
    <div className="djez-public-layout djez-content-offset flex min-h-[calc(100svh-3.5rem)] w-full min-w-0 flex-col">
      <MobileViewportWidth />
      <SetHtmlLang locale={locale} />
      <FloatingNav locale={locale} admin={admin} />
      <div className="djez-public-content w-full min-w-0 flex-1">
        <SectionBackLink section="public" />
        {children}
      </div>
      <Footer locale={locale} admin={admin} />
      {easterEggSettings?.randomCapsuleEnabled !== false && <RandomExifCapsule key={locale} locale={locale} />}
      <Suspense fallback={null}><PortfolioEasterEggs locale={locale} soundUrl={easterEggSettings?.konamiSoundUrl}
        photoSoundUrl={easterEggSettings?.photoKonamiSoundUrl} photoEnabled={easterEggSettings?.photoKonamiEnabled}
        showVideoQualityNotice={!isMaintenanceForced() && easterEggSettings?.maintenanceEnabled === false} /></Suspense>
    </div>
    </PortfolioAccessibilityProvider>
  );
}
