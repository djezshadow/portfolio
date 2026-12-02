"use client";

import { useState, useTransition } from "react";
import { AlbumWatermarkEditor } from "@/app/admin/privado/watermark-editor";
import { modifyReviewedAlbumWatermark } from "@/app/admin/privado/actions";
import { modifyReviewedMediaWatermark } from "@/app/admin/proyectos/[id]/actions";
import { WatermarkOverrideForm, type WatermarkPhoto } from "@/components/admin/watermark-override-form";
import { PortfolioDialog } from "@/components/portfolio-dialog";
import { type WatermarkPoint } from "@/lib/watermark-point";
import { reviewWatermark } from "./watermark-actions";

export function ReviewWatermark({ kind, photo, label, title, version, preview, defaultPoint, defaultOpacity, defaultScale, canDiscard }: {
  kind: "project" | "private"; photo: WatermarkPhoto & { watermarkOpacity?: number | null; watermarkScale?: number | null }; label: string; title: string; version: string;
  preview: string; defaultPoint: WatermarkPoint; defaultOpacity: number; defaultScale: number; canDiscard: boolean;
}) {
  const [view, setView] = useState<"preview" | "edit">();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const button = "glass min-h-11 rounded-full px-4 text-sm disabled:opacity-50";

  function decide(decision: "accept" | "undo" | "discard") {
    if (decision === "discard" && !window.confirm("¿Dejar esta marca de agua fija y borrar el original? Después no vas a poder moverla ni quitarla.")) return;
    setError("");
    startTransition(async () => {
      try {
        const result = await reviewWatermark(kind, photo.id, version, decision);
        if (result.ok) setView(undefined);
        else setError("Esta notificación cambió. Recargá la página para volver a revisarla.");
      } catch {
        setError("No se pudo guardar la decisión. Probá de nuevo.");
      }
    });
  }

  return <>
    <button type="button" className="relative block w-full cursor-zoom-in" aria-label={`Revisar la marca de agua de ${label}`}
      onClick={() => { setError(""); setView("preview"); }}>
      <img src={preview} alt={label} loading="lazy" className="aspect-[4/3] w-full object-contain" />
      <span className="absolute bottom-2 right-2 rounded-full bg-black/75 px-3 py-1 text-sm text-white">Ampliar</span>
    </button>
    {view === "preview" && <PortfolioDialog wide title={`Marca de agua · ${title}`} onClose={() => setView(undefined)}>
      <img src={preview} alt={label} className="mx-auto max-h-[56dvh] w-full object-contain" />
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button type="button" className={button} disabled={pending} onClick={() => decide("accept")}>Aceptar</button>
        <button type="button" className={button} disabled={pending} onClick={() => decide("undo")}>Deshacer cambio</button>
        <button type="button" className={`${button} border border-red-500/50`} disabled={pending || !canDiscard}
          onClick={() => decide("discard")}>Aceptar y borrar original</button>
        {kind === "project" ? <button type="button" className={button} disabled={pending} onClick={() => setView("edit")}>Modificar</button>
          : !pending && <AlbumWatermarkEditor photos={[{ ...photo, alt: label, watermarkOpacity: photo.watermarkOpacity ?? null, watermarkScale: photo.watermarkScale ?? null }]} defaultPoint={defaultPoint} defaultOpacity={Math.max(25, defaultOpacity)} defaultScale={Math.max(6, defaultScale)} buttonLabel="Modificar"
            saveAction={modifyReviewedAlbumWatermark.bind(null, version)} />}
      </div>
      {!canDiscard && <p className="mt-2 text-sm">Para borrar el original, primero dejá una marca visible.</p>}
      {pending && <p role="status" className="mt-2 text-sm">Guardando…</p>}
      {error && <p role="alert" className="mt-2 text-sm">{error}</p>}
    </PortfolioDialog>}
    {view === "edit" && <WatermarkOverrideForm photos={[photo]} mediaId={photo.id} defaultOpacity={defaultOpacity} defaultScale={defaultScale}
      action={modifyReviewedMediaWatermark.bind(null, version)} onNavigate={() => {}} onClose={() => setView("preview")} />}
  </>;
}
