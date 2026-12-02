"use client";

import { useEffect, useState, useTransition } from "react";
import Image from "next/image";
import { WatermarkOverrideForm } from "./watermark-override-form";
import { ExifForm } from "./exif-form";
import { AltTextForm } from "./alt-text-form";
import { ReorderButtons } from "./reorder-buttons";
import { getVideoThumbnail } from "@/lib/video-url";
import { projectVideoVisibilities } from "@/lib/project-video-visibility";
import { isWorkDate } from "@/lib/work-date";
import { setAdminPhotoHidden } from "@/app/admin/moderadores/actions";
import { isWatermarkPermanent } from "@/lib/watermark-source";

type MediaItem = {
  id: string;
  type: string;
  url: string;
  bakedFullUrl: string | null;
  watermarkEnabled: boolean;
  watermarkX: number | null;
  watermarkY: number | null;
  videoProvider: string | null;
  videoId: string | null;
  videoVertical: boolean | null;
  videoVisibility: string;
  moderationHiddenAt: Date | null;
  videoTitle: string | null;
  videoTitleEn: string | null;
  workDate: Date | null;
  groupId: string | null;
  isThumbnail: boolean;
  watermarkPositionOverride: string | null;
  watermarkOpacityOverride: number | null;
  watermarkScaleOverride: number | null;
  exifCamera: string | null;
  exifAperture: string | null;
  exifShutterSpeed: string | null;
  exifIso: string | null;
  exifFps: string | null;
  altText: string | null;
  altTextEn: string | null;
};

/**
 * Pedido: "poder mover de lugar las fotos... con drag and drop".
 *
 * Todo el contenido de cada foto (checkbox de borrar, subcategoría,
 * radio de portada, watermark, EXIF, alt text) vive DENTRO de este
 * componente cliente en vez de recibirlo como render-prop desde
 * page.tsx — pasar una función de un Server Component a un Client
 * Component no está permitido en Next.js (solo datos y Server Actions),
 * así que todo el JSX por-ítem tiene que armarse acá adentro.
 *
 * Drag-and-drop nativo (HTML5) solo funciona con mouse — no existe en
 * touch (celular/tablet) ni es operable por teclado. Por eso las
 * flechitas de ReorderButtons se mantienen: son la forma de reordenar
 * en mobile y la única accesible por teclado (WCAG 2.5.7 — nunca
 * depender solo del arrastre para una acción).
 */
