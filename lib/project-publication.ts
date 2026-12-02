import type { Prisma } from "@prisma/client";
import { after } from "next/server";
import { projectWebp } from "@/lib/managed-blob";
import { cleanOriginal } from "@/lib/photo-storage";
import { parseVideoUrl } from "@/lib/video-url";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/site-settings";
import { bakeMediaWatermark } from "@/lib/watermark-bake";
import { projectVideoVisibility } from "@/lib/project-video-visibility";
import { readWorkDate } from "@/lib/work-date";

export function projectEditorialFields(form: FormData) {
  const rankValue = String(form.get("featuredRank") ?? "").trim();
  const rank = rankValue ? Number(rankValue) : NaN;
  return {
    featuredRank: Number.isSafeInteger(rank) && rank >= 1 && rank <= 999 ? rank : null,
    behindScenes: String(form.get("behindScenes") ?? "").trim().slice(0, 6000) || null,
    behindScenesEn: String(form.get("behindScenesEn") ?? "").trim().slice(0, 6000) || null,
  };
}

export function readProjectMedia(form: FormData, allowAlbum = false): Prisma.MediaUncheckedCreateWithoutProjectInput[] {
  const photos = [...new Set(form.getAll("uploadedImageUrls").map(String).filter(Boolean))];
  const watermarkEnabled = form.get("watermarkEnabled") === "on";
  const media: Prisma.MediaUncheckedCreateWithoutProjectInput[] = photos.map((url) => ({
    type: "image", url: projectWebp(url), watermarkEnabled,
    ...(allowAlbum ? { groupId: String(form.get(`uploadedImageGroup:${url}`) ?? "") || null } : {}),
  }));
  const visibilities = form.getAll("newVideoVisibility");
  const dates = form.getAll("newVideoWorkDate");
  for (const [index, value] of form.getAll("videoUrls").entries()) {
    const url = String(value).trim();
    if (!url) continue;
    const video = parseVideoUrl(url);
    if (!video) throw new Error("Revisá los enlaces de video. Usá una URL válida de YouTube o Vimeo.");
    media.push({ type: "video", url: "", videoProvider: video.provider, videoId: video.videoId,
      videoVertical: video.vertical ?? null, videoVisibility: projectVideoVisibility(visibilities[index]),
      workDate: readWorkDate(dates[index] ?? null) });
  }
  return media;
}

export function finishProjectMedia(projectId: string, imageUrls: string[], remove: string[] = [], discardOriginals: string[] = []) {
  if (!imageUrls.length && !remove.length) return;
  after(async () => {
    try {
      for (const url of new Set(remove)) {
        await cleanOriginal(url, { deleted: 0, errors: [] });
      }
      if (!imageUrls.length) return;
      const [images, settings] = await Promise.all([
        prisma.media.findMany({ where: { projectId, type: "image", url: { in: imageUrls } } }),
        getSiteSettings(),
      ]);
      const discard = new Set(discardOriginals);
      for (let i = 0; i < images.length; i += 2) {
        await Promise.allSettled(images.slice(i, i + 2).map(async (image) => {
          if (discard.has(image.url) && image.watermarkEnabled && settings.watermarkOpacity > 0) {
            await bakeMediaWatermark(image, settings, { position: null, opacity: null, scale: null, discardOriginal: true });
          } else {
            await bakeMediaWatermark(image, settings);
          }
        }));
      }
    } catch (error) {
      console.error("No se pudieron terminar de preparar las fotos del proyecto", projectId, error);
    }
  });
}
