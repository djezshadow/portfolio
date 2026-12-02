import { AdminEditLink } from "@/components/admin-edit-link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { isPublicAdmin } from "@/lib/public-admin";
import { prisma } from "@/lib/prisma";
import { AlbumAccess } from "./album-access";
import { PrivateGallery } from "@/components/private-gallery";
import { privateAlbumGallerySelect } from "@/lib/private-album-gallery";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function AlbumPage({ params }: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const en = locale === "en";
  const admin = await isPublicAdmin();
  const album = await prisma.privateAlbum.findUnique({
    where: { id }, select: { name: true, ...(admin ? privateAlbumGallerySelect : {}) },
  });
  if (!album) notFound();
  return <main className="portfolio-page mx-auto max-w-5xl space-y-6 px-6 py-12">
    <div><BackLink href={`/${locale}/privado`}>{en ? "Private albums" : "Álbumes privados"}</BackLink></div>
    {admin && <AdminEditLink href="/admin/privado" label="Editar álbum privado" inline />}
    <h1 className="text-center font-display text-4xl [overflow-wrap:anywhere] sm:text-left">{album.name}</h1>
    {admin ? <PrivateGallery key={id} photos={album.photos} groups={album.groups} en={en} /> : <AlbumAccess key={`${locale}:${id}`} id={id} en={en} />}
  </main>;
}
