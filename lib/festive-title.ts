type FestiveSettings = {
  festiveEnabled?: boolean;
  festivePreset?: string | null;
  festiveTitle?: string | null;
  festiveTitleEn?: string | null;
};

export const festivePresets = {
  navidad: { label: "Navidad", es: "FELIZ NAVIDAD", en: "MERRY CHRISTMAS", decoration: "❄", colors: ["#143e31", "#7b2436"], accent: "#ffe3a4" },
  nochebuena: { label: "Nochebuena", es: "FELIZ NOCHEBUENA", en: "HAPPY CHRISTMAS EVE", decoration: "✦", colors: ["#151d40", "#42305d"], accent: "#ffe1a2" },
  anioNuevo: { label: "Año Nuevo", es: "FELIZ AÑO NUEVO", en: "HAPPY NEW YEAR", decoration: "✺", colors: ["#19141f", "#50371c"], accent: "#ffdf91" },
  halloween: { label: "Halloween", es: "FELIZ HALLOWEEN", en: "HAPPY HALLOWEEN", decoration: "🎃", colors: ["#261439", "#672b17"], accent: "#ffc26b" },
  personalizado: { label: "Personalizado", es: "FELIZ NAVIDAD", en: "MERRY CHRISTMAS", decoration: "✧", colors: ["#2c2140", "#4a3054"], accent: "#f2d2ff" },
} as const;

export function readFestivePreset(value: unknown): keyof typeof festivePresets {
  return typeof value === "string" && Object.hasOwn(festivePresets, value)
    ? value as keyof typeof festivePresets
    : "personalizado";
}

export function festiveTitle(locale: "es" | "en", settings?: FestiveSettings | null) {
  if (!settings?.festiveEnabled) return null;
  const preset = readFestivePreset(settings.festivePreset);
  if (preset !== "personalizado") return festivePresets[preset][locale];
  return (locale === "en" ? settings.festiveTitleEn?.trim() : undefined)
    || settings.festiveTitle?.trim()
    || (locale === "en" ? "MERRY CHRISTMAS" : "FELIZ NAVIDAD");
}
