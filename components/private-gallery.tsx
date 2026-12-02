"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PrivateAlbumPhotoCache } from "@/lib/private-album-photo-cache";
import { ViewerSwipeHandle } from "./viewer-swipe-handle";
import { PhotoSwipe, useTouchPhotoSwipe } from "./photo-swipe";
import type { PrivateAlbumGallery } from "@/lib/private-album-gallery";

export function PrivateGallery({ photos: allPhotos, groups, en, token }: PrivateAlbumGallery & { en: boolean; token?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [groupId, setGroupId] = useState<string | null | undefined>();
  const group = groups.find(({ id }) => id === groupId);
  const choosingGroup = groups.length > 0 && groupId !== null && !group;
  const photos = useMemo(() => groups.length ? allPhotos.filter((photo) => photo.groupId === groupId) : allPhotos,
    [allPhotos, groupId, groups.length]);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const touchSwipe = useTouchPhotoSwipe();
  const active = photos[index] ?? photos[0];
  const cache = useMemo(() => new PrivateAlbumPhotoCache(token), [token]);

  useEffect(() => {
    const clear = () => cache.clear();
    window.addEventListener("pagehide", clear);
    return () => {
      window.removeEventListener("pagehide", clear);
      clear();
    };
  }, [cache]);

  useEffect(() => {
    if (!active) return;
    const neighbors: string[] = [];
    for (let distance = 1; distance <= Math.min(5, Math.floor(photos.length / 2)); distance++) {
      neighbors.push(photos[(index + distance) % photos.length].id);
      const previous = photos[(index + photos.length - distance) % photos.length].id;
      if (previous !== neighbors.at(-1)) neighbors.push(previous);
    }

    void cache.prefetchAfter(active.id, neighbors);
  }, [active, cache, index, photos]);

  const ungroupedLabel = en ? "Unsorted photos" : "Fotos sin subálbum";
  function chooseGroup(id?: string | null) {
    setIndex(0);
    setGroupId(id);
  }

  if (choosingGroup) {
    const counts = new Map<string | null, number>();
    for (const photo of allPhotos) counts.set(photo.groupId, (counts.get(photo.groupId) ?? 0) + 1);
    const entries = counts.has(null) ? [...groups, { id: null, name: ungroupedLabel }] : groups;
    return <ul className="grid gap-3 sm:grid-cols-2">
      {entries.map(({ id, name }) => <li key={id ?? "ungrouped"}>
        <button type="button" onClick={() => chooseGroup(id)} className="glass flex min-h-14 w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left hover:text-accent">
          <span className="break-words [overflow-wrap:anywhere]">{name}</span>
          <span className="shrink-0 text-sm">{counts.get(id) ?? 0} {en ? "photos" : "fotos"}</span>
        </button>
      </li>)}
    </ul>;
  }
  const label = (i: number) => en ? `Photo ${i + 1}` : `Foto ${i + 1}`;
  const move = (step: number) => setIndex((current) => (current + step + photos.length) % photos.length);
  return <>
    {groups.length > 0 && <div className="space-y-2">
      <button type="button" className="min-h-11 text-sm underline underline-offset-4" onClick={() => chooseGroup()}>
        <span aria-hidden="true">← </span>{en ? "Subalbums" : "Subálbumes"}
      </button>
      <h2 className="break-words font-display text-2xl">{group?.name ?? ungroupedLabel}</h2>
    </div>}
    {!active ? <p>{en ? "This album is empty." : "Este álbum todavía está vacío."}</p> : <>
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {photos.map((photo, i) => <button key={photo.id} type="button" aria-label={photo.alt || label(i)}
        className="glass overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-accent"
        onClick={() => { setIndex(i); setOpen(true); dialog.current?.showModal(); }}>
        <img src={`/api/album-photo/${photo.id}?thumb=1`} alt={photo.alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
      </button>)}
    </div>
    <dialog ref={dialog} onClose={() => setOpen(false)} aria-label={en ? "Photo viewer" : "Visor de fotos"}
      className="m-auto w-[min(96vw,72rem)] rounded-2xl bg-neutral-950 p-4 text-white backdrop:bg-black/80"
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          move(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}>
      <ViewerSwipeHandle onClose={() => dialog.current?.close()} />
      <div className="flex justify-end">
        <button type="button" autoFocus onClick={() => dialog.current?.close()} className="rounded px-3 py-2">{en ? "Close" : "Cerrar"}</button>
      </div>
      {open && (touchSwipe ? <div className="relative h-[min(62dvh,100vw)] bg-black">
        <PhotoSwipe ids={photos.map((photo) => photo.id)} index={index} onIndex={setIndex}
          render={(position) => <PrivatePhoto id={photos[position].id} alt={photos[position].alt || label(position)}
            en={en} cache={cache} fill />} />
      </div> : <PrivatePhoto key={active.id} id={active.id} alt={active.alt || label(index)} en={en} cache={cache} />)}
      <div className="mt-2 flex items-center justify-between">
        <button type="button" disabled={photos.length < 2} onClick={() => move(-1)} className="rounded px-3 py-2 disabled:opacity-40">{en ? "Previous" : "Anterior"}</button>
        <span aria-live="polite">{index + 1} / {photos.length}</span>
        <button type="button" disabled={photos.length < 2} onClick={() => move(1)} className="rounded px-3 py-2 disabled:opacity-40">{en ? "Next" : "Siguiente"}</button>
      </div>
    </dialog>
    </>}
  </>;
}


function PrivatePhoto({ id, alt, en, cache, fill = false }: {
  id: string;
  alt: string;
  en: boolean;
  cache: PrivateAlbumPhotoCache;
  fill?: boolean;
}) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const canvas = useRef<HTMLCanvasElement>(null);
  const src = `/api/album-photo/${id}`;

  useEffect(() => {
    let cancelled = false;
    async function draw() {
      try {
        const photo = await cache.load(id);
        if (cancelled) return;
        const bitmap = await createImageBitmap(photo);
        try {
          if (cancelled) return;
          const element = canvas.current;
          const context = element?.getContext("2d");
          if (!element || !context) throw new Error("Canvas unavailable");
          element.width = bitmap.width;
          element.height = bitmap.height;
          context.drawImage(bitmap, 0, 0);
          setStatus("loaded");
        } finally {
          bitmap.close();
        }
      } catch {
        if (!cancelled) setStatus("error");
      }
    }
    void draw();
    return () => { cancelled = true; };
  }, [cache, id]);

  return <div className={`relative grid place-items-center ${fill ? "h-full" : "min-h-32"}`} aria-busy={status === "loading"}>
    <canvas key={id} ref={canvas} aria-hidden="true"
      className={`mx-auto w-full object-contain ${fill ? "absolute inset-0 h-full" : "max-h-[72dvh]"} ${status === "loaded" ? "" : "invisible"}`} />
    {status !== "error" && <img src={src} draggable={false} alt={alt}
      className={`absolute inset-0 h-full w-full object-contain ${status === "loaded" ? "opacity-0" : ""}`} />}
    {status === "error" && <p role="status" className="absolute">{en ? "Photo unavailable." : "No se pudo cargar la foto."}</p>}
  </div>;
}
