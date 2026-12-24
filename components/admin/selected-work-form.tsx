"use client";

import { PhotoFileInput } from "@/components/admin/photo-file-input";
import type { PortfolioTrack } from "@/lib/portfolio-track";
import { useState } from "react";
import { saveSelectedEntries } from "@/app/admin/configuracion/selected-work-actions";
import { selectedWorkCueSizes, selectedWorkLayouts, selectedWorkScaleMin, selectedWorkScaleMax, type SelectedEntry, type SelectedWorkCueSize, type SelectedWorkLayout } from "@/lib/selected-entries";
import { SubmitButton } from "./submit-button";
import { getVideoThumbnail, parseVideoUrl } from "@/lib/video-url";
import { compressImageForUpload } from "@/lib/compress-image";
import { CoverVariantsEditor } from "./cover-variants-editor";
import { selectedCoverSizes } from "@/lib/selected-cover-sizes";

type Option = { id: string; label: string; detail: string; poster: string | null; editUrl?: string; originalUrl?: string; media?: { id: string; label: string; photo: boolean; poster?: string | null }[] };
const field = "block w-full min-w-0 rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-3 py-2 text-sm";
const layoutPreview = {
  editorial: { grid: "grid-cols-[1.65fr_1fr] grid-rows-2", lead: "row-span-2" },
  magazine: { grid: "grid-cols-2 grid-rows-2", lead: "col-span-2" },
  horizontal: { grid: "grid-cols-1 grid-rows-3", lead: "" },
  vertical: { grid: "grid-cols-3", lead: "" },
  carousel: { grid: "grid-cols-[1fr_1fr_.4fr]", lead: "" },
  spotlight: { grid: "grid-cols-[1.7fr_1fr_.4fr]", lead: "" },
} satisfies Record<SelectedWorkLayout, { grid: string; lead: string }>;

