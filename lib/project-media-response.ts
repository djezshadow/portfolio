import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { unstable_cache } from "next/cache";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { applyWatermark } from "@/lib/watermark";
import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { isWatermarkPermanent } from "@/lib/watermark-source";
import { readWatermarkScale } from "@/lib/watermark-scale";
import { readWatermarkPoint, watermarkPoint } from "@/lib/watermark-point";

import { moderatablePhoto } from "@/lib/photo-moderator";
import { isManagedBlob } from "@/lib/managed-blob";

// La config del watermark casi no cambia, pero sin esto se pegaba a la
// base de datos UNA VEZ POR CADA FOTO servida (podían ser 20-30 pedidos
// en paralelo al entrar a un proyecto). La cacheamos 60s: si el admin
// cambia algo en /admin/configuracion, tarda como mucho un minuto en
// notarse en las fotos públicas — a cambio, navegar el sitio es mucho
// más rápido porque no hace esa consulta por cada imagen.
const getCachedSiteSettings = unstable_cache(
  () => prisma.siteSettings.findUnique({ where: { id: "default" }, select: {
    watermarkOpacity: true, watermarkPosition: true, watermarkScale: true, watermarkUrl: true,
  } }),
  ["media-route-watermark-settings"],
  { revalidate: 60 }
);

