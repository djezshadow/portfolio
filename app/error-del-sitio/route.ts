import { isMaintenanceForced, readSiteStatus } from "@/lib/site-status";
import { siteErrorResponse } from "@/lib/site-error-screen";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const settings = await readSiteStatus();
  const locale = new URL(request.url).searchParams.get("locale") === "en" ? "en" : "es";
  return siteErrorResponse(settings, locale, isMaintenanceForced() || settings?.maintenanceEnabled ? 503 : 500, request.method === "HEAD");
}

export const HEAD = GET;
