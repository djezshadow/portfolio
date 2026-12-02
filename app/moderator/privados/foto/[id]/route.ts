import { getPhotoModerator, moderatorSessionHash } from "@/lib/photo-moderator";
import { moderatorAlbumPhoto } from "@/lib/album-photo-response";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await moderatorSessionHash();
  if (!session || !await getPhotoModerator()) return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  return moderatorAlbumPhoto(request, context, session);
}
