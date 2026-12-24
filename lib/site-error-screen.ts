import { getMaintenanceCopy, getNotFoundCopy, notFoundImageFormats, readNotFoundImageLayout, type NotFoundCopySettings } from "@/lib/not-found-design";
import { footerCopyright, footerSocials, type FooterCopyrightSettings, type FooterSocialSettings } from "@/lib/footer-socials";
import { getDictionary } from "@/lib/i18n/dictionaries";

type Settings = NotFoundCopySettings & FooterSocialSettings & FooterCopyrightSettings & {
  maintenanceAllowAbout?: boolean; maintenanceAllowContact?: boolean;
  notFoundImageUrl?: string | null; notFoundImageLayout?: unknown;
  maintenanceTitle?: string | null; maintenanceTitleEn?: string | null;
  maintenanceMessage?: string | null; maintenanceMessageEn?: string | null;
  maintenanceImageUrl?: string | null; maintenanceImageLayout?: unknown;
};

const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (value: string) => value.replace(/[&<>"']/g, (char) => entities[char]);

function imageSource(value?: string | null) {
  if (!value) return null;
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export function siteErrorResponse(settings: Settings | null, locale: "es" | "en", status: 500 | 503, head = false, themeQuery?: string | null) {
  const en = locale === "en";
  const maintenance = status === 503;
  const theme = themeQuery === "oscuro" || themeQuery === "claro" ? themeQuery : "auto";
  const copy = maintenance ? getMaintenanceCopy({
    notFoundTitle: settings?.maintenanceTitle, notFoundTitleEn: settings?.maintenanceTitleEn,
    notFoundMessage: settings?.maintenanceMessage, notFoundMessageEn: settings?.maintenanceMessageEn,
  }) : getNotFoundCopy(settings);
  const layout = readNotFoundImageLayout(maintenance ? settings?.maintenanceImageLayout : settings?.notFoundImageLayout);
  const source = imageSource(maintenance ? settings?.maintenanceImageUrl : settings?.notFoundImageUrl);
  const customTitle = en ? copy.titleEn : copy.title;
  const customMessage = en ? copy.messageEn : copy.message;
  const hasCustomCopy = settings?.notFoundTitle || settings?.notFoundTitleEn || settings?.notFoundMessage || settings?.notFoundMessageEn;
  const title = maintenance ? (customTitle ?? "En mantenimiento")
    : (hasCustomCopy && customTitle) || (en ? "This scene was interrupted" : "La escena se interrumpió");
  const message = maintenance ? (customMessage ?? "El portfolio vuelve en breve.")
    : (hasCustomCopy && customMessage) || (en ? "Something went wrong. You can try again from the home page." : "Algo falló. Podés volver a intentar desde el inicio.");
  const headers: Record<string, string> = {
    "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' https:; base-uri 'none'; frame-ancestors 'none'",
  };
  if (maintenance) headers["Retry-After"] = "300";
  const socials = footerSocials(settings);
  const { nav } = getDictionary(locale);
  const body = `<!doctype html><html lang="${locale}" data-theme="${theme}"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escape(title)} · DJEZSHADOW</title>
    <style>
      *{box-sizing:border-box}
      :root{--bg:#e9e4dc;--ink:#17140f;--accent:#80581e;--border:#17140f30;--footer-ink:#4a453c;--footer-border:rgba(23,20,15,.10)}
      html[data-theme=oscuro]{color-scheme:dark;--bg:#07070a;--ink:#f3f1ff;--accent:#9a80ff;--border:#f1ece438;--footer-ink:#a9a6c2;--footer-border:rgba(255,255,255,.08)}
      @media(prefers-color-scheme:dark){html[data-theme=auto]{color-scheme:dark;--bg:#07070a;--ink:#f3f1ff;--accent:#9a80ff;--border:#f1ece438;--footer-ink:#a9a6c2;--footer-border:rgba(255,255,255,.08)}}
      body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,sans-serif}
      body{display:flex;flex-direction:column;min-height:100svh}
      footer{border-top:1px solid var(--footer-border);padding:2.5rem 0;color:var(--footer-ink)}
      .footer-row{max-width:72rem;margin-inline:auto;display:flex;flex-direction:column;align-items:center;gap:1rem;padding-inline:1.5rem}
      .footer-links,.footer-socials{display:flex;flex-wrap:wrap;justify-content:center;align-items:center}
      .footer-socials{grid-column:2;grid-row:1}
      .footer-links{gap:1rem;font:12px/1.4 ui-monospace,monospace}
      .footer-socials{gap:.75rem}
      .footer-links a,.footer-socials a{margin:0;padding:0;color:inherit;border:0}
      .footer-socials a{display:grid;place-items:center;width:36px;height:36px;border:1px solid var(--footer-border);border-radius:50%}
      footer a:hover{color:var(--accent)}
      footer p{margin:0;text-align:center;font:10px/1.4 ui-monospace,monospace}
      @media(min-width:640px){
        .footer-row{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center}
        .footer-links{grid-column:1;justify-self:start}
        footer p{grid-column:3;grid-row:1;justify-self:end;text-align:right}
      }
      main{display:grid;flex:1;place-items:center;padding:2rem 1.5rem;text-align:center}
      article{width:100%;max-width:42rem;justify-self:center;overflow-wrap:anywhere}
      article>p{max-width:38rem;margin-inline:auto;text-wrap:balance}
      .mark{font:12px monospace;letter-spacing:.1em;color:var(--accent)}
      figure{margin:1.25rem auto;overflow:hidden;border-radius:1rem}
      img{display:block;width:100%;height:100%;object-fit:cover}
      h1{font:clamp(2rem,6vw,3.5rem)/1.1 Georgia,serif;margin:1rem 0}
      p{white-space:pre-line}
      a{display:inline-block;margin-top:.75rem;color:inherit;border:1px solid var(--border);border-radius:2rem;padding:.6rem 1.2rem;text-decoration:none}
      a:hover{text-decoration:underline}
      nav{display:flex;justify-content:center;gap:.6rem;font-size:.875rem}
      .set-light{display:none}
      html[data-theme=oscuro] .set-dark{display:none}
      html[data-theme=oscuro] .set-light{display:inline-block}
      @media(prefers-color-scheme:dark){html[data-theme=auto] .set-dark{display:none}html[data-theme=auto] .set-light{display:inline-block}}
    </style></head><body><main><article>
    <span class="mark">${status} · DJEZSHADOW</span>
    ${source ? `<figure style="width:${layout.width}%;aspect-ratio:${notFoundImageFormats[layout.format].ratio}"><img src="${escape(source)}" alt=""
      style="object-fit:${layout.zoom < 100 ? "contain" : "cover"};object-position:${layout.x}% ${layout.y}%;transform-origin:${layout.x}% ${layout.y}%;transform:scale(${layout.zoom / 100})"></figure>` : ""}
    <h1>${escape(title)}</h1><p>${escape(message)}</p>
    ${maintenance ? `<nav aria-label="${en ? "Display preferences" : "Preferencias de pantalla"}">
      <a hreflang="${en ? "es" : "en"}" href="/${en ? "es" : "en"}${theme === "auto" ? "" : `?tema=${theme}`}">${en ? "ES" : "EN"}</a>
      <a class="set-dark" href="/${locale}?tema=oscuro">${en ? "Dark mode" : "Nocturno"}</a>
      <a class="set-light" href="/${locale}?tema=claro">${en ? "Light mode" : "Claro"}</a>
      </nav>` : `<a href="/${locale}">${en ? "Back home" : "Volver al inicio"}</a>`}
    </article></main>
    <footer><div class="footer-row">
      <nav class="footer-links" aria-label="${en ? "Footer links" : "Enlaces del pie"}">
        ${!maintenance || settings?.maintenanceAllowAbout !== false ? `<a href="/${locale}/sobre-mi">${escape(nav.about)}</a>` : ""}
        ${!maintenance || settings?.maintenanceAllowContact !== false ? `<a href="/${locale}/contacto">${escape(nav.contact)}</a>` : ""}
      </nav>
      ${socials.length ? `<nav class="footer-socials" aria-label="${en ? "Social media" : "Redes sociales"}">${socials.map(({ label, url, icon }) =>
        `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer" aria-label="${label}">${icon}</a>`).join("")}</nav>` : ""}
      <p>${escape(footerCopyright(locale, settings))}</p>
    </div></footer></body></html>`;
  return new Response(head ? null : body, { status, headers });
}
