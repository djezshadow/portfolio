export const coverVariants = {
  mobile: { label: "Celular", size: "1080 × 1920 (9:16)" },
  desktop: { label: "Computadora", size: "1920 × 1080 (16:9)" },
  universal: { label: "Adaptable", size: "1920 × 1920 (1:1)" },
} as const;

export type CoverVariant = keyof typeof coverVariants;

export function isCoverVariant(value: unknown): value is CoverVariant {
  return typeof value === "string" && Object.hasOwn(coverVariants, value);
}

export function chooseCover(sources: Partial<Record<CoverVariant | "base", string>>, variant: CoverVariant) {
  return sources[variant] ?? sources.universal ?? sources.base ?? sources.desktop ?? sources.mobile ?? null;
}
