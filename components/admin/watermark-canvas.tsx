"use client";

import { useEffect, useState } from "react";
import type { WatermarkPoint } from "@/lib/watermark-point";
import { WatermarkPreviewCache } from "./watermark-preview-cache";
import { PortfolioDialog } from "../portfolio-dialog";

export function WatermarkNavigationPrompt({ saving, onSave, onDiscard, onCancel }: {
  saving: boolean; onSave: () => void; onDiscard: () => void; onCancel: () => void;
}) {
  return <PortfolioDialog title="¿Querés guardar los cambios?" closeLabel="Cancelar" onClose={onCancel} closeDisabled={saving} focusHeading>
    {saving ? <p role="status" className="flex min-h-11 items-center justify-center gap-3">
      <span aria-hidden="true" className="size-5 rounded-full border-2 border-current/25 border-t-current motion-safe:animate-spin" />
      Guardando cambios…
    </p> : <div className="flex justify-center gap-3">
      <button type="button" className="min-h-11 rounded-full bg-[var(--accent)] px-5 text-[var(--bg)]" onClick={onSave}>Sí, guardar</button>
      <button type="button" className="glass min-h-11 rounded-full px-5" onClick={onDiscard}>No, seguir</button>
    </div>}
  </PortfolioDialog>;
}

export function WatermarkCanvas({ src, point, marker, disabled, onChange, cache }: {
  src: string; point: WatermarkPoint; marker?: WatermarkPoint | null; disabled?: boolean;
  onChange: (point: WatermarkPoint) => void;
  cache?: WatermarkPreviewCache;
}) {
  const [retry, setRetry] = useState<{ src: string; attempt: number }>();
  const attempt = retry?.src === src ? retry.attempt : 0;
  const key = `${src}:${attempt}`;
  const [localCache] = useState(() => new WatermarkPreviewCache());
  const activeCache = (attempt === 0 ? cache : undefined) ?? localCache;
  const [preview, setPreview] = useState<{ key: string; url?: string; status: "loading" | "loaded" | "error"; message?: string }>();
  const [displayed, setDisplayed] = useState<{ key: string; src: string; url: string }>();
  const { url: imageSrc, status, message } = displayed?.key === key ? { status: "loaded" }
    : preview?.key === key ? preview : { status: "loading" };
  useEffect(() => () => localCache.retain([]), [localCache]);
  useEffect(() => {
    localCache.retain(displayed ? [src, displayed.src] : [src]);
  }, [localCache, src, displayed]);
  useEffect(() => {
    if (displayed?.key === key) return;
    let active = true;
    activeCache.load(src).then((url) => {
      if (active) setPreview({ key, url, status: "loading" });
    }, (error: unknown) => {
      if (active) setPreview({ key, status: "error", message: error instanceof Error ? error.message : undefined });
    });
    return () => { active = false; };
  }, [activeCache, displayed?.key, key, src]);
  const pendingImage = status === "loading" && imageSrc ? { key, src, url: imageSrc } : undefined;
  const images = [displayed, pendingImage].filter((image) => image !== undefined);
  function move(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const clamp = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 1000) / 1000;
    onChange({ x: clamp((event.clientX - box.left) / box.width), y: clamp((event.clientY - box.top) / box.height) });
  }
  return <>
    <div className="space-y-1 text-sm">
      <p>Tocá o arrastrá sobre la foto para ubicar la marca.</p>
      <p className="text-white/75">El círculo indica dónde querés mover el logo. Mientras carga la nueva vista previa, podés seguir viendo la marca en el lugar anterior. Al guardar, la nueva posición reemplaza a la anterior y queda una sola marca.</p>
    </div>
    <div className="relative grid min-h-24 place-items-center" aria-busy={status === "loading"}>
      <div className="relative w-fit max-w-full touch-none select-none"
        onPointerDown={(event) => {
          if (disabled || !displayed || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          move(event);
        }}
        onPointerMove={(event) => {
          if (!disabled && event.currentTarget.hasPointerCapture(event.pointerId)) move(event);
        }}>
        {images.map((image) => {
          const visible = image === displayed;
          return <img key={`${image.key}:${image.url}`} src={image.url} alt={visible ? "Vista previa de la marca de agua" : ""} draggable={false}
            onError={visible ? undefined : () => setPreview({ key, url: src, status: image.url === src ? "error" : "loading" })}
            onLoad={visible ? undefined : () => {
              setDisplayed(image);
              setPreview({ key, url: image.url, status: "loaded" });
            }}
            className={`block max-h-[54dvh] max-w-full cursor-crosshair rounded object-contain ${visible ? "" : "pointer-events-none invisible absolute inset-0"}`} />;
        })}
        {marker && displayed && <span aria-hidden="true"
          className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_black]"
          style={{ left: `${marker.x * 100}%`, top: `${marker.y * 100}%` }} />}
      </div>
      {status === "loading" && <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm">
        <span className="flex items-center gap-3 rounded-full bg-black/75 px-4 py-2 text-white">
          <span aria-hidden="true" className="size-5 rounded-full border-2 border-white/30 border-t-white motion-safe:animate-spin" />
          {displayed ? "Actualizando vista previa…" : "Cargando vista previa…"}
        </span>
      </div>}
      {status === "error" && <div className="text-center text-sm">
        <p role="alert">{message ?? "No se pudo cargar la vista previa."}</p>
        <button type="button" className="min-h-11 underline" onClick={() => setRetry({ src, attempt: attempt + 1 })}>Reintentar</button>
      </div>}
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      {(["x", "y"] as const).map((axis) => <label key={axis} className="text-sm">
        {axis === "x" ? "Posición horizontal" : "Posición vertical"}
        <input type="range" min="0" max="100" step="1" value={Math.round(point[axis] * 100)} disabled={disabled}
          onChange={(event) => onChange({ ...point, [axis]: Number(event.target.value) / 100 })}
          className="block h-11 w-full cursor-pointer accent-[var(--accent)] disabled:opacity-50" />
      </label>)}
    </div>
  </>;
}
