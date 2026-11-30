import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { SubmitButton } from "@/components/admin/submit-button";
import { createPhotoModerator, setAdminPhotoHidden, revokePhotoModerator } from "./actions";

const messages = {
  datos: "Usá de 3 a 32 caracteres para el usuario y una contraseña de al menos 10 caracteres.",
  duplicado: "Ya existe un moderador con ese usuario.",
  creado: "Cuenta creada. Ya puede iniciar sesión en /moderator.",
} as const;

export default async function PhotoModeratorsPage({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const [accounts, photos, { estado }] = await Promise.all([
    prisma.photoModerator.findMany({ orderBy: { username: "asc" }, select: { id: true, username: true } }),
    prisma.media.findMany({
      where: { type: "image", moderationHiddenAt: { not: null } },
      orderBy: [{ moderationHiddenAt: "desc" }, { id: "asc" }],
      select: { id: true, altText: true, moderationHiddenBy: true,
        project: { select: { id: true, title: true } }, group: { select: { name: true } },
      },
    }),
    searchParams,
  ]);
  const message = estado && Object.hasOwn(messages, estado) ? messages[estado as keyof typeof messages] : null;
  return <div className="mx-auto max-w-4xl space-y-8 px-5 py-10">
    <header className="space-y-2">
      <h1 className="font-display text-4xl">Moderadores</h1>
      <p className="text-sm">En <Link href="/moderator" className="underline">/moderator</Link> pueden abrir las galerías publicadas, ocultar fotos y deshacerlo.</p>
    </header>
    <section className="glass space-y-4 rounded-2xl p-5">
      <h2 className="font-display text-2xl">Crear cuenta</h2>
      <form action={createPhotoModerator} className="grid items-end gap-3 sm:grid-cols-2">
        <label className="text-sm">Usuario
          <input name="username" required minLength={3} maxLength={32} autoComplete="off"
            className="mt-1 block w-full rounded border border-current/20 bg-transparent px-3 py-2" />
          <span className="mt-1 block text-xs">Letras sin tilde, números, punto, guion o guion bajo.</span>
        </label>
        <label className="self-start text-sm">Contraseña
          <input name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={72}
            className="mt-1 block w-full rounded border border-current/20 bg-transparent px-3 py-2" />
          <span className="mt-1 block text-xs">Mínimo 10 caracteres.</span>
        </label>
        <div><SubmitButton>Crear moderador</SubmitButton></div>
      </form>
      {message && <p role="status" className="text-sm">{message}</p>}
      {accounts.length > 0 && <ul className="divide-y divide-current/10">
        {accounts.map(({ id, username }) => <li key={id} className="flex items-center justify-between gap-3 py-2">
          <span className="break-all">{username}</span>
          <form action={revokePhotoModerator.bind(null, id)}><button className="min-h-10 text-sm underline">Revocar acceso</button></form>
        </li>)}
      </ul>}
    </section>
    <section className="space-y-4">
      <h2 className="font-display text-2xl">Fotos ocultas</h2>
      <Link href="/admin/notificaciones" className="inline-block text-sm underline">Ir a Notificaciones</Link>
      {photos.length ? <ul className="grid gap-3 sm:grid-cols-2">
        {photos.map((photo) => <li key={photo.id} className="glass flex gap-3 rounded-xl p-3">
          <img src={`/api/media/${photo.id}?w=160`} alt={photo.altText || "Foto oculta"} loading="lazy" className="h-24 w-24 shrink-0 rounded object-contain" />
          <div className="min-w-0 space-y-1 text-sm">
            <p className="break-words font-medium">{photo.project.title}{photo.group ? ` · ${photo.group.name}` : ""}</p>
            <p>Ocultó {photo.moderationHiddenBy ?? "Admin"}</p>
            <Link className="inline-block underline" href={`/admin/proyectos/${photo.project.id}#foto-${photo.id}`}>Revisar o borrar en el proyecto</Link>
            <form action={setAdminPhotoHidden.bind(null, photo.id, false)}><button className="min-h-9 underline">Restaurar</button></form>
          </div>
        </li>)}
      </ul> : <p className="text-sm">No hay fotos ocultas.</p>}
    </section>
  </div>;
}
