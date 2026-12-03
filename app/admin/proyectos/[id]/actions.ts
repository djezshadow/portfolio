"use server";

import { getPhotoModerator, moderatablePhoto } from "@/lib/photo-moderator";
import { isManagedBlob } from "@/lib/managed-blob";
import { portfolioTrack } from "@/lib/portfolio-track";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { put, del } from "@vercel/blob";
import { finishProjectMedia, projectEditorialFields, readProjectMedia } from "@/lib/project-publication";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { bakeMediaWatermark } from "@/lib/watermark-bake";
import { isWatermarkPermanent } from "@/lib/watermark-source";
import { isWatermarkScale } from "@/lib/watermark-scale";
import { readWatermarkPoint } from "@/lib/watermark-point";
import { clearWatermarkReview, newWatermarkReview } from "@/lib/watermark-review";
import { getSiteSettings } from "@/lib/site-settings";
import { parseVideoUrl } from "@/lib/video-url";
import { projectVideoVisibility } from "@/lib/project-video-visibility";
import { isWorkDate, readWorkDate } from "@/lib/work-date";
import { relatedDestinations, relatedInstagram } from "@/lib/related-work";

async function assertAdmin() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const valid = token ? await verifySessionToken(token) : false;
  if (!valid) throw new Error("No autorizado");
}

export async function saveRelatedWork(projectId: string, source: string, data: FormData) {
  await assertAdmin();
  const match = /^(fotos|videos)(?::(?:fecha:(\d{4}-\d{2}-\d{2})|([\w-]+)))?$/.exec(source);
  if (!match) throw new Error("Origen inválido.");
  const [, track, date, sourceId] = match;
  if (date && !isWorkDate(date)) throw new Error("Fecha inválida.");
  if (sourceId) {
    const item = track === "fotos" ? await prisma.mediaGroup.findFirst({ where: { id: sourceId, projectId }, select: { id: true } })
      : await prisma.media.findFirst({ where: { id: sourceId, projectId, type: "video" }, select: { id: true } });
    if (!item) throw new Error("El álbum o video ya no existe.");
  }
  const selection = String(data.get("target") ?? "");
  let target: string | null = selection;
  if (selection === "instagram") target = relatedInstagram(String(data.get("instagram") ?? "").trim());
  else if (selection) {
    const options = await relatedDestinations(track === "fotos" ? "videos" : "fotos", "es", [selection.split(":")[0]]);
    if (!options.some(({ value }) => value === selection)) throw new Error("Elegí un destino público disponible.");
  }
  if (target === null) throw new Error("Ingresá un enlace HTTPS de una publicación o reel de Instagram.");
  const updated = target ? await prisma.$executeRaw`
    UPDATE "Project" SET "relatedWorks" = COALESCE("relatedWorks", '{}'::jsonb) || jsonb_build_object(${source}::text, ${target}::text)
    WHERE id = ${projectId}
  ` : await prisma.$executeRaw`
    UPDATE "Project" SET "relatedWorks" = COALESCE("relatedWorks", '{}'::jsonb) - ${source}::text
    WHERE id = ${projectId}
  `;
  if (!updated) throw new Error("El proyecto ya no existe.");
  revalidatePath(`/admin/proyectos/${projectId}`);
  revalidatePath("/[locale]/proyecto/[id]", "page");
}

export async function saveProjectVideoSpotlight(projectId: string, data: FormData) {
  await assertAdmin();
  const id = String(data.get("video") ?? "");
  const size = String(data.get("size") ?? "");
  if (!["auto", "small", "medium", "large"].includes(size)) throw new Error("Tamaño inválido.");
  if (id && !await prisma.media.findFirst({
    where: {
      id, projectId, type: "video", videoVisibility: "public", moderationHiddenAt: null,
      videoProvider: { not: null }, videoId: { not: null },
      OR: [{ groupId: null }, { group: { visibility: "public" } }],
    },
    select: { id: true },
  })) throw new Error("Elegí un video público de este proyecto.");
  await prisma.project.update({ where: { id: projectId }, data: {
    spotlightVideoId: id || null, spotlightVideoSize: size,
  } });
  revalidatePath("/[locale]/proyecto/[id]", "page");
}

