export const projectVideoVisibilities = {
  public: "Público",
  hidden: "Oculto",
  locked: "Próximamente · con candado",
} as const;

export function projectVideoVisibility(value: unknown) {
  return value === "hidden" || value === "locked" ? value : "public";
}

export function publicProjectMedia<T extends { type: string; videoVisibility: string; videoId: string | null; videoProvider: unknown; moderationHiddenAt?: Date | null }>(media: T[]) {
  return media.filter((item) => !item.moderationHiddenAt && (item.type !== "video" || item.videoVisibility !== "hidden")).map((item) =>
    item.type === "video" && item.videoVisibility === "locked"
      ? { ...item, videoId: null, videoProvider: null }
      : item
  );
}
