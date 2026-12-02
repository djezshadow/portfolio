"use client";

import { useEffect, useState } from "react";
import type { WatermarkPoint } from "@/lib/watermark-point";
import { WatermarkPreviewCache } from "./watermark-preview-cache";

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
  const { url: imageSrc, status, message } = preview?.key === key ? preview : { status: "loading" };
  useEffect(() => {
    let active = true;
    activeCache.load(src).then((url) => {
      if (active) setPreview({ key, url, status: "loading" });
    }, (error: unknown) => {
      if (active) setPreview({ key, status: "error", message: error instanceof Error ? error.message : undefined });
    });
    return () => {
      active = false;
      if (activeCache === localCache) localCache.retain([]);
    };
  }, [activeCache, localCache, key, src]);
  function move(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const clamp = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 1000) / 1000;
    onChange({ x: clamp((event.clientX - box.left) / box.width), y: clamp((event.clientY - box.top) / box.height) });
  }
  return <>
    <p className="text-sm">Tocá o arrastrá sobre la foto para ubicar la marca.</p>
    <div className="relative grid min-h-24 place-items-center" aria-busy={status === "loading"}>
      <div className="relative w-fit max-w-full touch-none select-none"
        onPointerDown={(event) => {
          if (disabled || status !== "loaded" || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          move(event);
        }}
        onPointerMove={(event) => {
          if (!disabled && event.currentTarget.hasPointerCapture(event.pointerId)) move(event);
        }}>
        {imageSrc && status !== "error" && <img key={`${key}:${imageSrc}`} src={imageSrc} alt="Vista previa de la marca de agua" draggable={false}
          onError={() => setPreview({ key, url: src, status: imageSrc === src ? "error" : "loading" })}
          onLoad={() => setPreview({ key, url: imageSrc, status: "loaded" })}
          className={`block max-h-[54dvh] max-w-full cursor-crosshair rounded object-contain ${status === "loaded" ? "" : "invisible"}`} />}
        {marker && status === "loaded" && <span aria-hidden="true"
          className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_black]"
          style={{ left: `${marker.x * 100}%`, top: `${marker.y * 100}%` }} />}
      </div>
      {status === "loading" && <div role="status" className="absolute inset-0 flex items-center justify-center gap-3 text-sm">
        <span aria-hidden="true" className="size-5 rounded-full border-2 border-current/25 border-t-[var(--accent)] motion-safe:animate-spin" />
        Cargando vista previa…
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