export async function applyProjectVideo(projectId: string, url: string, visibility: string, date: string) {
  await assertAdmin();
  const video = parseVideoUrl(url);
  if (!video) return { error: "Ingresá un enlace válido de YouTube o Vimeo." };
  if (date && !isWorkDate(date)) return { error: "Indicá una fecha válida para el video." };
  const workDate = readWorkDate(date);

  const added = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Project" WHERE id = ${projectId} FOR UPDATE`;
    const existing = await tx.media.findFirst({
      where: { projectId, type: "video", videoProvider: video.provider, videoId: video.videoId },
      select: { id: true },
    });
    if (existing) return false;
    const last = await tx.media.findFirst({ where: { projectId }, orderBy: { order: "desc" }, select: { order: true } });
    await tx.media.create({ data: {
      projectId, type: "video", url: "", videoProvider: video.provider, videoId: video.videoId,
      videoVertical: video.vertical ?? null, videoVisibility: projectVideoVisibility(visibility), workDate,
      order: (last?.order ?? -1) + 1, isThumbnail: !last,
    } });
    return true;
  });
  revalidatePath(`/admin/proyectos/${projectId}`);
  revalidatePath("/", "layout");
  return { added };
}

export async function updateProject(projectId: string, formData: FormData) {
  await assertAdmin();

  const title = String(formData.get("title") ?? "").trim();
  const titleEn = (formData.get("titleEn") as string) || null;
  const description = String(formData.get("description") ?? "").trim() || null;
  const descriptionEn = (formData.get("descriptionEn") as string) || null;
  const role = String(formData.get("role") ?? "").trim() || null;
  const roleEn = (formData.get("roleEn") as string) || null;
  const categoryId = String(formData.get("categoryId") ?? "");
  const featured = formData.get("featured") === "on";
  const showInNav = formData.get("showInNav") === "on";
  const isComingSoon = formData.get("isComingSoon") === "on";
  const comingSoonHint = (formData.get("comingSoonHint") as string)?.trim() || null;
  const comingSoonHintEn = (formData.get("comingSoonHintEn") as string)?.trim() || null;
  const collaboratorId = (formData.get("collaboratorId") as string) || null;

  const isOngoing = formData.get("isOngoing") === "on";
  const dateStartRaw = formData.get("dateStart") as string | null;
  const dateEndRaw = formData.get("dateEnd") as string | null;
  const dateStart = dateStartRaw ? new Date(`${dateStartRaw}-01`) : null;
  const dateEnd = !isOngoing && dateEndRaw ? new Date(`${dateEndRaw}-01`) : null;

  const publishState = String(formData.get("publishState") ?? "draft");
  const scheduledFor = formData.get("scheduledFor") as string | null;
  const publishedAt =
    publishState === "now"
      ? new Date()
      : publishState === "scheduled" && scheduledFor
      ? new Date(scheduledFor)
      : null;

  if (!title || !categoryId) {
    throw new Error("Falta título o categoría.");
  }

  if (publishState === "scheduled" && (!publishedAt || Number.isNaN(publishedAt.getTime()))) {
    throw new Error("Elegí una fecha válida para publicar.");
  }
  const media = readProjectMedia(formData, true);
  const projectWorkDate = readWorkDate(formData.get("projectWorkDate"), "Indicá la fecha del proyecto.");
  const markedForDeletion = new Set(formData.getAll("deleteMedia").map(String));
  const batchSelection = new Set(formData.getAll("batchMedia").map(String));
  const batchGroup = formData.get("batchGroup");
  const batchWatermark = formData.get("batchWatermark");
  const batchWorkDate = readWorkDate(formData.get("batchWorkDate"));
  const batchOnlyMissing = formData.get("batchWorkDateOnlyMissing") === "on";
  const thumbnailId = String(formData.get("thumbnailMediaId") ?? "");

  const { removed, newPhotos, rebake } = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Project" WHERE id = ${projectId} FOR UPDATE`;
    const current = await tx.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { categories: { select: { categoryId: true } }, mediaGroups: { select: { id: true } } },
    });
    const oldCategory = String(formData.get("originalCategoryId") ?? "");
    const categoryIds = [...new Set([categoryId, ...current.categories.map((row) => row.categoryId).filter((id) => id !== oldCategory)])];
    const previousCategoryIds = new Set(current.categories.map(({ categoryId }) => categoryId));
    const groups = new Set(current.mediaGroups.map(({ id }) => id));
    if (media.some((item) => item.groupId && !groups.has(item.groupId))) throw new Error("El álbum elegido ya no está disponible.");
    const existing = await tx.media.findMany({ where: { projectId }, orderBy: [{ order: "asc" }, { id: "asc" }] });
    const removed = existing.filter((item) => markedForDeletion.has(item.id));
    const retained = existing.filter((item) => !markedForDeletion.has(item.id));
    const validThumbnail = retained.some(({ id }) => id === thumbnailId) ? thumbnailId
      : retained.find((item) => item.isThumbnail)?.id ?? retained[0]?.id;
    const retainedUrls = new Set(retained.filter((item) => item.type === "image").map((item) => item.url));
    const retainedVideos = new Set(retained.filter((item) => item.type === "video").map((item) => `${item.videoProvider}:${item.videoId}`));
    const additional = media.filter((item) => {
      if (item.type === "image") return !retainedUrls.has(item.url);
      const key = `${item.videoProvider}:${item.videoId}`;
      if (retainedVideos.has(key)) return false;
      retainedVideos.add(key);
      return true;
    });
    const rebake: string[] = [];
    if (removed.length) await tx.media.deleteMany({ where: { id: { in: removed.map(({ id }) => id) }, projectId } });
    for (const item of retained) {
      const selected = batchSelection.has(item.id);
      const groupInput = selected && batchGroup !== null && batchGroup !== "keep" ? batchGroup : formData.get(`mediaGroup:${item.id}`);
      const groupId = groupInput === null ? item.groupId : String(groupInput) || null;
      if (groupId && !groups.has(groupId)) throw new Error("La subcategoría elegida ya no está disponible.");
      const watermarkEnabled = selected && item.type === "image" && !isWatermarkPermanent(item) && (batchWatermark === "on" || batchWatermark === "off")
        ? batchWatermark === "on" : item.watermarkEnabled;
      const isThumbnail = item.id === validThumbnail;
      const format = item.type === "video" ? formData.get(`videoFormat:${item.id}`) : null;
      const videoVertical = format === "auto" ? null
        : format === "portrait" ? true : format === "landscape" ? false : item.videoVertical;
      const visibility = formData.get(`videoVisibility:${item.id}`);
      const videoVisibility = visibility === null ? item.videoVisibility : projectVideoVisibility(visibility);
      const titleInput = item.type === "video" ? formData.get(`videoTitle:${item.id}`) : null;
      const titleEnInput = item.type === "video" ? formData.get(`videoTitleEn:${item.id}`) : null;
      const dateInput = formData.get(`workDate:${item.id}`);
      const videoTitle = typeof titleInput === "string" ? titleInput.trim().slice(0, 120) || null : item.videoTitle;
      const videoTitleEn = typeof titleEnInput === "string" ? titleEnInput.trim().slice(0, 120) || null : item.videoTitleEn;
      const enteredDate = dateInput === null ? item.workDate : readWorkDate(dateInput);
      const workDate = selected && batchWorkDate && (!batchOnlyMissing || !enteredDate)
        ? batchWorkDate : enteredDate;
      if (groupId === item.groupId && watermarkEnabled === item.watermarkEnabled && isThumbnail === item.isThumbnail &&
        videoVertical === item.videoVertical && videoVisibility === item.videoVisibility && videoTitle === item.videoTitle &&
        videoTitleEn === item.videoTitleEn && workDate?.getTime() === item.workDate?.getTime()) continue;
      const watermarkChanged = watermarkEnabled !== item.watermarkEnabled;
      if (watermarkChanged) rebake.push(item.url);
      await tx.media.update({ where: { id: item.id }, data: {
        groupId, watermarkEnabled, isThumbnail, videoVertical, videoVisibility, videoTitle, videoTitleEn, workDate,
        ...(watermarkChanged ? { bakedThumbUrl: null, bakedFullUrl: null } : {}),
      } });
    }
    const order = Math.max(-1, ...retained.map((item) => item.order)) + 1;
    await tx.project.update({
      where: { id: projectId },
      data: {
      title,
      titleEn,
      description,
      descriptionEn,
      role,
      roleEn,
      featured,
      ...projectEditorialFields(formData),
      showInNav,
      isComingSoon,
      comingSoonHint,
      comingSoonHintEn,
      publishedAt,
      dateStart,
      workDate: projectWorkDate,
      dateEnd,
      isOngoing,
      collaborator: collaboratorId ? { connect: { id: collaboratorId } } : { disconnect: true },
        categories: {
          deleteMany: { categoryId: { notIn: categoryIds } },
          create: categoryIds.filter((categoryId) => !previousCategoryIds.has(categoryId)).map((categoryId) => ({ categoryId })),
        },
        media: { create: additional.map((item, index) => ({ ...item, order: order + index, isThumbnail: !validThumbnail && index === 0 })) },
      },
    });
    return {
      removed: [...removed.flatMap((item) => [item.url, item.bakedFullUrl, item.bakedThumbUrl]),
        ...retained.filter((item) => rebake.includes(item.url)).flatMap((item) => [item.bakedThumbUrl, item.bakedFullUrl])],
      newPhotos: additional.filter((item) => item.type === "image").map((item) => item.url),
      rebake,
    };
  }, { timeout: 15000 });
  finishProjectMedia(projectId, [...newPhotos, ...rebake], removed.filter((url): url is string => Boolean(url)),
    formData.get("discardUploadedOriginals") === "on" ? newPhotos : []);

  revalidatePath("/admin");
  revalidatePath("/", "layout");
  const track = portfolioTrack(formData.get("recorrido"));
  redirect(`/admin/proyectos/${projectId}${track ? `?recorrido=${track}` : ""}`);
}

