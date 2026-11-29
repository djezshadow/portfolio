"use server";

import { del, put } from "@vercel/blob";
import sharp from "sharp";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { isCoverVariant } from "@/lib/cover-variants";

async function authorize(owner: string) {
  if (!/^(category|project|group|instagram|selected:(?:project|instagram|youtube)):[\w-]{1,100}$|^about$/.test(owner) || !(await isAdmin())) {
    throw new Error("No autorizado");
  }
}

export async function listCoverVariants(owner: string) {
  await authorize(owner);
  const variants = await prisma.responsiveCover.findMany({ where: { owner }, select: { variant: true } });
  return variants.map(({ variant }) => variant).filter(isCoverVariant);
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
    if (!(file instanceof File) || !file.size || file.size > 3_500_000) throw new Error("Elegí una imagen de hasta 3,5 MB.");
    const bytes = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 20_000_000 })
      .rotate().resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 88 }).toBuffer();
    const previous = await prisma.responsiveCover.findUnique({ where });
    const blob = await put("responsive-covers/cover.webp", bytes, { access: "public", addRandomSuffix: true, contentType: "image/webp" });
    try {
      await prisma.responsiveCover.upsert({ where, create: { owner, variant, url: blob.url }, update: { url: blob.url } });
    } catch (error) {
      await del(blob.url).catch(console.error);
      throw error;
    }
    if (previous) await del(previous.url).catch(console.error);
  }
  revalidatePath("/", "layout");
}
