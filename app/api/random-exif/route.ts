import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/site-settings";
import { publicProjectPhotoWhere, publicProjectWhere } from "@/lib/public-projects";

export const dynamic = "force-dynamic";

/**
 * Pedido: "cápsula flotante aleatoria" con datos de cámara, alimentada
 * por el EXIF que se carga a mano por foto (item #1). Solo cuenta fotos
 * de proyectos PUBLICADOS y con al menos un campo EXIF cargado —
 * devuelve una al azar. Si no hay ninguna, 204 (la cápsula simplemente
 * no aparece, no rompe nada).
 */
export async function GET(request: Request) {
  const settings = await getSiteSettings();
  if (!settings.randomCapsuleEnabled) {
    return new NextResponse(null, { status: 204 });
  }
  const en = new URL(request.url).searchParams.get("locale") === "en";
  const text = (en ? settings.randomCapsuleTextEn || settings.randomCapsuleText
    : settings.randomCapsuleText || settings.randomCapsuleTextEn)?.trim();
  if (text) return NextResponse.json({ text }, { headers: { "Cache-Control": "no-store" } });

  const candidates = await prisma.media.findMany({
    where: {
      ...publicProjectPhotoWhere,
      AND: [{
      OR: [
        { exifCamera: { not: null } },
        { exifAperture: { not: null } },
        { exifShutterSpeed: { not: null } },
        { exifIso: { not: null } },
        { exifFps: { not: null } },
      ],
      }],
      project: publicProjectWhere(),
    },
    select: {
      exifCamera: true,
      exifAperture: true,
      exifShutterSpeed: true,
      exifIso: true,
      exifFps: true,
    },
  });

  if (candidates.length === 0) {
    return new NextResponse(null, { status: 204 });
  }

  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  return NextResponse.json(pick, { headers: { "Cache-Control": "no-store" } });
}