export async function createMediaGroup(projectId: string, formData: FormData) {
  await assertAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const nameEn = (formData.get("nameEn") as string)?.trim() || null;
  if (!name) throw new Error("Falta el nombre de la subcategoría.");

  const count = await prisma.mediaGroup.count({ where: { projectId } });
  await prisma.mediaGroup.create({
    data: { projectId, name, nameEn, workDate: readWorkDate(formData.get("workDate")), order: count,
      visibility: projectVideoVisibility(formData.get("visibility")) },
  });

  revalidatePath(`/admin/proyectos/${projectId}`);
  revalidatePath("/", "layout");
}

export async function renameMediaGroup(groupId: string, formData: FormData) {
  await assertAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const nameEn = (formData.get("nameEn") as string)?.trim() || null;
  if (!name) throw new Error("Falta el nombre de la subcategoría.");

  const group = await prisma.mediaGroup.update({
    where: { id: groupId },
    data: { name, nameEn, workDate: readWorkDate(formData.get("workDate")),
      ...(formData.has("visibility") ? { visibility: projectVideoVisibility(formData.get("visibility")) } : {}) },
  });

  revalidatePath(`/admin/proyectos/${group.projectId}`);
  revalidatePath("/", "layout");
}

export async function deleteMediaGroup(groupId: string, _formData: FormData) {
  await assertAdmin();

  const group = await prisma.$transaction(async (tx) => {
    const current = await tx.mediaGroup.findUniqueOrThrow({ where: { id: groupId } });
    if (current.visibility !== "public") {
      await tx.media.updateMany({
        where: { groupId, ...(current.visibility === "locked" ? { videoVisibility: "public" } : {}) },
        data: { videoVisibility: current.visibility },
      });
    }
    return tx.mediaGroup.delete({ where: { id: groupId } });
  });
  if (group.coverImageUrl) {
    try {
      await del(group.coverImageUrl);
    } catch {
      // ignorar si ya no existe
    }
  }

  revalidatePath(`/admin/proyectos/${group.projectId}`);
  revalidatePath("/", "layout");
}

