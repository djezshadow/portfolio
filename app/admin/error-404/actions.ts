"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { put, del } from "@vercel/blob";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { readNotFoundImageLayout } from "@/lib/not-found-design";
import { isManagedBlob } from "@/lib/managed-blob";

async function assertAdmin() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const valid = token ? await verifySessionToken(token) : false;
  if (!valid) throw new Error("No autorizado");
}

export async function updateMaintenanceMode(data: FormData) {
  await assertAdmin();
  const maintenanceEnabled = data.get("maintenanceEnabled") === "on";
  await prisma.siteSettings.upsert({
    where: { id: "default" },
    update: { maintenanceEnabled },
    create: { id: "default", maintenanceEnabled },
  });
  revalidatePath("/admin/error-404");
  revalidatePath("/", "layout");
}

export async function updateNotFoundPage(formData: FormData): Promise<{ ok: boolean; error?: string; imageUrl?: string | null }> {
  await assertAdmin();

  const notFoundTitle = (formData.get("notFoundTitle") as string)?.trim() || null;
  const notFoundTitleEn = (formData.get("notFoundTitleEn") as string)?.trim() || null;
  const notFoundMessage = (formData.get("notFoundMessage") as string)?.trim() || null;
  const notFoundMessageEn = (formData.get("notFoundMessageEn") as string)?.trim() || null;
  const removeImage = formData.get("removeImage") === "on";
  const image = formData.get("image") as File | null;
  const notFoundImageLayout = readNotFoundImageLayout({
    format: formData.get("imageFormat"),
    ...Object.fromEntries(["width", "zoom", "x", "y"].map((key) => {
      const value = formData.get(key);
      return [key, value === null ? undefined : Number(value)];
    })),
  });
  let uploaded: string | null = null;
  let notFoundImageUrl: string | null;

  try {
    const current = await prisma.siteSettings.findUnique({ where: { id: "default" } });
    const previous = current?.notFoundImageUrl;
    notFoundImageUrl = removeImage ? null : previous ?? null;
    if (image && image.size > 0) {
      if (image.size > 3_500_000) return { ok: false, error: "Elegí una imagen de hasta 3,5 MB." };
      const buffer = Buffer.from(await image.arrayBuffer());
      const webp = await sharp(buffer, { limitInputPixels: 24_000_000 }).rotate()
        .resize({ width: 1200, height: 1500, fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer();
      const blob = await put("settings/404.webp", webp, { access: "public", contentType: "image/webp", addRandomSuffix: true });
      uploaded = notFoundImageUrl = blob.url;
    }
    const values = { notFoundTitle, notFoundTitleEn, notFoundMessage, notFoundMessageEn, notFoundImageUrl, notFoundImageLayout };

    await prisma.siteSettings.upsert({
      where: { id: "default" },
      update: values, create: { id: "default", ...values },
    });
    if (previous && previous !== notFoundImageUrl && isManagedBlob(previous) && new URL(previous).pathname.startsWith("/settings/404-")) {
      await del(previous).catch(console.error);
    }
  } catch (err) {
    if (uploaded) await del(uploaded).catch(console.error);
    console.error("Error en updateNotFoundPage:", err);
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo guardar." };
  }

  revalidatePath("/admin/error-404");
  revalidatePath("/", "layout");
  return { ok: true, imageUrl: notFoundImageUrl };
}
