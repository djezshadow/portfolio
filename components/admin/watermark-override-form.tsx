"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { WatermarkCanvas, WatermarkNavigationPrompt } from "./watermark-canvas";
import { WatermarkOpacityControl, WatermarkScaleControl } from "./watermark-opacity-control";
import { watermarkPoint, watermarkPresetPoint, type WatermarkPoint } from "@/lib/watermark-point";

import { isWatermarkPermanent } from "@/lib/watermark-source";
import { useWatermarkPreviewCache, watermarkNeighbors, type WatermarkPreviewCache } from "./watermark-preview-cache";

export type WatermarkPhoto = {
  id: string;
  url?: string;
  bakedFullUrl?: string | null;
  permanent?: boolean;
  watermarkEnabled: boolean;
  watermarkX: number | null;
  watermarkY: number | null;
  watermarkPositionOverride: string | null;
  watermarkOpacityOverride: number | null;
  watermarkScaleOverride: number | null;
};

type SaveWatermark = (id: string, data: FormData) => Promise<{ ok: boolean; message: string }>;

function previewQueryFor(enabled: boolean, position: string, opacity: string, scale: string, point: WatermarkPoint | null) {
  const query = new URLSearchParams({ watermarkPreview: "1", enabled: enabled ? "1" : "0" });
  if (position) query.set("position", position);
  if (opacity) query.set("opacity", opacity);
  if (scale) query.set("scale", scale);
  if (point) {
    query.set("x", String(point.x));
    query.set("y", String(point.y));
  }
  return query.toString();
}

function savedQuery(photo: WatermarkPhoto) {
  return previewQueryFor(photo.watermarkEnabled, photo.watermarkPositionOverride ?? "",
    String(photo.watermarkOpacityOverride ?? ""), String(photo.watermarkScaleOverride ?? ""), watermarkPoint(photo.watermarkX, photo.watermarkY) ?? null);
}

function previewUrl(id: string, query: string, moderator: boolean) {
  return moderator ? `/moderator/foto/${id}/marca?${query}` : `/api/media/${id}?${query}`;
}

