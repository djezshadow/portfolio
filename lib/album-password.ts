import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";

export async function verifyAlbumPassword(id: string, password: string): Promise<{ accessVersion: string } | { error: "incorrect" | "limited" }> {
  const album = await prisma.privateAlbum.findUnique({ where: { id }, select: { passwordHash: true, accessVersion: true } });
  if (!album || !password || Buffer.byteLength(password) > 72) return { error: "incorrect" } as const;

  const requestHeaders = await headers();
  const ip = requestHeaders.get("x-vercel-forwarded-for") ?? "unknown";
  const visitor = createHash("sha256").update(ip).digest("hex");
  const window = Math.floor(Date.now() / 900_000);
  const [attempt] = await prisma.$transaction([
    prisma.privateAlbumAttempt.upsert({
      where: { albumId_visitor_window: { albumId: id, visitor, window } },
      create: { albumId: id, visitor, window },
      update: { count: { increment: 1 } },
    }),
    prisma.privateAlbumAttempt.deleteMany({ where: { albumId: id, window: { lt: window - 1 } } }),
  ]);
  if (attempt.count > 10) return { error: "limited" } as const;
  if (!(await bcrypt.compare(password, album.passwordHash))) return { error: "incorrect" } as const;
  await prisma.privateAlbumAttempt.deleteMany({ where: { albumId: id, visitor, window } });
  return { accessVersion: album.accessVersion } as const;
}
