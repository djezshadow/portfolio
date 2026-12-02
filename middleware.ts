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

  // --- Sitio público: fuerza prefijo /es o /en ---
  const locale = locales.find(
    (l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`)
  );
  if (locale) {
    const headers = new Headers(req.headers);
    headers.set("x-portfolio-locale", locale);
    return NextResponse.next({ request: { headers } });
  }

  const url = req.nextUrl.clone();
  url.pathname = `/${defaultLocale}${pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!_next/|favicon\\.ico$|robots\\.txt$|plantillas/).*)"],
};
