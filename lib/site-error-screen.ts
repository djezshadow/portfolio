import { getNotFoundCopy, notFoundImageFormats, readNotFoundImageLayout, type NotFoundCopySettings } from "@/lib/not-found-design";

type Settings = NotFoundCopySettings & { notFoundImageUrl?: string | null; notFoundImageLayout?: unknown };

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

export function siteErrorResponse(settings: Settings | null, locale: "es" | "en", status: 500 | 503, head = false) {
  const en = locale === "en";
  const maintenance = status === 503;
  const copy = getNotFoundCopy(settings);
  const layout = readNotFoundImageLayout(settings?.notFoundImageLayout);
  const source = imageSource(settings?.notFoundImageUrl);
  const customTitle = en ? copy.titleEn || copy.title : copy.title || copy.titleEn;
  const customMessage = en ? copy.messageEn || copy.message : copy.message || copy.messageEn;
  const hasCustomCopy = settings?.notFoundTitle || settings?.notFoundTitleEn || settings?.notFoundMessage || settings?.notFoundMessageEn;
  const title = maintenance ? (en ? "Under maintenance" : "En mantenimiento")
    : (hasCustomCopy && customTitle) || (en ? "This scene was interrupted" : "La escena se interrumpió");
  const message = maintenance ? (en ? "The portfolio will be back soon." : "El portfolio vuelve en breve.")
    : (hasCustomCopy && customMessage) || (en ? "Something went wrong. You can try again from the home page." : "Algo falló. Podés volver a intentar desde el inicio.");
  const headers: Record<string, string> = {
    "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' https:; base-uri 'none'; frame-ancestors 'none'",
  };
  if (maintenance) headers["Retry-After"] = "300";
  const body = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escape(title)} · DJEZSHADOW</title>
    <style>
      *{box-sizing:border-box}
      body{margin:0;background:#e9e4dc;color:#17140f;font:16px/1.55 system-ui,sans-serif}
      main{display:grid;min-height:100svh;place-items:center;padding:2rem 1.5rem;text-align:center}
      article{width:100%;max-width:42rem;overflow-wrap:anywhere}
      .mark{font:12px monospace;letter-spacing:.1em;color:#80581e}
      figure{margin:1.25rem auto;overflow:hidden;border-radius:1rem}
      img{display:block;width:100%;height:100%;object-fit:cover}
      h1{font:clamp(2rem,6vw,3.5rem)/1.1 Georgia,serif;margin:1rem 0}
      p{white-space:pre-line}
      a{display:inline-block;margin-top:.75rem;color:inherit;border:1px solid #17140f30;border-radius:2rem;padding:.6rem 1.2rem;text-decoration:none}
      a:hover{text-decoration:underline}
    </style></head><body><main><article>
    <span class="mark">${status} · DJEZSHADOW</span>
    ${source ? `<figure style="width:${layout.width}%;aspect-ratio:${notFoundImageFormats[layout.format].ratio}"><img src="${escape(source)}" alt=""
      style="object-position:${layout.x}% ${layout.y}%;transform-origin:${layout.x}% ${layout.y}%;transform:scale(${layout.zoom / 100})"></figure>` : ""}
    <h1>${escape(title)}</h1><p>${escape(message)}</p>
    ${maintenance ? "" : `<a href="/${locale}">${en ? "Back home" : "Volver al inicio"}</a>`}
    </article></main></body></html>`;
  return new Response(head ? null : body, { status, headers });
}
