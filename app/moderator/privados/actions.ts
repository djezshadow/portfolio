"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { verifyAlbumPassword } from "@/lib/album-password";
import { grantAlbum, hasAlbumGrant } from "@/lib/private-albums";
import { getPhotoModerator, moderatorSessionHash } from "@/lib/photo-moderator";
import { prisma } from "@/lib/prisma";
import { watermarkPoint } from "@/lib/watermark-point";
import { isWatermarkScale } from "@/lib/watermark-scale";
import { newWatermarkReview } from "@/lib/watermark-review";

async function requireModerator() {
  const session = await moderatorSessionHash();
  const moderator = session ? await getPhotoModerator() : null;
  if (!session || !moderator) redirect("/moderator");
  return { session, moderator };
}

export async function unlockModeratorAlbum(id: string, data: FormData) {
  const { session } = await requireModerator();
  const result = await verifyAlbumPassword(id, String(data.get("password") ?? ""));
  const href = `/moderator/privados/${encodeURIComponent(id)}`;
  if ("error" in result) redirect(`${href}?estado=${result.error}`);
  await grantAlbum(id, result.accessVersion, session);
  redirect(href);
}

export async function saveModeratorAlbumWatermark(id: string, x: number | null, y: number | null, opacity: number | null = null, scale: number | null = null) {
  const { session, moderator } = await requireModerator();
  if (!(x === null && y === null) && !watermarkPoint(x, y)) throw new Error("Posición inválida.");
  if (opacity !== null && (!Number.isInteger(opacity) || opacity < 25 || opacity > 100)) throw new Error("Opacidad inválida.");
  if (scale !== null && !isWatermarkScale(scale, 6)) throw new Error("Escala inválida.");
  const photo = await prisma.privatePhoto.findUnique({
    where: { id, watermarkPermanent: false }, select: { albumId: true, watermarkX: true, watermarkY: true, watermarkOpacity: true, watermarkScale: true,
      watermarkReviewId: true, watermarkReview: true, album: { select: { accessVersion: true } } },
  });
  if (!photo || !await hasAlbumGrant(photo.albumId, photo.album.accessVersion, undefined, session)) {
    throw new Error("Desbloqueá el álbum con su contraseña.");
  }
  const result = await prisma.privatePhoto.updateMany({
    where: { id, albumId: photo.albumId, album: { accessVersion: photo.album.accessVersion }, watermarkPermanent: false,
      watermarkReviewId: photo.watermarkReviewId, watermarkX: photo.watermarkX, watermarkY: photo.watermarkY, watermarkOpacity: photo.watermarkOpacity, watermarkScale: photo.watermarkScale },
    data: { watermarkX: x, watermarkY: y, watermarkOpacity: opacity, watermarkScale: scale, ...newWatermarkReview(photo, moderator.username, {
      watermarkX: photo.watermarkX, watermarkY: photo.watermarkY, watermarkOpacity: photo.watermarkOpacity, watermarkScale: photo.watermarkScale,
    }) },
  });
  if (!result.count) throw new Error("El acceso al álbum cambió.");
  revalidatePath(`/moderator/privados/${photo.albumId}`);
  revalidatePath("/admin/privado");
  revalidatePath("/admin/notificaciones");
}
