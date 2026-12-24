"use server";

import { readFestiveDesign, readFestivePreset, readFestiveSchedule } from "@/lib/festive-title";

import { normalizeWhatsAppNumber } from "@/lib/whatsapp";

import { portfolioTrack, type PortfolioTrack } from "@/lib/portfolio-track";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { festivePreviewCookie } from "@/lib/festive-preview";
import { put, del } from "@vercel/blob";
import sharp from "sharp";
import { parseVideoUrl } from "@/lib/video-url";
import { prisma } from "@/lib/prisma";
import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";

async function assertAdmin() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const valid = token ? await verifySessionToken(token) : false;
  if (!valid) throw new Error("No autorizado");
}

export async function updateWatermarkSettings(formData: FormData) {
  await assertAdmin();

  const scale = Number(formData.get("watermarkScale") ?? 9);
  const opacity = Number(formData.get("watermarkOpacity") ?? 40);
  const position = (formData.get("watermarkPosition") as string) || "bottom-right";
  const removeLogo = formData.get("removeLogo") === "on";
  const logo = formData.get("logo") as File | null;

  try {
    const current = await prisma.siteSettings.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    });

    let watermarkUrl = current.watermarkUrl;

    if (removeLogo && watermarkUrl) {
      try {
        await del(watermarkUrl);
      } catch {
        // ignorar si ya no existe
      }
      watermarkUrl = null;
    }

    if (logo && logo.size > 0) {
      if (current.watermarkUrl) {
        try {
          await del(current.watermarkUrl);
        } catch {
          // ignorar si ya no existe
        }
      }
      // Se guarda como PNG (no WebP) para preservar transparencia sin sorpresas.
      const buffer = Buffer.from(await logo.arrayBuffer());
      const png = await sharp(buffer)
        .resize(1000, 1000, { fit: "inside", withoutEnlargement: true })
        .png()
        .toBuffer();
      const blob = await put(`settings/watermark-${Date.now()}.png`, png, {
        access: "public",
        contentType: "image/png",
      });
      watermarkUrl = blob.url;
    }

    await prisma.siteSettings.update({
      where: { id: "default" },
      data: { watermarkUrl, watermarkScale: scale, watermarkOpacity: opacity, watermarkPosition: position },
    });
  } catch (err) {
    console.error("Error en updateWatermarkSettings:", err);
    throw new Error(
      `No se pudo guardar la configuración. Revisá BLOB_READ_WRITE_TOKEN en Vercel. Detalle: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  revalidatePath("/admin/configuracion");
  revalidatePath("/", "layout");
}

export async function updateHeroSettings(formData: FormData) {
  await assertAdmin();

  const field = (name: string) => (formData.get(name) as string)?.trim() || null;
  const carouselPreset = (formData.get("carouselPreset") as string) || "cards";
  const validAligns = ["left", "center", "right"];
  const rawAlign = (formData.get("homeAlign") as string) || "left";
  const homeAlign = validAligns.includes(rawAlign) ? rawAlign : "left";

  const validSizes = ["sm", "md", "lg"];
  const rawItemSize = (formData.get("carouselItemSize") as string) || "md";
  const carouselItemSize = validSizes.includes(rawItemSize) ? rawItemSize : "md";
  const carouselGap = Math.min(64, Math.max(0, Number(formData.get("carouselGap") ?? 16) || 16));
  const validBackgrounds = ["transparent", "surface"];
  const rawBackground = (formData.get("carouselBackground") as string) || "transparent";
  const carouselBackground = validBackgrounds.includes(rawBackground) ? rawBackground : "transparent";
  const carouselShadow = formData.get("carouselShadow") === "on";
  const carouselGlass = formData.get("carouselGlass") === "on";
  const rawCarouselAlign = (formData.get("carouselAlign") as string) || "left";
  const carouselAlign = validAligns.includes(rawCarouselAlign) ? rawCarouselAlign : "left";

  const showreelUrl = field("showreelUrl");
  if (showreelUrl && !parseVideoUrl(showreelUrl)) throw new Error("Ingresá un enlace válido de YouTube o Vimeo.");
  const track = portfolioTrack(formData.get("recorrido"));
  const homeFields = {
    showreelUrl,
    heroTitle1: field("heroTitle1"),
    heroTitle1En: field("heroTitle1En"),
    heroTitle2: field("heroTitle2"),
    heroTitle2Hidden: formData.has("heroTitle2Hidden"),
    heroTitle2En: field("heroTitle2En"),
    heroSubtitle: field("heroSubtitle"),
    heroSubtitleEn: field("heroSubtitleEn"),
    heroKicker: field("heroKicker"),
    heroKickerEn: field("heroKickerEn"),
    heroKickerShowTimecode: formData.get("heroKickerShowTimecode") === "on",
    carouselPreset,
    homeAlign,
    carouselItemSize,
    carouselGap,
    carouselBackground,
    carouselShadow,
    carouselGlass,
    carouselAlign,
  };

  const values = track === "fotos" ? { photoHomeSettings: homeFields } : track === "videos" ? { videoHomeSettings: homeFields } : homeFields;
  try {
    await prisma.siteSettings.upsert({
      where: { id: "default" },
      update: values,
      create: { id: "default", ...values },
    });
  } catch (err) {
    console.error("Error en updateHeroSettings:", err);
    throw new Error(
      `No se pudo guardar el título/subtítulo. Detalle: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  revalidatePath("/admin/configuracion");
  revalidatePath("/", "layout");
}

export async function updateLogoSettings(formData: FormData) {
  await assertAdmin();

  const noirLogo = formData.get("logoNoir") as File | null;
  const neonLogo = formData.get("logoNeon") as File | null;
  const removeNoirLogo = formData.get("removeNoirLogo") === "on";
  const removeNeonLogo = formData.get("removeNeonLogo") === "on";

  try {
    const current = await prisma.siteSettings.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    });

    let logoNoirUrl = current.logoNoirUrl;
    let logoNeonUrl = current.logoNeonUrl;

    if (removeNoirLogo && logoNoirUrl) {
      try {
        await del(logoNoirUrl);
      } catch {
        // ignorar
      }
      logoNoirUrl = null;
    }
    if (removeNeonLogo && logoNeonUrl) {
      try {
        await del(logoNeonUrl);
      } catch {
        // ignorar
      }
      logoNeonUrl = null;
    }

    if (noirLogo && noirLogo.size > 0) {
      if (current.logoNoirUrl) {
        try {
          await del(current.logoNoirUrl);
        } catch {
          // ignorar
        }
      }
      const buffer = Buffer.from(await noirLogo.arrayBuffer());
      const png = await sharp(buffer).resize(400, 120, { fit: "inside" }).png().toBuffer();
      const blob = await put(`settings/logo-noir-${Date.now()}.png`, png, {
        access: "public",
        contentType: "image/png",
      });
      logoNoirUrl = blob.url;
    }

    if (neonLogo && neonLogo.size > 0) {
      if (current.logoNeonUrl) {
        try {
          await del(current.logoNeonUrl);
        } catch {
          // ignorar
        }
      }
      const buffer = Buffer.from(await neonLogo.arrayBuffer());
      const png = await sharp(buffer).resize(400, 120, { fit: "inside" }).png().toBuffer();
      const blob = await put(`settings/logo-neon-${Date.now()}.png`, png, {
        access: "public",
        contentType: "image/png",
      });
      logoNeonUrl = blob.url;
    }

    await prisma.siteSettings.update({
      where: { id: "default" },
      data: {
        logoNoirUrl,
        logoNeonUrl,
        logoFloating: formData.get("logoFloating") === "true",
        logoSize: Number(formData.get("logoSize")) || 64,
        logoSizeMobile: Number(formData.get("logoSizeMobile")) || 40,
      },
    });
  } catch (err) {
    console.error("Error en updateLogoSettings:", err);
    throw new Error(
      `No se pudo guardar el logo. Detalle: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  revalidatePath("/admin/configuracion");
  revalidatePath("/", "layout");
}

export async function updateContactSettings(formData: FormData) {
  await assertAdmin();

  const contactEmail = (formData.get("contactEmail") as string)?.trim() || null;
  const rawNumber = String(formData.get("whatsappNumber") ?? "").trim();
  const whatsappNumber = normalizeWhatsAppNumber(rawNumber) ?? null;
  if (rawNumber && !whatsappNumber) throw new Error("Ingresá el número de WhatsApp con código de país.");

  try {
    await prisma.siteSettings.upsert({
      where: { id: "default" },
      update: { contactEmail, whatsappNumber },
      create: { id: "default", contactEmail, whatsappNumber },
    });
  } catch (err) {
    console.error("Error en updateContactSettings:", err);
    throw new Error(
      `No se pudo guardar el mail de contacto. Detalle: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  revalidatePath("/admin/configuracion");
  revalidatePath("/[locale]", "layout");
}

const VALID_HOME_SECTIONS = ["seleccion", "hero", "categorias", "novedades", "colaboradores", "instagram"];

/**
 * Pedido: "ajuste en admin para modificar el orden de las cosas en
 * home (con función de arrastre)". Recibe la lista completa ya
 * reordenada por el drag-and-drop del navegador.
 */
export async function updateHomeSectionOrder(track: PortfolioTrack | undefined, orderedKeys: string[]) {
  await assertAdmin();
  const valid = orderedKeys.filter((k) => VALID_HOME_SECTIONS.includes(k));
  if (valid.length === 0) return;
  const field = track === "fotos" ? "photoHomeOrder" : track === "videos" ? "videoHomeOrder" : "homeSectionOrder";

  await prisma.siteSettings.upsert({
    where: { id: "default" },
    update: { [field]: valid.join(",") },
    create: { id: "default", [field]: valid.join(",") },
  });

  revalidatePath("/admin/configuracion");
  revalidatePath("/", "layout");
}

export async function updateSecretSpecs(formData: FormData) {
  await assertAdmin();

  const secretSpecsMessage = (formData.get("secretSpecsMessage") as string)?.trim() || null;
  const secretSpecsMessageEn = (formData.get("secretSpecsMessageEn") as string)?.trim() || null;
  const konamiMessage = (formData.get("konamiMessage") as string)?.trim() || null;
  const konamiMessageEn = (formData.get("konamiMessageEn") as string)?.trim() || null;

  const values = portfolioTrack(formData.get("recorrido")) === "fotos" ? {
    photoKonamiEnabled: formData.get("konamiEnabled") === "on",
    photoSecretSpecsMessage: secretSpecsMessage, photoSecretSpecsMessageEn: secretSpecsMessageEn,
    photoKonamiMessage: konamiMessage, photoKonamiMessageEn: konamiMessageEn,
  } : { secretSpecsMessage, secretSpecsMessageEn, konamiMessage, konamiMessageEn };
  await prisma.siteSettings.upsert({ where: { id: "default" }, create: values, update: values });

  revalidatePath("/admin/configuracion");
  revalidatePath("/", "layout");
}

export async function updateCameraCapsule(formData: FormData) {
  await assertAdmin();
  const values = {
    randomCapsuleEnabled: formData.get("randomCapsuleEnabled") === "on",
    randomCapsuleText: String(formData.get("randomCapsuleText") ?? "").trim().slice(0, 240) || null,
    randomCapsuleTextEn: String(formData.get("randomCapsuleTextEn") ?? "").trim().slice(0, 240) || null,
  };
  await prisma.siteSettings.upsert({ where: { id: "default" }, update: values, create: { id: "default", ...values } });
  revalidatePath("/admin/configuracion");
  revalidatePath("/", "layout");
}

const KONAMI_SOUND_TYPES: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/aac": "aac",
  "audio/x-aac": "aac",
  "audio/ogg": "ogg",
};

