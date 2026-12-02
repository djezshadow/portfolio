"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/private-albums";
import { moderatorUsername } from "@/lib/photo-moderator";
import { prisma } from "@/lib/prisma";
import { finishProjectMedia } from "@/lib/project-publication";

async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}

export async function createPhotoModerator(data: FormData) {
  await requireAdmin();
  const username = moderatorUsername(data.get("username"));
  const password = data.get("password");
  if (!username || typeof password !== "string" || password.length < 10 || Buffer.byteLength(password) > 72) {
    redirect("/admin/moderadores?estado=datos");
  }
  try {
    await prisma.photoModerator.create({ data: { username, password: await bcrypt.hash(password, 12) } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirect("/admin/moderadores?estado=duplicado");
    }
    throw error;
  }
  redirect("/admin/moderadores?estado=creado");
}

export async function revokePhotoModerator(id: string) {
  await requireAdmin();
  await prisma.photoModerator.deleteMany({ where: { id } });
  revalidatePath("/admin/moderadores");
}

export async function setAdminPhotoHidden(id: string, hidden: boolean) {
  await requireAdmin();
  await prisma.media.updateMany({
    where: { id, type: "image", moderationHiddenAt: hidden ? null : { not: null } },
    data: { moderationHiddenAt: hidden ? new Date() : null, moderationHiddenBy: null, moderationReviewedAt: null },
  });
  revalidatePath("/", "layout");
}

export async function deleteAdminProjectPhoto(id: string, reviewVersion?: string) {
  await requireAdmin();
  const where = { id, type: "image" as const, ...(reviewVersion ? {
    moderationHiddenAt: new Date(reviewVersion), moderationHiddenBy: { not: null },
  } : {}) };
  const photo = await prisma.$transaction(async (tx) => {
    const current = await tx.media.findUnique({
      where,
      select: { projectId: true, url: true, bakedThumbUrl: true, bakedFullUrl: true },
    });
    if (!current) return null;
    const deleted = await tx.media.deleteMany({ where });
    return deleted.count ? current : null;
  });
  if (!photo) return false;

  const files = [photo.url, photo.bakedThumbUrl, photo.bakedFullUrl].filter((url): url is string => Boolean(url));
  finishProjectMedia(photo.projectId, [], files);
  revalidatePath("/", "layout");
  return true;
}

export async function reviewModeratorPhoto(id: string, version: string, decision: "restore" | "keep" | "delete") {
  await requireAdmin();
  const hiddenAt = new Date(version);
  if (!Number.isFinite(hiddenAt.getTime())) return false;
  if (decision === "delete") {
    const removed = await prisma.media.deleteMany({
      where: { id, type: "video", moderationHiddenAt: hiddenAt, moderationHiddenBy: { not: null } },
    });
    if (!removed.count) return deleteAdminProjectPhoto(id, version);
    revalidatePath("/", "layout");
    return true;
  }
  if (decision !== "restore" && decision !== "keep") return false;
  const result = await prisma.media.updateMany({
    where: { id, moderationHiddenAt: hiddenAt, moderationHiddenBy: { not: null } },
    data: decision === "restore"
      ? { moderationHiddenAt: null, moderationHiddenBy: null, moderationReviewedAt: null }
      : { moderationReviewedAt: new Date() },
  });
  revalidatePath("/", "layout");
  return result.count > 0;
}
