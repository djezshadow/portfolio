import { prisma } from "@/lib/prisma";
import { getTrackCategories } from "@/lib/portfolio-categories";
import { portfolioTrack, portfolioMediaType, type PortfolioTrack } from "@/lib/portfolio-track";
import { publicProjectWhere, visibleProjectMediaWhere } from "@/lib/public-projects";
import { formatWorkDate, isWorkDate, projectMediaWorkDate } from "@/lib/work-date";
import { activeFestiveBanner, festiveStyle, visitorTimeZone } from "@/lib/festive-title";
import { footerCopyright } from "@/lib/footer-socials";

export const dynamic = "force-dynamic";

const css = `
body{margin:0;background:#0c0b11;color:#f3efff;font:16px/1.5 Arial,sans-serif}
.wrap{width:92%;max-width:1080px;margin:auto}
.header,.footer{padding:20px 0;background:#181522}
.header{border-bottom:1px solid #3f3459}.footer{margin-top:32px;border-top:1px solid #3f3459}
.brand{font:bold 22px Georgia,serif;letter-spacing:3px;color:#fff}
main{display:block;padding-top:22px}h1{font:normal 40px Georgia,serif;margin:16px 0;color:#fff}
a{color:#d3c3ff}a:focus{outline:3px solid #f2d6ff;outline-offset:3px}
.nav a,.button{display:inline-block;padding:8px 12px;margin:4px 5px 4px 0;border:1px solid #64528a;border-radius:18px}
.card{display:inline-block;vertical-align:top;width:30%;margin:8px 1% 12px 0;border:1px solid #4e3d6a;border-radius:12px;overflow:hidden;background:#211a32;background:linear-gradient(#34254f,#211a32)}
.card a{display:block;color:#fff;text-decoration:none}.card strong{display:block;padding:13px;background:#31234d}
.card img{display:block;width:100%;height:auto;border:0;background:#181522}.entrance .card{width:46%}
.entrance-cover{display:block;height:0;padding-top:65%;background-color:#181522;background-position:center center;background-repeat:no-repeat;background-size:cover}
.note{color:#cbc2dc}.description{white-space:pre-wrap}
@media(max-width:640px){h1{font-size:30px}.card{width:46%}}
@media(max-width:390px){.card,.entrance .card{width:98%}}
`;

function escape(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]!);
}

function link(href: string, label: string, className = "") {
  return `<a href="${escape(href)}" class="${className}">${escape(label)}</a>`;
}

function card(href: string, label: string, image?: string, entrance = false) {
  const cover = entrance
    ? `<span class="entrance-cover" aria-hidden="true"${image ? ` style="background-image:url('${escape(image)}')"` : ""}></span>`
    : image ? `<img src="${escape(image)}" alt="">` : "";
  return `<div class="card"><a href="${escape(href)}">${cover}<strong>${escape(label)}</strong></a></div>`;
}

function photoUrl(id: string, width = 560) {
  return `/api/media/${encodeURIComponent(id)}?formato=jpeg&w=${width}`;
}

function videoUrl(provider: string | null, id: string | null) {
  if (!id) return undefined;
  if (provider === "youtube" && /^[\w-]{11}$/.test(id)) return `https://www.youtube.com/watch?v=${id}`;
  if (provider === "vimeo" && /^\d+$/.test(id)) return `https://vimeo.com/${id}`;
  return undefined;
}

