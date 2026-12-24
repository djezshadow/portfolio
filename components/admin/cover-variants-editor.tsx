"use client";

import { PhotoFileInput } from "@/components/admin/photo-file-input";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { listCoverVariants, saveCoverVariant } from "@/app/admin/cover-variant-actions";
import { coverVariants, type CoverVariant } from "@/lib/cover-variants";
import { compressImageForUpload } from "@/lib/compress-image";
import type { CoverSize } from "@/lib/selected-cover-sizes";

const universalSize = { width: 1920, height: 1920, ratio: "1:1" };
type CropSource = { url: string; label: string };
type Crop = { variant: CoverVariant; source: string; x: number; y: number; zoom: number };
const defaultFraming = { x: 50, y: 50, zoom: 100 };

export function CoverVariantsEditor({ owner, sizes, sources = [] }: {
  owner: string; sizes?: Record<"mobile" | "desktop", CoverSize>; sources?: CropSource[];
}) {
  const [saved, setSaved] = useState<{ variant: CoverVariant; url: string }[]>([]);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();

  const cropSources = [...new Map([...sources, ...saved.map(({ url, variant }) =>
    ({ url, label: `Portada guardada · ${coverVariants[variant].label}` }))].map((source) => [source.url, source])).values()];

  function dimensions(variant: CoverVariant) {
    return variant === "universal" ? universalSize : sizes?.[variant] ?? (variant === "mobile"
      ? { width: 1080, height: 1920, ratio: "9:16" }
      : { width: 1920, height: 1080, ratio: "16:9" });
  }

  async function save(variant: CoverVariant, input?: HTMLInputElement | null, framing?: Crop) {
    setBusy(true);
    setMessage("");
    try {
      const data = new FormData();
      data.set("variant", variant);
      if (framing) {
        const { width, height } = dimensions(variant);
        data.set("cropSource", framing.source);
        data.set("width", String(width));
        data.set("height", String(height));
        data.set("x", String(framing.x));
        data.set("y", String(framing.y));
        data.set("zoom", String(framing.zoom));
      } else if (input !== undefined) {
        const file = input?.files?.[0];
        if (!file) {
          setMessage("Elegí una imagen para subir.");
          return;
        }
        let image = await compressImageForUpload(file, { maxWidth: 1920, maxHeight: 1920, quality: 0.89, requireWebp: true });
        if (image.size > 3_500_000) image = await compressImageForUpload(file, { maxWidth: 1920, maxHeight: 1920, quality: 0.75, requireWebp: true });
        if (image.size > 3_500_000) {
          setMessage("Elegí una imagen más liviana.");
          return;
        }
        data.set("image", image);
      } else data.set("remove", "yes");
      const url = await saveCoverVariant(owner, data);
      const previousUrl = saved.find((item) => item.variant === variant)?.url;
      setSaved((current) => [...current.filter((item) => item.variant !== variant), ...(url ? [{ variant, url }] : [])]);
      if (input) {
        input.value = "";
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
      setCrop((current) => current && (current.variant === variant || current.source === previousUrl) ? null : current);
      setMessage(url ? "Portada guardada." : `Portada de ${coverVariants[variant].label.toLowerCase()} quitada. El sitio usará otra portada disponible.`);
      router.refresh();
    } catch {
      setMessage("No se pudo guardar el cambio. Verificá el archivo y probá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  return <details className="rounded-xl border border-[var(--glass-border)] p-3 text-left text-sm"
    onToggle={async (event) => {
      if (!event.currentTarget.open) return;
      try { setSaved(await listCoverVariants(owner)); }
      catch { setMessage("No se pudieron consultar las portadas guardadas."); }
    }}>
    <summary className="cursor-pointer font-medium">Portadas por dispositivo</summary>
    <p className="mt-2 text-xs text-[var(--ink-muted)]">
      Opcionales. Cada portada se guarda por separado en WebP. Conservá lo importante cerca del centro para los distintos recortes.
    </p>
    <a href="/plantillas/portada-adaptable.jsx" download className="mt-2 inline-block text-xs text-accent underline">Descargar generador de plantilla para Photoshop</a>
    <p className="mt-1 text-xs text-[var(--ink-muted)]">Ejecutalo en Archivo → Secuencias de comandos → Examinar. Genera un documento con guías para guardar como PSD.</p>
    <fieldset disabled={busy} className="mt-3 space-y-3">
      {(Object.keys(coverVariants) as CoverVariant[]).map((variant) => {
        const format = coverVariants[variant];
        const size = dimensions(variant);
        const installed = saved.find((item) => item.variant === variant);
        const initialSource = installed?.url ?? cropSources[0]?.url;
        const framing = crop?.variant === variant && cropSources.some(({ url }) => url === crop.source) ? crop : null;
        return (
        <div key={variant} className="space-y-1" data-cover-slot>
          <label className="block">{format.label} · {size.width} × {size.height} px ({size.ratio})
            <PhotoFileInput accept="image/jpeg,image/png,image/webp" aria-label={`Portada para ${format.label}`}
              className="mt-1 block w-full min-w-0 text-xs" />
          </label>
          <p className="text-xs text-[var(--ink-muted)]">{installed ? "Portada personalizada guardada" : "Usa la portada de respaldo"}</p>
          {installed && !framing && <img src={installed.url} alt={`Portada guardada para ${format.label}`}
            className="block max-h-40 max-w-full rounded-lg object-contain" />}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button type="button" className="min-h-9 underline" onClick={(event) =>
              void save(variant, event.currentTarget.closest("[data-cover-slot]")?.querySelector("input") ?? null)}>
              {installed ? "Reemplazar" : "Guardar"}
            </button>
            {initialSource && <button type="button" className="min-h-9 text-accent underline"
              onClick={() => setCrop(framing ? null : { variant, source: initialSource, ...defaultFraming })}>
              {framing ? "Cerrar encuadre" : "Adaptar imagen existente"}
            </button>}
            {installed && <button type="button" className="min-h-9 text-red-500 underline"
              onClick={() => void save(variant)}>Quitar esta variante</button>}
          </div>
          {framing && <div className="space-y-3 rounded-lg border border-[var(--glass-border)] p-3">
            <label className="block text-xs">Imagen de origen
              <select value={framing.source} onChange={(event) => setCrop({ ...framing, source: event.target.value })}
                className="mt-1 block w-full rounded border border-[var(--glass-border)] bg-[var(--bg)] p-2">
                {cropSources.map((source) => <option key={source.url} value={source.url}>{source.label}</option>)}
              </select>
            </label>
            <div className="mx-auto w-full max-w-64 overflow-hidden rounded-lg bg-neutral-900"
              style={{ aspectRatio: `${size.width} / ${size.height}` }}>
              <img src={framing.source} alt="Vista previa del encuadre" className="h-full w-full object-cover"
                style={{
                  objectPosition: `${framing.x}% ${framing.y}%`,
                  transformOrigin: `${framing.x}% ${framing.y}%`,
                  transform: `scale(${framing.zoom / 100})`,
                }} />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {(["x", "y"] as const).map((axis) => <label key={axis} className="block text-xs">
                {axis === "x" ? "Posición horizontal" : "Posición vertical"}
                <input type="range" min={0} max={100} value={framing[axis]} className="block w-full accent-[var(--accent)]"
                  onChange={(event) => setCrop({ ...framing, [axis]: Number(event.target.value) })} />
              </label>)}
            </div>
            <label className="block text-xs">
              Zoom · {framing.zoom} %
              <input type="range" min={100} max={300} value={framing.zoom} className="block w-full accent-[var(--accent)]"
                onChange={(event) => setCrop({ ...framing, zoom: Number(event.target.value) })} />
            </label>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button type="button" className="min-h-9 rounded-full bg-[var(--accent)] px-4 text-[var(--bg)]"
                onClick={() => void save(variant, undefined, framing)}>Guardar encuadre</button>
              <button type="button" className="min-h-9 underline"
                onClick={() => setCrop({ ...framing, ...defaultFraming })}>Restablecer encuadre</button>
            </div>
          </div>}
        </div>
        );
      })}
    </fieldset>
    {message && <p role="status" className="mt-2 text-xs">{message}</p>}
  </details>;
}
