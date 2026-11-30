import sharp from "sharp";
import { getPhotoModerator, moderatablePhoto } from "@/lib/photo-moderator";
import { prisma } from "@/lib/prisma";
import { isManagedBlob } from "@/lib/managed-blob";

const cacheHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getPhotoModerator())) return new Response(null, { status: 404, headers: cacheHeaders });
  const { id } = await params;
  const large = new URL(request.url).searchParams.get("size") === "large";
  const photo = await prisma.media.findFirst({
    where: { ...moderatablePhoto(), id }, select: { bakedFullUrl: true, bakedThumbUrl: true, url: true },
  });
  const prepared = large && isManagedBlob(photo?.bakedFullUrl ?? "") ? photo?.bakedFullUrl : photo?.bakedThumbUrl;
  const source = prepared || photo?.url;
  if (!source || !isManagedBlob(source)) return new Response(null, { status: 404, headers: cacheHeaders });
  try {
    const response = await fetch(source, { redirect: "error", signal: AbortSignal.timeout(8000) });
    if (!response.ok) return new Response(null, { status: 404, headers: cacheHeaders });
    const size = large && prepared ? 1600 : 560;
    const image = await sharp(Buffer.from(await response.arrayBuffer())).rotate()
      .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
      .webp({ quality: size > 560 ? 82 : 74 }).toBuffer();
    return new Response(new Uint8Array(image), { headers: { ...cacheHeaders, "Content-Type": "image/webp" } });
  } catch {
    return new Response(null, { status: 502, headers: cacheHeaders });
  }
}
