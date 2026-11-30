import Link from "next/link";
import { getPhotoModerator, moderatablePhoto } from "@/lib/photo-moderator";
import { prisma } from "@/lib/prisma";
import { publicProjectWhere } from "@/lib/public-projects";
import { SubmitButton } from "@/components/admin/submit-button";
import { moderatorLogin, moderatorLogout } from "./actions";

export default async function ModeratorPage({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const moderator = await getPhotoModerator();
  if (!moderator) {
    const { estado } = await searchParams;
    return <div className="glass mx-auto max-w-sm space-y-4 rounded-2xl p-6">
      <h1 className="font-display text-3xl">Moderación de fotos</h1>
      <form action={moderatorLogin} className="grid gap-3">
        <label>Usuario<input name="username" autoComplete="username" required maxLength={32} className="mt-1 block w-full rounded border border-current/20 bg-transparent px-3 py-2" /></label>
        <label>Contraseña<input name="password" type="password" autoComplete="current-password" required maxLength={72} className="mt-1 block w-full rounded border border-current/20 bg-transparent px-3 py-2" /></label>
        {estado && <p role="alert" className="text-sm">{estado === "limite" ? "Demasiados intentos. Probá de nuevo en unos minutos." : "Usuario o contraseña incorrectos."}</p>}
        <SubmitButton pendingText="Ingresando…">Ingresar</SubmitButton>
      </form>
    </div>;
  }

  const galleries = await prisma.project.findMany({
    where: { ...publicProjectWhere(), media: { some: moderatablePhoto() } },
    orderBy: [{ title: "asc" }, { id: "asc" }],
    select: { id: true, title: true, _count: { select: { media: { where: moderatablePhoto() } } } },
  });
  return <>
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-4xl">Galerías</h1>
      <form action={moderatorLogout}><button className="min-h-11 text-sm underline">Cerrar sesión</button></form>
    </header>
    {galleries.length ? <ul className="grid gap-3 sm:grid-cols-2">
      {galleries.map((gallery) => <li key={gallery.id}>
        <Link href={`/moderator/${gallery.id}`} className="glass flex items-center justify-between gap-3 rounded-xl p-4 hover:underline">
          <span>{gallery.title}</span><span className="shrink-0 text-sm">{gallery._count.media} fotos</span>
        </Link>
      </li>)}
    </ul> : <p>Todavía no hay galerías publicadas.</p>}
  </>;
}
