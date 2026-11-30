export const projectVideoVisibilities = {
  public: "Público",
  hidden: "Oculto",
  locked: "Próximamente · con candado",
} as const;

export function projectVideoVisibility(value: unknown) {
  return value === "hidden" || value === "locked" ? value : "public";
}

export function publicProjectMedia<T extends { videoVisibility: string; videoId: string | null; videoProvider: unknown; moderationHiddenAt?: Date | null; groupId?: string | null }>(
  media: T[], groups: { id: string; visibility: string }[],
) {
  const unavailable = new Set(groups.filter((group) => group.visibility !== "public").map((group) => group.id));
  return media.filter((item) => !item.moderationHiddenAt && item.videoVisibility !== "hidden"
    && (!item.groupId || !unavailable.has(item.groupId))).map((item) =>
    item.videoVisibility === "locked"
      ? { ...item, videoId: null, videoProvider: null, url: "", bakedThumbUrl: null, bakedFullUrl: null }
      : item
  );
}
