"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { parseVideoUrl } from "@/lib/video-url";
import { type SelectedEntry } from "@/lib/selected-entries";

export async function saveSelectedEntries(data: FormData) {
  if (!(await isAdmin())) throw new Error("No autorizado");
  const entries: SelectedEntry[] = [];
  const keys = new Set<string>();
  for (let index = 0; index < 3; index++) {
    const kind = data.get(`kind-${index}`);
    if (kind !== "project" && kind !== "instagram" && kind !== "youtube") continue;
    const raw = String(data.get(`value-${index}`) ?? "").trim();
    const title = String(data.get(`title-${index}`) ?? "").trim().slice(0, 100);
    const internalName = String(data.get(`internalName-${index}`) ?? "").trim().slice(0, 80);
    if (!raw) return { error: `Completá el contenido de la posición ${index + 1}.` };
    let value = raw;
    if (kind === "youtube") {
      const video = parseVideoUrl(raw);
      if (video?.provider !== "youtube") return { error: `Ingresá un enlace válido de YouTube en la posición ${index + 1}.` };
      value = video.videoId;
    } else if (kind === "instagram") {
      const post = await prisma.instagramPost.findFirst({ where: { id: value, section: "feed" }, select: { id: true } });
      if (!post) return { error: "Elegí un post o reel cargado en el Feed de Instagram." };
    } else {
      const project = await prisma.project.findUnique({ where: { id: value }, select: { id: true } });
      if (!project) return { error: "El proyecto elegido ya no está disponible." };
    }
    const key = `${kind}:${value}`;
    if (keys.has(key)) return { error: "Elegí un contenido distinto para cada posición." };
    keys.add(key);
    entries.push({ kind, value, ...(title ? { title } : {}), ...(internalName ? { internalName } : {}) });
  }
  await prisma.siteSettings.upsert({
    where: { id: "default" },
    update: { selectedWorkEntries: entries },
    create: { id: "default", selectedWorkEntries: entries },
  });
  revalidatePath("/admin/configuracion");
  revalidatePath("/", "layout");
  return { error: null };
}
