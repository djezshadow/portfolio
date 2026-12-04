import { Prisma } from "@prisma/client";

export const moderatorHiddenContent = {
  moderationHiddenAt: { not: null },
  moderationHiddenBy: { not: null },
};

export const pendingWatermarkReview = {
  watermarkReviewId: { not: null },
  watermarkReview: { not: Prisma.AnyNull },
};
