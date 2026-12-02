import { Prisma } from "@prisma/client";

type WatermarkCoordinates = { watermarkX: number | null; watermarkY: number | null };
export type PrivateWatermark = WatermarkCoordinates & { watermarkOpacity: number | null; watermarkScale?: number | null };
export type ProjectWatermark = WatermarkCoordinates & {
  watermarkEnabled: boolean;
  watermarkPositionOverride: string | null;
  watermarkOpacityOverride: number | null;
  watermarkScaleOverride?: number | null;
};

export type WatermarkReview<T> = { moderator: string; date: string; previous: T };

export function newWatermarkReview<T>(photo: { watermarkReviewId: string | null; watermarkReview: Prisma.JsonValue }, moderator: string, previous: T) {
  const open = photo.watermarkReviewId ? photo.watermarkReview as WatermarkReview<T> | null : null;
  return {
    watermarkReviewId: crypto.randomUUID(),
    watermarkReview: { moderator, date: new Date().toISOString(), previous: open?.previous ?? previous },
  };
}

export const clearWatermarkReview = { watermarkReviewId: null, watermarkReview: Prisma.DbNull };
