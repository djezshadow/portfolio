import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { isAdmin } from "@/lib/private-albums";
import { readFestiveDesign, readFestivePreset } from "@/lib/festive-title";

export const festivePreviewCookie = "djz_festive_preview";

export const getFestivePreview = cache(async () => {
  const raw = (await cookies()).get(festivePreviewCookie)?.value;
  if (!raw || !await isAdmin()) return null;
  try {
    const value = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    return {
      festiveEnabled: true,
      festivePreset: readFestivePreset(value.festivePreset),
      festiveTitle: typeof value.festiveTitle === "string" ? value.festiveTitle.slice(0, 160) : null,
      festiveTitleEn: typeof value.festiveTitleEn === "string" ? value.festiveTitleEn.slice(0, 160) : null,
      festiveDesign: readFestiveDesign(value.festiveDesign),
    };
  } catch {
    return null;
  }
});
