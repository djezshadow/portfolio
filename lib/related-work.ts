import { prisma } from "@/lib/prisma";
import { getTrackCategories } from "@/lib/portfolio-categories";
import { portfolioMediaType, type PortfolioTrack } from "@/lib/portfolio-track";
import { publicProjectWhere, visibleProjectMediaWhere } from "@/lib/public-projects";
import { formatWorkDate, projectMediaWorkDate } from "@/lib/work-date";

export function relatedDateLabel(label: string, date: Date | null | undefined, locale: "es" | "en" = "es") {
  return date ? `${label} · ${formatWorkDate(date, locale)}` : label;
}

export function relatedInstagram(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && ["instagram.com", "www.instagram.com"].includes(url.hostname)
      && !url.port && !url.username && !url.password && /^\/(p|reel|tv)\/[\w-]+\/?$/.test(url.pathname)) {
      return `https://www.instagram.com${url.pathname}`;
    }
  } catch { /* invalid URL */ }
  return null;
}

export type RelatedDestination = { value: string; label: string; labelEn: string; href: string; byDate?: boolean };
export type RelatedNotice = { href: string; destination: "fotos" | "videos" | "instagram" };

export async function relatedDestinations(track: PortfolioTrack, locale = "es", ids?: string[]) {
  const roots = await getTrackCategories();
  const categoryId = roots[track]?.id;
  if (!categoryId || ids?.length === 0) return [];
  const mediaWhere = { ...visibleProjectMediaWhere, type: portfolioMediaType(track), videoVisibility: "public",
    ...(track === "videos" ? { videoProvider: { not: null }, videoId: { not: null } } : { url: { not: "" } }) };
  const projects = await prisma.project.findMany({
    where: { ...publicProjectWhere(), ...(ids && { id: { in: ids } }),
      categories: { some: { categoryId, category: { isComingSoon: false } } }, media: { some: mediaWhere } },
    orderBy: [{ title: "asc" }, { id: "asc" }],
    select: {
      id: true, title: true, titleEn: true, workDate: true,
      mediaGroups: { where: { visibility: "public", media: { some: mediaWhere } },
        select: { id: true, name: true, nameEn: true, workDate: true }, orderBy: { order: "asc" } },
      media: { where: mediaWhere, select: { id: true, groupId: true, videoTitle: true, videoTitleEn: true,
        photoTitle: true, photoTitleEn: true, altText: true, altTextEn: true, workDate: true }, orderBy: [{ order: "asc" }, { id: "asc" }] },
    },
  });
  return projects.flatMap(({ id, title, titleEn, workDate, mediaGroups, media }): RelatedDestination[] => {
    const base = `/${locale}/proyecto/${encodeURIComponent(id)}?recorrido=${track}`;
    const groups = new Map(mediaGroups.map((group) => [group.id, group]));
    const dateFor = (item: typeof media[number]) => projectMediaWorkDate(portfolioMediaType(track),
      item.workDate, groups.get(item.groupId ?? "")?.workDate, workDate);
    const dates = [...new Set(media.flatMap((item) => {
      const date = dateFor(item);
      return date ? [date.toISOString().slice(0, 10)] : [];
    }))].sort().reverse();
    return [
      { value: id, label: relatedDateLabel(title, workDate), labelEn: relatedDateLabel(titleEn || title, workDate, "en"), href: base },
      ...dates.map((date) => ({
        value: `${id}:fecha:${date}`, byDate: true,
        label: `${title} · ${formatWorkDate(date, "es")}`,
        labelEn: `${titleEn || title} · ${formatWorkDate(date, "en")}`,
        href: `${base}&fecha=${date}`,
      })),
      ...(track === "fotos" ? mediaGroups.map((group) => ({
        value: `${id}:album:${group.id}`, label: relatedDateLabel(`${title} · ${group.name}`, group.workDate ?? workDate),
        labelEn: relatedDateLabel(`${titleEn || title} · ${group.nameEn || group.name}`, group.workDate ?? workDate, "en"),
        href: `${base}&album=${encodeURIComponent(group.id)}`,
      })) : []),
      ...media.map((item, index) => {
        const group = track === "fotos" ? groups.get(item.groupId ?? "") : undefined;
        const es = track === "fotos" ? item.photoTitle || item.altText || `Foto ${index + 1}` : item.videoTitle || `Video ${index + 1}`;
        const en = track === "fotos" ? item.photoTitleEn || item.altTextEn || item.photoTitle || item.altText || `Photo ${index + 1}` : item.videoTitleEn || es;
        const date = dateFor(item);
        return { value: `${id}:media:${item.id}`, label: relatedDateLabel([title, group?.name, es].filter(Boolean).join(" · "), date),
          labelEn: relatedDateLabel([titleEn || title, group?.nameEn || group?.name, en].filter(Boolean).join(" · "), date, "en"), href: `${base}&media=${encodeURIComponent(item.id)}` };
      }),
    ];
  });
}

export function readRelatedWorks(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([key, target]) =>
    /^(fotos|videos)(?::(?:[\w-]+|fecha:\d{4}-\d{2}-\d{2}))?$/.test(key) && typeof target === "string"));
}

export async function relatedNotices(value: unknown, locale: string, tracks: PortfolioTrack[]) {
  const entries = Object.entries(readRelatedWorks(value));
  const result: Record<string, RelatedNotice> = {};
  for (const source of tracks) {
    const entriesForTrack = entries.filter(([key]) => key.split(":")[0] === source);
    const destination = source === "fotos" ? "videos" : "fotos";
    const ids = [...new Set(entriesForTrack.filter(([, target]) => !target.startsWith("https://")).map(([, target]) => target.split(":")[0]))];
    const options = new Map((await relatedDestinations(destination, locale, ids)).map((option) => [option.value, option.href]));
    for (const [key, target] of entriesForTrack) {
      const instagram = relatedInstagram(target);
      const href = instagram ?? options.get(target);
      if (href) result[key] = { href, destination: instagram ? "instagram" : destination };
    }
  }
  return result;
}
