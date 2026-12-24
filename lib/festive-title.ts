type FestiveSettings = {
  festiveEnabled?: boolean;
  festiveTitle?: string | null;
  festiveTitleEn?: string | null;
};

export function festiveTitle(locale: "es" | "en", settings?: FestiveSettings | null) {
  if (!settings?.festiveEnabled) return null;
  return (locale === "en" ? settings.festiveTitleEn?.trim() : undefined)
    || settings.festiveTitle?.trim()
    || (locale === "en" ? "MERRY CHRISTMAS" : "FELIZ NAVIDAD");
}
