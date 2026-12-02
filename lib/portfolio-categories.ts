import { cache } from "react";
import { prisma } from "@/lib/prisma";
import type { PortfolioTrack } from "@/lib/portfolio-track";

const names = { fotos: ["fotos", "photos"], videos: ["videos"] };

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}

export function findTrackCategory<T extends { id: string; name: string; slug: string }>(
  categories: T[], track: PortfolioTrack, configuredId?: string | null,
) {
  return categories.find(({ id }) => id === configuredId)
    ?? categories.find(({ slug }) => names[track].includes(normalize(slug)))
    ?? categories.find(({ name }) => names[track].includes(normalize(name)));
}

export const getTrackCategories = cache(async () => {
  const [settings, categories] = await Promise.all([
    prisma.siteSettings.findUnique({ where: { id: "default" }, select: { photoEntranceCategory: true, videoEntranceCategory: true } }),
    prisma.category.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }], select: { id: true, slug: true, name: true } }),
  ]);
  return {
    fotos: findTrackCategory(categories, "fotos", settings?.photoEntranceCategory),
    videos: findTrackCategory(categories, "videos", settings?.videoEntranceCategory),
  };
});

export async function trackCategoryId(track: PortfolioTrack) {
  return (await getTrackCategories())[track]?.id ?? "";
}