export function MediaGrid({
  media,
  mediaGroups,
  defaultOpacity,
  defaultScale,
  moveMediaOrder,
  reorderMedia,
  updateMediaWatermarkOverride,
  updateMediaExif,
  updateMediaAlt,
}: {
  media: MediaItem[];
  mediaGroups: { id: string; name: string }[];
  defaultOpacity: number;
  defaultScale: number;
  moveMediaOrder: (mediaId: string, direction: "up" | "down") => Promise<void>;
  reorderMedia: (orderedIds: string[]) => Promise<void>;
  updateMediaWatermarkOverride: (mediaId: string, formData: FormData) => Promise<{ ok: boolean; message: string }>;
  updateMediaExif: (mediaId: string, formData: FormData) => Promise<void>;
  updateMediaAlt: (mediaId: string, formData: FormData) => Promise<void>;
}) {
  const [order, setOrder] = useState(media);
  const [selection, setSelection] = useState<string[]>([]);
  const [dateEdits, setDateEdits] = useState<Record<string, string>>({});
  useEffect(() => setOrder(media), [media]);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [changingVisibility, startVisibilityChange] = useTransition();
  const [visibilityError, setVisibilityError] = useState("");
  const [watermarkPhotoId, setWatermarkPhotoId] = useState<string | null>(null);

  function handleDrop(targetId: string) {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const fromIndex = order.findIndex((i) => i.id === dragId);
    const toIndex = order.findIndex((i) => i.id === targetId);
    if (fromIndex === -1 || toIndex === -1) return;

    const next = [...order];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    setOrder(next);
    setDragId(null);
    setOverId(null);
    void reorderMedia(next.map((i) => i.id));
  }

  return (
    <div className="space-y-3">
      {!!order.length && <fieldset className="glass flex flex-wrap items-center gap-3 rounded-xl p-3 text-sm">
        <legend className="px-2">Editar selección por lote</legend>
        <button type="button" onClick={() => setSelection(selection.length ? [] : order.map(({ id }) => id))} className="underline">
          {selection.length ? "Limpiar selección" : "Seleccionar todo"}
        </button>
        <span>{selection.length} seleccionados</span>
        <select name="batchGroup" aria-label="Subcategoría de la selección" disabled={!selection.length} className="glass rounded px-2 py-1">
          <option value="keep">Mantener subcategoría</option>
          <option value="">Quitar subcategoría</option>
          {mediaGroups.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
        <select name="batchWatermark" aria-label="Marca de agua de la selección" disabled={!selection.length} className="glass rounded px-2 py-1">
          <option value="keep">Mantener marcas</option>
          <option value="on">Agregar marca</option>
          <option value="off">Quitar marca</option>
        </select>
          <label className="flex flex-wrap items-center gap-2 text-xs">
            Fecha del contenido seleccionado
            <input type="date" name="batchWorkDate" disabled={!selection.length}
              className="glass rounded px-2 py-1" />
          </label>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" name="batchWorkDateOnlyMissing" defaultChecked /> Solo elementos sin fecha
          </label>
        <p className="w-full text-[var(--ink-muted)]">Los cambios se aplican al guardar el proyecto.</p>
      </fieldset>}
      {visibilityError && <p role="alert" className="text-sm text-red-500">{visibilityError}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {order.map((m, mi) => (
        <div
          key={m.id}
          id={`foto-${m.id}`}
          draggable
          onDragStart={() => setDragId(m.id)}
          onDragOver={(e) => {
            e.preventDefault();
            if (overId !== m.id) setOverId(m.id);
          }}
          onDragLeave={() => setOverId((cur) => (cur === m.id ? null : cur))}
          onDrop={(e) => {
            e.preventDefault();
            handleDrop(m.id);
          }}
          onDragEnd={() => {
            setDragId(null);
            setOverId(null);
          }}
          className={`scroll-mt-28 space-y-1.5 rounded-xl transition-opacity ${dragId === m.id ? "cursor-grabbing opacity-40" : "cursor-grab"} ${
            overId === m.id && dragId && dragId !== m.id ? "ring-2 ring-[var(--accent)]" : ""
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] text-[var(--ink-muted)]">#{mi + 1}</span>
            <ReorderButtons
              onMove={moveMediaOrder.bind(null, m.id)}
              disableUp={mi === 0}
              disableDown={mi === order.length - 1}
            />
          </div>
          <label className="flex items-center gap-1 text-xs">
            <input type="checkbox" name="batchMedia" value={m.id} checked={selection.includes(m.id)}
              onChange={(event) => setSelection((ids) => event.target.checked ? [...ids, m.id] : ids.filter((id) => id !== m.id))} />
            Seleccionar
          </label>
          <div className="relative block">
            {m.type === "image" ? (
              <Image
                src={m.url}
                alt=""
                width={150}
                height={150}
                className="aspect-square w-full rounded-xl object-cover"
              />
            ) : (
              <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-black/30 font-mono text-[10px]">
                {m.videoProvider?.toUpperCase()}
                {m.videoProvider === "youtube" && m.videoId && <img
                  src={getVideoThumbnail("youtube", m.videoId) ?? undefined}
                  alt="Miniatura del video de YouTube" loading="lazy"
                  onError={(event) => { event.currentTarget.hidden = true; }}
                  className="absolute inset-0 h-full w-full object-contain bg-black/60" />}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {m.type === "image" && <button type="button" disabled={changingVisibility} className="min-h-9 underline disabled:opacity-50"
              onClick={() => {
                setVisibilityError("");
                startVisibilityChange(async () => {
                  try {
                    await setAdminPhotoHidden(m.id, !m.moderationHiddenAt);
                  } catch {
                    setVisibilityError("No se pudo cambiar la visibilidad de la foto. Probá de nuevo.");
                  }
                });
              }}>{m.moderationHiddenAt ? "Restaurar foto oculta" : "Ocultar foto"}</button>}
            <label className="flex min-h-9 cursor-pointer items-center gap-1">
              <input type="checkbox" name="deleteMedia" value={m.id} className="accent-red-500" />
              Borrar al guardar
            </label>
          </div>
          {mediaGroups.length > 0 && (
            <select
              name={`mediaGroup:${m.id}`}
              defaultValue={m.groupId ?? ""}
              className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-1.5 py-1 font-mono text-[10px]"
            >
              <option value="">Sin subcategoría</option>
              {mediaGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}
          <label className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--ink-muted)]">
            <input type="radio" name="thumbnailMediaId" value={m.id} defaultChecked={m.isThumbnail} />
            Portada
          </label>
          {m.type === "video" && <label className="block font-mono text-[10px] text-[var(--ink-muted)]">
            Formato del video
            <select name={`videoFormat:${m.id}`} defaultValue={m.videoVertical === null ? "auto" : m.videoVertical ? "portrait" : "landscape"}
              className="block w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-1.5 py-1">
              <option value="auto">Automático</option>
              <option value="portrait">Vertical (9:16)</option>
              <option value="landscape">Horizontal (16:9)</option>
            </select>
          </label>}
          <label className="block font-mono text-[10px] text-[var(--ink-muted)]">
            Visibilidad
            <select name={`videoVisibility:${m.id}`} defaultValue={m.videoVisibility}
              className="block w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-1.5 py-1">
              {Object.entries(projectVideoVisibilities).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {m.type === "video" && <div className="space-y-1 text-xs">
            <input name={`videoTitle:${m.id}`} defaultValue={m.videoTitle ?? ""} placeholder="Título del video (ES)" aria-label="Título del video en español"
              maxLength={120} className="w-full rounded border border-[var(--glass-border)] bg-transparent px-2 py-1" />
            <input name={`videoTitleEn:${m.id}`} defaultValue={m.videoTitleEn ?? ""} placeholder="Título del video (EN)" aria-label="Título del video en inglés"
              maxLength={120} className="w-full rounded border border-[var(--glass-border)] bg-transparent px-2 py-1" />
          </div>}
          <label className="block text-xs">{m.type === "video" ? "Fecha del video (opcional)" : "Fecha de la foto (opcional)"}
            <input type="date" name={`workDate:${m.id}`} data-video-work-date={m.type === "video" ? "" : undefined}
              defaultValue={m.workDate?.toISOString().slice(0, 10)}
              onChange={(event) => {
                if (m.type !== "video") return;
                const value = event.target.value;
                setDateEdits((current) => ({ ...current, [m.id]: value }));
              }}
              className="block w-full rounded border border-[var(--glass-border)] bg-transparent px-2 py-1" />
          </label>
          {m.type === "video" && !isWorkDate(dateEdits[m.id] ?? m.workDate?.toISOString().slice(0, 10)) &&
            <p className="text-xs text-[var(--ink-muted)]">Falta la fecha para el archivo.</p>}
          {m.type === "image" && (isWatermarkPermanent(m) ? (
            <p className="text-xs text-[var(--ink-muted)]">Marca de agua permanente · sin original editable</p>
          ) : (
            <button type="button" className="min-h-10 text-xs underline"
              onClick={() => setWatermarkPhotoId(m.id)}>Ajustar marca de agua</button>
          ))}
          {m.type === "image" && (
            <ExifForm
              mediaId={m.id}
              action={updateMediaExif}
              initial={{
                exifCamera: m.exifCamera,
                exifAperture: m.exifAperture,
                exifShutterSpeed: m.exifShutterSpeed,
                exifIso: m.exifIso,
                exifFps: m.exifFps,
              }}
            />
          )}
          {m.type === "image" && (
            <AltTextForm
              mediaId={m.id}
              action={updateMediaAlt}
              initial={{ altText: m.altText, altTextEn: m.altTextEn }}
            />
          )}
        </div>
      ))}
      </div>
      {watermarkPhotoId && <WatermarkOverrideForm photos={order.filter((item) => item.type === "image")}
        defaultOpacity={defaultOpacity} defaultScale={defaultScale}
        mediaId={watermarkPhotoId} action={updateMediaWatermarkOverride}
        onNavigate={setWatermarkPhotoId} onClose={() => setWatermarkPhotoId(null)} />}
    </div>
  );
}
