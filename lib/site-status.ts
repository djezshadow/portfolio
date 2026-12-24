import { prisma } from "@/lib/prisma";

const screenFields = {
  footerInstagramUrl: true, footerTiktokUrl: true, footerLinkedinUrl: true, footerYoutubeUrl: true,
  footerCopyrightEs: true, footerCopyrightEn: true,
  maintenanceEnabled: true, notFoundTitle: true, notFoundTitleEn: true,
  maintenanceAllowAbout: true, maintenanceAllowContact: true,
  notFoundMessage: true, notFoundMessageEn: true, notFoundImageUrl: true, notFoundImageLayout: true,
  maintenanceTitle: true, maintenanceTitleEn: true, maintenanceMessage: true, maintenanceMessageEn: true,
  maintenanceImageUrl: true, maintenanceImageLayout: true,
} as const;

type ScreenSettings = Awaited<ReturnType<typeof querySettings>>;
let last: { settings: ScreenSettings; expires: number } | undefined;
let pending: Promise<ScreenSettings> | undefined;

function querySettings() {
  return prisma.siteSettings.findUnique({ where: { id: "default" }, select: screenFields });
}

export function isMaintenanceForced() {
  return process.env.PORTFOLIO_MAINTENANCE === "1";
}

export async function readSiteStatus() {
  if (last && last.expires > Date.now()) return last.settings;
  pending ??= querySettings().catch((error) => {
    console.error("No se pudo consultar el estado del portfolio", error);
    return last?.settings ?? null;
  }).then((settings) => {
    last = { settings, expires: Date.now() + 3000 };
    return settings;
  }).finally(() => { pending = undefined; });
  return pending;
}
