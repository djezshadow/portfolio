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
