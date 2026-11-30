import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { publicProjectPhotoWhere, publicProjectWhere } from "@/lib/public-projects";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const image = await prisma.media.findFirst({
    where: { id, ...publicProjectPhotoWhere, project: publicProjectWhere() },
    select: { url: true, bakedThumbUrl: true, bakedFullUrl: true },
  });
  if (!image?.url) return new Response(null, { status: 404 });
  try {
    const feature = new URL(request.url).searchParams.get("size") === "feature";
    const file = await fetch((feature ? image.bakedFullUrl : image.bakedThumbUrl) ?? image.url, { signal: AbortSignal.timeout(8000) });
    if (!file.ok) return new Response(null, { status: 404 });
    const size = feature ? 960 : 560;
    const output = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate().resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 76, effort: 3 }).toBuffer();
    return new Response(new Uint8Array(output), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "public, no-cache" },
    });
  } catch (error) {
    console.error("No se pudo preparar la portada", id, error);
    return new Response(null, { status: 503 });
  }
}
