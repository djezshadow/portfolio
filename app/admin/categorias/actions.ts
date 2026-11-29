"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { put, del } from "@vercel/blob";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";

async function assertAdmin() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const valid = token ? await verifySessionToken(token) : false;
  if (!valid) throw new Error("No autorizado");
}

export async function saveCategoryProjectOrder(categoryId: string, ids: string[]) {
  await assertAdmin();
  const saved = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Category" WHERE id = ${categoryId} FOR UPDATE`;
    const current = await tx.projectCategory.findMany({ where: { categoryId }, select: { projectId: true } });
    const idsInCategory = new Set(current.map(({ projectId }) => projectId));
    if (ids.length !== idsInCategory.size || new Set(ids).size !== ids.length || ids.some((id) => !idsInCategory.has(id))) return false;
    for (const [position, projectId] of ids.entries()) {
      await tx.projectCategory.update({ where: { projectId_categoryId: { projectId, categoryId } }, data: { position } });
    }
    return true;
  });
  if (!saved) return { error: "La lista de proyectos cambió. Recargá el panel para actualizarla." };
  revalidatePath("/admin");
  revalidatePath("/", "layout");
  return { error: null };
}

function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function readStyleFields(formData: FormData) {
  return {
    accentColor: (formData.get("accentColor") as string) || null,
    fontFamily: (formData.get("fontFamily") as string) || null,
    bold: formData.get("bold") === "on",
    strikethrough: formData.get("strikethrough") === "on",
    alignment: (formData.get("alignment") as string) || "left",
    strokeWidth: formData.get("strokeWidth") ? Number(formData.get("strokeWidth")) : null,
  };
}

export async function createCategory(formData: FormData) {
  await assertAdmin();

  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Falta el nombre.");

  const themeMode = (formData.get("themeMode") as string) === "manual" ? "manual" : "auto";
  const themeName = themeMode === "manual" ? (formData.get("themeName") as string) : null;

  await prisma.category.create({
    data: {
      name,
      nameEn: (formData.get("nameEn") as string) || null,
      slug: slugify(name),
      order: Number(formData.get("order") ?? 0),
      themeMode,
      themeName: themeName as "noir" | "neon" | null,
      metaTitle: (formData.get("metaTitle") as string) || null,
      metaTitleEn: (formData.get("metaTitleEn") as string) || null,
      metaDescription: (formData.get("metaDescription") as string) || null,
      metaDescriptionEn: (formData.get("metaDescriptionEn") as string) || null,
      isComingSoon: formData.get("isComingSoon") === "on",
      showInNav: formData.get("showInNav") === "on",
      comingSoonHint: (formData.get("comingSoonHint") as string) || null,
      comingSoonHintEn: (formData.get("comingSoonHintEn") as string) || null,
      easterEggMessage: (formData.get("easterEggMessage") as string) || null,
      easterEggMessageEn: (formData.get("easterEggMessageEn") as string) || null,
      style: { create: readStyleFields(formData) },
    },
  });

  revalidatePath("/admin/categorias");
  revalidatePath("/", "layout");
  redirect("/admin/categorias");
}

export async function updateCategory(categoryId: string, formData: FormData) {
  await assertAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const themeMode = (formData.get("themeMode") as string) === "manual" ? "manual" : "auto";
  const themeName = themeMode === "manual" ? (formData.get("themeName") as string) : null;

  await prisma.category.update({
    where: { id: categoryId },
    data: {
      name,
      nameEn: (formData.get("nameEn") as string) || null,
      order: Number(formData.get("order") ?? 0),
      themeMode,
      themeName: themeName as "noir" | "neon" | null,
      metaTitle: (formData.get("metaTitle") as string) || null,
      metaTitleEn: (formData.get("metaTitleEn") as string) || null,
      metaDescription: (formData.get("metaDescription") as string) || null,
      metaDescriptionEn: (formData.get("metaDescriptionEn") as string) || null,
      isComingSoon: formData.get("isComingSoon") === "on",
      showInNav: formData.get("showInNav") === "on",
      comingSoonHint: (formData.get("comingSoonHint") as string) || null,
      comingSoonHintEn: (formData.get("comingSoonHintEn") as string) || null,
      easterEggMessage: (formData.get("easterEggMessage") as string) || null,
      easterEggMessageEn: (formData.get("easterEggMessageEn") as string) || null,
      style: {
        upsert: {
          create: readStyleFields(formData),
          update: readStyleFields(formData),
        },
      },
    },
  });

  revalidatePath("/admin/categorias");
  revalidatePath("/", "layout");
  redirect("/admin/categorias");
}

