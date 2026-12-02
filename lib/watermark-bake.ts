import { put, del } from "@vercel/blob";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { applyWatermark } from "@/lib/watermark";
import type { getSiteSettings } from "@/lib/site-settings";
import { isManagedBlob } from "@/lib/managed-blob";
import { isWatermarkPermanent } from "@/lib/watermark-source";
import { cleanOriginal } from "@/lib/photo-storage";
import { watermarkPoint, type WatermarkPoint } from "@/lib/watermark-point";
import type { Prisma } from "@prisma/client";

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
    watermarkScaleOverride?: number | null;
    watermarkX?: number | null;
    watermarkY?: number | null;
  },
  settings: Settings,
  edit?: { enabled?: boolean; position: string | null; opacity: number | null; scale: number | null; point?: WatermarkPoint; discardOriginal: boolean },
  review?: { expected: string | null; data: Pick<Prisma.MediaUpdateManyMutationInput, "watermarkReviewId" | "watermarkReview"> },
) {
  if (isWatermarkPermanent(media)) return { originalDeleted: false };
  const opacity = (edit ? edit.opacity : media.watermarkOpacityOverride) ?? settings.watermarkOpacity;
  const position = (edit ? edit.position : media.watermarkPositionOverride) ?? settings.watermarkPosition;
  const coordinates = edit ? edit.point : watermarkPoint(media.watermarkX, media.watermarkY);
  const discard = edit?.discardOriginal === true;
  const enabled = edit?.enabled ?? media.watermarkEnabled;
  if (discard && (!enabled || opacity <= 0 || !isManagedBlob(media.url))) {
    throw new Error("Para borrar el original, la foto debe estar en este Blob y tener una marca de agua visible.");
  }
  const res = await fetch(media.url);
  if (!res.ok) throw new Error(`No se pudo bajar el original de ${media.id}`);
  const original = Buffer.from(await res.arrayBuffer());

  async function renderAt(width: number): Promise<Buffer> {
    const resized = await sharp(original).resize({ width, withoutEnlargement: true }).toBuffer();

    if (enabled) {
      const withMark = await applyWatermark(resized, {
        opacity,
        coordinates,
        position: position as
          | "bottom-right"
          | "bottom-left"
          | "top-right"
          | "top-left"
          | "center",
        customLogoUrl: settings.watermarkUrl,
        scale: (edit ? edit.scale : media.watermarkScaleOverride) ?? settings.watermarkScale,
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
    changed = await prisma.$transaction(async (tx) => {
      const updated = await tx.media.updateMany({
        where: {
          id: media.id, url: media.url, bakedThumbUrl: media.bakedThumbUrl ?? null,
          bakedFullUrl: media.bakedFullUrl ?? null, webpQuality: media.webpQuality ?? null,
          watermarkEnabled: media.watermarkEnabled,
          watermarkPositionOverride: media.watermarkPositionOverride ?? null,
          watermarkOpacityOverride: media.watermarkOpacityOverride ?? null,
          watermarkScaleOverride: media.watermarkScaleOverride ?? null,
          watermarkX: media.watermarkX ?? null,
          watermarkY: media.watermarkY ?? null,
          ...(review ? { watermarkReviewId: review.expected } : {}),
        },
        data: { bakedThumbUrl: thumbBlob.url, bakedFullUrl: fullBlob.url,
          ...(edit ? { watermarkEnabled: enabled, watermarkPositionOverride: edit.position, watermarkOpacityOverride: edit.opacity, watermarkScaleOverride: edit.scale,
            watermarkX: coordinates?.x ?? null, watermarkY: coordinates?.y ?? null } : {}),
          ...(discard ? { url: fullBlob.url } : {}),
          ...review?.data,
        },
      });
      if (discard && updated.count) {
        await tx.photoOriginalCleanup.upsert({ where: { url: media.url }, create: { url: media.url }, update: {} });
      }
      return updated;
    });
  } catch (error) {
    await Promise.allSettled([del(thumbBlob.url), del(fullBlob.url)]);
    throw error;
  }
  if (!changed.count) {
    await Promise.allSettled([del(thumbBlob.url), del(fullBlob.url)]);
    if (edit) throw new Error("La foto cambió mientras se guardaba. Volvé a intentar.");
    return { originalDeleted: false };
  }
  await Promise.all(oldUrls.filter((url) => url !== media.url).map((url) => cleanOriginal(url, { deleted: 0, errors: [] })));
  const cleanup = { deleted: 0, errors: [] as string[] };
  if (discard) await cleanOriginal(media.url, cleanup);
  return { originalDeleted: cleanup.deleted > 0 };
}
