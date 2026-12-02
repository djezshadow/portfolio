"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { verifyAlbumPassword } from "@/lib/album-password";
import { grantAlbum, hasAlbumGrant } from "@/lib/private-albums";
import { getPhotoModerator, moderatorSessionHash } from "@/lib/photo-moderator";
import { prisma } from "@/lib/prisma";
import { watermarkPoint } from "@/lib/watermark-point";

async function requireModerator() {
  const session = await moderatorSessionHash();
  if (!session || !await getPhotoModerator()) redirect("/moderator");
  return session;
}

export async function unlockModeratorAlbum(id: string, data: FormData) {
  const session = await requireModerator();
  const result = await verifyAlbumPassword(id, String(data.get("password") ?? ""));
  const href = `/moderator/privados/${encodeURIComponent(id)}`;
  if ("error" in result) redirect(`${href}?estado=${result.error}`);
  await grantAlbum(id, result.accessVersion, session);
  redirect(href);
}

export async function saveModeratorAlbumWatermark(id: string, x: number | null, y: number | null) {
  const session = await requireModerator();
  if (!(x === null && y === null) && !watermarkPoint(x, y)) throw new Error("Posición inválida.");
  const photo = await prisma.privatePhoto.findUnique({
    where: { id }, select: { albumId: true, album: { select: { accessVersion: true } } },
  });
  if (!photo || !await hasAlbumGrant(photo.albumId, photo.album.accessVersion, undefined, session)) {
    throw new Error("Desbloqueá el álbum con su contraseña.");
  }
  const result = await prisma.privatePhoto.updateMany({
    where: { id, albumId: photo.albumId, album: { accessVersion: photo.album.accessVersion } },
    data: { watermarkX: x, watermarkY: y },
  });
  if (!result.count) throw new Error("El acceso al álbum cambió.");
  revalidatePath(`/moderator/privados/${photo.albumId}`);
  revalidatePath("/admin/privado");
}