export function SelectedWorkForm({ entries, layout, cueSize, fullscreen, scale, projects, instagram, track }: {
  entries: SelectedEntry[]; layout: SelectedWorkLayout; cueSize: SelectedWorkCueSize;
  track?: PortfolioTrack; fullscreen: boolean; scale: number; projects: Option[]; instagram: Option[];
}) {
  const [kinds, setKinds] = useState<string[]>(() => Array.from({ length: 3 }, (_, i) => entries[i]?.kind ?? ""));
  const [values, setValues] = useState(() => Array.from({ length: 3 }, (_, i) => entries[i]?.value ?? ""));
  const [message, setMessage] = useState("");
  const [format, setFormat] = useState(layout);
  const [cue, setCue] = useState(cueSize);
  const [fillScreen, setFillScreen] = useState(fullscreen);
  const [coverScale, setCoverScale] = useState(scale);

  const [previewMedia, setPreviewMedia] = useState<Record<number, string>>({});

  function setValue(index: number, value: string) {
    setPreviewMedia((current) => ({ ...current, [index]: "" }));
    setValues((current) => current.map((entry, position) => position === index ? value : entry));
  }

  function aliasFor(kind: string, value: string) {
    return entries.find((entry) => entry.kind === kind && entry.value === value)?.internalName;
  }

  function getReference(kind: string, value: string): Option | undefined {
    if (kind === "project") return projects.find(({ id }) => id === value);
    if (kind === "instagram") return instagram.find(({ id }) => id === value);
    const video = parseVideoUrl(value);
    if (video?.provider === "youtube") return {
      id: video.videoId, label: "Video de YouTube", detail: video.videoId,
      poster: getVideoThumbnail(video.provider, video.videoId),
      originalUrl: `https://www.youtube.com/watch?v=${video.videoId}`,
    };
  }

  const occupied = kinds.flatMap((kind, index) => kind && values[index]?.trim() ? [index] : []);

  return <form action={async (data) => {
    setMessage("");
    try {
      for (let index = 0; index < 3; index++) {
        const key = `cover-${index}`;
        const file = data.get(key);
        if (!(file instanceof File) || !file.size) continue;
        let cover = await compressImageForUpload(file, { maxWidth: 1920, maxHeight: 1920, quality: 0.9, requireWebp: true });
        if (cover.size > 1_300_000) {
          cover = await compressImageForUpload(file, { maxWidth: 1920, maxHeight: 1920, quality: 0.78, requireWebp: true });
        }
        if (cover.size > 1_300_000) {
          setMessage(`Elegí una portada más liviana en la posición ${index + 1}.`);
          return;
        }
        data.set(key, cover);
      }
      if (track) data.set("recorrido", track);
      const result = await saveSelectedEntries(data);
      setMessage(result.error ?? "Selección guardada.");
    } catch {
      setMessage("No se pudo guardar la selección.");
    }
  }} className="glass space-y-4 rounded-xl p-5">
    <label className="block space-y-1 text-sm">
      <span>Formato en el inicio</span>
      <select name="selectedWorkLayout" value={format}
        onChange={(event) => setFormat(event.target.value as SelectedWorkLayout)} className={field}>
        {Object.entries(selectedWorkLayouts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    <label className="block text-sm">
      <span className="flex items-center justify-between gap-2">
        <span>Tamaño del bloque de destacados</span>
        <span aria-hidden="true" className="tabular-nums">{coverScale}%</span>
      </span>
      <input type="range" name="selectedWorkScale" min={selectedWorkScaleMin} max={selectedWorkScaleMax}
        value={coverScale} aria-valuetext={`${coverScale}%`}
        onChange={(event) => setCoverScale(event.target.valueAsNumber)}
        className="block h-10 w-full cursor-pointer accent-[var(--accent)]" />
    </label>
    <figure className="rounded-lg border border-[var(--glass-border)] p-3">
      <figcaption className="mb-2 text-xs text-[var(--ink-muted)]">Vista previa del formato</figcaption>
      <div aria-hidden="true" className="mx-auto max-w-xs">
        <div className={`mx-auto grid h-20 gap-1 overflow-hidden ${layoutPreview[format].grid}`}
          style={{ width: `${coverScale}%` }}>
          <span className={`rounded bg-[var(--accent)] ${layoutPreview[format].lead}`} />
          <span className="rounded bg-[var(--accent)] opacity-50" />
          <span className="rounded bg-[var(--accent)] opacity-50" />
        </div>
      </div>
    </figure>
    <label className="block space-y-1 text-sm">
      <span>Botón «Seguí explorando»</span>
      <select name="selectedWorkCueSize" value={cue}
        onChange={(event) => setCue(event.target.value as SelectedWorkCueSize)} className={field}>
        {Object.entries(selectedWorkCueSizes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" name="selectedWorkFullscreen" checked={fillScreen}
        onChange={(event) => setFillScreen(event.target.checked)} className="mt-1 accent-[var(--accent)]" />
      <span>
        <span className="block">Pantalla completa al inicio</span>
        <span className="block text-xs text-[var(--ink-muted)]">Se aplica cuando Trabajos seleccionados es la primera sección del inicio.</span>
      </span>
    </label>
    <p className="text-sm text-[var(--ink-muted)]">
      El formato Editorial y el Carrusel destacado le dan más espacio a la primera pieza. Si dejás las tres posiciones vacías, el inicio abre directamente con el texto de presentación.
    </p>
    {kinds.map((kind, index) => {
      const value = values[index];
      const reference = kind ? getReference(kind, value) : undefined;
      const contentId = reference?.id ?? (kind === "youtube" ? "" : value);
      const saved = entries.find((entry) => entry.kind === kind && entry.value === contentId);
      const previewPoster = reference?.media?.find(({ id }) => id === (previewMedia[index] ?? saved?.coverMediaId ?? saved?.mediaId))?.poster ?? saved?.coverUrl ?? reference?.poster;
      return <fieldset key={index} id={`seleccion-${index + 1}`} className="scroll-mt-28 space-y-2 rounded-lg border border-[var(--glass-border)] p-3">
      <legend className="px-2 text-sm">{`Trabajo ${index + 1}`}
        {saved?.internalName ? ` · ${saved.internalName}` : ""}</legend>
      <label className="block text-sm">Origen
        <select name={`kind-${index}`} value={kind} className={field} onChange={(event) => {
          const value = event.target.value;
          setKinds((current) => current.map((entry, position) => position === index ? value : entry));
          setValue(index, "");
        }}>
          <option value="">Sin seleccionar</option>
          <option value="project">Proyecto del portfolio</option>
          <option value="instagram">Post o reel de Instagram</option>
          {track !== "fotos" && <option value="youtube">Video de YouTube</option>}
        </select>
      </label>
      {kind && <div key={kind} className="space-y-2">
        {contentId && <CoverVariantsEditor
          key={`${kind}:${contentId}`}
          owner={`selected${track ? `-${track}` : ""}:${kind}:${contentId}`}
          sizes={selectedCoverSizes(format, occupied.indexOf(index), occupied.length)}
          sources={[
            ...(saved?.coverUrl ? [{ url: saved.coverUrl, label: "Portada personalizada actual" }] : []),
            ...(saved?.coverMediaId ? [{ url: `/api/media/${saved.coverMediaId}?w=640`, label: "Foto elegida como portada" }] : []),
            ...(reference?.poster ? [{ url: reference.poster, label: "Portada del contenido" }] : []),
            ...(reference?.media?.filter((item) => item.photo).map((item) => ({
              url: `/api/media/${item.id}?w=640`, label: item.label,
            })) ?? []),
          ]}
        />}
        {kind === "youtube" ? <label className="block text-sm">Enlace de YouTube
          <input name={`value-${index}`} required value={value} onChange={(event) => setValue(index, event.target.value)} placeholder="https://youtu.be/…" className={field} />
        </label> : <label className="block text-sm">{kind === "instagram" ? "Post o reel" : "Proyecto"}
          <select name={`value-${index}`} required value={value} onChange={(event) => setValue(index, event.target.value)} className={field}>
            <option value="">Elegí una opción</option>
            {(kind === "instagram" ? instagram : projects).map((item) => {
              const alias = aliasFor(kind, item.id);
              return <option key={item.id} value={item.id}>{alias ? `${alias} · ` : ""}{item.label}{item.detail ? ` · ${item.detail}` : ""}</option>;
            })}
          </select>
        </label>}
        {reference && <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-lg border border-[var(--glass-border)] p-3">
          {previewPoster && <img src={previewPoster} alt="" loading="lazy" className="aspect-video w-24 shrink-0 rounded-md object-cover" />}
          <div className="min-w-0 flex-1">
            <p className="break-words font-medium">{reference.label}</p>
            {reference.detail && <p className="break-words text-xs text-[var(--ink-muted)]">{reference.detail}</p>}
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
              {reference.editUrl && <a href={reference.editUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline">
                {kind === "project" ? "Editar proyecto" : "Editar publicación"}
              </a>}
              {reference.originalUrl && <a href={reference.originalUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline">
                {kind === "youtube" ? "Ver en YouTube" : "Ver en Instagram"}
              </a>}
            </div>
          </div>
        </div>}
        {kind === "project" && reference && <label key={reference.id} className="block text-sm">
          Qué se abre al tocar la portada
          <select name={`media-${index}`} onChange={(event) => setPreviewMedia((current) => ({ ...current, [index]: event.target.value }))} className={field} defaultValue={saved?.mediaId ?? ""}>
            <option value="">Ficha completa del proyecto</option>
            {reference.media?.filter((item) => !track || item.photo === (track === "fotos")).map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          <span className="mt-1 block text-xs text-[var(--ink-muted)]">{track === "fotos" ? "La foto seleccionada abre su álbum y aparece primera en el visor." : "Elegí una foto o un video para abrirlo directamente en el visor."}</span>
        </label>}
        <div key={contentId} className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">Nombre clave (solo en Admin)
            <input name={`internalName-${index}`} maxLength={80} defaultValue={saved?.internalName ?? ""} className={field} />
          </label>
          <label className="block text-sm">Título público en Inicio (ES, opcional)
            <input name={`title-${index}`} maxLength={100} defaultValue={saved?.title ?? ""} className={field} />
          </label>
          <label className="block text-sm">Título público en Inicio (EN, opcional)
            <input name={`titleEn-${index}`} maxLength={100} defaultValue={saved?.titleEn ?? ""} className={field} />
          </label>
          <label className="block text-sm">Fecha en que se hizo (opcional)
            <input type="date" name={`workDate-${index}`} defaultValue={saved?.workDate ?? ""} className={field} />
          </label>
        </div>
        <div key={`cover:${contentId}`} className="space-y-2 rounded-lg border border-[var(--glass-border)] p-3">
          {kind === "project" && reference?.media?.some((item) => item.photo) && <label className="block text-sm">
            Usar una foto del proyecto como portada
            <select name={`coverMedia-${index}`} onChange={(event) => setPreviewMedia((current) => ({ ...current, [index]: event.target.value }))} className={field} defaultValue={saved?.coverMediaId ?? ""}>
              <option value="">Mantener la portada personalizada o automática</option>
              {reference.media.filter((item) => item.photo).map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>}
          <label className="block text-sm">
            Portada personalizada
            <PhotoFileInput name={`cover-${index}`} accept="image/jpeg,image/png,image/webp" className="mt-1 block w-full text-sm" />
          </label>
          <p className="text-xs text-[var(--ink-muted)]">
            Usá 1920 × 1080 px (16:9 horizontal). Mantené lo importante cerca del centro, porque el encuadre se recorta según el tamaño de pantalla.
          </p>
          {saved?.coverUrl && <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={`removeCover-${index}`} /> Volver a la portada automática al guardar la selección
          </label>}
        </div>
      </div>}
    </fieldset>;
    })}
    <SubmitButton>Guardar trabajos seleccionados</SubmitButton>
    {message && <p role="status" className="text-sm">{message}</p>}
  </form>;
}
