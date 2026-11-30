export const notFoundImageFormats = {
  landscape: { label: "Horizontal (3:2)", ratio: "3 / 2", recommended: "1200 × 800 px" },
  square: { label: "Cuadrado (1:1)", ratio: "1 / 1", recommended: "1200 × 1200 px" },
  portrait: { label: "Vertical (4:5)", ratio: "4 / 5", recommended: "1200 × 1500 px" },
} as const;

type ImageFormat = keyof typeof notFoundImageFormats;
export type NotFoundImageLayout = { format: ImageFormat; width: number; zoom: number; x: number; y: number };
export type NotFoundCopySettings = {
  notFoundTitle?: string | null; notFoundTitleEn?: string | null;
  notFoundMessage?: string | null; notFoundMessageEn?: string | null;
};

export function getMaintenanceCopy(settings: NotFoundCopySettings | null) {
  return {
    title: settings?.notFoundTitle || "En mantenimiento",
    titleEn: settings?.notFoundTitleEn || "Under maintenance",
    message: settings?.notFoundMessage || "El portfolio vuelve en breve.",
    messageEn: settings?.notFoundMessageEn || "The portfolio will be back soon.",
  };
}

export function getNotFoundCopy(settings: NotFoundCopySettings | null) {
  if (settings?.notFoundTitle || settings?.notFoundTitleEn || settings?.notFoundMessage || settings?.notFoundMessageEn) {
    return { title: settings.notFoundTitle, titleEn: settings.notFoundTitleEn,
      message: settings.notFoundMessage, messageEn: settings.notFoundMessageEn };
  }
  return {
    title: "Escena no encontrada", titleEn: "Scene not found",
    message: "Esta toma no quedó en el corte final. El link puede estar roto o la página ya no existe.",
    messageEn: "This shot didn’t make the final cut. The link may be broken or the page no longer exists.",
  };
}

export const defaultNotFoundImageLayout: NotFoundImageLayout = { format: "landscape", width: 70, zoom: 100, x: 50, y: 50 };
export const maintenanceMinImageZoom = 20;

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
    width: readNumber("width", 40, 100), zoom: readNumber("zoom", maintenanceMinImageZoom, 250),
    x: readNumber("x", 0, 100), y: readNumber("y", 0, 100),
  };
}