export async function updateKonamiSound(formData: FormData) {
  await assertAdmin();

  const sound = formData.get("konamiSound") as File | null;
  const removeSound = formData.get("removeKonamiSound") === "on";

  const current = await prisma.siteSettings.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });

  const field = portfolioTrack(formData.get("recorrido")) === "fotos" ? "photoKonamiSoundUrl" : "konamiSoundUrl";
  let konamiSoundUrl = current[field];

  if (removeSound && konamiSoundUrl) {
    try {
      await del(konamiSoundUrl);
    } catch {
      // ignorar
    }
    konamiSoundUrl = null;
  }

  if (sound && sound.size > 0) {
    const ext = KONAMI_SOUND_TYPES[sound.type];
    if (!ext) {
      throw new Error("Formato no soportado — subí un archivo MP3, AAC u OGG.");
    }
    if (current[field]) {
      try {
        await del(current[field]);
      } catch {
        // ignorar
      }
    }
    const buffer = Buffer.from(await sound.arrayBuffer());
    const blob = await put(`settings/konami-sound-${Date.now()}.${ext}`, buffer, {
      access: "public",
      contentType: sound.type,
    });
    konamiSoundUrl = blob.url;
  }

  await prisma.siteSettings.update({ where: { id: "default" }, data: { [field]: konamiSoundUrl } });
  revalidatePath("/admin/configuracion");
  revalidatePath("/", "layout");
}

