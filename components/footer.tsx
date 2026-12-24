import Link from "@/components/portfolio-link";
import { getSiteSettings } from "@/lib/site-settings";
import { getDictionary, type Locale } from "@/lib/i18n/dictionaries";
import { footerCopyright, footerSocials } from "@/lib/footer-socials";
import { AdminEditLink } from "./admin-edit-link";

export async function Footer({ locale, admin = false }: { locale: Locale; admin?: boolean }) {
  const dict = getDictionary(locale);
  let settings = {
    footerInstagramUrl: null as string | null,
    footerTiktokUrl: null as string | null,
    footerLinkedinUrl: null as string | null,
    footerYoutubeUrl: null as string | null,
    footerCopyrightEs: null as string | null,
    footerCopyrightEn: null as string | null,
  };
  try {
    settings = await getSiteSettings();
  } catch {
    // sin DB, footer igual muestra Contacto
  }

  const socials = footerSocials(settings);

  return (
    <footer data-portfolio-footer className="mt-8 shrink-0 border-t border-[var(--glass-border)] py-5 sm:mt-10 sm:py-6">
      {admin && <div className="mx-auto mb-3 flex max-w-6xl justify-center px-6">
        <AdminEditLink href="/admin/configuracion#redes" label="Editar pie y redes" inline />
      </div>}
      <div className="portfolio-page mx-auto grid max-w-6xl justify-items-center gap-3 px-6 md:grid-cols-[1fr_auto_1fr] md:items-center">
        <div className="flex flex-wrap items-center justify-center gap-4 font-mono text-xs text-[var(--ink-muted)]">
            <Link href={`/${locale}/sobre-mi`} data-cursor="magnetic" className="hover:text-accent">
              {dict.nav.about}
            </Link>
          <Link href={`/${locale}/contacto`} data-cursor="magnetic" className="hover:text-accent">
            {dict.nav.contact}
          </Link>
        </div>

        {socials.length > 0 ? (
          <div className="flex flex-wrap items-center justify-center gap-3">
            {socials.map((s) => (
              <a
                key={s.label}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                data-cursor="magnetic"
                aria-label={s.label}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--glass-border)] text-[var(--ink-muted)] transition-colors hover:text-accent"
              >
                <span className="contents" dangerouslySetInnerHTML={{ __html: s.icon }} />
              </a>
            ))}
          </div>
        ) : <span className="hidden md:block" />}

        <p className="text-center font-mono text-[10px] text-[var(--ink-muted)]">
          {footerCopyright(locale, settings)}
        </p>
      </div>
    </footer>
  );
}
