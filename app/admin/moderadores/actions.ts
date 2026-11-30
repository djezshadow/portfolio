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
    data: { moderationHiddenAt: hidden ? new Date() : null, moderationHiddenBy: null },
  });
  revalidatePath("/", "layout");
}

export async function deleteAdminProjectPhoto(id: string) {
  await requireAdmin();
  const photo = await prisma.$transaction(async (tx) => {
    const current = await tx.media.findUnique({
      where: { id, type: "image" },
      select: { projectId: true, url: true, bakedThumbUrl: true, bakedFullUrl: true },
    });
    if (!current) return null;
    const deleted = await tx.media.deleteMany({ where: { id, type: "image" } });
    return deleted.count ? current : null;
  });
  if (!photo) return;

  const files = [photo.url, photo.bakedThumbUrl, photo.bakedFullUrl].filter((url): url is string => Boolean(url));
  finishProjectMedia(photo.projectId, [], files);
  revalidatePath("/", "layout");
}
