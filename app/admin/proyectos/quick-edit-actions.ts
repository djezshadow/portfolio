"use server";

import sharp from "sharp";
import { put } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { finishProjectMedia } from "@/lib/project-publication";

export async function quickEditProject(id: string, data: FormData) {
  if (!(await isAdmin())) throw new Error("No autorizado");
  const field = (name: string, limit: number) => String(data.get(name) ?? "").trim().slice(0, limit);
  const title = field("title", 160);
  if (!title) return { error: "Ingresá un título." };
  const selected = field("cover", 100);
  const file = data.get("image");
  const project = await prisma.project.findUnique({
    where: { id }, select: { id: true, media: { select: { id: true, type: true, order: true, url: true } } },
  });
  if (!project) return { error: "El proyecto ya no está disponible." };
  if (selected && !project.media.some((item) => item.id === selected && item.type === "image" && item.url)) {
    return { error: "La foto elegida ya no está en este proyecto." };
  }
  let uploaded: string | undefined;
  if (file instanceof File && file.size) {
    if (file.size > 3_800_000) return { error: "La portada debe pesar menos de 3,8 MB." };
    try {
      const webp = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 25_000_000 })
        .rotate().resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 88 }).toBuffer();
      uploaded = (await put("media/uploads/cover.webp", webp, {
        access: "public", contentType: "image/webp", addRandomSuffix: true,
      })).url;
    } catch {
      return { error: "No se pudo preparar la nueva portada." };
    }
  }
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Project" WHERE id = ${id} FOR UPDATE`;
      await tx.project.update({ where: { id }, data: {
        title, titleEn: field("titleEn", 160) || null,
        role: field("role", 160) || null, roleEn: field("roleEn", 160) || null,
        description: field("description", 8000) || null, descriptionEn: field("descriptionEn", 8000) || null,
        behindScenes: field("behindScenes", 6000) || null, behindScenesEn: field("behindScenesEn", 6000) || null,
      } });
      if (selected || uploaded) {
        await tx.media.updateMany({ where: { projectId: id, isThumbnail: true }, data: { isThumbnail: false } });
        if (uploaded) {
          const { _max } = await tx.media.aggregate({ where: { projectId: id }, _max: { order: true } });
          await tx.media.create({ data: { projectId: id, type: "image", url: uploaded, order: (_max.order ?? -1) + 1, isThumbnail: true, watermarkEnabled: true } });
        } else {
          const changed = await tx.media.updateMany({ where: { id: selected, projectId: id, type: "image" }, data: { isThumbnail: true } });
          if (!changed.count) throw new Error("Portada no disponible");
        }
      }
    });
  } catch (error) {
    console.error("No se pudo editar el proyecto", id, error);
    if (uploaded) finishProjectMedia(id, [], [uploaded]);
    return { error: "No se pudo guardar la ficha. Volvé a intentar." };
  }
  if (uploaded) finishProjectMedia(id, [uploaded]);
  revalidatePath("/", "layout");
  revalidatePath("/admin");
  return { error: null };
}
