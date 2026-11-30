"use client";

import { useEffect, useRef, useState } from "react";
import { WatermarkCanvas } from "./watermark-canvas";
import { watermarkPresetPoint, type WatermarkPoint } from "@/lib/watermark-point";

/**
 * OJO: esto vive DENTRO de la grilla de fotos, que a su vez está dentro
 * del <form> principal de "Guardar cambios" del proyecto (para que
 * portada/subcategoría/borrar sigan viajando en ese mismo submit). Un
 * <form> anidado adentro de otro <form> es HTML inválido y el navegador
 * lo ignora/aplana — por eso NO se usa <form action={...}> acá, sino un
 * botón suelto que arma el FormData a mano y llama la server action
 * directo por código.
 */
export function WatermarkOverrideForm({
  mediaId,
  action,
  initialPosition,
  initialOpacity,
  watermarkEnabled,
  initialPoint,
}: {
  mediaId: string;
  action: (mediaId: string, formData: FormData) => Promise<{ ok: boolean; message: string }>;
  watermarkEnabled: boolean;
  initialPoint: WatermarkPoint | null;
  initialPosition: string | null;
  initialOpacity: number | null;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [useCustom, setUseCustom] = useState(Boolean(initialPosition || initialOpacity !== null || initialPoint));
  const [enabled, setEnabled] = useState(watermarkEnabled);
  const [point, setPoint] = useState(initialPoint);
  const [position, setPosition] = useState(initialPosition ?? "");
  const [opacity, setOpacity] = useState(initialOpacity != null ? String(initialOpacity) : "");
  const [saving, setSaving] = useState(false);
  const [discardOriginal, setDiscardOriginal] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [previewQuery, setPreviewQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    const query = new URLSearchParams({ watermarkPreview: "1", enabled: enabled ? "1" : "0" });
    if (useCustom) {
      if (position) query.set("position", position);
      if (opacity) query.set("opacity", opacity);
      if (point) {
        query.set("x", String(point.x));
        query.set("y", String(point.y));
      }
    }
    const timer = window.setTimeout(() => setPreviewQuery(query.toString()), 240);
    return () => window.clearTimeout(timer);
  }, [enabled, open, opacity, point, position, useCustom]);

  function moveMark(next: WatermarkPoint) {
    setPoint(next);
    setUseCustom(true);
  }

  async function handleSave() {
    if (enabled && discardOriginal && !window.confirm("¿Guardar la marca de agua de forma permanente y borrar el original del Blob? Después no podrás quitar ni mover la marca.")) return;
    setSaving(true);
    setResult(null);
    const fd = new FormData();
    fd.set("watermarkEnabled", enabled ? "on" : "off");
    if (useCustom) fd.set("useCustom", "on");
    fd.set("position", position);
    fd.set("opacity", opacity);
    if (useCustom && point) {
      fd.set("x", String(point.x));
      fd.set("y", String(point.y));
    }
    if (discardOriginal && enabled) fd.set("discardOriginal", "on");
    try {
      const response = await action(mediaId, fd);
      setResult(response);
      if (response.ok) setDiscardOriginal(false);
    } catch {
      setResult({ ok: false, message: "No se pudo confirmar el guardado. Actualizá la página para verificar el estado." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
    <button type="button" className="min-h-10 text-xs underline" onClick={() => {
      setOpen(true);
      dialog.current?.showModal();
    }}>Ajustar marca de agua</button>
    <dialog ref={dialog} onClose={() => setOpen(false)} aria-label="Editor de marca de agua"
      className="m-auto max-h-[94dvh] w-[min(96vw,64rem)] space-y-3 overflow-y-auto rounded-xl bg-neutral-950 p-4 text-white backdrop:bg-black/75">
      <header className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl">Marca de agua de la foto</h2>
        <button type="button" autoFocus onClick={() => dialog.current?.close()} className="min-h-11 rounded-full border border-white/25 px-4">Cerrar</button>
      </header>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={enabled} disabled={saving} onChange={(event) => setEnabled(event.target.checked)} />
        Aplicar marca de agua
      </label>
      {open && previewQuery && <WatermarkCanvas src={`/api/media/${mediaId}?${previewQuery}`}
        point={(useCustom && point) || watermarkPresetPoint(useCustom ? position : "")} marker={enabled && useCustom ? point : null}
        disabled={saving || !enabled} onChange={moveMark} />}
      <label className="flex items-center gap-1 font-mono text-[9px] text-[var(--ink-muted)]">
        <input type="checkbox" checked={useCustom} onChange={(e) => setUseCustom(e.target.checked)} /> Personalizar acá
      </label>
      <select
        value={position}
        onChange={(e) => { setPosition(e.target.value); setPoint(null); setUseCustom(true); }}
        className="w-full rounded border border-[var(--glass-border)] bg-transparent px-1 py-0.5 font-mono text-[9px]"
      >
        <option value="">Posición global</option>
        <option value="bottom-right">Abajo derecha</option>
        <option value="bottom-left">Abajo izquierda</option>
        <option value="top-right">Arriba derecha</option>
        <option value="top-left">Arriba izquierda</option>
        <option value="center">Centro</option>
      </select>
      <input
        type="number"
        min={0}
        max={100}
        placeholder="% opacidad"
        value={opacity}
        onChange={(e) => setOpacity(e.target.value)}
        className="w-full rounded border border-[var(--glass-border)] bg-transparent px-1 py-0.5 font-mono text-[9px]"
      />
      {enabled && <label className="block space-y-1 text-xs">
        <span>Original en Blob</span>
        <select value={discardOriginal ? "discard" : "keep"} onChange={(event) => setDiscardOriginal(event.target.value === "discard")}
          className="block w-full rounded border border-[var(--glass-border)] bg-transparent px-1 py-1">
          <option value="keep">Conservar el original</option>
          <option value="discard">Guardar WebP con marca y borrar original</option>
        </select>
      </label>}
      <button
        type="button"
        data-cursor="magnetic"
        disabled={saving}
        onClick={handleSave}
        className="w-full rounded-full bg-[var(--accent)] py-0.5 font-mono text-[9px] text-[var(--bg)] disabled:opacity-50"
      >
        {saving ? "Guardando…" : "Guardar marca de agua"}
      </button>
      {result && <p role={result.ok ? "status" : "alert"} className="text-xs">{result.message}</p>}
    </dialog>
    </>
  );
}
