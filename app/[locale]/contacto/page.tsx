import { ContactForm } from "@/components/contact-form";
import { getDictionary, type Locale } from "@/lib/i18n/dictionaries";
import { prisma } from "@/lib/prisma";
import { whatsappHref } from "@/lib/whatsapp";

function normalizeLocale(raw: string): Locale {
  return raw === "en" ? "en" : "es";
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const dict = getDictionary(normalizeLocale(rawLocale));
  return { title: dict.contact.title };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const dict = getDictionary(locale);
  const settings = await prisma.siteSettings.findUnique({ where: { id: "default" }, select: { whatsappNumber: true } }).catch(() => null);

  return (
    <div className="portfolio-page mx-auto max-w-md px-6 py-16">
      <h1 className="text-center font-display text-4xl sm:text-left">{dict.contact.title}</h1>
      <p className="mt-2 mb-8 text-center sm:text-left text-[var(--ink-muted)]">{dict.contact.subtitle}</p>
      <ContactForm dict={dict} locale={locale} whatsapp={whatsappHref(settings?.whatsappNumber)} />
    </div>
  );
}