function festiveDraft(formData: FormData) {
  return {
    festivePreset: readFestivePreset(formData.get("festivePreset")),
    festiveTitle: String(formData.get("festiveTitle") ?? "").trim().slice(0, 160) || null,
    festiveTitleEn: String(formData.get("festiveTitleEn") ?? "").trim().slice(0, 160) || null,
    festiveDesign: readFestiveDesign(Object.fromEntries(
      ["start", "end", "ink", "decoration"].map(key => [key, formData.get(`festive-${key}`)]),
    )),
  };
}

export async function previewFestiveSettings(formData: FormData) {
  await assertAdmin();
  await openFestivePreview(festiveDraft(formData));
}

export async function previewScheduledFestiveSettings(index: number, formData: FormData) {
  await assertAdmin();
  const entries: unknown = JSON.parse(String(formData.get("festiveSchedule") ?? "[]"));
  const [entry] = readFestiveSchedule(Array.isArray(entries) ? [entries[index]] : []);
  if (!entry) throw new Error("Completá la fecha y el saludo para previsualizar.");
  await openFestivePreview({
    festivePreset: "personalizado", festiveTitle: entry.title, festiveTitleEn: entry.titleEn,
    festiveDesign: entry.design,
  });
}

async function openFestivePreview(draft: ReturnType<typeof festiveDraft>) {
  (await cookies()).set(festivePreviewCookie, Buffer.from(JSON.stringify(draft)).toString("base64url"), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: 3600,
  });
  redirect("/es");
}

