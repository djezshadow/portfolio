"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { listCoverVariants, saveCoverVariant } from "@/app/admin/cover-variant-actions";
import { coverVariants, type CoverVariant } from "@/lib/cover-variants";
import { compressImageForUpload } from "@/lib/compress-image";

export function CoverVariantsEditor({ owner }: { owner: string }) {
  const [saved, setSaved] = useState<CoverVariant[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();

  async function save(variant: CoverVariant, input?: HTMLInputElement | null) {
    setBusy(true);
    setMessage("");
    try {
      const data = new FormData();
      data.set("variant", variant);
      if (input !== undefined) {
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
      await saveCoverVariant(owner, data);
      setSaved((current) => input ? [...new Set([...current, variant])] : current.filter((item) => item !== variant));
      if (input) input.value = "";
      setMessage(input ? "Portada guardada." : "Portada quitada.");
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
      {(Object.entries(coverVariants) as [CoverVariant, (typeof coverVariants)[CoverVariant]][]).map(([variant, format]) =>
        <div key={variant} className="space-y-1" data-cover-slot>
          <label className="block">{format.label} · {format.size}
            <input type="file" accept="image/jpeg,image/png,image/webp" aria-label={`Portada para ${format.label}`}
              className="mt-1 block w-full min-w-0 text-xs" />
          </label>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button type="button" className="min-h-9 underline" onClick={(event) =>
              void save(variant, event.currentTarget.closest("[data-cover-slot]")?.querySelector("input") ?? null)}>
              {saved.includes(variant) ? "Reemplazar" : "Guardar"}
            </button>
            {saved.includes(variant) && <button type="button" className="min-h-9 text-red-500 underline"
              onClick={() => void save(variant)}>Quitar</button>}
          </div>
        </div>
      )}
    </fieldset>
    {message && <p role="status" className="mt-2 text-xs">{message}</p>}
  </details>;
}
