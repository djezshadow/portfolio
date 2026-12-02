import { trackCategoryId } from "@/lib/portfolio-categories";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/site-settings";
import { publicProjectPhotoWhere, publicProjectWhere } from "@/lib/public-projects";

export const dynamic = "force-dynamic";

/**
 * Data para el modal secreto (item: "modal manteniendo el logo... una
 * ficha estilo specs de cámara"). Junta las cámaras únicas que aparecen
 * en los EXIF cargados a mano en fotos de proyectos publicados, más el
 * mensaje manual opcional que se configura en Configuración.
 */
export async function GET(request: Request) {
  const photo = new URL(request.url).searchParams.get("recorrido") === "fotos";
  const categoryId = photo ? await trackCategoryId("fotos") : undefined;
  const [cameraRows, settings] = await Promise.all([
    prisma.media.findMany({
      where: { ...publicProjectPhotoWhere, exifCamera: { not: null }, project: { ...publicProjectWhere(), ...(photo ? { categories: { some: { categoryId, category: { isComingSoon: false } } } } : {}) } },
      select: { exifCamera: true },
      distinct: ["exifCamera"],
    }),
    getSiteSettings(),
  ]);

  const cameras = cameraRows
    .map((r: { exifCamera: string | null }) => r.exifCamera)
    .filter((c: string | null): c is string => Boolean(c));

  return NextResponse.json(
    {
      cameras: cameras as string[],
      message: photo ? settings.photoSecretSpecsMessage : settings.secretSpecsMessage,
      messageEn: photo ? settings.photoSecretSpecsMessageEn : settings.secretSpecsMessageEn,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
