"use server";

import { isWatermarkScale } from "@/lib/watermark-scale";
import { clearWatermarkReview } from "@/lib/watermark-review";

import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import sharp from "sharp";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("No autorizado");
}

async function passwordHash(data: FormData) {
  const password = String(data.get("password") ?? "");
  if (password.trim().length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error("Elegí una contraseña de al menos 8 caracteres y hasta 72 bytes.");
  }
  return bcrypt.hash(password, 12);
}

export async function createAlbum(data: FormData) {
  await requireAdmin();
  const name = String(data.get("name") ?? "").trim();
  if (!name || name.length > 100) throw new Error("Ingresá un nombre de hasta 100 caracteres.");
  await prisma.privateAlbum.create({ data: { name, passwordHash: await passwordHash(data) } });
  revalidatePath("/admin/privado");
}

export async function changeAlbumPassword(id: string, data: FormData) {
  await requireAdmin();
  const hash = await passwordHash(data);
  await prisma.$transaction([
    prisma.privateAlbum.update({ where: { id }, data: { passwordHash: hash, accessVersion: randomUUID() } }),
    prisma.privateAlbumAttempt.deleteMany({ where: { albumId: id } }),
  ]);
  revalidatePath("/admin/privado");
}

export async function uploadAlbumPhoto(id: string, data: FormData) {
  await requireAdmin();
  const groupId = await readAlbumGroup(id, data);
  const photo = data.get("photo");
  if (!(photo instanceof File) || photo.type !== "image/webp" || !photo.size || photo.size > 4_000_000) {
    throw new Error("La foto WebP debe pesar menos de 4 MB.");
  }
  const image = sharp(Buffer.from(await photo.arrayBuffer()), { limitInputPixels: 30_000_000 });
  if ((await image.metadata()).format !== "webp") throw new Error("El archivo no es WebP.");
  const bytes = await image.rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
  await prisma.privatePhoto.create({ data: {
    albumId: id, groupId, bytes: new Uint8Array(bytes), alt: String(data.get("alt") ?? "").trim().slice(0, 160),
  } });
  revalidatePath("/admin/privado");
}

function groupName(data: FormData) {
  const name = String(data.get("name") ?? "").trim();
  if (!name || name.length > 100) throw new Error("Ingresá un nombre de hasta 100 caracteres.");
  return name;
}

async function readAlbumGroup(albumId: string, data: FormData) {
  const id = String(data.get("groupId") ?? "");
  if (!id) return null;
  const group = await prisma.privateAlbumGroup.findUnique({ where: { id, albumId }, select: { id: true } });
  if (!group) throw new Error("El subálbum elegido no existe en este álbum.");
  return group.id;
}

export async function createAlbumGroup(albumId: string, data: FormData) {
  await requireAdmin();
  await prisma.privateAlbumGroup.create({ data: { albumId, name: groupName(data) } });
  revalidatePath("/admin/privado");
}

export async function renameAlbumGroup(id: string, data: FormData) {
  await requireAdmin();
  await prisma.privateAlbumGroup.update({ where: { id }, data: { name: groupName(data) } });
  revalidatePath("/admin/privado");
}

export async function deleteAlbumGroup(id: string) {
  await requireAdmin();
  await prisma.privateAlbumGroup.delete({ where: { id } });
  revalidatePath("/admin/privado");
}

export async function moveAlbumPhoto(albumId: string, id: string, data: FormData) {
  await requireAdmin();
  const groupId = await readAlbumGroup(albumId, data);
  await prisma.privatePhoto.update({ where: { id, albumId }, data: { groupId } });
  revalidatePath("/admin/privado");
}

export async function deleteAlbumPhoto(id: string) {
  await requireAdmin();
  await prisma.privatePhoto.delete({ where: { id } });
  revalidatePath("/admin/privado");
}

export async function setAlbumPhotoWatermark(id: string, x: number | null, y: number | null, opacity: number | null = null, scale: number | null = null) {
  return modifyReviewedAlbumWatermark(undefined, id, x, y, opacity, scale);
}

export async function modifyReviewedAlbumWatermark(version: string | undefined, id: string, x: number | null, y: number | null, opacity: number | null = null, scale: number | null = null) {
  await requireAdmin();
  if (!(x === null && y === null) && ![x, y].every((value) =>
    typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1
  )) throw new Error("Posición inválida.");
  if (opacity !== null && (!Number.isInteger(opacity) || opacity < 25 || opacity > 100)) throw new Error("Opacidad inválida.");
  if (scale !== null && !isWatermarkScale(scale, 6)) throw new Error("Escala inválida.");
  const updated = await prisma.privatePhoto.updateMany({ where: { id, watermarkPermanent: false,
    ...(version ? { watermarkReviewId: version } : {}) }, data: { watermarkX: x, watermarkY: y, watermarkOpacity: opacity, watermarkScale: scale, ...clearWatermarkReview } });
  if (!updated.count) throw new Error("La foto cambió o su marca ya es permanente.");
  revalidatePath("/admin/privado");
  revalidatePath("/admin/notificaciones");
}

export async function deleteAlbum(id: string) {
  await requireAdmin();
  await prisma.privateAlbum.delete({ where: { id } });
  revalidatePath("/admin/privado");
}
