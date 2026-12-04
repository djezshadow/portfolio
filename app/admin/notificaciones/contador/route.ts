import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { moderatorHiddenContent, pendingWatermarkReview } from "@/lib/admin-notification-filters";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdmin())) return new Response(null, { status: 401 });

  const [hidden, projectMarks, privateMarks] = await Promise.all([
    prisma.media.count({ where: { ...moderatorHiddenContent, moderationReviewedAt: null } }),
    prisma.media.count({ where: pendingWatermarkReview }),
    prisma.privatePhoto.count({ where: pendingWatermarkReview }),
  ]);

  return Response.json({ count: hidden + projectMarks + privateMarks }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