function previewError(error: string, status: number) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function projectMediaResponse(req: NextRequest, id: string, moderatorPreview = false) {
  const wantsOriginal = req.nextUrl.searchParams.get("original") === "1";
  const preview = req.nextUrl.searchParams.get("watermarkPreview") === "1";
  const jpeg = !preview && req.nextUrl.searchParams.get("formato") === "jpeg";
  // ?w=160 → miniatura chica y liviana (achicamos ANTES de aplicar el
  // watermark, así el procesamiento también es mucho más rápido, no solo
  // el archivo final más chico).
  const widthParam = Number(req.nextUrl.searchParams.get("w") ?? 0);
  const targetWidth = preview ? 900 : widthParam > 0 && widthParam <= 2000 ? Math.round(widthParam) : null;

  const media = await prisma.media.findUnique({
    where: { id, ...(moderatorPreview ? moderatablePhoto() : {}) },
    select: {
      type: true, url: true, bakedFullUrl: true, moderationHiddenAt: true, videoVisibility: true,
      watermarkEnabled: true, watermarkOpacityOverride: true, watermarkScaleOverride: true, watermarkPositionOverride: true,
      watermarkX: true, watermarkY: true,
      group: { select: { visibility: true } },
      project: { select: {
        publishedAt: true, isComingSoon: true,
        categories: { select: { category: { select: { isComingSoon: true } } } },
      } },
    },
  });
  if (!media || media.type !== "image" || !media.url) {
    return preview ? previewError("photo-unavailable", 404) : new Response("Not found", { status: 404 });
  }

  const { project } = media;
  const permanent = isWatermarkPermanent(media);
  if (wantsOriginal && permanent) return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const isPublic = !!project.publishedAt && project.publishedAt <= new Date()
    && !project.isComingSoon && !media.moderationHiddenAt && media.videoVisibility === "public"
    && (!media.group || media.group.visibility === "public") && project.categories.some(({ category }) => !category.isComingSoon);
  if (moderatorPreview && (!preview || wantsOriginal || permanent || !isManagedBlob(media.url))) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  }
  if (!moderatorPreview && (wantsOriginal || preview || !isPublic)) {
    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    if (!token || !(await verifySessionToken(token))) {
      return preview ? previewError("session-required", 403) : new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
    }
  }

  const sourceRes = await fetch(media.url, preview ? { cache: "no-store", ...(moderatorPreview ? { redirect: "error" } : {}) } : undefined)
    .catch((error) => { if (!preview) throw error; return null; });
  if (!sourceRes?.ok) return preview ? previewError("original-unavailable", 502) : new Response("Not found", { status: 404 });
  const bytes = await sourceRes.arrayBuffer().catch((error) => { if (!preview) throw error; return null; });
  if (!bytes) return previewError("original-unavailable", 502);
  let sourceBuffer: Buffer = Buffer.from(bytes);

  // La imagen original SIN watermark solo se sirve si sos admin logueado y
  // la pedís explícitamente (?original=1) — nunca se linkea desde el sitio
  // público. Cualquier otro pedido siempre lleva el watermark aplicado
  // (si corresponde), para que nunca se pueda "descargar la limpia" desde afuera.
  if (wantsOriginal) {
    return new Response(new Uint8Array(sourceBuffer), {
      headers: { "Content-Type": sourceRes.headers.get("Content-Type") || "application/octet-stream", "Cache-Control": "private, no-store" },
    });
  }

  // Achicamos primero (si se pidió un ancho) — mucho más rápido de procesar
  // y de aplicarle el watermark que trabajar siempre a resolución completa.
  if (targetWidth) {
    const resized = sharp(sourceBuffer).rotate().resize({
      width: targetWidth, ...(preview ? { height: targetWidth, fit: "inside" } : {}), withoutEnlargement: true,
    });
    try {
      sourceBuffer = await (preview ? resized.png() : resized).toBuffer();
    } catch (error) {
      if (!preview) throw error;
      console.error("No se pudo leer la foto original para la vista previa", id, error);
      return previewError("image-processing", 422);
    }
  }

  let outputBuffer: Buffer = sourceBuffer;

  if ((preview ? req.nextUrl.searchParams.get("enabled") !== "0" : media.watermarkEnabled) && !permanent) {
    try {
      const settings = await getCachedSiteSettings() ?? { watermarkOpacity: 40, watermarkPosition: "bottom-right", watermarkScale: 9, watermarkUrl: null };
      const params = req.nextUrl.searchParams;
      const previewOpacity = params.get("opacity");
      const opacity = previewOpacity?.trim() && Number.isFinite(Number(previewOpacity))
        ? Math.max(0, Math.min(100, Number(previewOpacity))) : settings.watermarkOpacity;
      const previewPosition = params.get("position") ?? "";
      const position = preview
        ? (["bottom-right", "bottom-left", "top-right", "top-left", "center"].includes(previewPosition) ? previewPosition : settings.watermarkPosition)
        : media.watermarkPositionOverride ?? settings.watermarkPosition;
      const options = {
        opacity: preview ? opacity : media.watermarkOpacityOverride ?? settings.watermarkOpacity,
        coordinates: preview ? readWatermarkPoint(params) : watermarkPoint(media.watermarkX, media.watermarkY),
        position: position as
          | "bottom-right"
          | "bottom-left"
          | "top-right"
          | "top-left"
          | "center",
        scale: (preview ? readWatermarkScale(params) : media.watermarkScaleOverride) ?? settings.watermarkScale,
      };
      try {
        outputBuffer = await applyWatermark(sourceBuffer, { ...options, customLogoUrl: settings.watermarkUrl });
      } catch (error) {
        if (!preview || !settings.watermarkUrl) throw error;
        console.warn("No se pudo cargar la marca personalizada para la vista previa", id, error);
        outputBuffer = await applyWatermark(sourceBuffer, options);
      }
    } catch (err) {
      if (jpeg) return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
      if (preview) {
        console.error("No se pudo renderizar la vista previa de marca de agua", id, err);
        return previewError("image-processing", 502);
      }
      console.error("No se pudo aplicar el watermark, se sirve la imagen sin marca:", err);
    }
  }

  const quality = targetWidth && targetWidth <= 200 ? 65 : 82;
  const output = sharp(outputBuffer);
  const encoded = await (jpeg ? output.flatten({ background: "#101015" }).jpeg({ quality }) : output.webp({ quality })).toBuffer();

  return new Response(new Uint8Array(encoded), {
    headers: {
      "Content-Type": jpeg ? "image/jpeg" : "image/webp",
      // Las miniaturas cachean más tiempo (cambian poco visualmente aunque
      // se ajuste el watermark); el tamaño completo sigue con cache corto.
      "Cache-Control": preview || !isPublic ? "private, no-store" : "public, no-cache",
    },
  });
}
