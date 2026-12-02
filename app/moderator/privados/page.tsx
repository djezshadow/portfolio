import Link from "next/link";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { getPhotoModerator } from "@/lib/photo-moderator";
import { prisma } from "@/lib/prisma";

export default async function ModeratorPrivateAlbums() {
  if (!await getPhotoModerator()) redirect("/moderator");
  const albums = await prisma.privateAlbum.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } });
  return <>
    <BackLink href="/moderator">Galerías</BackLink>
    <h1 className="font-display text-3xl">Álbumes privados</h1>
    {albums.length ? <ul className="grid gap-3 sm:grid-cols-2">
      {albums.map((album) => <li key={album.id}>
        <Link href={`/moderator/privados/${album.id}`} className="glass block rounded-xl p-4 hover:underline">{album.name}</Link>
      </li>)}
    </ul> : <p>Todavía no hay álbumes privados.</p>}
  </>;
}