export async function moveMediaGroupOrder(groupId: string, direction: "up" | "down") {
  await assertAdmin();

  const group = await prisma.mediaGroup.findUnique({ where: { id: groupId } });
  if (!group) return;

  const all = await prisma.mediaGroup.findMany({
    where: { projectId: group.projectId },
    orderBy: { order: "asc" },
    select: { id: true, order: true },
  });
  const index = all.findIndex((g) => g.id === groupId);
  if (index === -1) return;

  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= all.length) return;

  const current = all[index];
  const neighbor = all[swapWith];

  await prisma.$transaction([
    prisma.mediaGroup.update({ where: { id: current.id }, data: { order: neighbor.order } }),
    prisma.mediaGroup.update({ where: { id: neighbor.id }, data: { order: current.order } }),
  ]);

  revalidatePath(`/admin/proyectos/${group.projectId}`);
}

export async function updateMediaGroupCover(groupId: string, formData: FormData) {
  await assertAdmin();

  const removeImage = formData.get("removeImage") === "on";
  const image = formData.get("image") as File | null;

  const group = await prisma.mediaGroup.findUnique({ where: { id: groupId } });
  if (!group) throw new Error("Subcategoría no encontrada.");

  let coverImageUrl = group.coverImageUrl;

  if (removeImage && coverImageUrl) {
    try {
      await del(coverImageUrl);
    } catch {
      // ignorar
    }
    coverImageUrl = null;
  }

  if (image && image.size > 0) {
    if (group.coverImageUrl) {
      try {
        await del(group.coverImageUrl);
      } catch {
        // ignorar
      }
    }
    const buffer = Buffer.from(await image.arrayBuffer());
    // 1600x900 (16:9) — mismo formato que las portadas de proyecto/categoría,
    // así se ve prolijo tanto en la grilla de subcategorías como en el
    // carrusel si algún día se usa ahí también.
    const webp = await sharp(buffer)
      .resize(1600, 900, { fit: "cover" })
      .webp({ quality: 85 })
      .toBuffer();
    const blob = await put(`media/group-cover-${groupId}-${Date.now()}.webp`, webp, {
      access: "public",
      contentType: "image/webp",
    });
    coverImageUrl = blob.url;
  }

  await prisma.mediaGroup.update({ where: { id: groupId }, data: { coverImageUrl } });

  revalidatePath(`/admin/proyectos/${group.projectId}`);
  revalidatePath("/", "layout");
}

