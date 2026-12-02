import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { publicProjectWhere } from "@/lib/public-projects";

export const moderatorCookie = "djz_moderator_session";
export const moderatorCookieOptions = {
  path: "/moderator",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
} as const;

export function moderatorDigest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function moderatorUsername(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return "";
  const name = value.trim().toLowerCase();
  return /^[a-z0-9._-]{3,32}$/.test(name) ? name : "";
}

export async function moderatorSessionHash() {
  const token = (await cookies()).get(moderatorCookie)?.value;
  return token && /^[a-f0-9]{64}$/.test(token) ? moderatorDigest(token) : null;
}

export async function getPhotoModerator() {
  const tokenHash = await moderatorSessionHash();
  if (!tokenHash) return null;
  const session = await prisma.photoModeratorSession.findUnique({
    where: { tokenHash, expiresAt: { gt: new Date() } },
    select: { moderator: { select: { username: true } } },
  });
  return session?.moderator ?? null;
}

export function moderatablePhoto(type: "image" | "video" = "image") {
  return { type, videoVisibility: "public", project: publicProjectWhere(),
    OR: [{ groupId: null }, { group: { visibility: "public" } }] };
}
