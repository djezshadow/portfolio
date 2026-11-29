export const notFoundImageFormats = {
  landscape: { label: "Horizontal (3:2)", ratio: "3 / 2", recommended: "1200 × 800 px" },
  square: { label: "Cuadrado (1:1)", ratio: "1 / 1", recommended: "1200 × 1200 px" },
  portrait: { label: "Vertical (4:5)", ratio: "4 / 5", recommended: "1200 × 1500 px" },
} as const;

type ImageFormat = keyof typeof notFoundImageFormats;
export type NotFoundImageLayout = { format: ImageFormat; width: number; zoom: number; x: number; y: number };

export const defaultNotFoundImageLayout: NotFoundImageLayout = { format: "landscape", width: 70, zoom: 100, x: 50, y: 50 };

export function readNotFoundImageLayout(input: unknown): NotFoundImageLayout {
  if (!input || typeof input !== "object") return defaultNotFoundImageLayout;
  const values = input as Partial<NotFoundImageLayout>;
  function readNumber(key: "width" | "zoom" | "x" | "y", min: number, max: number) {
    const value = values[key];
    return typeof value === "number" && Number.isFinite(value)
      ? Math.min(max, Math.max(min, Math.round(value))) : defaultNotFoundImageLayout[key];
  }
  return {
    format: typeof values.format === "string" && Object.hasOwn(notFoundImageFormats, values.format)
      ? values.format : defaultNotFoundImageLayout.format,
    width: readNumber("width", 40, 100), zoom: readNumber("zoom", 100, 250),
    x: readNumber("x", 0, 100), y: readNumber("y", 0, 100),
  };
}