export async function moveMediaGroupToProject(groupId: string, formData: FormData) {
  await assertAdmin();

  const targetProjectId = String(formData.get("targetProjectId") ?? "");
  if (!targetProjectId) throw new Error("Elegí a qué proyecto mover la subcategoría.");

  const group = await prisma.mediaGroup.findUnique({ where: { id: groupId } });
  if (!group) throw new Error("Subcategoría no encontrada.");
  if (group.projectId === targetProjectId) return;

  // Mueve la subcategoría Y toda su media al proyecto destino — si solo
  // moviéramos el grupo, las fotos quedarían "huérfanas" (con groupId
  // apuntando a un grupo de OTRO proyecto), así que van juntos siempre.
  await prisma.$transaction([
    prisma.mediaGroup.update({ where: { id: groupId }, data: { projectId: targetProjectId } }),
    prisma.media.updateMany({ where: { groupId }, data: { projectId: targetProjectId } }),
  ]);

  revalidatePath(`/admin/proyectos/${group.projectId}`);
  revalidatePath(`/admin/proyectos/${targetProjectId}`);
  revalidatePath("/", "layout");
  redirect(`/admin/proyectos/${targetProjectId}`);
}

export async function updateMediaWatermarkOverride(mediaId: string, formData: FormData) {
  await assertAdmin();
  return saveMediaWatermark(mediaId, formData, false);
}

export async function modifyReviewedMediaWatermark(version: string, mediaId: string, formData: FormData) {
  await assertAdmin();
  return saveMediaWatermark(mediaId, formData, false, version);
}

export async function updateModeratorWatermark(mediaId: string, formData: FormData) {
  const moderator = await getPhotoModerator();
  if (!moderator) throw new Error("No autorizado");
  return saveMediaWatermark(mediaId, formData, moderator.username);
}

