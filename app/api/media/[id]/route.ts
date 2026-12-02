import type { NextRequest } from "next/server";
import { projectMediaResponse } from "@/lib/project-media-response";

export const runtime = "nodejs";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return projectMediaResponse(req, (await params).id);
}
