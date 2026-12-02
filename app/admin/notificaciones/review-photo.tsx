"use client";

import { ViewerSwipeHandle } from "@/components/viewer-swipe-handle";
import { VideoEmbed } from "@/components/video-embed";
import { getVideoThumbnail } from "@/lib/video-url";
import { useEffect, useRef, useState, useTransition } from "react";
import { WatermarkPreviewCache } from "@/components/admin/watermark-preview-cache";
import { useRouter } from "next/navigation";
import { reviewModeratorPhoto } from "../moderadores/actions";

export function ReviewPhoto({ id, label, title, version, reviewed, video }: {
  id: string; label: string; title: string; version: string; reviewed: boolean;
  video?: { provider: "youtube" | "vimeo" | null; id: string | null; vertical: boolean | null };
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [cache] = useState(() => new WatermarkPreviewCache());
  const [preview, setPreview] = useState<{ version: string; url: string }>();
  const button = "min-h-11 rounded-full border border-white/25 px-3 text-sm disabled:opacity-50";

  const thumbnail = video ? video.provider && video.id && getVideoThumbnail(video.provider, video.id) : `/api/media/${id}?w=320`;
  const item = video ? "video" : "foto";

  useEffect(() => () => cache.retain([]), [cache, id, version]);

  useEffect(() => {
    if (!open || video) return;
    let canceled = false;
    void cache.load(`/api/media/${id}?w=1600`).then((url) => {
      if (!canceled) setPreview({ version, url });
    }, () => {
      if (!canceled) setFailed(true);
    });
    return () => { canceled = true; };
  }, [cache, id, open, version, video]);

  function preparePhoto() {
    if (video) return;
    void cache.load(`/api/media/${id}?w=1600`).catch(() => {});
  }

  function decide(decision: "restore" | "keep" | "delete") {
    if (decision === "delete" && !window.confirm(video ? "¿Quitar este video del portfolio?" : "¿Borrar esta foto definitivamente?")) return;
    setError("");
    startTransition(async () => {
      try {
        if (await reviewModeratorPhoto(id, version, decision)) {
          dialog.current?.close();
        } else {
          setError("El contenido cambió desde que abriste la notificación.");
          router.refresh();
        }
      } catch {
        setError("No se pudo guardar la decisión. Probá de nuevo.");
      }
    });
  }

  return <>
    <button type="button" aria-label={`Ampliar ${item} de ${title}`}
      className="relative mb-3 block w-full cursor-zoom-in" onPointerEnter={preparePhoto} onFocus={preparePhoto} onClick={() => {
        setError("");
        setFailed(false);
        setOpen(true);
        dialog.current?.showModal();
      }}>
      {thumbnail ? <img src={thumbnail} alt={label} loading="lazy" className="aspect-[4/3] w-full object-contain" /> : <span className="grid aspect-[4/3] place-items-center">{label}</span>}
      <span className="absolute bottom-2 right-2 rounded-full bg-black/75 px-3 py-1 text-sm text-white">Ampliar</span>
    </button>
    <dialog ref={dialog} aria-label={`Revisar ${item} de ${title}`} onClose={() => setOpen(false)}
      className="fixed inset-0 m-auto h-[94dvh] max-h-none w-[min(96vw,72rem)] max-w-none overflow-hidden rounded-2xl border border-white/20 bg-neutral-950 text-white backdrop:bg-black/75">
      <div className="flex h-full flex-col">
        <ViewerSwipeHandle onClose={() => dialog.current?.close()} />
        <header className="flex items-center justify-between gap-3 px-3 py-2">
          <h2 className="min-w-0 break-words text-sm">{title}</h2>
          <button type="button" autoFocus className={button} onClick={() => dialog.current?.close()}>Cerrar</button>
        </header>
        <div className="relative grid min-h-0 flex-1 place-items-center bg-black">
          {open && (video ? (video.provider && video.id ? <div className="flex h-full w-full items-center justify-center [container-type:size]"><VideoEmbed provider={video.provider} videoId={video.id} vertical={video.vertical} fitViewer /></div> : <p>Video no disponible.</p>) : failed ? <p role="alert">No se pudo cargar la foto.</p> :
            preview?.version === version ? <img src={preview.url} alt={label} onError={() => setFailed(true)}
              className="absolute inset-0 h-full w-full object-contain" /> : <p role="status">Cargando foto…</p>)}
        </div>
        <footer className="space-y-2 p-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={pending} onClick={() => decide("restore")}>Restaurar</button>
            {!reviewed && <button type="button" className={button} disabled={pending} onClick={() => decide("keep")}>{video ? "Dejar oculto" : "Dejar oculta"}</button>}
            <button type="button" className={`${button} bg-red-800`} disabled={pending} onClick={() => decide("delete")}>{video ? "Quitar video" : "Borrar foto"}</button>
          </div>
          {pending && <p role="status" className="text-sm">Guardando…</p>}
          {error && <p role="alert" className="text-sm">{error}</p>}
        </footer>
      </div>
    </dialog>
  </>;
}
