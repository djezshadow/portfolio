"use client";

import { useEffect, useRef, useState } from "react";
import { setAlbumPhotoWatermark } from "./actions";

import { WatermarkCanvas, WatermarkNavigationPrompt } from "@/components/admin/watermark-canvas";
import { WatermarkOpacityControl, WatermarkScaleControl } from "@/components/admin/watermark-opacity-control";
import type { WatermarkPoint as Point } from "@/lib/watermark-point";
import { useWatermarkPreviewCache, watermarkNeighbors, type WatermarkPreviewCache } from "@/components/admin/watermark-preview-cache";
type Photo = { id: string; alt: string; watermarkX: number | null; watermarkY: number | null; watermarkOpacity: number | null; watermarkScale: number | null };

function savedPosition(photo: Photo) {
  return photo.watermarkX === null || photo.watermarkY === null ? null : { x: photo.watermarkX, y: photo.watermarkY };
}

function previewUrl(id: string, point: Point | null, opacity: number | null, scale: number | null, moderator: boolean) {
  return `${moderator ? "/moderator/privados/foto" : "/api/album-photo"}/${id}?preview=1${point ? `&x=${point.x}&y=${point.y}` : ""}${opacity === null ? "" : `&opacity=${opacity}`}${scale === null ? "" : `&scale=${scale}`}`;
}

export function AlbumWatermarkEditor({ photos, defaultPoint, defaultOpacity, defaultScale, moderator = false, saveAction = setAlbumPhotoWatermark, buttonLabel = "Acomodar marcas de agua" }: {
  photos: Photo[]; defaultPoint: Point; defaultOpacity: number; defaultScale: number; moderator?: boolean; saveAction?: typeof setAlbumPhotoWatermark; buttonLabel?: string;
}) {
  const [index, setIndex] = useState(0);
  const photo = photos[index] ?? photos.at(-1);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const photoIndex = photo ? photos.indexOf(photo) : -1;
  const cache = useWatermarkPreviewCache(open && photo ? previewUrl(photo.id, savedPosition(photo), photo.watermarkOpacity, photo.watermarkScale, moderator) : undefined,
    open ? watermarkNeighbors(photos, photoIndex).map((item) => previewUrl(item.id, savedPosition(item), item.watermarkOpacity, item.watermarkScale, moderator)) : []);
  if (!photo) return null;

  return <>
    <button type="button" className="glass rounded-lg px-4 py-2"
      onClick={() => { setOpen(true); dialog.current?.showModal(); }}>
      {buttonLabel}
    </button>
    <dialog ref={dialog} onClose={() => setOpen(false)} aria-label="Editor de marcas de agua"
      className="m-auto max-h-[94dvh] w-[min(96vw,64rem)] overflow-y-auto rounded-xl bg-neutral-950 p-4 text-white backdrop:bg-black/75">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-display text-xl">Marca de agua por foto</h3>
        <button type="button" autoFocus onClick={() => dialog.current?.close()} className="glass rounded-lg px-3 py-2">Cerrar</button>
      </div>
      {open && <PhotoPosition key={photo.id} photo={photo} defaultPoint={defaultPoint} defaultOpacity={defaultOpacity} defaultScale={defaultScale} index={photoIndex}
        count={photos.length} onNavigate={setIndex} cache={cache} moderator={moderator} saveAction={saveAction} />}
    </dialog>
  </>;
}

function PhotoPosition({ photo, defaultPoint, defaultOpacity, defaultScale, index, count, onNavigate, cache, moderator, saveAction }: {
  photo: Photo; defaultPoint: Point; defaultOpacity: number; defaultScale: number; index: number; count: number; onNavigate: (index: number) => void;
  cache: WatermarkPreviewCache; moderator: boolean; saveAction: typeof setAlbumPhotoWatermark;
}) {
  const initial = savedPosition(photo);
  const [saved, setSaved] = useState<Point | null>(initial);
  const [draft, setDraft] = useState<Point | null>(initial);
  const [savedOpacity, setSavedOpacity] = useState(photo.watermarkOpacity);
  const [opacity, setOpacity] = useState(photo.watermarkOpacity);
  const [savedScale, setSavedScale] = useState(photo.watermarkScale);
  const [scale, setScale] = useState(photo.watermarkScale);
  const initialUrl = previewUrl(photo.id, initial, photo.watermarkOpacity, photo.watermarkScale, moderator);
  const [preview, setPreview] = useState(initialUrl);
  const [saving, setSaving] = useState(false);
  const [destination, setDestination] = useState<number>();
  const [message, setMessage] = useState("");
  const positionChanged = draft?.x !== saved?.x || draft?.y !== saved?.y;
  const dirty = positionChanged || opacity !== savedOpacity || scale !== savedScale;
  const point = draft ?? defaultPoint;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPreview(previewUrl(photo.id, draft, opacity, scale, moderator));
    }, 240);
    return () => window.clearTimeout(timer);
  }, [draft, opacity, scale, photo.id, moderator]);

  async function save() {
    setSaving(true);
    setMessage("");
    try {
      await saveAction(photo.id, draft?.x ?? null, draft?.y ?? null, opacity, scale);
      setSaved(draft);
      setSavedOpacity(opacity);
      setSavedScale(scale);
      setMessage("Cambios guardados.");
      return true;
    } catch {
      setMessage("No se pudieron guardar los cambios.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  function navigate(next: number) {
    if (dirty) setDestination(next);
    else onNavigate(next);
  }

  return <div className="space-y-3">
    {destination !== undefined && <WatermarkNavigationPrompt saving={saving} onCancel={() => setDestination(undefined)}
      onDiscard={() => { setDestination(undefined); onNavigate(destination); }}
      onSave={async () => {
        const saved = await save();
        setDestination(undefined);
        if (saved) onNavigate(destination);
      }} />}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button type="button" disabled={saving || index === 0} className="glass rounded-lg px-3 py-2 disabled:opacity-40"
        onClick={() => navigate(index - 1)}>Anterior</button>
      <span aria-live="polite">Foto {index + 1} de {count}</span>
      <button type="button" disabled={saving || index + 1 >= count} className="glass rounded-lg px-3 py-2 disabled:opacity-40"
        onClick={() => navigate(index + 1)}>Siguiente</button>
    </div>
    <WatermarkCanvas src={preview} cache={preview === initialUrl ? cache : undefined}
      point={point} marker={positionChanged ? draft : null} disabled={saving} onChange={setDraft} />
    <WatermarkOpacityControl value={opacity ?? defaultOpacity} minimum={25} disabled={saving} onChange={setOpacity}
      onReset={opacity === null ? undefined : () => setOpacity(null)} />
    <WatermarkScaleControl value={scale ?? defaultScale} minimum={6} disabled={saving} onChange={setScale}
      onReset={scale === null ? undefined : () => setScale(null)} />
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={saving || !dirty} onClick={save}
        className="min-h-12 rounded-full bg-[var(--accent)] px-5 py-3 text-base font-medium text-[var(--bg)] disabled:opacity-40">
        {saving ? "Guardando…" : "Guardar cambios"}
      </button>
      <button type="button" disabled={saving || !draft} onClick={() => setDraft(null)}
        className="glass min-h-11 rounded-full px-4 py-2 disabled:opacity-40">Usar posición general</button>
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
  </div>;

}
