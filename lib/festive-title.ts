type FestiveSettings = {
  festiveEnabled?: boolean;
  festivePreset?: string | null;
  festiveTitle?: string | null;
  festiveTitleEn?: string | null;
  festiveAutomatic?: boolean;
  festiveDesign?: unknown;
  festiveSchedule?: unknown;
};

export const festivePresets = {
  navidad: { label: "Navidad", es: "FELIZ NAVIDAD", en: "MERRY CHRISTMAS", decoration: "🎄", colors: ["#143e31", "#7b2436"], accent: "#ffe3a4" },
  nochebuena: { label: "Nochebuena", es: "FELIZ NOCHEBUENA", en: "HAPPY CHRISTMAS EVE", decoration: "✦", colors: ["#151d40", "#42305d"], accent: "#ffe1a2" },
  anioNuevo: { label: "Año Nuevo", es: "FELIZ AÑO NUEVO", en: "HAPPY NEW YEAR", decoration: "✺", colors: ["#19141f", "#50371c"], accent: "#ffdf91" },
  anioViejo: { label: "Año Viejo", es: "FELIZ AÑO VIEJO", en: "HAPPY NEW YEAR’S EVE", decoration: "✷", colors: ["#222038", "#65402b"], accent: "#ffdfaa" },
  halloween: { label: "Halloween", es: "FELIZ HALLOWEEN", en: "HAPPY HALLOWEEN", decoration: "🎃", colors: ["#261439", "#672b17"], accent: "#ffc26b" },
  personalizado: { label: "Personalizado", es: "FELIZ NAVIDAD", en: "MERRY CHRISTMAS", decoration: "✧", colors: ["#2c2140", "#4a3054"], accent: "#f2d2ff" },
} as const;

export function readFestivePreset(value: unknown): keyof typeof festivePresets {
  return typeof value === "string" && Object.hasOwn(festivePresets, value)
    ? value as keyof typeof festivePresets
    : "personalizado";
}

export function readFestiveDesign(value: unknown) {
  const input = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const color = (key: string, fallback: string) => typeof input[key] === "string" && /^#[0-9a-f]{6}$/i.test(input[key])
    ? input[key] : fallback;
  return {
    start: color("start", "#2c2140"), end: color("end", "#4a3054"), ink: color("ink", "#f2d2ff"),
    decoration: typeof input.decoration === "string" ? input.decoration.trim().slice(0, 24) : "✧",
  };
}

export function readFestiveSchedule(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 40).flatMap(item => {
    if (!item || typeof item.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) return [];
    const parsed = new Date(item.date);
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== item.date) return [];
    const title = typeof item.title === "string" ? item.title.trim().slice(0, 160) : "";
    if (!title) return [];
    return [{
      date: item.date, title,
      titleEn: typeof item.titleEn === "string" ? item.titleEn.trim().slice(0, 160) : "",
      design: readFestiveDesign(item.design),
    }];
  });
}

export type FestiveDesign = ReturnType<typeof readFestiveDesign>;

export function festiveStyle(preset: unknown, design?: FestiveDesign) {
  const selected = readFestivePreset(preset);
  if (selected === "personalizado" && design) {
    return { colors: [design.start, design.end], accent: design.ink, decoration: design.decoration };
  }
  return festivePresets[selected];
}

const holidayPresets: Record<string, keyof typeof festivePresets> = {
  "12-24": "nochebuena", "12-25": "navidad", "12-31": "anioViejo",
  // Año Nuevo dura una semana: del 1 al 7 de enero.
  "01-01": "anioNuevo", "01-02": "anioNuevo", "01-03": "anioNuevo", "01-04": "anioNuevo",
  "01-05": "anioNuevo", "01-06": "anioNuevo", "01-07": "anioNuevo",
  "10-31": "halloween",
};

const defaultTimeZone = "America/Argentina/Buenos_Aires";

// Zona horaria del visitante (la informa Vercel según su IP). Sin dato válido, Argentina.
export function visitorTimeZone(value: string | null | undefined) {
  if (!value) return defaultTimeZone;
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: value });
    return value;
  } catch {
    return defaultTimeZone;
  }
}

function dateParts(now: Date, timeZone: string) {
  const format = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  return Object.fromEntries(format.formatToParts(now).map(({ type, value }) => [type, value]));
}

// Año Nuevo lleva el año que empieza, según la fecha del visitante.
// En diciembre (saludo manual o vista previa) ya muestra el año siguiente.
function presetTitle(preset: keyof typeof festivePresets, locale: "es" | "en", now: Date, timeZone: string) {
  const title = festivePresets[preset][locale];
  if (preset !== "anioNuevo") return title;
  const parts = dateParts(now, timeZone);
  return `${title} ${Number(parts.year) + (parts.month === "12" ? 1 : 0)}`;
}

export function festiveSiteTheme(automatic?: boolean | null, now = new Date(), timeZone = defaultTimeZone) {
  if (automatic !== true) return undefined;
  const parts = dateParts(now, timeZone);
  const preset = holidayPresets[`${parts.month}-${parts.day}`];
  return fullFestiveTheme(preset);
}

export function fullFestiveTheme(preset: unknown) {
  return preset === "navidad" || preset === "anioNuevo" || preset === "halloween" ? preset : undefined;
}

export function activeFestiveBanner(locale: "es" | "en", settings?: FestiveSettings | null, now = new Date(), timeZone = defaultTimeZone) {
  if (!settings) return null;
  const parts = dateParts(now, timeZone);
  const monthDay = `${parts.month}-${parts.day}`;
  const scheduled = readFestiveSchedule(settings.festiveSchedule)
    .find(item => item.date === `${parts.year}-${monthDay}`);
  if (scheduled) return {
    title: (locale === "en" && scheduled.titleEn) || scheduled.title,
    preset: "personalizado" as const, design: scheduled.design,
  };
  const holiday = settings.festiveAutomatic !== false && holidayPresets[monthDay];
  if (holiday) return { title: presetTitle(holiday, locale, now, timeZone), preset: holiday };
  const title = festiveTitle(locale, settings, now, timeZone);
  return title ? { title, preset: readFestivePreset(settings.festivePreset), design: readFestiveDesign(settings.festiveDesign) } : null;
}

export function festiveTitle(locale: "es" | "en", settings?: FestiveSettings | null, now = new Date(), timeZone = defaultTimeZone) {
  if (!settings?.festiveEnabled) return null;
  const preset = readFestivePreset(settings.festivePreset);
  if (preset !== "personalizado") return presetTitle(preset, locale, now, timeZone);
  return (locale === "en" ? settings.festiveTitleEn?.trim() : undefined)
    || settings.festiveTitle?.trim()
    || (locale === "en" ? "MERRY CHRISTMAS" : "FELIZ NAVIDAD");
}
