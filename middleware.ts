import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { locales, defaultLocale } from "@/lib/i18n/dictionaries";
import { isMaintenanceForced, readSiteStatus } from "@/lib/site-status";
import { siteErrorResponse } from "@/lib/site-error-screen";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // --- Admin: se queda en español, sin prefijo de idioma, protegido por login ---
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (pathname === "/admin/login") return NextResponse.next();

    const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const valid = token ? await verifySessionToken(token) : false;

    if (!valid) {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
    return NextResponse.next();
  }

  if (pathname === "/error-del-sitio" || pathname.startsWith("/api/auth/")) return NextResponse.next();

  const settings = await readSiteStatus();
  if (isMaintenanceForced() || settings?.maintenanceEnabled) {
    const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const canPreview = !/^\/moderator(?:\/|$)/.test(pathname) && token && await verifySessionToken(token);
    const sharedPath = pathname.replace(/^\/(?:es|en)(?=\/|$)/, "").replace(/\/$/, "");
    const allowShared = (settings?.maintenanceAllowAbout !== false && sharedPath === "/sobre-mi")
      || (settings?.maintenanceAllowContact !== false && (sharedPath === "/contacto" || sharedPath === "/contacto/confirmar"));
    if (!canPreview && settings?.maintenanceAllowAbout !== false && pathname === "/api/protected-cover" && req.method === "POST") {
      const headers = new Headers(req.headers);
      headers.set("x-portfolio-cover-owner", "about");
      return NextResponse.next({ request: { headers } });
    }
    if (!canPreview && !allowShared) {
      if (pathname === "/api" || pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "maintenance" }, {
          status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "300" },
        });
      }
      const locale = pathname === "/en" || pathname.startsWith("/en/") ? "en" : defaultLocale;
      return siteErrorResponse(settings, locale, 503, req.method === "HEAD", req.nextUrl.searchParams.get("tema"));
    }
  }
  if (pathname === "/api" || pathname.startsWith("/api/") || pathname === "/sitemap.xml" || pathname === "/compat") return NextResponse.next();

  if (pathname === "/moderator" || pathname.startsWith("/moderator/")) return NextResponse.next();

  const userAgent = req.headers.get("user-agent") ?? "";
  const firefox = userAgent.match(/\bFirefox\/(\d+)/i);
  const oldBrowser = (firefox && Number(firefox[1]) < 128)
    || /SmartTV|Smart-TV|HbbTV|NetCast|Viera|BRAVIA|Tizen|webOS|TV Safari|MSIE|Trident/i.test(userAgent);
  const legacyPath = pathname.match(/^\/(es|en)(?:\/(catalogo|categoria|proyecto|sobre-mi|contacto)(?:\/([^/]+))?)?\/?$/);
  const preference = req.cookies.get("portfolio-mode")?.value;
  const modern = req.nextUrl.searchParams.get("moderno");
  const compatibilityUrl = req.nextUrl.clone();
  compatibilityUrl.pathname = "/compat";
  compatibilityUrl.searchParams.delete("moderno");
  compatibilityUrl.searchParams.set("lang", legacyPath?.[1] ?? defaultLocale);
  const section = legacyPath?.[2];
  const id = legacyPath?.[3];
  if (id && (section === "proyecto" || section === "categoria")) {
    try { compatibilityUrl.searchParams.set(section, decodeURIComponent(id)); }
    catch { compatibilityUrl.searchParams.set(section, id); }
  }
  if (section === "sobre-mi" || section === "contacto") compatibilityUrl.searchParams.set("seccion", section);
  if (oldBrowser && preference !== "completo" && (legacyPath || pathname === "/")
    && modern !== "1" && modern !== "temporal") {
    return NextResponse.redirect(compatibilityUrl, { headers: { "Cache-Control": "private, no-store", Vary: "User-Agent, Cookie" } });
  }

  // --- Sitio público: fuerza prefijo /es o /en ---
  const locale = locales.find(
    (l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`)
  );
  if (locale) {
    const headers = new Headers(req.headers);
    headers.set("x-portfolio-locale", locale);
    headers.set("x-portfolio-full-mode", oldBrowser && (modern === "1" || modern === "temporal" || preference === "completo") ? "1" : "0");
    const response = NextResponse.next({ request: { headers } });
    if (modern === "1") {
      response.cookies.set("portfolio-mode", "completo", { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
      response.headers.set("Cache-Control", "private, no-store");
    }
    return response;
  }

  const url = req.nextUrl.clone();
  url.pathname = `/${defaultLocale}${pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!_next/|favicon\\.ico$|robots\\.txt$|plantillas/).*)"],
};
