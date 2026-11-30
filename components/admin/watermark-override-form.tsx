"use client";

import { useState } from "react";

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
}: {
  mediaId: string;
  action: (mediaId: string, formData: FormData) => Promise<{ ok: boolean; message: string }>;
  watermarkEnabled: boolean;
  initialPosition: string | null;
  initialOpacity: number | null;
}) {
  const [open, setOpen] = useState(Boolean(initialPosition || initialOpacity));
  const [useCustom, setUseCustom] = useState(Boolean(initialPosition || initialOpacity));
  const [position, setPosition] = useState(initialPosition ?? "");
  const [opacity, setOpacity] = useState(initialOpacity != null ? String(initialOpacity) : "");
  const [saving, setSaving] = useState(false);
  const [discardOriginal, setDiscardOriginal] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  if (!open) {
    return (
      <button
        type="button"
        data-cursor="magnetic"
        onClick={() => setOpen(true)}
        className="font-mono text-[9px] text-[var(--ink-muted)] underline"
      >
        Ajustar marca de agua
      </button>
    );
  }

  async function handleSave() {
    if (discardOriginal && !window.confirm("¿Guardar la marca de agua de forma permanente y borrar el original del Blob? Después no podrás quitar ni mover la marca.")) return;
    setSaving(true);
    setResult(null);
    const fd = new FormData();
    if (useCustom) fd.set("useCustom", "on");
    fd.set("position", position);
    fd.set("opacity", opacity);
    if (discardOriginal && watermarkEnabled) fd.set("discardOriginal", "on");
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
    <div className="space-y-1 rounded-lg border border-[var(--glass-border)] p-1.5">
      <label className="flex items-center gap-1 font-mono text-[9px] text-[var(--ink-muted)]">
        <input type="checkbox" checked={useCustom} onChange={(e) => setUseCustom(e.target.checked)} /> Personalizar acá
      </label>
      <select
        value={position}
        onChange={(e) => setPosition(e.target.value)}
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
      {watermarkEnabled && <label className="block space-y-1 text-xs">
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
    </div>
  );
}