async function saveMediaWatermark(mediaId: string, formData: FormData, moderator: string | false, version?: string) {
  const useCustom = formData.get("useCustom") === "on";
  const position = String(formData.get("position") ?? "");
  const opacityRaw = String(formData.get("opacity") ?? "").trim();
  const opacity = useCustom && opacityRaw ? Number(opacityRaw) : null;
  const scaleRaw = String(formData.get("scale") ?? "").trim();
  const scale = useCustom && scaleRaw ? Number(scaleRaw) : null;
  if ((scale !== null && !isWatermarkScale(scale)) || (opacity !== null && (!Number.isFinite(opacity) || opacity < 0 || opacity > 100)) ||
    (useCustom && position && !["bottom-right", "bottom-left", "top-right", "top-left", "center"].includes(position))) {
    return { message: "Revisá la posición, la opacidad y la escala.", ok: false };
  }
  const media = await prisma.media.findUnique({ where: { id: mediaId, ...(moderator ? moderatablePhoto() : { type: "image" }) } });
  if (!media || isWatermarkPermanent(media) || (moderator && !isManagedBlob(media.url))) return { message: "Esta foto ya no tiene un original editable.", ok: false };
  if (version && media.watermarkReviewId !== version) return { message: "La notificación cambió. Volvé a abrirla.", ok: false };
  const discardOriginal = !moderator && formData.get("discardOriginal") === "on";
  try {
    const result = await bakeMediaWatermark(media, await getSiteSettings(), {
      enabled: formData.has("watermarkEnabled") ? formData.get("watermarkEnabled") === "on" : media.watermarkEnabled,
      position: useCustom && position ? position : null,
      opacity,
      scale,
      point: useCustom ? readWatermarkPoint(formData) : undefined,
      discardOriginal,
    }, { expected: media.watermarkReviewId, data: moderator ? newWatermarkReview(media, moderator, {
      watermarkEnabled: media.watermarkEnabled, watermarkPositionOverride: media.watermarkPositionOverride,
      watermarkOpacityOverride: media.watermarkOpacityOverride, watermarkScaleOverride: media.watermarkScaleOverride, watermarkX: media.watermarkX, watermarkY: media.watermarkY,
    }) : clearWatermarkReview });
    revalidatePath("/admin/notificaciones");
    revalidatePath(`/admin/proyectos/${media.projectId}`);
    revalidatePath("/", "layout");
    return { ok: true, message: !discardOriginal ? "Cambios guardados."
      : result.originalDeleted ? "WebP guardado. Original eliminado del Blob."
      : "WebP guardado. El original sigue en Blob si está en uso o su borrado quedó pendiente." };
  } catch (err) {
    console.error(`No se pudo rehornear ${mediaId} tras cambiar el override:`, err);
    return { ok: false, message: "No se pudo aplicar la marca de agua. El original se conserva." };
  }
}

export async function updateMediaExif(mediaId: string, formData: FormData) {
  await assertAdmin();

  const field = (name: string) => (formData.get(name) as string)?.trim() || null;

  const media = await prisma.media.update({
    where: { id: mediaId },
    data: {
      exifCamera: field("exifCamera"),
      exifAperture: field("exifAperture"),
      exifShutterSpeed: field("exifShutterSpeed"),
      exifIso: field("exifIso"),
      exifFps: field("exifFps"),
    },
  });

  revalidatePath(`/admin/proyectos/${media.projectId}`);
  revalidatePath("/", "layout");
}

export async function updateMediaTitle(id: string, formData: FormData) {
  await assertAdmin();
  const item = await prisma.media.findUnique({ where: { id }, select: { type: true, projectId: true } });
  if (!item) throw new Error("El archivo ya no está disponible.");
  const title = String(formData.get("title") ?? "").trim().slice(0, 120) || null;
  const titleEn = String(formData.get("titleEn") ?? "").trim().slice(0, 120) || null;
  await prisma.media.update({ where: { id }, data: item.type === "video"
    ? { videoTitle: title, videoTitleEn: titleEn }
    : { photoTitle: title, photoTitleEn: titleEn } });
  revalidatePath(`/admin/proyectos/${item.projectId}`);
  revalidatePath("/", "layout");
}

export async function updateMediaAlt(mediaId: string, formData: FormData) {
  await assertAdmin();

  const field = (name: string) => (formData.get(name) as string)?.trim() || null;

  const media = await prisma.media.update({
    where: { id: mediaId },
    data: { altText: field("altText"), altTextEn: field("altTextEn") },
  });

  revalidatePath(`/admin/proyectos/${media.projectId}`);
  revalidatePath("/", "layout");
}

