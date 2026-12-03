import { isWorkDate as isSelectedWorkDate } from "./work-date";

export { isSelectedWorkDate };

export type SelectedEntry = {
  kind: "project" | "instagram" | "youtube";
  value: string;
  title?: string;
  titleEn?: string;
  internalName?: string;
  coverUrl?: string;
  coverMediaId?: string;
  workDate?: string;
  mediaId?: string;
};

export const selectedWorkLayouts = {
  editorial: "Editorial · una portada principal y trabajos de apoyo",
  magazine: "Mixto · portada horizontal y retratos debajo",
  horizontal: "Horizontal · portadas panorámicas apiladas",
  vertical: "Vertical · grilla de portadas en formato retrato",
  carousel: "Carrusel · portadas del mismo tamaño",
  spotlight: "Carrusel destacado · primera portada más grande",
} as const;

export type SelectedWorkLayout = keyof typeof selectedWorkLayouts;

export const selectedWorkCueSizes = {
  original: "Original · texto y flecha",
  compact: "Vidrio · chico",
  medium: "Vidrio · mediano",
  large: "Vidrio · grande",
} as const;

export type SelectedWorkCueSize = keyof typeof selectedWorkCueSizes;

export const selectedWorkScaleMin = 65;
export const selectedWorkScaleMax = 100;

export function readSelectedWorkScale(input: unknown, track?: string): number {
  const scale = input && typeof input === "object" && "scale" in input ? input.scale : undefined;
  const value = typeof scale === "string" && scale.trim() ? Number(scale) : scale;
  if (typeof value !== "number" || !Number.isFinite(value)) return track === "fotos" ? 80 : 100;
  return Math.min(selectedWorkScaleMax, Math.max(selectedWorkScaleMin, Math.round(value)));
}

export function readSelectedWorkFullscreen(input: unknown): boolean {
  return !(input && typeof input === "object" && "fullscreen" in input && input.fullscreen === false);
}

export function readSelectedWorkCueSize(input: unknown): SelectedWorkCueSize {
  const cueSize = input && typeof input === "object" && "cueSize" in input ? input.cueSize : undefined;
  return typeof cueSize === "string" && Object.hasOwn(selectedWorkCueSizes, cueSize)
    ? cueSize as SelectedWorkCueSize
    : "medium";
}

export function readSelectedWorkLayout(input: unknown): SelectedWorkLayout {
  const layout = input && typeof input === "object" && "layout" in input ? input.layout : undefined;
  return typeof layout === "string" && Object.hasOwn(selectedWorkLayouts, layout)
    ? layout as SelectedWorkLayout
    : "editorial";
}

export function readSelectedEntries(input: unknown): SelectedEntry[] {
  if (input && typeof input === "object" && "entries" in input && !Array.isArray(input)) input = input.entries;
  if (!Array.isArray(input)) return [];
  return input.slice(0, 3).flatMap((entry) => {
    if (!entry || !["project", "instagram", "youtube"].includes(entry.kind) || typeof entry.value !== "string" || !entry.value.trim()) return [];
    return [{
      kind: entry.kind, value: entry.value,
      title: typeof entry.title === "string" ? entry.title : undefined,
      titleEn: typeof entry.titleEn === "string" ? entry.titleEn : undefined,
      internalName: typeof entry.internalName === "string" ? entry.internalName : undefined,
      coverUrl: typeof entry.coverUrl === "string" ? entry.coverUrl : undefined,
      coverMediaId: entry.kind === "project" && typeof entry.coverMediaId === "string" ? entry.coverMediaId : undefined,
      workDate: isSelectedWorkDate(entry.workDate) ? entry.workDate : undefined,
      mediaId: entry.kind === "project" && typeof entry.mediaId === "string" ? entry.mediaId : undefined,
    }];
  });
}
