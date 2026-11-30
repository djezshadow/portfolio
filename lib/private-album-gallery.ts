import type { Prisma } from "@prisma/client";

export const privateAlbumGallerySelect = {
  photos: {
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, alt: true, groupId: true },
  },
  groups: {
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, name: true },
  },
} satisfies Prisma.PrivateAlbumSelect;

export type PrivateAlbumGallery = {
  photos: { id: string; alt: string; groupId: string | null }[];
  groups: { id: string; name: string }[];
};

