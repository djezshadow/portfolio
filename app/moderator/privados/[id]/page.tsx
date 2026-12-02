import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { SubmitButton } from "@/components/admin/submit-button";
import { AlbumWatermarkEditor } from "@/app/admin/privado/watermark-editor";
import { getPhotoModerator, moderatorSessionHash } from "@/lib/photo-moderator";
import { hasAlbumGrant } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/site-settings";
import { watermarkPresetPoint } from "@/lib/watermark-point";
import { saveModeratorAlbumWatermark, unlockModeratorAlbum } from "../actions";

export default async function ModeratorPrivateAlbum({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ estado?: string }>;
}) {
  const session = await moderatorSessionHash();
  if (!session || !await getPhotoModerator()) redirect("/moderator");
  const [{ id }, { estado }] = await Promise.all([params, searchParams]);
  const album = await prisma.privateAlbum.findUnique({ where: { id }, select: { name: true, accessVersion: true } });
  if (!album) notFound();

  const unlocked = await hasAlbumGrant(id, album.accessVersion, undefined, session);
  const [photos, settings] = unlocked ? await Promise.all([
    prisma.privatePhoto.findMany({
      where: { albumId: id, album: { accessVersion: album.accessVersion } },
      select: { id: true, alt: true, watermarkX: true, watermarkY: true, watermarkPermanent: true, watermarkOpacity: true, watermarkScale: true },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
    getSiteSettings(),
  ]) : [[], null];

  return <>
    <BackLink href="/moderator/privados">Álbumes privados</BackLink>
    <h1 className="font-display text-3xl">{album.name}</h1>
    {!unlocked ? <form action={unlockModeratorAlbum.bind(null, id)} className="glass max-w-sm space-y-4 rounded-xl p-4">
      <label className="block">Contraseña del álbum
        <input name="password" type="password" autoComplete="current-password" required maxLength={72}
          className="mt-1 block w-full rounded border border-current/20 bg-transparent px-3 py-2" />
      </label>
      {estado && <p role="alert" className="text-sm">{estado === "limited"
        ? "Demasiados intentos. Probá de nuevo en unos minutos." : "Contraseña incorrecta."}</p>}
      <SubmitButton>Desbloquear álbum</SubmitButton>
    </form> : photos.length && settings ? <div className="space-y-3">
      <p>{photos.length} fotos</p>
      <AlbumWatermarkEditor photos={photos.filter((photo) => !photo.watermarkPermanent)} defaultPoint={watermarkPresetPoint(settings.watermarkPosition)}
        defaultOpacity={Math.max(25, settings.watermarkOpacity)} defaultScale={Math.max(6, settings.watermarkScale)} moderator saveAction={saveModeratorAlbumWatermark} />
    </div> : <p>Este álbum está vacío.</p>}
  </>;
}
