"use server";

import { del, put } from "@vercel/blob";
import sharp from "sharp";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { isCoverVariant } from "@/lib/cover-variants";

async function authorize(owner: string) {
  if (!/^(?:about|(?:category|project|group|instagram|selected(?:-fotos|-videos)?:(?:project|instagram|youtube)):[\w-]{1,100})$/.test(owner) || !(await isAdmin())) {
    throw new Error("No autorizado");
  }
}

export async function listCoverVariants(owner: string) {
  await authorize(owner);
  const variants = await prisma.responsiveCover.findMany({ where: { owner }, select: { variant: true, url: true } });
  return variants.flatMap(({ variant, url }) => isCoverVariant(variant) ? [{ variant, url }] : []);
}

async function readCropSource(value: string) {
  const mediaId = /^\/api\/(?:media|project-cover)\/([\w-]+)(?:\?[^#]*)?$/.exec(value)?.[1];
  const source = mediaId
    ? (await prisma.media.findFirst({ where: { id: mediaId, type: "image" }, select: { url: true } }))?.url
    : value;
  if (!source) throw new Error("Imagen no disponible.");
  const url = new URL(source);
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
    !(url.hostname.endsWith(".public.blob.vercel-storage.com") || url.hostname === "img.youtube.com")) {
    throw new Error("Origen de imagen inválido.");
  }
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(8000) });
  if (!response.ok || !response.headers.get("content-type")?.startsWith("image/") ||
    Number(response.headers.get("content-length")) > 12_000_000) throw new Error("Imagen no disponible.");
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > 12_000_000) throw new Error("La imagen es demasiado grande.");
  return Buffer.from(bytes);
}

async function cropCover(source: string, data: FormData) {
  const width = Number(data.get("width"));
  const height = Number(data.get("height"));
  const x = Number(data.get("x"));
  const y = Number(data.get("y"));
  const zoom = Number(data.get("zoom") ?? 100);
  if (![width, height].every((size) => Number.isInteger(size) && size >= 400 && size <= 1920) ||
      ![x, y].every((position) => Number.isFinite(position) && position >= 0 && position <= 100) ||
      !Number.isFinite(zoom) || zoom < 100 || zoom > 300) {
    throw new Error("Encuadre inválido.");
  }
  const { data: pixels, info } = await sharp(await readCropSource(source), { limitInputPixels: 40_000_000 })
    .rotate().resize({ width: 2560, height: 2560, fit: "inside", withoutEnlargement: true })
    .raw().toBuffer({ resolveWithObject: true });
  const scale = Math.min(info.width / width, info.height / height) * 100 / zoom;
  const cropWidth = Math.max(1, Math.min(info.width, Math.round(width * scale)));
  const cropHeight = Math.max(1, Math.min(info.height, Math.round(height * scale)));
  return sharp(pixels, { raw: { width: info.width, height: info.height, channels: info.channels } })
    .extract({
      left: Math.round((info.width - cropWidth) * x / 100),
      top: Math.round((info.height - cropHeight) * y / 100),
      width: cropWidth, height: cropHeight,
    })
    .resize({ width, height, fit: "inside", withoutEnlargement: true }).webp({ quality: 90 }).toBuffer();
}

export async function saveCoverVariant(owner: string, data: FormData) {
  await authorize(owner);
  const variant = data.get("variant");
  if (!isCoverVariant(variant)) throw new Error("Formato inválido.");
  const where = { owner_variant: { owner, variant } };
  if (data.get("remove") === "yes") {
    const previous = await prisma.responsiveCover.delete({ where }).catch((error) => {
      if (error.code !== "P2025") throw error;
      return null;
    });
    if (previous) await del(previous.url).catch(console.error);
  } else {
    const file = data.get("image");
    const source = data.get("cropSource");
    let bytes: Buffer;
    if (typeof source === "string" && source) bytes = await cropCover(source, data);
    else {
      if (!(file instanceof File) || !file.size || file.size > 3_500_000) throw new Error("Elegí una imagen de hasta 3,5 MB.");
      bytes = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 20_000_000 })
        .rotate().resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 88 }).toBuffer();
    }
    const previous = await prisma.responsiveCover.findUnique({ where });
    const blob = await put("responsive-covers/cover.webp", bytes, { access: "public", addRandomSuffix: true, contentType: "image/webp" });
    try {
      await prisma.responsiveCover.upsert({ where, create: { owner, variant, url: blob.url }, update: { url: blob.url } });
    } catch (error) {
      await del(blob.url).catch(console.error);
      throw error;
    }
    if (previous) await del(previous.url).catch(console.error);
    revalidatePath("/", "layout");
    return blob.url;
  }
  revalidatePath("/", "layout");
}
