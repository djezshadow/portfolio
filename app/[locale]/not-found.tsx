import Link from "next/link";
import { headers } from "next/headers";
import { defaultLocale } from "@/lib/i18n/dictionaries";
import { getSiteSettings } from "@/lib/site-settings";
import { readNotFoundImageLayout } from "@/lib/not-found-design";
import { NotFoundContent, notFoundHomeClass } from "@/components/not-found-content";

export default async function NotFound() {
  const settings = await getSiteSettings().catch(() => null);
  const locale = (await headers()).get("x-portfolio-locale") === "en" ? "en" : defaultLocale;
  return <div className="flex min-h-[70vh] items-center justify-center py-8">
    <NotFoundContent settings={settings} locale={locale} imageLayout={readNotFoundImageLayout(settings?.notFoundImageLayout)}
      home={<Link href={`/${locale}`} data-cursor="magnetic" className={notFoundHomeClass}>{locale === "en" ? "Back home" : "Volver al inicio"}</Link>} />
  </div>;
}