export function WatermarkOverrideForm({ photos, mediaId, action, onNavigate, onClose, defaultOpacity, defaultScale, moderator = false }: {
  photos: WatermarkPhoto[];
  mediaId: string;
  action: SaveWatermark;
  onNavigate: (id: string) => void;
  onClose: () => void;
  moderator?: boolean;
  defaultOpacity: number;
  defaultScale: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const index = photos.findIndex(({ id }) => id === mediaId);
  const photo = photos[index];
  const editable = (item: WatermarkPhoto) => !(item.permanent ?? (item.url ? isWatermarkPermanent({ url: item.url, bakedFullUrl: item.bakedFullUrl }) : false));
  const previous = photos.slice(0, Math.max(0, index)).reverse().find(editable);
  const next = photos.slice(index + 1).find(editable);
  const editablePhotos = photos.filter((item) => editable(item) || item.id === mediaId);
  const nearby = watermarkNeighbors(editablePhotos, editablePhotos.findIndex(({ id }) => id === mediaId));
  const cache = useWatermarkPreviewCache(photo && editable(photo) ? previewUrl(photo.id, savedQuery(photo), moderator) : undefined,
    nearby.map((item) => previewUrl(item.id, savedQuery(item), moderator)));

  useLayoutEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  return <dialog ref={dialog} onClose={onClose} aria-label="Editor de marca de agua"
    className="m-auto max-h-[94dvh] w-[min(96vw,64rem)] space-y-3 overflow-y-auto rounded-xl bg-neutral-950 p-4 text-white backdrop:bg-black/75">
    <header className="flex items-center justify-between gap-3">
      <h2 className="font-display text-xl">Marca de agua de la foto</h2>
      <button type="button" autoFocus onClick={() => dialog.current?.close()} className="min-h-11 rounded-full border border-white/25 px-4">Cerrar</button>
    </header>
    {photo && editable(photo) ? <PhotoWatermarkFields key={photo.id} photo={photo} action={action} cache={cache} moderator={moderator} defaultOpacity={defaultOpacity} defaultScale={defaultScale}
      index={index} count={photos.length} previous={previous?.id} next={next?.id} onNavigate={onNavigate} />
      : <>
        <PhotoNavigation index={index} count={photos.length} previous={previous?.id} next={next?.id} onNavigate={onNavigate} />
        <p role="status">{photo ? "Marca de agua permanente · sin original editable" : "La foto ya no está en el proyecto."}</p>
      </>}
  </dialog>;
}

function PhotoNavigation({ index, count, previous, next, disabled, onNavigate }: {
  index: number; count: number; previous?: string; next?: string; disabled?: boolean; onNavigate: (id: string) => void;
}) {
  const button = "min-h-11 rounded-full border border-white/25 px-4 disabled:opacity-40";
  return <nav className="flex flex-wrap items-center justify-between gap-2" aria-label="Fotos del proyecto">
    <button type="button" className={button} disabled={disabled || !previous}
      onClick={() => previous && onNavigate(previous)}>← Anterior</button>
    {index >= 0 && <span aria-live="polite">Foto {index + 1} de {count}</span>}
    <button type="button" className={button} disabled={disabled || !next}
      onClick={() => next && onNavigate(next)}>Siguiente →</button>
  </nav>;
}

function PhotoWatermarkFields({ photo, action, index, count, previous, next, onNavigate, cache, moderator, defaultOpacity, defaultScale }: {
  photo: WatermarkPhoto; action: SaveWatermark; index: number; count: number;
  previous?: string; next?: string; onNavigate: (id: string) => void;
  cache: WatermarkPreviewCache;
  moderator: boolean;
  defaultOpacity: number;
  defaultScale: number;
}) {
  const { id: mediaId, watermarkEnabled, watermarkPositionOverride: initialPosition, watermarkOpacityOverride: initialOpacity } = photo;
  const initialPoint = watermarkPoint(photo.watermarkX, photo.watermarkY) ?? null;
  const initialScale = photo.watermarkScaleOverride;
  const [scale, setScale] = useState(String(initialScale ?? ""));
  const [useCustom, setUseCustom] = useState(Boolean(initialPosition || initialOpacity !== null || initialScale !== null || initialPoint));
  const [enabled, setEnabled] = useState(watermarkEnabled);
  const [point, setPoint] = useState(initialPoint);
  const [position, setPosition] = useState(initialPosition ?? "");
  const [opacity, setOpacity] = useState(initialOpacity != null ? String(initialOpacity) : "");
  const [saving, setSaving] = useState(false);
  const [destination, setDestination] = useState<string>();
  const [discardOriginal, setDiscardOriginal] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [previewQuery, setPreviewQuery] = useState(() => savedQuery(photo));

  useEffect(() => {
    const query = previewQueryFor(enabled, useCustom ? position : "", useCustom ? opacity : "", useCustom ? scale : "", useCustom ? point : null);
    const timer = window.setTimeout(() => setPreviewQuery(query), 240);
    return () => window.clearTimeout(timer);
  }, [enabled, opacity, scale, point, position, useCustom]);

  const formState = JSON.stringify([enabled, useCustom ? [position, opacity, scale, point] : null, enabled && discardOriginal]);
  const [savedState, setSavedState] = useState(formState);
  const dirty = formState !== savedState;

  function moveMark(next: WatermarkPoint) {
    setPoint(next);
    setUseCustom(true);
  }

  async function handleSave() {
    if (enabled && discardOriginal && !window.confirm("¿Guardar la marca de agua de forma permanente y borrar el original del Blob? Después no podrás quitar ni mover la marca.")) return false;
    setSaving(true);
    setResult(null);
    const fd = new FormData();
    fd.set("watermarkEnabled", enabled ? "on" : "off");
    if (useCustom) fd.set("useCustom", "on");
    fd.set("position", position);
    fd.set("opacity", opacity);
    fd.set("scale", scale);
    if (useCustom && point) {
      fd.set("x", String(point.x));
      fd.set("y", String(point.y));
    }
    if (discardOriginal && enabled) fd.set("discardOriginal", "on");
    try {
      const response = await action(mediaId, fd);
      setResult(response);
      if (response.ok) {
        setSavedState(JSON.stringify([enabled, useCustom ? [position, opacity, scale, point] : null, false]));
        setDiscardOriginal(false);
      }
      return response.ok;
    } catch {
      setResult({ ok: false, message: "No se pudo confirmar el guardado. Actualizá la página para verificar el estado." });
      return false;
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PhotoNavigation index={index} count={count} previous={previous} next={next} disabled={saving}
        onNavigate={(id) => {
          if (dirty) setDestination(id);
          else onNavigate(id);
        }} />
      {destination !== undefined && <WatermarkNavigationPrompt saving={saving} onCancel={() => setDestination(undefined)}
        onDiscard={() => { setDestination(undefined); onNavigate(destination); }}
        onSave={async () => {
          const saved = await handleSave();
          setDestination(undefined);
          if (saved) onNavigate(destination);
        }} />}
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" className="size-5 accent-[var(--accent)]" checked={enabled} disabled={saving} onChange={(event) => setEnabled(event.target.checked)} />
        Aplicar marca de agua
      </label>
      <WatermarkCanvas src={previewUrl(mediaId, previewQuery, moderator)} cache={previewQuery === savedQuery(photo) ? cache : undefined}
        point={(useCustom && point) || watermarkPresetPoint(useCustom ? position : "")} marker={enabled && useCustom ? point : null}
        disabled={saving || !enabled} onChange={moveMark} />
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" className="size-5 accent-[var(--accent)]" checked={useCustom} disabled={saving} onChange={(e) => setUseCustom(e.target.checked)} /> Personalizar esta foto
      </label>
      <label className="block space-y-1 text-sm">
        <span>Posición de la marca</span>
        <select disabled={saving || !enabled} value={useCustom ? position : ""}
          onChange={(e) => { setPosition(e.target.value); setPoint(null); setUseCustom(true); }}
          className="min-h-11 w-full rounded-lg border border-current/25 bg-neutral-950 px-3 py-2 text-sm">
          <option value="">Posición global</option>
          <option value="bottom-right">Abajo derecha</option>
          <option value="bottom-left">Abajo izquierda</option>
          <option value="top-right">Arriba derecha</option>
          <option value="top-left">Arriba izquierda</option>
          <option value="center">Centro</option>
        </select>
      </label>
      <WatermarkOpacityControl value={useCustom && opacity !== "" ? Number(opacity) : defaultOpacity}
        disabled={saving || !enabled} onChange={(value) => { setOpacity(String(value)); setUseCustom(true); }}
        onReset={useCustom && opacity !== "" ? () => setOpacity("") : undefined} />
      <WatermarkScaleControl value={useCustom && scale !== "" ? Number(scale) : defaultScale}
        disabled={saving || !enabled} onChange={(value) => { setScale(String(value)); setUseCustom(true); }}
        onReset={useCustom && scale !== "" ? () => setScale("") : undefined} />
      {enabled && !moderator && <label className="block space-y-1 text-sm">
        <span>Original en Blob</span>
        <select value={discardOriginal ? "discard" : "keep"} onChange={(event) => setDiscardOriginal(event.target.value === "discard")}
          className="block min-h-11 w-full rounded-lg border border-current/25 bg-neutral-950 px-3 py-2">
          <option value="keep">Conservar el original</option>
          <option value="discard">Guardar WebP con marca y borrar original</option>
        </select>
      </label>}
      <button
        type="button"
        data-cursor="magnetic"
        disabled={saving}
        onClick={handleSave}
        className="min-h-12 w-full rounded-full bg-[var(--accent)] px-4 py-3 text-base font-medium text-[var(--bg)] disabled:opacity-50"
      >
        {saving ? "Guardando…" : "Guardar cambios"}
      </button>
      {result && <p role={result.ok ? "status" : "alert"} className="text-xs">{result.message}</p>}
    </>
  );
}
