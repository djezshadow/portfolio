"use server";

import { revalidatePath } from "next/cache";
import { del, put } from "@vercel/blob";
import sharp from "sharp";
import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { parseVideoUrl } from "@/lib/video-url";
import { trackCategoryId } from "@/lib/portfolio-categories";
import { instagramInTrack, portfolioTrack, portfolioMediaType } from "@/lib/portfolio-track";
import { isManagedBlob } from "@/lib/managed-blob";
import { isSelectedWorkDate, readSelectedEntries, readSelectedWorkCueSize, readSelectedWorkLayout, readSelectedWorkScale, type SelectedEntry } from "@/lib/selected-entries";

function managedCover(url: string) {
  return isManagedBlob(url) && new URL(url).pathname.startsWith("/selected-work/");
}

export async function saveSelectedEntries(data: FormData) {
  if (!(await isAdmin())) throw new Error("No autorizado");
  const track = portfolioTrack(data.get("recorrido"));
  const categoryId = track ? await trackCategoryId(track) : undefined;
  const field = track === "fotos" ? "photoSelectedWork" : track === "videos" ? "videoSelectedWork" : "selectedWorkEntries";
  const pending: { entry: SelectedEntry; file?: File; remove: boolean }[] = [];
  const keys = new Set<string>();
  for (let index = 0; index < 3; index++) {
    const kind = data.get(`kind-${index}`);
    if (kind !== "project" && kind !== "instagram" && kind !== "youtube") continue;
    const raw = String(data.get(`value-${index}`) ?? "").trim();
    const title = String(data.get(`title-${index}`) ?? "").trim().slice(0, 100);
    const titleEn = String(data.get(`titleEn-${index}`) ?? "").trim().slice(0, 100);
    const workDate = String(data.get(`workDate-${index}`) ?? "").trim();
    if (workDate && !isSelectedWorkDate(workDate)) return { error: `Revisá la fecha de la posición ${index + 1}.` };
    const internalName = String(data.get(`internalName-${index}`) ?? "").trim().slice(0, 80);
    if (!raw) return { error: `Completá el contenido de la posición ${index + 1}.` };
    let value = raw;
    let mediaId: string | undefined;
    let coverMediaId: string | undefined;
    if (kind === "youtube") {
      if (track === "fotos") return { error: "YouTube pertenece al recorrido de Videos." };
      const video = parseVideoUrl(raw);
      if (video?.provider !== "youtube") return { error: `Ingresá un enlace válido de YouTube en la posición ${index + 1}.` };
      value = video.videoId;
    } else if (kind === "instagram") {
      const post = await prisma.instagramPost.findFirst({ where: { id: value, section: "feed" }, select: { url: true, portfolioTrack: true, fallbackYoutubeId: true } });
      if (!post) return { error: "Elegí un post o reel cargado en el Feed de Instagram." };
      if (track && !instagramInTrack(post, track)) return { error: "Asigná la publicación a este recorrido en Admin → Fotos y Videos." };
    } else {
      const project = await prisma.project.findFirst({
        where: { id: value, ...(track ? { categories: { some: { categoryId } }, media: { some: { type: portfolioMediaType(track) } } } : {}) }, select: { id: true },
      });
      if (!project) return { error: "El proyecto elegido ya no está disponible." };
      const requested = String(data.get(`media-${index}`) ?? "").trim();
      if (requested) {
        const media = await prisma.media.findFirst({
          where: { id: requested, projectId: value, ...(track ? { type: portfolioMediaType(track) } : {}), OR: [
            { type: "image", url: { not: "" } },
            { type: "video", videoId: { not: null }, videoProvider: { not: null } },
          ] },
          select: { id: true },
        });
        if (!media) return { error: `Elegí una foto o un video del proyecto en la posición ${index + 1}.` };
        mediaId = media.id;
      }
      const requestedCover = String(data.get(`coverMedia-${index}`) ?? "").trim();
      if (requestedCover) {
        const photo = await prisma.media.findFirst({
          where: { id: requestedCover, projectId: value, type: "image", url: { not: "" } }, select: { id: true },
        });
        if (!photo) return { error: `La portada de la posición ${index + 1} debe ser una foto de ese proyecto.` };
        coverMediaId = photo.id;
      }
    }
    const key = `${kind}:${value}`;
    if (keys.has(key)) return { error: "Elegí un contenido distinto para cada posición." };
    keys.add(key);
    const file = data.get(`cover-${index}`);
    if (file instanceof File && file.size > 1_350_000) {
      return { error: `La portada de la posición ${index + 1} es demasiado pesada. Probá con otro archivo.` };
    }
    pending.push({
      entry: { kind, value, ...(title ? { title } : {}), ...(titleEn ? { titleEn } : {}), ...(workDate ? { workDate } : {}), ...(internalName ? { internalName } : {}), ...(mediaId ? { mediaId } : {}), ...(coverMediaId ? { coverMediaId } : {}) },
      file: file instanceof File && file.size ? file : undefined,
      remove: data.get(`removeCover-${index}`) === "on",
    });
  }
  const baseline = await prisma.siteSettings.findUnique({ where: { id: "default" }, select: { selectedWorkEntries: true, photoSelectedWork: true, videoSelectedWork: true } });
  const previous = readSelectedEntries(baseline?.[field] ?? baseline?.selectedWorkEntries);
  const uploaded: string[] = [];
  const entries: SelectedEntry[] = [];
  try {
    for (const { entry, file, remove } of pending) {
      let coverUrl = remove || entry.coverMediaId ? undefined : previous.find((item) => item.kind === entry.kind && item.value === entry.value)?.coverUrl;
      if (file) {
        const webp = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 20_000_000 })
          .rotate().resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true })
          .webp({ quality: 88, effort: 4 }).toBuffer();
        const blob = await put("selected-work/cover.webp", webp, { access: "public", contentType: "image/webp", addRandomSuffix: true });
        coverUrl = blob.url;
        uploaded.push(blob.url);
        delete entry.coverMediaId;
      }
      entries.push(coverUrl ? { ...entry, coverUrl } : entry);
    }
    const selection = {
      entries,
      layout: readSelectedWorkLayout({ layout: data.get("selectedWorkLayout") }),
      cueSize: readSelectedWorkCueSize({ cueSize: data.get("selectedWorkCueSize") }),
      fullscreen: data.get("selectedWorkFullscreen") === "on",
      scale: readSelectedWorkScale({ scale: data.get("selectedWorkScale") }, track),
    };
    await prisma.siteSettings.upsert({
      where: { id: "default" },
      update: { [field]: selection },
      create: { id: "default", [field]: selection },
    });
  } catch (error) {
    console.error("No se pudieron guardar las portadas seleccionadas", error);
    await deleteUnusedCovers(uploaded);
    return { error: "No se pudo guardar la selección. Revisá que las portadas sean imágenes válidas." };
  }
  await deleteUnusedCovers(previous.flatMap(({ coverUrl }) => coverUrl ? [coverUrl] : []));
  revalidatePath("/admin/destacados");
  revalidatePath("/", "layout");
  return { error: null };
}

async function deleteUnusedCovers(urls: string[]) {
  if (!urls.length) return;
  try {
    const settings = await prisma.siteSettings.findUnique({ where: { id: "default" }, select: { selectedWorkEntries: true, photoSelectedWork: true, videoSelectedWork: true } });
    const inUse = new Set([settings?.selectedWorkEntries, settings?.photoSelectedWork, settings?.videoSelectedWork].flatMap(readSelectedEntries).map((entry) => entry.coverUrl));
    const unused = [...new Set(urls)].filter((url) => managedCover(url) && !inUse.has(url));
    if (unused.length) await del(unused);
  } catch (error) {
    console.error("Quedaron portadas por limpiar", error);
  }
}
