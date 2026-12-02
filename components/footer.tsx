import Link from "next/link";
import { getSiteSettings } from "@/lib/site-settings";
import { getDictionary, type Locale } from "@/lib/i18n/dictionaries";
import { footerCopyright, footerSocials } from "@/lib/footer-socials";
import { AdminEditLink } from "./admin-edit-link";

export async function Footer({ locale, admin = false }: { locale: Locale; admin?: boolean }) {
  const dict = getDictionary(locale);
  let settings = {
    aboutEnabled: false,
    footerInstagramUrl: null as string | null,
    footerTiktokUrl: null as string | null,
    footerLinkedinUrl: null as string | null,
    footerYoutubeUrl: null as string | null,
  };
  try {
    settings = await getSiteSettings();
  } catch {
    // sin DB, footer igual muestra Contacto
  }

  const socials = footerSocials(settings);

  return (
    <footer className="mt-24 border-t border-[var(--glass-border)] py-10">
      <div className="portfolio-page mx-auto flex max-w-6xl flex-col items-center gap-4 px-6 sm:flex-row sm:justify-between">
        {admin && <AdminEditLink href="/admin/configuracion#redes" label="Editar pie y redes" inline />}
        <div className="flex items-center gap-4 font-mono text-xs text-[var(--ink-muted)]">
          {settings.aboutEnabled && (
            <Link href={`/${locale}/sobre-mi`} data-cursor="magnetic" className="hover:text-accent">
              {dict.nav.about}
            </Link>
          )}
          <Link href={`/${locale}/contacto`} data-cursor="magnetic" className="hover:text-accent">
            {dict.nav.contact}
          </Link>
        </div>

        {socials.length > 0 && (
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
        )}

        <p className="text-center font-mono text-[10px] text-[var(--ink-muted)]">
          {footerCopyright(locale)}
        </p>
      </div>
    </footer>
  );
}
