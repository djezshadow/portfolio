import { put, del } from "@vercel/blob";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { applyWatermark } from "@/lib/watermark";
import type { getSiteSettings } from "@/lib/site-settings";

const THUMB_WIDTH = 800;
const FULL_WIDTH = 2000;

type Settings = Awaited<ReturnType<typeof getSiteSettings>>;

/**
 * Genera las dos versiones HORNEADAS (thumb 800px + full 2000px, watermark
 * ya aplicado adentro si corresponde) de una foto a partir de su original
 * sin marca, las sube al Blob, borra las versiones horneadas viejas (si
 * había) y actualiza la fila en la base. Usado tanto por "Aplicar a
 * todas las fotos" como automáticamente cada vez que subís una foto nueva.
 */
export async function bakeMediaWatermark(
  media: {
    id: string;
    url: string;
    watermarkEnabled: boolean;
    bakedThumbUrl?: string | null;
    bakedFullUrl?: string | null;
    webpQuality?: number | null;
    watermarkPositionOverride?: string | null;
    watermarkOpacityOverride?: number | null;
  },
  settings: Settings
): Promise<void> {
  const res = await fetch(media.url);
  if (!res.ok) throw new Error(`No se pudo bajar el original de ${media.id}`);
  const original = Buffer.from(await res.arrayBuffer());

  async function renderAt(width: number): Promise<Buffer> {
    const resized = await sharp(original).resize({ width, withoutEnlargement: true }).toBuffer();

    if (media.watermarkEnabled) {
      const withMark = await applyWatermark(resized, {
        opacity: media.watermarkOpacityOverride ?? settings.watermarkOpacity,
        position: (media.watermarkPositionOverride ?? settings.watermarkPosition) as
          | "bottom-right"
          | "bottom-left"
          | "top-right"
          | "top-left"
          | "center",
        customLogoUrl: settings.watermarkUrl,
        scale: settings.watermarkScale,
      });
      return sharp(withMark).webp({ quality: media.webpQuality ?? 82 }).toBuffer();
    }
    return sharp(resized).webp({ quality: media.webpQuality ?? 82 }).toBuffer();
  }

  const [thumb, full] = await Promise.all([renderAt(THUMB_WIDTH), renderAt(FULL_WIDTH)]);

  const [thumbUpload, fullUpload] = await Promise.allSettled([
    put(`media/baked/${media.id}-thumb.webp`, thumb, { access: "public", contentType: "image/webp", addRandomSuffix: true }),
    put(`media/baked/${media.id}-full.webp`, full, { access: "public", contentType: "image/webp", addRandomSuffix: true }),
  ]);
  if (thumbUpload.status === "rejected" || fullUpload.status === "rejected") {
    await Promise.allSettled([thumbUpload, fullUpload].flatMap((upload) =>
      upload.status === "fulfilled" ? [del(upload.value.url)] : []
    ));
    throw new Error(`No se pudieron guardar las copias de ${media.id}`);
  }
  const thumbBlob = thumbUpload.value;
  const fullBlob = fullUpload.value;

  const oldUrls = [media.bakedThumbUrl, media.bakedFullUrl].filter(Boolean) as string[];
  let changed;
  try {
    changed = await prisma.media.updateMany({
      where: {
        id: media.id, url: media.url, bakedThumbUrl: media.bakedThumbUrl ?? null,
        bakedFullUrl: media.bakedFullUrl ?? null, webpQuality: media.webpQuality ?? null,
        watermarkEnabled: media.watermarkEnabled,
      },
      data: { bakedThumbUrl: thumbBlob.url, bakedFullUrl: fullBlob.url },
    });
  } catch (error) {
    await Promise.allSettled([del(thumbBlob.url), del(fullBlob.url)]);
    throw error;
  }
  if (!changed.count) {
    await Promise.allSettled([del(thumbBlob.url), del(fullBlob.url)]);
    return;
  }
  await Promise.allSettled(oldUrls.map((u) => del(u)));
}
