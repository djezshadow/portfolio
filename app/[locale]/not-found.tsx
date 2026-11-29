import Link from "next/link";
import { defaultLocale } from "@/lib/i18n/dictionaries";
import { getSiteSettings } from "@/lib/site-settings";
import { readNotFoundImageLayout } from "@/lib/not-found-design";
import { NotFoundContent, notFoundHomeClass } from "@/components/not-found-content";

export default async function NotFound() {
  const settings = await getSiteSettings().catch(() => null);
  return <div className="flex min-h-[70vh] items-center justify-center py-8">
    <NotFoundContent settings={settings} imageLayout={readNotFoundImageLayout(settings?.notFoundImageLayout)}
      home={<Link href={`/${defaultLocale}`} data-cursor="magnetic" className={notFoundHomeClass}>Volver al inicio / Back home</Link>} />
  </div>;
}
