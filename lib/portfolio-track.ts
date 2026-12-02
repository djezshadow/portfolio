export function portfolioTrack(value: unknown) {
  return value === "fotos" || value === "videos" ? value : undefined;
}

export type PortfolioTrack = NonNullable<ReturnType<typeof portfolioTrack>>;

export function portfolioMediaType(track: PortfolioTrack) {
  return track === "fotos" ? "image" as const : "video" as const;
}

export function includedInTrack(selection: unknown, track: PortfolioTrack) {
  return selection === "ambos" || selection === track;
}

export function instagramInTrack(post: { portfolioTrack: string | null; url: string; fallbackYoutubeId: string | null }, track: PortfolioTrack) {
  if (post.portfolioTrack) return includedInTrack(post.portfolioTrack, track);
  return track === "videos" && Boolean(post.fallbackYoutubeId || /\/reels?\//i.test(post.url));
}

export function portfolioHref(href: string, track?: PortfolioTrack) {
  if (!track || !/^\/(es|en)(?:[/?#]|$)/.test(href)) return href;
  const url = new URL(href, "https://portfolio.local");
  if (!url.searchParams.has("recorrido")) url.searchParams.set("recorrido", track);
  return url.pathname + url.search + url.hash;
}

export function trackCategoryPageEnabled(design: unknown, track: PortfolioTrack) {
  const key = track === "fotos" ? "photoCategoryPageEnabled" : "videoCategoryPageEnabled";
  return !design || typeof design !== "object" || !Object.hasOwn(design, key)
    || (design as Record<string, unknown>)[key] !== false;
}

export function trackCategoryFallback(locale: string, track: PortfolioTrack, design: unknown) {
  const key = track === "fotos" ? "showPhotoCatalog" : "showVideoCatalog";
  const catalog = !design || typeof design !== "object" || (design as Record<string, unknown>)[key] !== false;
  return { href: portfolioHref(`/${locale}${catalog ? "/catalogo" : ""}`, track), catalog };
}