function videoImage(provider: string | null, id: string | null) {
  return provider === "youtube" && videoUrl(provider, id) ? `https://img.youtube.com/vi/${id}/mqdefault.jpg` : undefined;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = url.searchParams;
  if (query.get("modo") === "compatible") {
    query.delete("modo");
    return new Response(null, { status: 303, headers: {
      Location: url.pathname + url.search,
      "Set-Cookie": "portfolio-mode=compatible; Path=/; SameSite=Lax; Max-Age=31536000",
      "Cache-Control": "private, no-store",
    } });
  }
  const locale = query.get("lang") === "en" ? "en" : "es";
  const en = locale === "en";
  const titles = { fotos: en ? "Photos" : "Fotos", videos: "Videos" };
  const projectId = query.get("proyecto");
  const categorySlug = query.get("categoria");
  const album = query.get("album");
  const requestedDate = query.get("fecha");
  const workDay = isWorkDate(requestedDate) ? requestedDate : undefined;
  const dateQuery: Record<string, string> = workDay ? { fecha: workDay } : {};
  const section = query.get("seccion");
  const requestedTrack = portfolioTrack(query.get("recorrido"));
  const localized = (es: string, english: string | null) => en && english ? english : es;
  const href = (values: Record<string, string> = {}, language = locale) => `/compat?${new URLSearchParams({ lang: language, ...values })}`;
  let track: PortfolioTrack | undefined = requestedTrack;
  let status = 200;
  let title = en ? "Portfolio" : "Portafolio";
  let body = "";
  const copy = await prisma.siteSettings.findUnique({
    where: { id: "default" },
    select: { festiveEnabled: true, festivePreset: true, festiveTitle: true, festiveTitleEn: true, festiveAutomatic: true,
      festiveDesign: true, festiveSchedule: true, footerCopyrightEs: true, footerCopyrightEn: true },
  }).catch(() => null);
  const greeting = !projectId && !categorySlug && !section ? activeFestiveBanner(locale, copy, new Date(), visitorTimeZone(request.headers.get("x-vercel-ip-timezone"))) : null;
  const style = festiveStyle(greeting?.preset, greeting?.design);

  try {
    if (section === "sobre-mi" || section === "contacto") {
      const details = await prisma.siteSettings.findUnique({ where: { id: "default" }, select: {
        aboutTitle: true, aboutTitleEn: true, aboutContent: true, aboutContentEn: true,
        footerInstagramUrl: true, footerLinkedinUrl: true, footerYoutubeUrl: true, footerTiktokUrl: true,
      } });
      if (section === "sobre-mi") {
        title = localized(details?.aboutTitle || (en ? "About me" : "Sobre mí"), details?.aboutTitleEn ?? null);
        body = `<p class="description">${escape(localized(details?.aboutContent ?? "", details?.aboutContentEn ?? null))}</p>`;
      } else {
        title = en ? "Contact" : "Contacto";
        body = link(`/${locale}/contacto?moderno=temporal`, en ? "Open contact form" : "Abrir formulario de contacto", "button");
      }
      for (const [label, url] of [["Instagram", details?.footerInstagramUrl], ["TikTok", details?.footerTiktokUrl],
        ["LinkedIn", details?.footerLinkedinUrl], ["YouTube", details?.footerYoutubeUrl]]) {
        if (label && url && /^https:\/\//i.test(url)) body += link(url, label, "button");
      }
    } else {
    const roots = await getTrackCategories();
    track ??= categorySlug && roots.fotos?.slug === categorySlug ? "fotos" : categorySlug && roots.videos?.slug === categorySlug ? "videos" : undefined;
    const trackQuery: Record<string, string> = track ? { recorrido: track } : {};
    const category = track ? roots[track] : undefined;
    const publicMedia = { ...visibleProjectMediaWhere, videoVisibility: "public", ...(track ? { type: portfolioMediaType(track) } : {}) } as const;
    if (projectId) {
      const project = await prisma.project.findFirst({
        where: { ...publicProjectWhere(), id: projectId, ...(track && { categories: { some: { categoryId: category?.id ?? "", category: { isComingSoon: false } } } }) },
        select: {
          title: true, titleEn: true, description: true, descriptionEn: true, workDate: true,
          mediaGroups: { where: { visibility: "public", media: { some: publicMedia } },
            select: { id: true, name: true, nameEn: true, workDate: true }, orderBy: { order: "asc" } },
          media: { where: { ...publicMedia, ...(album && { groupId: album === "ungrouped" ? null : album }) },
            select: { id: true, type: true, groupId: true, workDate: true, altText: true, altTextEn: true, photoTitle: true, photoTitleEn: true,
              videoTitle: true, videoTitleEn: true, videoProvider: true, videoId: true },
            orderBy: [{ order: "asc" }, { id: "asc" }] },
        },
      });
      if (!project) {
        status = 404;
        title = en ? "Project unavailable" : "Proyecto no disponible";
      } else {
        const group = project.mediaGroups.find(({ id }) => id === album);
        title = group ? localized(group.name, group.nameEn) : localized(project.title, project.titleEn);
        const description = localized(project.description ?? "", project.descriptionEn);
        const groupDates = new Map(project.mediaGroups.map((item) => [item.id, item.workDate]));
        const media = workDay ? project.media.filter((item) =>
          projectMediaWorkDate(item.type, item.workDate, groupDates.get(item.groupId ?? ""), project.workDate)?.toISOString().slice(0, 10) === workDay)
          : project.media;
        const groups = workDay ? project.mediaGroups.filter((item) => media.some((entry) => entry.groupId === item.id)) : project.mediaGroups;
        const pages = Math.max(1, Math.ceil(media.length / 12));
        const page = Math.max(1, Math.min(pages, Math.floor(Number(query.get("pagina")) || 1)));
        const projectHref = (values: Record<string, string> = {}) => href({ ...trackQuery, proyecto: projectId, ...values });
        body = (group ? link(projectHref(dateQuery), en ? "← Project" : "← Proyecto", "button") :
          `<p class="description">${escape(description)}</p>` + (groups.length ?
            `<div class="nav">${groups.map((item) => link(projectHref({ ...dateQuery, album: item.id }), localized(item.name, item.nameEn))).join("")}</div>` : ""));
        if (workDay) body += `<p>${escape(formatWorkDate(workDay, locale))}</p>`
          + link(projectHref(), en ? "See the full project" : "Ver el trabajo completo", "button");
        body += `<div>${media.slice((page - 1) * 12, page * 12).map((item) => {
          if (item.type === "image") {
            const label = localized(item.photoTitle || item.altText || (en ? "Open photo" : "Abrir foto"), item.photoTitleEn || item.altTextEn);
            return card(photoUrl(item.id, 1600), label, photoUrl(item.id));
          }
          const url = videoUrl(item.videoProvider, item.videoId);
          return url ? card(url, localized(item.videoTitle || (en ? "Watch video" : "Ver video"), item.videoTitleEn), videoImage(item.videoProvider, item.videoId)) : "";
        }).join("")}</div>`;
        const pageHref = (number: number) => projectHref({ ...dateQuery, ...(album && { album }), pagina: String(number) });
        if (page > 1) body += link(pageHref(page - 1), en ? "← Previous" : "← Anterior", "button");
        if (page < pages) body += link(pageHref(page + 1), en ? "Next →" : "Siguiente →", "button");
      }
    } else {
      const listed = !!(track || categorySlug);
      const catalog = listed ? await prisma.project.findMany({
        where: { ...publicProjectWhere(), categories: { some: { category: { isComingSoon: false,
          ...(track ? { id: category?.id ?? "" } : { slug: categorySlug ?? "" }) } } }, media: { some: publicMedia } },
        orderBy: [{ workDate: "desc" }, { order: "asc" }, { id: "asc" }],
        select: { id: true, title: true, titleEn: true, media: { where: publicMedia,
          orderBy: [{ isThumbnail: "desc" }, { order: "asc" }],
          select: { id: true, type: true, videoProvider: true, videoId: true }, take: 1 } },
      }) : [];
      if (listed) {
        title = track ? titles[track] : title;
        body = catalog.map((project) => {
          const cover = project.media[0];
          return card(href({ ...trackQuery, proyecto: project.id }), localized(project.title, project.titleEn),
            cover?.type === "image" ? photoUrl(cover.id) : videoImage(cover?.videoProvider ?? null, cover?.videoId ?? null));
        }).join("") || `<p>${en ? "No published work yet." : "Todavía no hay trabajos publicados."}</p>`;
      } else {
        const covers = await Promise.all((["fotos", "videos"] as const).map((kind) => prisma.media.findFirst({
          where: { ...visibleProjectMediaWhere, videoVisibility: "public", type: portfolioMediaType(kind),
            project: { ...publicProjectWhere(), categories: { some: { categoryId: roots[kind]?.id ?? "", category: { isComingSoon: false } } } } },
          orderBy: [{ isThumbnail: "desc" }, { order: "asc" }],
          select: { id: true, type: true, videoProvider: true, videoId: true },
        })));
        body = `<div class="entrance">${(["fotos", "videos"] as const).map((kind, index) => {
          const cover = covers[index];
          return card(href({ recorrido: kind }), titles[kind], cover?.type === "image" ? photoUrl(cover.id) :
            videoImage(cover?.videoProvider ?? null, cover?.videoId ?? null), true);
        }).join("")}</div>`;
      }
    }
    }
  } catch (error) {
    console.error("No se pudo abrir la versión compatible", error);
    status = 503;
    title = en ? "Portfolio temporarily unavailable" : "Portafolio temporalmente no disponible";
  }

  const sameView = { ...dateQuery, ...(track && { recorrido: track }), ...(projectId && { proyecto: projectId }),
    ...(categorySlug && { categoria: categorySlug }), ...(album && { album }), ...(section && { seccion: section }) };
  const modern = `/${locale}${projectId ? `/proyecto/${encodeURIComponent(projectId)}` : section === "sobre-mi" || section === "contacto" ? `/${section}` : ""}?${new URLSearchParams({
    moderno: "1", ...dateQuery, ...(track && { recorrido: track }), ...(album && { album }),
  })}`;
  return new Response(`<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex,follow"><title>${escape(title)} · DJEZSHADOW</title><style>${css}</style></head>
    <body><div class="header"><div class="wrap"><a class="brand" href="${href()}">DJEZSHADOW®</a>
      <div class="nav">${link(href(), en ? "Home" : "Inicio")}${link(href({ recorrido: "fotos" }), titles.fotos)}${link(href({ recorrido: "videos" }), titles.videos)}
      ${link(href(sameView, en ? "es" : "en"), en ? "ES" : "EN")}</div></div></div>
    <main class="wrap">${greeting ? `<p style="padding:20px;border-radius:14px;background:${style.colors[0]};color:${style.accent};font-size:2em;font-weight:bold;text-align:center;white-space:pre-line;overflow-wrap:break-word"><span aria-hidden="true">${escape(style.decoration)}</span><br>${escape(greeting.title)}</p>` : ""}<h1>${escape(title)}</h1>${body}</main>
    <div class="footer"><div class="wrap">${link(href({ seccion: "sobre-mi" }), en ? "About me" : "Sobre mí", "button")}
      ${link(href({ seccion: "contacto" }), en ? "Contact" : "Contacto", "button")}
      ${link(modern, en ? "Full site" : "Versión completa", "button")}<p>${escape(footerCopyright(locale, copy))}</p></div></div></body></html>`, {
    status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
