import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { trackCategoryId } from "@/lib/portfolio-categories";
import { portfolioTrack } from "@/lib/portfolio-track";
import { SubmitButton } from "@/components/admin/submit-button";
import { assignTrack, saveEntrance } from "./actions";

const field = "rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-3 py-2";

export default async function TracksPage({ searchParams }: { searchParams: Promise<{ recorrido?: string }> }) {
  const track = portfolioTrack((await searchParams).recorrido) ?? "fotos";
  const categoryId = await trackCategoryId(track);
  const [settings, categories, projects, instagram, updates] = await Promise.all([
    prisma.siteSettings.findUnique({ where: { id: "default" } }),
    prisma.category.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true } }),
    prisma.project.findMany({ where: { categories: { some: { categoryId } } },
      orderBy: { title: "asc" }, select: { id: true, title: true } }),
    prisma.instagramPost.findMany({ orderBy: { order: "asc" }, select: { id: true, title: true, url: true, portfolioTrack: true } }),
    prisma.updateLogEntry.findMany({ orderBy: { date: "desc" }, select: { id: true, title: true, portfolioTrack: true } }),
  ]);
  return <section className="mx-auto max-w-5xl space-y-8 px-5 py-10">
    <h1 className="font-display text-4xl">Fotos y Videos</h1>
    <form action={saveEntrance} className="glass space-y-4 rounded-2xl p-5">
      <label className="flex items-center gap-2">
        <input type="checkbox" name="enabled" defaultChecked={settings?.splitPortfolioEnabled} /> Activar selector en Inicio
      </label>
      {[["photoCategory", "Categoría de Fotos", settings?.photoEntranceCategory], ["videoCategory", "Categoría de Videos", settings?.videoEntranceCategory]].map(([name, label, value]) =>
        <label key={name} className="flex flex-wrap items-center gap-2">{label}
          <select name={name!} defaultValue={value ?? ""} className={field}>
            <option value="">Detectar categoría por nombre</option>
            {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>)}
      <SubmitButton>Guardar entrada</SubmitButton>
    </form>
    <section className="space-y-3">
      <h2 className="font-display text-2xl">Contenido del recorrido</h2>
      <nav className="flex flex-wrap gap-4 text-sm underline">
        <Link href="?recorrido=fotos" aria-current={track === "fotos" ? "page" : undefined}>Fotos</Link>
        <Link href="?recorrido=videos" aria-current={track === "videos" ? "page" : undefined}>Videos</Link>
        <Link href={`/es?recorrido=${track}`}>Ver recorrido</Link>
        <Link href={`/admin/configuracion?recorrido=${track}#trabajos-seleccionados`}>Editar destacados</Link>
      </nav>
      <p className="text-sm">Se listan los proyectos de la categoría elegida. Si un proyecto pertenece a ambas categorías, cada recorrido muestra su tipo de contenido.</p>
      <ul className="grid gap-2 sm:grid-cols-2">{projects.map(({ id, title }) =>
        <li key={id}><Link className="glass block rounded-xl p-3 underline" href={`/admin/proyectos/${id}?recorrido=${track}`}>{title}</Link></li>)}</ul>
    </section>
    {([{ title: "Instagram", kind: "instagram", items: instagram }, { title: "Novedades manuales", kind: "update", items: updates }] as const).map(({ title, kind, items }) =>
      <section className="space-y-3" key={kind}><h2 className="font-display text-2xl">{title}</h2>
        {items.map((item) => <form key={item.id} action={assignTrack.bind(null, kind, item.id)} className="glass grid gap-2 rounded-xl p-3 sm:grid-cols-[1fr_auto_auto] sm:items-center">
          <span className="break-all">{item.title || ("url" in item ? item.url : "Sin título")}</span>
          <select name="recorrido" aria-label="Recorrido" defaultValue={item.portfolioTrack ?? ""} className={field}>
            <option value="">{kind === "instagram" ? "Automático" : "Solo inicio general"}</option>
            <option value="fotos">Fotos</option><option value="videos">Videos</option>
            <option value="ambos">Fotos y Videos</option>
          </select>
          <SubmitButton className="px-4">Guardar</SubmitButton>
        </form>)}
      </section>)}
  </section>;
}