export async function closeFestivePreview() {
  await assertAdmin();
  (await cookies()).delete(festivePreviewCookie);
  redirect("/admin/configuracion#modo-festivo");
}

export async function updateFestiveSettings(formData: FormData) {
  await assertAdmin();
  const { festivePreset, ...custom } = festiveDraft(formData);
  const values = {
    festiveEnabled: formData.get("festiveEnabled") === "on",
    festiveAutomatic: formData.get("festiveAutomatic") === "on",
    festivePreset,
    festiveSchedule: readFestiveSchedule(JSON.parse(String(formData.get("festiveSchedule") ?? "[]"))),
    ...(formData.has("festiveTitle") && custom),
  };
  await prisma.siteSettings.upsert({
    where: { id: "default" }, update: values, create: { id: "default", ...values },
  });
  revalidatePath("/admin/configuracion");
  revalidatePath("/", "layout");
}

export async function updateFooterSocials(formData: FormData) {
  await assertAdmin();

  const field = (name: string) => (formData.get(name) as string)?.trim() || null;
  const copyright = {
    footerCopyrightEs: field("footerCopyrightEs")?.slice(0, 300) ?? null,
    footerCopyrightEn: field("footerCopyrightEn")?.slice(0, 300) ?? null,
  };
  await prisma.siteSettings.upsert({
    where: { id: "default" },
    update: {
      ...copyright,
      footerInstagramUrl: field("footerInstagramUrl"),
      footerTiktokUrl: field("footerTiktokUrl"),
      footerLinkedinUrl: field("footerLinkedinUrl"),
      footerYoutubeUrl: field("footerYoutubeUrl"),
    },
    create: {
      id: "default",
      ...copyright,
      footerInstagramUrl: field("footerInstagramUrl"),
      footerTiktokUrl: field("footerTiktokUrl"),
      footerLinkedinUrl: field("footerLinkedinUrl"),
      footerYoutubeUrl: field("footerYoutubeUrl"),
    },
  });

  revalidatePath("/admin/configuracion");
  revalidatePath("/", "layout");
}
