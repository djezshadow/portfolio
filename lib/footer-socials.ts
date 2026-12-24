const icons = {
  instagram: `<svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" /></svg>`,
  tiktok: `<svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 2h-3.2v13.6c0 1.5-1.2 2.7-2.7 2.7a2.7 2.7 0 0 1-2.7-2.7 2.7 2.7 0 0 1 2.7-2.7c.3 0 .6 0 .9.1V9.7c-.3 0-.6-.1-.9-.1a5.9 5.9 0 0 0-5.9 5.9A5.9 5.9 0 0 0 10.6 21a5.9 5.9 0 0 0 5.9-5.9V8.4a8 8 0 0 0 4.6 1.5V6.7a4.8 4.8 0 0 1-4.6-4.7Z" /></svg>`,
  linkedin: `<svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="3" /><line x1="7.5" y1="10" x2="7.5" y2="16.5" /><circle cx="7.5" cy="7" r="0.4" fill="currentColor" /><path d="M11.5 16.5V10M11.5 12.5c0-1.4 1-2.5 2.4-2.5s2.6 1.1 2.6 2.5v4" /></svg>`,
  youtube: `<svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path d="M10.5 9.5l5 2.5-5 2.5z" fill="currentColor" stroke="none" /></svg>`,
};

export type FooterSocialSettings = {
  footerInstagramUrl?: string | null;
  footerTiktokUrl?: string | null;
  footerLinkedinUrl?: string | null;
  footerYoutubeUrl?: string | null;
};

export function footerSocials(settings: FooterSocialSettings | null) {
  const entries = [
    ["Instagram", settings?.footerInstagramUrl, icons.instagram],
    ["TikTok", settings?.footerTiktokUrl, icons.tiktok],
    ["LinkedIn", settings?.footerLinkedinUrl, icons.linkedin],
    ["YouTube", settings?.footerYoutubeUrl, icons.youtube],
  ] as const;
  return entries.flatMap(([label, url, icon]) => {
    if (!url) return [];
    try {
      const parsed = new URL(url);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? [{ label, url: parsed.href, icon }] : [];
    } catch {
      return [];
    }
  });
}

export type FooterCopyrightSettings = { footerCopyrightEs?: string | null; footerCopyrightEn?: string | null };

export function footerCopyright(locale: "es" | "en", settings?: FooterCopyrightSettings | null) {
  const year = String(new Date().getFullYear());
  const custom = locale === "en" ? settings?.footerCopyrightEn : settings?.footerCopyrightEs;
  return custom?.trim().replaceAll("{año}", year)
    || `© ${year} DJEZSHADOW®. ${locale === "en" ? "All rights reserved." : "Todos los derechos reservados."}`;
}
