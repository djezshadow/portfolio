"use server";

import { verifyAlbumPassword } from "@/lib/album-password";
import { grantAlbum } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { privateAlbumGallerySelect, type PrivateAlbumGallery } from "@/lib/private-album-gallery";

export async function unlockAlbum(id: string, data: FormData): Promise<(PrivateAlbumGallery & { token: string }) | { error: "incorrect" | "limited" }> {
  const album = await verifyAlbumPassword(id, String(data.get("password") ?? ""));
  if ("error" in album) return album;
  const gallery = await prisma.privateAlbum.findUnique({
    where: { id, accessVersion: album.accessVersion },
    select: privateAlbumGallerySelect,
  });
  if (!gallery) return { error: "incorrect" } as const;
  const token = await grantAlbum(id, album.accessVersion);
  return { ...gallery, token } as const;
}
