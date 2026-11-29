export type SelectedEntry = {
  kind: "project" | "instagram" | "youtube";
  value: string;
  title?: string;
  internalName?: string;
  coverUrl?: string;
  mediaId?: string;
};

export function readSelectedEntries(input: unknown): SelectedEntry[] {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 3).flatMap((entry) => {
    if (!entry || !["project", "instagram", "youtube"].includes(entry.kind) || typeof entry.value !== "string" || !entry.value.trim()) return [];
    return [{
      kind: entry.kind, value: entry.value,
      title: typeof entry.title === "string" ? entry.title : undefined,
      internalName: typeof entry.internalName === "string" ? entry.internalName : undefined,
      coverUrl: typeof entry.coverUrl === "string" ? entry.coverUrl : undefined,
      mediaId: entry.kind === "project" && typeof entry.mediaId === "string" ? entry.mediaId : undefined,
    }];
  });
}
