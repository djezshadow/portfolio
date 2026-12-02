import type { SiteSettings } from "@prisma/client";
import type { PortfolioTrack } from "@/lib/portfolio-track";

const homeKeys = [
  "showreelUrl", "heroTitle1", "heroTitle1En", "heroTitle2", "heroTitle2En", "heroTitle2Hidden", "heroSubtitle",
  "heroSubtitleEn", "heroKicker", "heroKickerEn", "heroKickerShowTimecode", "carouselPreset",
  "homeAlign", "carouselItemSize", "carouselGap", "carouselBackground", "carouselShadow",
  "carouselGlass", "carouselAlign",
] as const;

type HomeSettings = Pick<SiteSettings, typeof homeKeys[number] | "homeSectionOrder" | "photoHomeSettings" |
  "videoHomeSettings" | "photoHomeOrder" | "videoHomeOrder">;

export function portfolioHomeSettings(settings: HomeSettings, track?: PortfolioTrack) {
  if (!track) return settings;
  const saved = track === "fotos" ? settings.photoHomeSettings : settings.videoHomeSettings;
  const overrides = saved && typeof saved === "object" && !Array.isArray(saved)
    ? Object.fromEntries(homeKeys.filter((key) => Object.hasOwn(saved, key)).map((key) => [key, saved[key]]))
    : {};
  return {
    ...settings, ...overrides,
    homeSectionOrder: (track === "fotos" ? settings.photoHomeOrder : settings.videoHomeOrder) ?? settings.homeSectionOrder,
  };
}
