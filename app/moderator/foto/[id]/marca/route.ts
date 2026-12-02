import type { NextRequest } from "next/server";
import { getPhotoModerator } from "@/lib/photo-moderator";
import { projectMediaResponse } from "@/lib/project-media-response";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getPhotoModerator()) return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  return projectMediaResponse(request, (await params).id, true);
}
