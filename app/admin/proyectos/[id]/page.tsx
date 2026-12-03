import { portfolioTrack } from "@/lib/portfolio-track";
import Link from "next/link";
import { ProjectEditorialFields } from "@/components/admin/project-editorial-fields";
import { CopyProjectLink } from "@/components/admin/copy-project-link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { duplicateProject, updateProject, deleteProject, createMediaGroup, renameMediaGroup, deleteMediaGroup, updateMediaGroupCover, moveMediaGroupToProject, moveMediaGroupOrder, updateMediaWatermarkOverride, updateMediaExif, updateMediaAlt, reorderMedia, moveMediaOrder } from "./actions";
import { MediaDropzone } from "@/components/admin/media-dropzone";
import { AlbumWebpReducer } from "@/components/admin/album-webp-reducer";
import { applyProjectVideo } from "./actions";
import { PublishControls } from "@/components/admin/publish-controls";
import { DeleteButton } from "@/components/admin/delete-button";
import { MediaGroupsPanel } from "@/components/admin/media-groups-panel";
import { CoverVariantsEditor } from "@/components/admin/cover-variants-editor";
import { SubmitButton } from "@/components/admin/submit-button";
import { MediaGrid } from "@/components/admin/media-grid";
import { toMonthInputValue } from "@/lib/date-range";
import { getSiteSettings } from "@/lib/site-settings";
import { RelatedWorkForm } from "@/components/admin/related-work-form";
import { readRelatedWorks, relatedDateLabel, relatedDestinations } from "@/lib/related-work";
import { saveRelatedWork } from "./actions";