/**
 * Reordena TODAS las fotos de un proyecto/subcategoría de una — pedido:
 * "poder mover de lugar las fotos... con drag and drop". A diferencia de
 * moveMediaOrder (que solo intercambia con el vecino), esta recibe la
 * lista completa de IDs ya en el orden final que arma el arrastre en el
 * navegador, y actualiza el campo `order` de todas de un saque.
 */
export async function reorderMedia(orderedIds: string[]) {
  await assertAdmin();
  if (orderedIds.length === 0) return;

  const first = await prisma.media.findUnique({ where: { id: orderedIds[0] }, select: { projectId: true } });
  if (!first) return;

  await prisma.$transaction(orderedIds.map((id, index) => prisma.media.update({ where: { id }, data: { order: index } })));

  revalidatePath(`/admin/proyectos/${first.projectId}`);
  revalidatePath("/", "layout");
}

export async function moveMediaOrder(mediaId: string, direction: "up" | "down") {
  await assertAdmin();

  const media = await prisma.media.findUnique({ where: { id: mediaId } });
  if (!media) return;

  const all = await prisma.media.findMany({
    where: { projectId: media.projectId },
    orderBy: { order: "asc" },
    select: { id: true, order: true },
  });
  const index = all.findIndex((m) => m.id === mediaId);
  if (index === -1) return;

  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= all.length) return;

  const current = all[index];
  const neighbor = all[swapWith];

  await prisma.$transaction([
    prisma.media.update({ where: { id: current.id }, data: { order: neighbor.order } }),
    prisma.media.update({ where: { id: neighbor.id }, data: { order: current.order } }),
  ]);

  revalidatePath(`/admin/proyectos/${media.projectId}`);
  revalidatePath("/", "layout");
}

export async function deleteProject(projectId: string, _formData: FormData) {
  await assertAdmin();

  const media = await prisma.media.findMany({ where: { projectId } });
  for (const m of media) {
    if (m.url) {
      try {
        await del(m.url);
      } catch {
        // ignorar si ya no existe
      }
    }
  }

  await prisma.project.delete({ where: { id: projectId } });

  revalidatePath("/admin");
  revalidatePath("/", "layout");
  redirect("/admin");
}

export async function duplicateProject(projectId: string, yearGroupId: string | null) {
  await assertAdmin();
  const source = await prisma.project.findUniqueOrThrow({
    where: { id: projectId }, include: { categories: true, tags: true, mediaGroups: true },
  });
  if (!source.workDate) throw new Error("Completá la fecha del proyecto en Archivo antes de duplicarlo.");
  const groupDate = yearGroupId ? source.mediaGroups.find(({ id }) => id === yearGroupId)?.workDate : undefined;
  if (yearGroupId && (!groupDate || groupDate.getUTCFullYear() <= source.workDate.getUTCFullYear())) {
    throw new Error("El subálbum debe tener una fecha de un año posterior a la del proyecto.");
  }
  const draft = await prisma.project.create({
    data: {
      title: `${source.title} (${groupDate?.getUTCFullYear() ?? "copia"})`, titleEn: source.titleEn ? `${source.titleEn} (${groupDate?.getUTCFullYear() ?? "copy"})` : null,
      description: source.description, descriptionEn: source.descriptionEn,
      role: source.role, roleEn: source.roleEn,
      behindScenes: source.behindScenes, behindScenesEn: source.behindScenesEn,
      dateStart: source.dateStart, dateEnd: source.dateEnd, isOngoing: source.isOngoing, workDate: groupDate ?? source.workDate,
      collaboratorId: source.collaboratorId,
      categories: { create: source.categories.map(({ categoryId }) => ({ categoryId })) },
      tags: { create: source.tags.map(({ tagId }) => ({ tagId })) },
      mediaGroups: { create: source.mediaGroups.filter(({ id }) => !yearGroupId || id === yearGroupId).map(({ name, nameEn, order, workDate, visibility }) => ({ name, nameEn, order, workDate, visibility })) },
    },
  });
  revalidatePath("/admin");
  redirect(`/admin/proyectos/${draft.id}`);
}
