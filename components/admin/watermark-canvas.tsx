"use client";

import { useEffect, useState } from "react";
import type { WatermarkPoint } from "@/lib/watermark-point";
import type { WatermarkPreviewCache } from "./watermark-preview-cache";

export function WatermarkCanvas({ src, point, marker, disabled, onChange, cache }: {
  src: string; point: WatermarkPoint; marker?: WatermarkPoint | null; disabled?: boolean;
  onChange: (point: WatermarkPoint) => void;
  cache?: WatermarkPreviewCache;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const [cached, setCached] = useState<{ src: string; url: string }>();
  const imageSrc = !cache ? src : cached?.src === src ? cached.url : failedSrc === src ? src : undefined;
  useEffect(() => {
    if (!cache) return;
    let active = true;
    cache.load(src).then((url) => {
      if (active) setCached({ src, url });
    }, () => {
      if (active) setFailedSrc(src);
    });
    return () => { active = false; };
  }, [cache, src]);
  function move(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const clamp = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 1000) / 1000;
    onChange({ x: clamp((event.clientX - box.left) / box.width), y: clamp((event.clientY - box.top) / box.height) });
  }
  return <>
    <p className="text-sm">Tocá o arrastrá sobre la foto para ubicar la marca.</p>
    <div className="grid place-items-center">
      <div className="relative w-fit max-w-full touch-none select-none"
        onPointerDown={(event) => {
          if (disabled || failedSrc === src || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          move(event);
        }}
        onPointerMove={(event) => {
          if (!disabled && event.currentTarget.hasPointerCapture(event.pointerId)) move(event);
        }}>
        {imageSrc && <img src={imageSrc} alt="Vista previa de la marca de agua" draggable={false}
          onError={() => setFailedSrc(src)} onLoad={() => setFailedSrc(undefined)}
          className="block max-h-[54dvh] max-w-full cursor-crosshair rounded object-contain" />}
        {imageSrc && marker && failedSrc !== src && <span aria-hidden="true"
          className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_black]"
          style={{ left: `${marker.x * 100}%`, top: `${marker.y * 100}%` }} />}
      </div>
    </div>
    {failedSrc === src && <p role="alert">No se pudo cargar la vista previa.</p>}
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