export async function deleteCategory(categoryId: string, _formData: FormData) {
  await assertAdmin();

  await prisma.category.delete({ where: { id: categoryId } });

  revalidatePath("/admin/categorias");
  revalidatePath("/", "layout");
  redirect("/admin/categorias");
}

export async function updateCategoryCover(categoryId: string, formData: FormData) {
  await assertAdmin();

  const removeImage = formData.get("removeImage") === "on";
  const image = formData.get("image") as File | null;

  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) throw new Error("Categoría no encontrada.");

  let coverImageUrl = removeImage ? null : category.coverImageUrl;
  let coverTextDark = removeImage ? false : category.coverTextDark;
  const mediaId = String(formData.get("mediaId") ?? "");
  let buffer: Buffer | undefined;
  if (image?.size) {
    buffer = Buffer.from(await image.arrayBuffer());
  } else if (mediaId) {
    const media = await prisma.media.findFirst({
      where: { id: mediaId, type: "image", project: { categories: { some: { categoryId } } } },
      select: { url: true },
    });
    if (!media?.url) throw new Error("La foto no está en esta categoría.");
    const response = await fetch(media.url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error("No se pudo leer la foto elegida.");
    buffer = Buffer.from(await response.arrayBuffer());
  }
  if (buffer) {
    const { data, info } = await sharp(buffer, { limitInputPixels: 30_000_000 })
      .rotate().resize({ width: 1200, withoutEnlargement: true })
      .webp({ quality: 85 }).toBuffer({ resolveWithObject: true });
    const height = Math.max(1, Math.round(info.height * 0.35));
    const strip = await sharp(data)
      .extract({ left: 0, top: info.height - height, width: info.width, height }).toBuffer();
    const { channels: [r, g, b] } = await sharp(strip).toColourspace("srgb").stats();
    coverTextDark = 0.299 * r.mean + 0.587 * g.mean + 0.114 * b.mean > 165;
    const blob = await put("settings/category-cover.webp", data, {
      access: "public", contentType: "image/webp", addRandomSuffix: true,
    });
    coverImageUrl = blob.url;
  }
  await prisma.category.update({ where: { id: categoryId }, data: { coverImageUrl, coverTextDark } });
  if (category.coverImageUrl && category.coverImageUrl !== coverImageUrl) {
    await del(category.coverImageUrl).catch((error) => console.error("No se pudo borrar la portada anterior", error));
  }

  revalidatePath(`/admin/categorias/${categoryId}`);
  revalidatePath("/", "layout");
}

/**
 * Mueve una categoría un lugar arriba o abajo en el orden (item: "poder
 * acomodar el orden de las categorías"). Intercambia el `order` con el
 * vecino inmediato — simple y sin dependencias de drag-and-drop.
 */
export async function moveCategoryOrder(categoryId: string, direction: "up" | "down") {
  await assertAdmin();

  const all = await prisma.category.findMany({ orderBy: { order: "asc" }, select: { id: true, order: true } });
  const index = all.findIndex((c) => c.id === categoryId);
  if (index === -1) return;

  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= all.length) return;

  const current = all[index];
  const neighbor = all[swapWith];

  await prisma.$transaction([
    prisma.category.update({ where: { id: current.id }, data: { order: neighbor.order } }),
    prisma.category.update({ where: { id: neighbor.id }, data: { order: current.order } }),
  ]);

  revalidatePath("/admin/categorias");
  revalidatePath("/", "layout");
}