function toDatetimeLocal(date: Date) {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const dynamic = "force-dynamic";

export default async function EditProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ recorrido?: string }> }) {
  const { id } = await params;
  const track = portfolioTrack((await searchParams).recorrido);

  const [settings, project, categories, collaborators, otherProjectsRaw] = await Promise.all([
    getSiteSettings(),
    prisma.project.findUnique({
      where: { id },
      include: {
        media: { orderBy: { order: "asc" } },
        mediaGroups: { orderBy: { order: "asc" } },
        categories: true,
      },
    }),
    prisma.category.findMany({ orderBy: { order: "asc" } }),
    prisma.collaborator.findMany({ orderBy: { name: "asc" }, include: { typeOption: true } }),
    prisma.project.findMany({ where: { id: { not: id } }, select: { id: true, title: true }, orderBy: { title: "asc" } }),
  ]);

  if (!project) notFound();
  const [photoDestinations, videoDestinations] = await Promise.all([relatedDestinations("fotos"), relatedDestinations("videos")]);
  const related = readRelatedWorks(project.relatedWorks);
  const photoGroups = project.mediaGroups.filter((group) => project.media.some((item) => item.type === "image" && item.groupId === group.id));
  const videos = project.media.filter((item) => item.type === "video");
  const photos = project.media.filter((item) => item.type === "image");
  const groupDates = new Map(photoGroups.map((group) => [group.id, group.workDate]));
  const datesByTrack = {
    fotos: photos.map((item) => groupDates.get(item.groupId ?? "") ?? item.workDate ?? project.workDate),
    videos: videos.map((item) => item.workDate ?? project.workDate),
  };
  const sources = {
    fotos: [{ key: "fotos", label: relatedDateLabel("Álbum principal", project.workDate) }, ...photoGroups
      .map((group) => ({ key: `fotos:${group.id}`, label: relatedDateLabel(group.name, group.workDate) }))],
    videos: [{ key: "videos", label: relatedDateLabel("Trabajo completo", project.workDate) }, ...videos
      .map((item, index) => ({ key: `videos:${item.id}`, label: relatedDateLabel(item.videoTitle || `Video ${index + 1}`, item.workDate ?? project.workDate) }))],
  };
  for (const direction of ["fotos", "videos"] as const) {
    const prefix = `${direction}:fecha:`;
    const dates = new Set(datesByTrack[direction].flatMap((date) => date ? [date.toISOString().slice(0, 10)] : []));
    for (const key of Object.keys(related)) if (key.startsWith(prefix)) dates.add(key.slice(prefix.length));
    sources[direction].splice(1, 0, ...[...dates].sort().reverse().map((date) => ({
      key: prefix + date, label: relatedDateLabel("Todos los trabajos de la fecha", new Date(`${date}T00:00:00Z`)),
    })));
  }

  const currentCategoryId = project.categories[0]?.categoryId ?? "";
  const publishState = !project.publishedAt ? "draft" : project.publishedAt > new Date() ? "scheduled" : "now";

  const action = updateProject.bind(null, project.id);
  const removeAction = deleteProject.bind(null, project.id);

  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="font-display text-3xl">Editar “{project.title}”</h1>
        <DeleteButton
          action={removeAction}
          confirmText={`¿Borrar "${project.title}" y todas sus fotos/videos? Esto no se puede deshacer.`}
          label="Borrar proyecto"
        />
      </div>

      <div className="mb-6 flex flex-wrap gap-3">
        {project.workDate && <form action={duplicateProject.bind(null, project.id, null)}><SubmitButton>Duplicar ficha como borrador</SubmitButton></form>}
        {publishState === "now" && !project.isComingSoon &&
          categories.some((category) => !category.isComingSoon && project.categories.some((entry) => entry.categoryId === category.id)) && <>
            <Link href={`/es/proyecto/${project.id}${track ? `?recorrido=${track}` : ""}`} className="glass inline-flex items-center rounded-full px-4 py-2">Abrir ficha pública</Link>
            <CopyProjectLink path={`/es/proyecto/${project.id}`} />
          </>}
        {categories.find((category) => category.id === currentCategoryId)?.slug && <Link
          href={`/es/categoria/${categories.find((category) => category.id === currentCategoryId)?.slug}?proyecto=${project.id}`}
          className="glass inline-flex items-center rounded-full px-4 py-2">Vista previa del proyecto</Link>}
      </div>
      <div className="mb-6">
        <MediaGroupsPanel
          projectId={project.id}
          groups={project.mediaGroups}
          otherProjects={otherProjectsRaw}
          createAction={createMediaGroup}
          renameAction={renameMediaGroup}
          deleteAction={deleteMediaGroup}
          coverAction={updateMediaGroupCover}
          moveAction={moveMediaGroupToProject}
          reorderAction={moveMediaGroupOrder}
        />
      </div>

      <div className="mb-6"><AlbumWebpReducer projectId={project.id} groups={project.mediaGroups} /></div>
      <details className="glass mb-6 rounded-xl p-4">
        <summary className="cursor-pointer font-medium">Avisos de trabajos relacionados</summary>
        <p className="my-3 text-sm text-[var(--ink-muted)]">Elegí un aviso para todo el trabajo, para una fecha o para un álbum o video puntual. El aviso puntual tiene prioridad sobre el de la fecha.</p>
        {(["fotos", "videos"] as const).map((direction) => <div key={direction} className="space-y-2">
          <h2 className="mt-4 font-medium">{direction === "fotos" ? "Desde Fotos" : "Desde Videos"}</h2>
          {sources[direction].map((source) => <details key={source.key} className="rounded-lg border p-3">
            <summary className="cursor-pointer text-sm">{source.label}{related[source.key] ? " · Con aviso" : ""}</summary>
            <RelatedWorkForm key={related[source.key] || "empty"} value={related[source.key] ?? ""}
              options={direction === "fotos" ? videoDestinations : photoDestinations}
              action={saveRelatedWork.bind(null, project.id, source.key)} />
          </details>)}
        </div>)}
      </details>
      <form id="datos-proyecto" action={action} className="scroll-mt-28 space-y-6">
        {track && <input type="hidden" name="recorrido" value={track} />}
        <input type="hidden" name="originalCategoryId" value={currentCategoryId} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Título (Español)</label>
            <input
              name="title"
              required
              defaultValue={project.title}
              className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">
              Título (English) — vacío = usa el español
            </label>
            <input
              name="titleEn"
              defaultValue={project.titleEn ?? ""}
              className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Descripción ES</label>
            <textarea
              name="description"
              rows={3}
              defaultValue={project.description ?? ""}
              className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">
              Descripción EN — vacío = usa el ES
            </label>
            <textarea
              name="descriptionEn"
              rows={3}
              defaultValue={project.descriptionEn ?? ""}
              className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Tu rol (ES)</label>
            <input
              name="role"
              defaultValue={project.role ?? ""}
              className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">
              Tu rol (EN) — vacío = usa el ES
            </label>
            <input
              name="roleEn"
              defaultValue={project.roleEn ?? ""}
              className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Categoría</label>
          <select
            name="categoryId"
            required
            defaultValue={currentCategoryId}
            className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">
            Colaboración (opcional)
          </label>
          <select
            name="collaboratorId"
            defaultValue={project.collaboratorId ?? ""}
            className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
          >
            <option value="">Ninguna — trabajo solo en este proyecto</option>
            {collaborators.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({(c.typeOption?.name ?? c.type).toLowerCase()})
              </option>
            ))}
          </select>
        </div>

        <div className="glass space-y-3 rounded-2xl p-4">
          <label className="block text-sm">Fecha del proyecto (obligatoria)
            <input type="date" name="projectWorkDate" required defaultValue={project.workDate?.toISOString().slice(0, 10)}
              className="mt-1 block w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2" />
          </label>
          <p className="font-mono text-xs text-[var(--ink-muted)]">Período de trabajo (opcional, tipo CV)</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Desde</label>
              <input
                type="month"
                name="dateStart"
                defaultValue={toMonthInputValue(project.dateStart)}
                className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Hasta</label>
              <input
                type="month"
                name="dateEnd"
                defaultValue={toMonthInputValue(project.dateEnd)}
                className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 font-mono text-sm">
            <input type="checkbox" name="isOngoing" defaultChecked={project.isOngoing} /> Sigo trabajando en
            esto actualmente (ignora "Hasta")
          </label>
        </div>

        <label className="flex items-center gap-2 font-mono text-sm">
          <input type="checkbox" name="featured" defaultChecked={project.featured} /> Destacar en el home
        </label>

        <label className="flex items-center gap-2 font-mono text-sm">
          <input type="checkbox" name="showInNav" defaultChecked={project.showInNav} /> Acceso directo en el
          navbar flotante
        </label>

        <div className="glass space-y-3 rounded-2xl p-4">
          <label className="flex items-center gap-2 font-mono text-sm">
            <input type="checkbox" name="isComingSoon" defaultChecked={project.isComingSoon} /> Proyecto en
            pausa — se ve gris/bloqueado (en su categoría y en el navbar si tiene acceso directo), con un
            mensaje al tocarlo. Subilo así mientras terminás el material y destildá esto cuando esté listo.
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">
                Mensaje ES (vacío = genérico)
              </label>
              <input
                name="comingSoonHint"
                defaultValue={project.comingSoonHint ?? ""}
                className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">
                Mensaje EN — vacío = usa el ES
              </label>
              <input
                name="comingSoonHintEn"
                defaultValue={project.comingSoonHintEn ?? ""}
                className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
              />
            </div>
          </div>
        </div>

        {project.media.length > 0 && (
          <div id="portada-proyecto" className="glass scroll-mt-28 space-y-3 rounded-2xl p-4">
            <p className="font-mono text-xs text-[var(--ink-muted)]">
              Media actual — arrastrá una foto para reordenarla (en celular o con teclado, usá las
              flechitas de cada una).
            </p>
            <MediaGrid
              defaultOpacity={settings.watermarkOpacity} defaultScale={settings.watermarkScale}
              media={project.media}
              mediaGroups={project.mediaGroups}
              moveMediaOrder={moveMediaOrder}
              reorderMedia={reorderMedia}
              updateMediaWatermarkOverride={updateMediaWatermarkOverride}
              updateMediaExif={updateMediaExif}
              updateMediaAlt={updateMediaAlt}
            />
            <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                «Ocultar foto» se aplica al instante. «Borrar al guardar» elimina el archivo cuando guardás el proyecto.
            </p>
          </div>
        )}

        <div>
          <p className="mb-2 font-mono text-xs text-[var(--ink-muted)]">Agregar más fotos (opcional)</p>
          <MediaDropzone applyVideo={applyProjectVideo.bind(null, project.id)} groups={project.mediaGroups} />
        </div>


        <ProjectEditorialFields initial={project} />
        <CoverVariantsEditor owner={`project:${project.id}`} />
        <PublishControls
          defaultState={publishState}
          defaultScheduledFor={project.publishedAt ? toDatetimeLocal(project.publishedAt) : undefined}
        />

        <SubmitButton>Guardar cambios</SubmitButton>
      </form>
    </div>
  );
}
