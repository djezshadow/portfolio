"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { SubmitButton } from "@/components/admin/submit-button";
import { setPhotoHidden } from "./actions";

type Photo = { id: string; label: string; hidden: boolean; canUndo: boolean };

function PhotoVisibility({ photo, projectId }: { photo: Photo; projectId: string }) {
  return <form action={setPhotoHidden.bind(null, projectId, photo.id, !photo.hidden)}
    className="flex min-w-24 flex-wrap items-center justify-between gap-2">
    {photo.hidden && <span className="text-xs">Oculta</span>}
    {(!photo.hidden || photo.canUndo) && <SubmitButton>{photo.hidden ? "Deshacer" : "Ocultar"}</SubmitButton>}
  </form>;
}

export function ModeratorPhotoGrid({ photos, projectId, offset, total }: {
  photos: Photo[]; projectId: string; offset: number; total: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);
  const active = index === null ? null : photos[index];
  const buttonClass = "min-h-11 rounded-full border border-white/25 px-3 text-sm disabled:opacity-40";

  useLayoutEffect(() => {
    if (active && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [active]);

  function move(direction: number) {
    setFailedId(null);
    setIndex((current) => current === null ? null : Math.min(photos.length - 1, Math.max(0, current + direction)));
  }

  return <>
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {photos.map((photo, position) => <li key={photo.id} className="glass overflow-hidden rounded-xl">
        <button type="button" aria-label={`Ver en grande: ${photo.label}`}
          className="relative block w-full cursor-zoom-in focus-visible:outline-accent" onClick={() => {
            setIndex(position);
            setFailedId(null);
          }}>
          <img src={`/moderator/foto/${photo.id}`} alt={photo.label} loading="lazy" decoding="async"
            className={`aspect-[4/3] w-full object-contain ${photo.hidden ? "opacity-50" : ""}`} />
          <span aria-hidden="true" className="absolute bottom-2 right-2 rounded-full bg-black/75 px-2 py-1 text-xs text-white">Ampliar</span>
        </button>
        <div className="p-2 sm:p-3"><PhotoVisibility photo={photo} projectId={projectId} /></div>
      </li>)}
    </ul>
    <dialog ref={dialog} aria-label="Visor de fotos" onClose={() => setIndex(null)}
      className="fixed inset-0 m-auto h-[95dvh] max-h-none w-[min(96vw,76rem)] max-w-none overflow-hidden rounded-2xl border border-white/20 bg-neutral-950 text-white backdrop:bg-black/75"
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        move(event.key === "ArrowLeft" ? -1 : 1);
      }}>
      {active && index !== null && <div className="flex h-full min-h-0 flex-col">
        <header className="flex items-center justify-between gap-3 px-3 py-2">
          <p aria-live="polite" className="text-sm">Foto {offset + index + 1} de {total}</p>
          <button type="button" autoFocus className={buttonClass} onClick={() => dialog.current?.close()}>Cerrar</button>
        </header>
        <div className="relative grid min-h-0 flex-1 place-items-center bg-black">
          {failedId === active.id ? <p role="alert" className="px-4 text-center">No se pudo cargar esta foto.</p> :
            <img key={active.id} src={`/moderator/foto/${active.id}?size=large`} alt={active.label}
              onError={() => setFailedId(active.id)} className="absolute inset-0 h-full w-full object-contain" />}
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
          <div className="flex gap-2">
            <button type="button" className={buttonClass} disabled={index === 0} onClick={() => move(-1)}>← Anterior</button>
            <button type="button" className={buttonClass} disabled={index === photos.length - 1} onClick={() => move(1)}>Siguiente →</button>
          </div>
          <PhotoVisibility key={active.id} photo={active} projectId={projectId} />
        </footer>
      </div>}
    </dialog>
  </>;
}
