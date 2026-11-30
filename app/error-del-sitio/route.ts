import { isMaintenanceForced, readSiteStatus } from "@/lib/site-status";
import { siteErrorResponse } from "@/lib/site-error-screen";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const settings = await readSiteStatus();
  const params = new URL(request.url).searchParams;
  const locale = params.get("locale") === "en" ? "en" : "es";
  return siteErrorResponse(settings, locale, isMaintenanceForced() || settings?.maintenanceEnabled ? 503 : 500,
    request.method === "HEAD", params.get("tema"));
}

export const HEAD = GET;
