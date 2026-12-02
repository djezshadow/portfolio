"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { renderAlbumWatermark } from "@/lib/album-photo-response";
import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/site-settings";
import { bakeMediaWatermark } from "@/lib/watermark-bake";
import { watermarkPoint } from "@/lib/watermark-point";
import { clearWatermarkReview, type PrivateWatermark, type ProjectWatermark, type WatermarkReview } from "@/lib/watermark-review";
import { isWatermarkPermanent } from "@/lib/watermark-source";

export async function reviewWatermark(kind: "project" | "private", id: string, version: string, decision: "accept" | "undo" | "discard") {
  if (!await isAdmin()) throw new Error("No autorizado.");
  if (!version || !["accept", "undo", "discard"].includes(decision)) throw new Error("Acción inválida.");
  const where = { id, watermarkReviewId: version };
  let originalDeleted = false;
  if (kind === "private") {
    const photo = await prisma.privatePhoto.findFirst({ where: { ...where, watermarkPermanent: false },
      select: { watermarkReview: true, watermarkX: true, watermarkY: true, watermarkOpacity: true, watermarkScale: true, albumId: true } });
    if (!photo?.watermarkReview) return { ok: false };
    const previous = (photo.watermarkReview as WatermarkReview<PrivateWatermark>).previous;
    const source = decision === "discard" ? await prisma.privatePhoto.findFirst({ where, select: { bytes: true } }) : null;
    if (decision === "discard" && !source) return { ok: false };
    const bytes = source ? await renderAlbumWatermark(Buffer.from(source.bytes),
      watermarkPoint(photo.watermarkX, photo.watermarkY), await getSiteSettings(), 88, photo.watermarkOpacity ?? undefined, photo.watermarkScale ?? undefined) : null;
    const updated = await prisma.privatePhoto.updateMany({ where, data: { ...clearWatermarkReview,
      ...(decision === "undo" ? { ...previous, watermarkScale: previous.watermarkScale ?? null } : {}),
      ...(bytes ? { bytes: new Uint8Array(bytes), watermarkPermanent: true } : {}),
    } });
    if (!updated.count) return { ok: false };
    originalDeleted = !!bytes;
    revalidatePath("/admin/privado");
    revalidatePath(`/moderator/privados/${photo.albumId}`);
  } else if (kind === "project") {
    const photo = await prisma.media.findFirst({ where: { ...where, type: "image" } });
    if (!photo?.watermarkReview || isWatermarkPermanent(photo)) return { ok: false };
    if (decision === "accept") {
      if (!(await prisma.media.updateMany({ where, data: clearWatermarkReview })).count) return { ok: false };
    } else {
      const settings = decision === "undo" ? (photo.watermarkReview as WatermarkReview<ProjectWatermark>).previous : photo;
      const result = await bakeMediaWatermark(photo, await getSiteSettings(), {
        enabled: settings.watermarkEnabled, position: settings.watermarkPositionOverride,
        opacity: settings.watermarkOpacityOverride, scale: settings.watermarkScaleOverride ?? null, point: watermarkPoint(settings.watermarkX, settings.watermarkY),
        discardOriginal: decision === "discard",
      }, { expected: version, data: clearWatermarkReview });
      originalDeleted = result.originalDeleted;
    }
    revalidatePath(`/admin/proyectos/${photo.projectId}`);
    revalidatePath("/", "layout");
  } else {
    throw new Error("Tipo de foto inválido.");
  }
  revalidatePath("/admin/notificaciones");
  if (decision === "discard" && !originalDeleted) redirect("/admin/notificaciones?marca=original-conservado");
  return { ok: true };
}
