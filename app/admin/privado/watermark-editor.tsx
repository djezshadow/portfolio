"use client";

import { useEffect, useRef, useState } from "react";
import { setAlbumPhotoWatermark } from "./actions";

import { WatermarkCanvas } from "@/components/admin/watermark-canvas";
import type { WatermarkPoint as Point } from "@/lib/watermark-point";
import { useWatermarkPreviewCache, watermarkNeighbors, type WatermarkPreviewCache } from "@/components/admin/watermark-preview-cache";
type Photo = { id: string; alt: string; watermarkX: number | null; watermarkY: number | null };

function savedPosition(photo: Photo) {
  return photo.watermarkX === null || photo.watermarkY === null ? null : { x: photo.watermarkX, y: photo.watermarkY };
}

function previewUrl(id: string, point: Point | null, moderator: boolean) {
  return `${moderator ? "/moderator/privados/foto" : "/api/album-photo"}/${id}?preview=1${point ? `&x=${point.x}&y=${point.y}` : ""}`;
}

export function AlbumWatermarkEditor({ photos, defaultPoint, moderator = false, saveAction = setAlbumPhotoWatermark }: {
  photos: Photo[]; defaultPoint: Point; moderator?: boolean; saveAction?: typeof setAlbumPhotoWatermark;
}) {
  const [index, setIndex] = useState(0);
  const photo = photos[index] ?? photos.at(-1);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const photoIndex = photo ? photos.indexOf(photo) : -1;
  const cache = useWatermarkPreviewCache(open && photo ? previewUrl(photo.id, savedPosition(photo), moderator) : undefined,
    open ? watermarkNeighbors(photos, photoIndex).map((item) => previewUrl(item.id, savedPosition(item), moderator)) : []);
  if (!photo) return null;

  return <>
    <button type="button" className="glass rounded-lg px-4 py-2"
      onClick={() => { setOpen(true); dialog.current?.showModal(); }}>
      Acomodar marcas de agua
    </button>
    <dialog ref={dialog} onClose={() => setOpen(false)} aria-label="Editor de marcas de agua"
      className="m-auto max-h-[94dvh] w-[min(96vw,64rem)] overflow-y-auto rounded-xl bg-neutral-950 p-4 text-white backdrop:bg-black/75">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-display text-xl">Marca de agua por foto</h3>
        <button type="button" autoFocus onClick={() => dialog.current?.close()} className="glass rounded-lg px-3 py-2">Cerrar</button>
      </div>
      {open && <PhotoPosition key={photo.id} photo={photo} defaultPoint={defaultPoint} index={photoIndex}
        count={photos.length} onNavigate={setIndex} cache={cache} moderator={moderator} saveAction={saveAction} />}
    </dialog>
  </>;
}

function PhotoPosition({ photo, defaultPoint, index, count, onNavigate, cache, moderator, saveAction }: {
  photo: Photo; defaultPoint: Point; index: number; count: number; onNavigate: (index: number) => void;
  cache: WatermarkPreviewCache; moderator: boolean; saveAction: typeof setAlbumPhotoWatermark;
}) {
  const initial = savedPosition(photo);
  const [saved, setSaved] = useState<Point | null>(initial);
  const [draft, setDraft] = useState<Point | null>(initial);
  const [preview, setPreview] = useState<Point | null>(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const dirty = draft?.x !== saved?.x || draft?.y !== saved?.y;
  const point = draft ?? defaultPoint;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPreview(draft);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [draft]);

  async function save() {
    setSaving(true);
    setMessage("");
    try {
      await saveAction(photo.id, draft?.x ?? null, draft?.y ?? null);
      setSaved(draft);
      setMessage("Posición guardada.");
    } catch {
      setMessage("No se pudo guardar la posición.");
    } finally {
      setSaving(false);
    }
  }

  function navigate(next: number) {
    if (!dirty || window.confirm("¿Cambiar de foto sin guardar la posición?")) onNavigate(next);
  }

  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button type="button" disabled={saving || index === 0} className="glass rounded-lg px-3 py-2 disabled:opacity-40"
        onClick={() => navigate(index - 1)}>Anterior</button>
      <span aria-live="polite">Foto {index + 1} de {count}</span>
      <button type="button" disabled={saving || index + 1 >= count} className="glass rounded-lg px-3 py-2 disabled:opacity-40"
        onClick={() => navigate(index + 1)}>Siguiente</button>
    </div>
    <WatermarkCanvas src={previewUrl(photo.id, preview, moderator)} cache={preview?.x === initial?.x && preview?.y === initial?.y ? cache : undefined}
      point={point} marker={dirty ? draft : null} disabled={saving} onChange={setDraft} />
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={saving || !dirty} onClick={save}
        className="rounded-lg bg-[var(--accent)] px-4 py-2 text-[var(--bg)] disabled:opacity-40">
        {saving ? "Guardando…" : "Guardar posición"}
      </button>
      <button type="button" disabled={saving || !draft} onClick={() => setDraft(null)}
        className="glass rounded-lg px-4 py-2 disabled:opacity-40">Usar posición general</button>
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
  </div>;

}
