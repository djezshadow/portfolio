"use server";

import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPhotoModerator, moderatablePhoto, moderatorCookie, moderatorCookieOptions, moderatorDigest, moderatorSessionHash, moderatorUsername } from "@/lib/photo-moderator";
import { prisma } from "@/lib/prisma";

export async function moderatorLogin(data: FormData) {
  const username = moderatorUsername(data.get("username"));
  const password = data.get("password");
  if (!username || typeof password !== "string" || Buffer.byteLength(password) > 72) {
    redirect("/moderator?estado=credenciales");
  }

  const incoming = await headers();
  const ip = incoming.get("x-vercel-forwarded-for") || incoming.get("x-real-ip") || incoming.get("x-forwarded-for") || "unknown";
  const window = Math.floor(Date.now() / 900_000);
  const key = moderatorDigest(`${ip.split(",")[0].trim()}:${window}`);
  const attempt = await prisma.photoModeratorLoginLimit.upsert({
    where: { key }, create: { key, count: 1, window }, update: { count: { increment: 1 } },
  });
  if (attempt.count > 15) redirect("/moderator?estado=limite");

  const account = await prisma.photoModerator.findUnique({ where: { username } });
  const fallback = "$2a$12$VohSsT2NvrD6nXZQJHDLUOYLY.4IdnsI91MIAz5egTy3VcYJN7PgW";
  const valid = await bcrypt.compare(password, account?.password ?? fallback);
  if (!account || !valid) redirect("/moderator?estado=credenciales");

  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
  await prisma.$transaction([
    prisma.photoModeratorLoginLimit.deleteMany({ where: { window: { lt: window - 1 } } }),
    prisma.photoModeratorSession.deleteMany({ where: { expiresAt: { lte: new Date() }, moderatorId: account.id } }),
    prisma.photoModeratorSession.create({ data: { tokenHash: moderatorDigest(token), expiresAt, moderatorId: account.id } }),
  ]);
  (await cookies()).set(moderatorCookie, token, { ...moderatorCookieOptions, expires: expiresAt });
  redirect("/moderator");
}

export async function moderatorLogout() {
  const tokenHash = await moderatorSessionHash();
  if (tokenHash) await prisma.photoModeratorSession.deleteMany({ where: { tokenHash } });
  (await cookies()).set(moderatorCookie, "", { ...moderatorCookieOptions, maxAge: 0 });
  redirect("/moderator");
}

export async function setPhotoHidden(projectId: string, id: string, hidden: boolean, video = false) {
  const moderator = await getPhotoModerator();
  if (!moderator) redirect("/moderator");
  const updated = await prisma.media.updateMany({
    where: {
      ...moderatablePhoto(video === true ? "video" : "image"), id, projectId,
      moderationHiddenAt: hidden ? null : { not: null },
      ...(hidden ? {} : { moderationHiddenBy: moderator.username }),
    },
    data: {
      moderationHiddenAt: hidden ? new Date() : null,
      moderationHiddenBy: hidden ? moderator.username : null,
      moderationReviewedAt: null,
    },
  });
  if (updated.count) revalidatePath("/", "layout");
}
