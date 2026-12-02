import { CurrentAlbumsPanel } from "@/components/admin/current-albums-panel";
import { EntranceCoverInput } from "@/components/admin/entrance-cover-input";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { trackCategoryId } from "@/lib/portfolio-categories";
import { categoryProjectOrder } from "@/lib/public-projects";
import { portfolioTrack } from "@/lib/portfolio-track";
import { SubmitButton } from "@/components/admin/submit-button";
import { assignTrack, saveCatalogProjects, saveCurrentAlbums, saveEntrance } from "./actions";

const field = "rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-3 py-2";

export default async function TracksPage({ searchParams }: { searchParams: Promise<{ recorrido?: string }> }) {
  const track = portfolioTrack((await searchParams).recorrido) ?? "fotos";
  const categoryId = await trackCategoryId(track);
  const [settings, categories, projectRows, instagram, updates] = await Promise.all([
    prisma.siteSettings.findUnique({ where: { id: "default" } }),
    prisma.category.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true } }),
    prisma.projectCategory.findMany({ where: { categoryId },
      orderBy: categoryProjectOrder, select: { project: { select: { id: true, title: true, mediaGroups: {
        where: { visibility: "public", media: { some: { type: "image", videoVisibility: "public", moderationHiddenAt: null } } },
        select: { id: true, name: true }, orderBy: [{ order: "asc" }, { id: "asc" }],
      } } } } }),
    prisma.instagramPost.findMany({ orderBy: { order: "asc" }, select: { id: true, title: true, url: true, portfolioTrack: true } }),
    prisma.updateLogEntry.findMany({ orderBy: { date: "desc" }, select: { id: true, title: true, portfolioTrack: true } }),
  ]);
  const projects = projectRows.map(({ project }) => project);
  const saved = settings?.portfolioEntranceDesign;
  const design = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  const catalogProjects = design[track === "fotos" ? "photoCatalogProjects" : "videoCatalogProjects"];
  const catalogGroups = Array.isArray(design.photoCarouselGroups) ? design.photoCarouselGroups : [];
  const limit = design[track === "fotos" ? "photoCarouselLimit" : "videoCarouselLimit"] ?? 5;
  const savedCurrent = settings?.photoCurrentAlbums;
  const currentAlbums = Array.isArray(savedCurrent)
    ? savedCurrent.filter((id): id is string => typeof id === "string" && projects.some((project) => project.id === id))
    : [];
  return <section className="mx-auto max-w-5xl space-y-8 px-5 py-10">
    <h1 className="font-display text-4xl">Fotos y Videos</h1>
    <form key={JSON.stringify([settings?.splitPortfolioEnabled, settings?.photoEntranceCategory, settings?.videoEntranceCategory,
      design.photoCover, design.videoCover, design.layout, design.size, design.style, design.privatePosition,
      design.showPrivate, design.showPhotoCatalog, design.showVideoCatalog, design.photoCategoryPageEnabled, design.videoCategoryPageEnabled])}
      action={saveEntrance} className="glass space-y-4 rounded-2xl p-5">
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
      <div className="grid gap-3 sm:grid-cols-2">
        {([["photoCover", "Portada de Fotos"], ["videoCover", "Portada de Videos"]] as const).map(([key, label]) =>
          <EntranceCoverInput key={key} name={key} label={label} saved={typeof design[key] === "string" ? design[key] : undefined} />)}
        {([
          ["layout", "Distribución", [["columns", "Lado a lado"], ["stack", "Una debajo de otra"]]],
          ["size", "Tamaño", [["medium", "Mediano"], ["small", "Chico"], ["large", "Grande"]]],
          ["style", "Diseño", [["glass", "Liquid glass"], ["cinema", "Cinematográfico"], ["minimal", "Minimalista"]]],
          ["privatePosition", "Posición de Privado", [["bottom", "Abajo"], ["top", "Arriba"], ["left", "Izquierda"], ["right", "Derecha"]]],
        ] as const).map(([key, label, options]) => <label key={key} className="grid gap-1">{label}
          <select className={field} name={key} defaultValue={String(design[key] ?? options[0][0])}>
            {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
          </select>
        </label>)}
      </div>
      <label className="flex gap-2"><input type="checkbox" name="showPrivate" defaultChecked={design.showPrivate === true} /> Mostrar acceso a Privado en el selector</label>
      <label className="flex gap-2"><input type="checkbox" name="showPhotoCatalog" defaultChecked={design.showPhotoCatalog !== false} /> Mostrar Álbumes en el menú de Fotos</label>
      <label className="flex gap-2"><input type="checkbox" name="showVideoCatalog" defaultChecked={design.showVideoCatalog !== false} /> Mostrar Trabajos realizados en el menú de Videos</label>
      <fieldset className="space-y-2">
        <legend className="font-medium">Páginas de categoría</legend>
        <label className="flex gap-2"><input type="checkbox" name="photoCategoryPageEnabled" defaultChecked={design.photoCategoryPageEnabled !== false} /> Habilitar página de categoría Fotos</label>
        <label className="flex gap-2"><input type="checkbox" name="videoCategoryPageEnabled" defaultChecked={design.videoCategoryPageEnabled !== false} /> Habilitar página de categoría Videos</label>
        <p className="text-sm text-[var(--ink-muted)]">Si desactivás una, los enlaces y el botón Volver llevan al catálogo del recorrido o a su Inicio.</p>
      </fieldset>
      <SubmitButton>Guardar entrada</SubmitButton>
    </form>
    <section id="carrusel" className="scroll-mt-28 space-y-3">
      <h2 className="font-display text-2xl">Carrusel de Inicio</h2>
      <nav className="flex flex-wrap gap-4 text-sm underline">
        <Link href="?recorrido=fotos" aria-current={track === "fotos" ? "page" : undefined}>Fotos</Link>
        <Link href="?recorrido=videos" aria-current={track === "videos" ? "page" : undefined}>Videos</Link>
        <Link href={`/es?recorrido=${track}`}>Ver recorrido</Link>
        <Link href={`/admin/configuracion?recorrido=${track}#trabajos-seleccionados`}>Editar destacados</Link>
      </nav>
      <p className="text-sm">Se listan los proyectos de la categoría elegida. Si un proyecto pertenece a ambas categorías, cada recorrido muestra su tipo de contenido.</p>
      <form key={JSON.stringify([track, limit, catalogProjects, catalogGroups])}
        action={saveCatalogProjects.bind(null, track)} className="glass space-y-3 rounded-xl p-4">
        <label className="flex items-center gap-3">Cantidad máxima de tarjetas
          <select name="limit" className={field} defaultValue={String(limit)}>
            {[1, 2, 3, 4, 5].map((count) => <option key={count} value={count}>{count}</option>)}
          </select>
        </label>
        <label className="flex gap-2"><input type="checkbox" name="customize" defaultChecked={Array.isArray(catalogProjects)} /> Elegir las tarjetas manualmente</label>
        <p className="text-sm text-[var(--ink-muted)]">Se respeta el orden de los proyectos y sus subálbumes. Si marcás más tarjetas que el máximo, se muestran las primeras.</p>
        {projects.map(({ id, title, mediaGroups }) => <fieldset key={id} className="space-y-2 rounded-lg border border-[var(--glass-border)] p-3">
          <div className="flex flex-wrap gap-3">
            <label className="flex gap-2"><input type="checkbox" name="projects" value={id} defaultChecked={!Array.isArray(catalogProjects) || catalogProjects.includes(id)} />{title}</label>
            <Link className="text-sm underline" href={`/admin/proyectos/${id}?recorrido=${track}`}>Editar proyecto</Link>
          </div>
          {track === "fotos" && mediaGroups.map(({ id: groupId, name }) => <label key={groupId} className="ml-5 flex gap-2 text-sm">
            <input type="checkbox" name="groups" value={groupId} defaultChecked={catalogGroups.includes(groupId)} />{name}
          </label>)}
        </fieldset>)}
        <SubmitButton>Guardar carrusel</SubmitButton>
      </form>
    </section>
    {track === "fotos" && <section id="actualidad" className="scroll-mt-28 space-y-3">
      <h2 className="font-display text-2xl">Actualidad · Álbumes maestros</h2>
      <p className="text-sm text-[var(--ink-muted)]">Elegí las colaboraciones que siguen en curso. Van al principio del catálogo, en el orden que armes acá.</p>
      <CurrentAlbumsPanel key={JSON.stringify(currentAlbums)} albums={projects.map(({ id, title }) => ({ id, title }))}
        initial={currentAlbums} saveAction={saveCurrentAlbums} />
    </section>}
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
