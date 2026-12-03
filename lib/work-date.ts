export function isWorkDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function readWorkDate(value: FormDataEntryValue | null, requiredMessage?: string): Date | null {
  if (!value && !requiredMessage) return null;
  if (!isWorkDate(value)) throw new Error(requiredMessage ?? "Ingresá una fecha de trabajo válida.");
  return new Date(`${value}T00:00:00Z`);
}

export function formatWorkDate(date: Date | string, locale: "es" | "en") {
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-AR", {
    dateStyle: "medium", timeZone: "UTC",
  }).format(new Date(date));
}

export function projectMediaWorkDate(type: "image" | "video", itemDate: Date | null, groupDate: Date | null | undefined, projectDate: Date | null) {
  return (type === "image" ? groupDate : null) ?? itemDate ?? projectDate;
}
