"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ViewerSwipeHandle } from "@/components/viewer-swipe-handle";
import { VideoEmbed } from "@/components/video-embed";
import { getVideoThumbnail } from "@/lib/video-url";
import { SubmitButton } from "@/components/admin/submit-button";
import { updateModeratorWatermark } from "@/app/admin/proyectos/[id]/actions";
import { WatermarkOverrideForm, type WatermarkPhoto } from "@/components/admin/watermark-override-form";
import { setPhotoHidden } from "./actions";
import { useWatermarkPreviewCache, watermarkNeighbors } from "@/components/admin/watermark-preview-cache";

type Photo = { watermark?: WatermarkPhoto; id: string; label: string; hidden: boolean; canUndo: boolean; videoProvider: "youtube" | "vimeo" | null; videoId: string | null; vertical: boolean | null };
const largePhoto = ({ id }: Photo) => `/moderator/foto/${id}?size=large`;

function PhotoVisibility({ photo, projectId, video }: { photo: Photo; projectId: string; video: boolean }) {
  return <form action={setPhotoHidden.bind(null, projectId, photo.id, !photo.hidden, video)}
    className="flex min-w-24 flex-wrap items-center justify-between gap-2">
    {photo.hidden && <span className="text-xs">{video ? "Oculto" : "Oculta"}</span>}
    {(!photo.hidden || photo.canUndo) && <SubmitButton>{photo.hidden ? "Deshacer" : "Ocultar"}</SubmitButton>}
  </form>;
}

export function ModeratorPhotoGrid({ photos, projectId, offset, total, video, defaultOpacity, defaultScale }: {
  defaultOpacity: number;
  defaultScale: number;
  photos: Photo[]; projectId: string; offset: number; total: number; video: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [watermarkId, setWatermarkId] = useState<string>();
  const [index, setIndex] = useState<number | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);
  const active = index === null ? null : photos[index];
  const source = !video && active ? largePhoto(active) : undefined;
  const cache = useWatermarkPreviewCache(source, source && index !== null ? watermarkNeighbors(photos, index).map(largePhoto) : []);
  const [preview, setPreview] = useState<{ source: string; url: string } | null>(null);
  useEffect(() => {
    if (!source) return;
    let canceled = false;
    cache.load(source).then((url) => {
      if (!canceled) setPreview({ source, url });
    }, () => {
      if (!canceled) setFailedId(active?.id ?? null);
    });
    return () => { canceled = true; };
  }, [source, cache, active?.id]);
  const editablePhotos = photos.flatMap(({ watermark }) => watermark ? [watermark] : []);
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
      {photos.map((photo, position) => {
        const thumb = video ? photo.videoProvider && photo.videoId && getVideoThumbnail(photo.videoProvider, photo.videoId) : `/moderator/foto/${photo.id}`;
        return <li key={photo.id} className="glass overflow-hidden rounded-xl">
        <button type="button" aria-label={`Ver en grande: ${photo.label}`}
          className="relative block w-full cursor-zoom-in focus-visible:outline-accent" onClick={() => {
            setIndex(position);
            setFailedId(null);
          }}>
          {thumb ? <img src={thumb} alt={photo.label} loading="lazy" decoding="async"
            className={`aspect-[4/3] w-full object-contain ${photo.hidden ? "opacity-50" : ""}`} /> : <span className="grid aspect-[4/3] place-items-center">{photo.label}</span>}
          <span aria-hidden="true" className="absolute bottom-2 right-2 rounded-full bg-black/75 px-2 py-1 text-xs text-white">{video ? "Ver video" : "Ampliar"}</span>
        </button>
        <div className="space-y-2 p-2 sm:p-3">
          <PhotoVisibility photo={photo} projectId={projectId} video={video} />
          {photo.watermark && !photo.watermark.permanent && <button type="button" className="glass min-h-11 w-full rounded-full px-3 text-sm"
            onClick={() => setWatermarkId(photo.id)}>Editar marca de agua</button>}
        </div>
      </li>; })}
    </ul>
    <dialog ref={dialog} aria-label={video ? "Visor de videos" : "Visor de fotos"} onClose={() => { setIndex(null); setPreview(null); }}
      className="fixed inset-0 m-auto h-[95dvh] max-h-none w-[min(96vw,76rem)] max-w-none overflow-hidden rounded-2xl border border-white/20 bg-neutral-950 text-white backdrop:bg-black/75"
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        move(event.key === "ArrowLeft" ? -1 : 1);
      }}>
      {active && index !== null && <div className="flex h-full min-h-0 flex-col">
        <ViewerSwipeHandle onClose={() => dialog.current?.close()} />
        <header className="flex items-center justify-between gap-3 px-3 py-2">
          <p aria-live="polite" className="text-sm">{video ? "Video" : "Foto"} {offset + index + 1} de {total}</p>
          <button type="button" autoFocus className={buttonClass} onClick={() => dialog.current?.close()}>Cerrar</button>
        </header>
        <div className="relative grid min-h-0 flex-1 place-items-center bg-black">
          {video ? (active.videoProvider && active.videoId ? <div className="flex h-full w-full items-center justify-center [container-type:size]">
            <VideoEmbed key={active.id} provider={active.videoProvider} videoId={active.videoId} vertical={active.vertical} fitViewer />
          </div> : <p>Video no disponible.</p>) : failedId === active.id ? <p role="alert" className="px-4 text-center">No se pudo cargar esta foto.</p> :
            preview?.source === source && preview ? <img key={active.id} src={preview.url} alt={active.label}
              onError={() => setFailedId(active.id)} className="absolute inset-0 h-full w-full object-contain" /> : <p role="status">Cargando foto…</p>}
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
          <div className="flex gap-2">
            <button type="button" className={buttonClass} disabled={index === 0} onClick={() => move(-1)}>← Anterior</button>
            <button type="button" className={buttonClass} disabled={index === photos.length - 1} onClick={() => move(1)}>Siguiente →</button>
          </div>
          <PhotoVisibility key={active.id} photo={active} projectId={projectId} video={video} />
        </footer>
      </div>}
    </dialog>
    {watermarkId && <WatermarkOverrideForm moderator photos={editablePhotos} mediaId={watermarkId} action={updateModeratorWatermark}
      defaultOpacity={defaultOpacity} defaultScale={defaultScale}
      onNavigate={setWatermarkId} onClose={() => setWatermarkId(undefined)} />}
  </>;
}
