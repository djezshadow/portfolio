"use client";

import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence, useIsPresent, useReducedMotion } from "framer-motion";
import Image from "next/image";
import { ViewerSwipeHandle } from "./viewer-swipe-handle";
import { VideoEmbed } from "./video-embed";
import { LockedProjectVideo } from "./locked-project-video";
import { AdminEditLink } from "./admin-edit-link";
import { MediaTitleEdit } from "./media-title-edit";
import { LightboxPhotoActions } from "./admin/lightbox-photo-actions";
import { formatWorkDate } from "@/lib/work-date";
import { getVideoThumbnail } from "@/lib/video-url";
import { ProtectedCover } from "./protected-cover";
import { ProgressiveImage } from "./progressive-image";
import { ExifHud } from "./exif-hud";
import { PhotoSwipe, useTouchPhotoSwipe } from "./photo-swipe";

// Ancho tope para la vista grande del lightbox. Antes se pedía la imagen
// a resolución ORIGINAL (podía ser 6000px+ de una cámara) — eso hacía que
// el server tuviera que procesar y mandar un archivo enorme cada vez.
// 2000px ya se ve nítido a pantalla completa y es mucho más rápido de
// generar (watermark incluido) y de transferir.
const LIGHTBOX_WIDTH = 2000;

type MediaItem = {
  id: string;
  type: "image" | "video";
  url: string;
  videoProvider?: "youtube" | "vimeo" | null;
  videoVertical?: boolean | null;
  videoVisibility?: string;
  videoId?: string | null;
  groupId?: string | null;
  bakedThumbUrl?: string | null;
  bakedFullUrl?: string | null;
  /// EXIF cargado a mano (opcional) — si hay al menos un campo, se
  /// muestra el HUD tipo visor de cine sobre la foto.
  exifCamera?: string | null;
  exifAperture?: string | null;
  exifShutterSpeed?: string | null;
  exifIso?: string | null;
  exifFps?: string | null;
  /// Alt ya resuelto en el idioma correspondiente (lo arma el llamador,
  /// que es quien sabe el locale) — pedido: "descripción de
  /// accesibilidad a cada foto".
  alt?: string;
  photoTitle?: string | null;
  photoTitleEn?: string | null;
  videoTitle?: string | null;
  videoTitleEn?: string | null;
};

type MediaGroupInfo = { id: string; name: string; coverToken?: string | null; workDate?: string; editHref?: string; locked?: boolean };
const scrollLocks = new Set<symbol>();

type LightboxProject = {
  title: string;
  role: string | null;
  description: string | null;
  collaboratorName?: string | null;
  dateLabel?: string | null;
  editHref?: string;
  activeAlbum?: MediaGroupInfo;
  relatedNotice?: (item: MediaItem, albumId?: string) => React.ReactNode;
  media: MediaItem[];
  /// Subcategorías del proyecto (item #13), ya en el orden en que se
  /// definieron. Si hay al menos una, el lightbox arranca mostrando un
  /// selector de subcategorías en vez de ir directo a las fotos.
  groups?: MediaGroupInfo[];
};

/// Reordena la media agrupándola por subcategoría (en el orden de
/// `groups`), dejando la que no tiene grupo al final. Devuelve también,
/// por cada índice, el nombre de grupo a mostrar como separador (solo en
/// el primer ítem de cada grupo). Se usa en el modo "todas las fotos".
function groupMedia(media: MediaItem[], groups: MediaGroupInfo[]) {
  if (groups.length === 0) return { ordered: media, labelForIndex: new Map<number, string>() };

  const byGroup = new Map<string, MediaItem[]>();
  const ungrouped: MediaItem[] = [];
  for (const m of media) {
    if (m.groupId && groups.some((g) => g.id === m.groupId)) {
      const list = byGroup.get(m.groupId) ?? [];
      list.push(m);
      byGroup.set(m.groupId, list);
    } else {
      ungrouped.push(m);
    }
  }

  const ordered: MediaItem[] = [];
  const labelForIndex = new Map<number, string>();
  for (const g of groups) {
    const items = byGroup.get(g.id);
    if (!items || items.length === 0) continue;
    labelForIndex.set(ordered.length, g.name);
    ordered.push(...items);
  }
  if (ungrouped.length > 0) {
    if (ordered.length > 0) labelForIndex.set(ordered.length, "—");
    ordered.push(...ungrouped);
  }

  return { ordered, labelForIndex };
}

export function ProjectLightbox({
  project,
  onClose,
  en = false,
}: {
  project: LightboxProject;
  onClose: () => void;
  en?: boolean;
}) {
  const groups = project.groups ?? [];
  // null = mostrando el selector de subcategorías (item #13: "que se
  // creen como un cuadro nuevo"). "all" = viendo todas las fotos juntas.
  // Un id = viendo solo esa subcategoría. Si el proyecto no tiene
  // subcategorías, arranca directo en "all" — comportamiento de siempre.
  const [activeGroupId, setActiveGroupId] = useState<string | "all" | null>(
    groups.length > 0 ? null : "all"
  );
  const activeAlbum = project.activeAlbum ?? groups.find(({ id }) => id === activeGroupId);
  const [requestedIndex, setIndex] = useState(0);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [direction, setDirection] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const activeThumbnailRef = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();
  const isPresent = useIsPresent();
  const touchSwipe = useTouchPhotoSwipe();

  // Antes acá se hacía setZoomed(false) — por eso cada vez que tocabas
  // una flechita el visor "saltaba" fuera de pantalla completa. Ahora el
  // estado de zoom NO se toca al cambiar de foto: si estabas en pantalla
  // completa, seguís en pantalla completa viendo la siguiente/anterior.
  function goTo(next: number) {
    if (next === index) return;
    setDirection(next > index ? 1 : -1);
    setIndex(next);
  }
  function goNext() {
    setDirection(1);
    setIndex((index + 1) % media.length);
  }
  function goPrev() {
    setDirection(-1);
    setIndex((index - 1 + media.length) % media.length);
  }

  function selectGroup(id: string | "all") {
    setActiveGroupId(id);
    setIndex(0);
    setZoomed(false);
  }

  const rawMedia = activeGroupId === "all" || activeGroupId === null
    ? project.media
    : project.media.filter((m) => m.groupId === activeGroupId);
  const { ordered: media, labelForIndex } = groupMedia(
    rawMedia.filter((item) => !removedIds.includes(item.id)),
    activeGroupId === "all" ? groups : []
  );
  const index = Math.min(requestedIndex, Math.max(0, media.length - 1));
  const current = media[index];
  const showingPicker = activeGroupId === null;

  function renderMedia(item: MediaItem | undefined, active = true) {
    if (item?.videoVisibility === "locked") {
      return <div className="h-full p-2 sm:p-6"><LockedProjectVideo en={en} kind={item.type === "image" ? "photo" : "video"} inViewer /></div>;
    }
    return item?.type === "video" && item.videoProvider && item.videoId ? (
      <div className="flex h-full w-full items-center justify-center p-2 [container-type:size] sm:p-6">
        {active ? <VideoEmbed key={item.id} provider={item.videoProvider} videoId={item.videoId} vertical={item.videoVertical}
          title={project.title} fitViewer /> : <span aria-hidden="true" className="text-white">▶</span>}
      </div>
    ) : item?.url ? (
      <button type="button" onClick={() => setZoomed((z) => !z)} aria-label={zoomed ? "Achicar foto" : "Ampliar foto"}
        className={`absolute inset-0 w-full ${zoomed ? "cursor-zoom-out" : "cursor-zoom-in"}`}>
        <ProgressiveImage
          key={item.id}
          src={item.bakedFullUrl || `/api/media/${item.id}?w=${LIGHTBOX_WIDTH}`}
          alt={item.alt || project.title}
          priority={active}
          className="absolute inset-0"
          imgClassName="h-full w-full object-contain"
        />
        <ExifHud
          camera={item.exifCamera}
          aperture={item.exifAperture}
          shutterSpeed={item.exifShutterSpeed}
          iso={item.exifIso}
          fps={item.exifFps}
        />
      </button>
    ) : null;
  }

  function closeStep() {
    if (zoomed) setZoomed(false);
    else if (!showingPicker && groups.length) setActiveGroupId(null);
    else onClose();
  }

  useEffect(() => {
    if (!isPresent) return;
    const trigger = document.activeElement;
    const lock = Symbol();
    scrollLocks.add(lock);
    document.body.setAttribute("data-lightbox-open", "true");
    closeRef.current?.focus({ preventScroll: true });
    function release() {
      scrollLocks.delete(lock);
      if (!scrollLocks.size) document.body.removeAttribute("data-lightbox-open");
    }
    window.addEventListener("pagehide", release);
    return () => {
      window.removeEventListener("pagehide", release);
      release();
      if (!scrollLocks.size && trigger instanceof HTMLElement && trigger.isConnected) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [isPresent]);

  useEffect(() => {
    if (!isPresent) return;
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) onClose();
    }
    window.addEventListener("popstate", onClose);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("popstate", onClose);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [isPresent, onClose]);

  useEffect(() => {
    if (!isPresent) return;
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof Element && e.target.closest("dialog[open]")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeStep();
      } else if (e.key === "Tab") {
        const controls = [...(dialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], iframe") ?? [])].filter((item) => !item.closest("[inert]"));
        const first = controls.at(0);
        const last = controls.at(-1);
        if (!first || !last) return;
        if (e.shiftKey && (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !dialogRef.current?.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      } else if (!showingPicker && media.length > 1 && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        e.preventDefault();
        if (e.key === "ArrowRight") goNext();
        else goPrev();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isPresent, index, media.length, groups.length, onClose, showingPicker, zoomed]);

  useEffect(() => {
    if (showingPicker || media.length < 2) return;
    const indexes = new Set<number>();
    for (let distance = 1; distance <= Math.min(5, media.length - 1); distance++) {
      indexes.add((index + distance) % media.length);
      indexes.add((index - distance + media.length) % media.length);
    }
    for (const nearby of indexes) {
      const item = media[nearby];
      if (item?.type !== "image" || item.videoVisibility === "locked") continue;
      const image = new window.Image();
      image.fetchPriority = "low";
      image.src = item.bakedFullUrl || `/api/media/${item.id}?w=${LIGHTBOX_WIDTH}`;
    }
  }, [media, index, showingPicker]);

  useEffect(() => {
    if (!zoomed && !showingPicker) {
      activeThumbnailRef.current?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "instant" });
    }
  }, [index, showingPicker, zoomed]);

  return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ opacity: { duration: 0.2 } }}
        className={`fixed inset-0 z-[200] flex items-center justify-center bg-black/90 transition-[padding] duration-300 ${zoomed ? "" : "p-2 sm:p-6"} ${isPresent ? "" : "pointer-events-none"}`}
        inert={!isPresent}
        onClick={onClose}
      >
        <motion.div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={project.title}
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{
            opacity: 1,
            scale: 1,
            width: "100%",
            height: zoomed ? "100%" : "min(95dvh, 100%)",
            maxWidth: zoomed ? "100%" : "72rem",
            borderRadius: zoomed ? 0 : 16,
          }}
          exit={{ opacity: 0, scale: 0.94 }}
          // OJO con esto: acá NO usamos la prop `layout` de Framer Motion.
          // `layout` anima el tamaño con el sistema FLIP, que — cuando la
          // caja "chica" (centrada) y la caja "pantalla completa" tienen
          // relación de aspecto distinta — compensa con una escala NO
          // uniforme (distinta en X e Y) para que la transición se vea
          // pareja un instante. Ese es justo el motivo del bug reportado
          // ("se ensancha la imagen"): esa escala se aplica a TODO lo de
          // adentro, estirando la foto. Animando `width`/`height` como
          // valores de CSS reales (no con `layout`), el navegador
          // simplemente reacomoda el contenido con `object-contain` en
          // cada cuadro — la imagen nunca se deforma, pase lo que pase.
          transition={{
            opacity: { duration: 0.2 },
            scale: { type: "spring", stiffness: 300, damping: 26 },
            width: { duration: 0.35, ease: [0.32, 0.72, 0, 1] },
            height: { duration: 0.35, ease: [0.32, 0.72, 0, 1] },
            maxWidth: { duration: 0.35, ease: [0.32, 0.72, 0, 1] },
            borderRadius: { duration: 0.3 },
          }}
          onClick={(e) => e.stopPropagation()}
          className={
            zoomed
              ? "relative flex flex-col overflow-hidden bg-black"
              : "glass relative flex flex-col overflow-hidden"
          }
        >
          {(showingPicker || current?.type !== "image" || media.length < 2) && (
            <ViewerSwipeHandle onClose={onClose} />
          )}
          {/* La cruz vive en su propia franja, separada del video/foto —
              así nunca choca con el botón de calidad de YouTube ni nada
              que esté dentro del reproductor. En modo zoom flota encima
              de la imagen en vez de ocupar su propia franja, para no
              robarle espacio a la foto. */}
          <div
            className={
              zoomed
                ? "absolute right-3 top-3 z-10 flex items-center justify-end gap-2"
                : "flex shrink-0 items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-3"
            }
          >
            {!zoomed &&
              (showingPicker ? (
                <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                  {project.title}
                </span>
              ) : (
                <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                  {media.length > 1 ? `${index + 1} / ${media.length}` : !media.length ? (en ? "No more photos" : "No quedan fotos") : ""}
                </span>
              ))}
            {!showingPicker && project.editHref && current?.type === "image" && current.videoVisibility !== "locked" && (
              <LightboxPhotoActions key={current.id} id={current.id} fullscreen={zoomed} onDone={(id) => {
                setRemovedIds((previous) => [...previous, id]);
                setIndex((previous) => Math.min(previous, Math.max(0, media.length - 2)));
                if (media.length === 1) setZoomed(false);
              }} />
            )}
            {!zoomed && !showingPicker && current && project.editHref && <MediaTitleEdit key={`title-${current.id}`} id={current.id}
              type={current.type} title={current.type === "image" ? current.photoTitle : current.videoTitle}
              titleEn={current.type === "image" ? current.photoTitleEn : current.videoTitleEn} />}
            <button
              ref={closeRef}
              onClick={closeStep}
              data-cursor="magnetic"
              aria-label={zoomed ? "Achicar" : !showingPicker && groups.length > 0 ? "Volver a subcategorías" : "Cerrar"}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl text-white transition-colors hover:bg-black/70 ${zoomed ? "bg-black/30" : "bg-black/50"}`}
            >
              ×
            </button>
          </div>
          {!zoomed && !showingPicker && current && current.videoVisibility !== "locked" && project.relatedNotice && (
            <div className="shrink-0 px-3 [&:empty]:hidden">{project.relatedNotice(current, activeAlbum?.id)}</div>
          )}

          {showingPicker ? (
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl">{project.title}</h2>
                {project.editHref && <AdminEditLink href={project.editHref} label="Editar proyecto" inline />}
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {groups.map((g) => {
                  if (g.locked) return <div key={g.id} className="relative min-w-0">
                    <LockedProjectVideo en={en} kind="album" />
                    <p className="mt-2 text-sm">{g.name}</p>
                    {g.editHref && <AdminEditLink href={g.editHref} label={`Editar subcategoría: ${g.name}`} />}
                  </div>;
                  const groupMediaList = project.media.filter((m) => m.groupId === g.id);
                  const firstPhoto = groupMediaList.find((m) => m.type === "image" && m.videoVisibility !== "locked");
                  const fallbackCover =
                    firstPhoto?.bakedThumbUrl || (firstPhoto ? `/api/media/${firstPhoto.id}?w=800` : null);
                  return (
                    <div key={g.id} className="relative min-w-0">
                    <button
                      onClick={() => selectGroup(g.id)}
                      data-cursor="magnetic"
                      className="group w-full text-left"
                    >
                      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black/20">
                        {g.coverToken ? (
                          <ProtectedCover token={g.coverToken} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                        ) : fallbackCover && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={fallbackCover}
                            alt={g.name}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        )}
                      </div>
                      <p className="mt-2 font-mono text-sm">{g.name}</p>
                      <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                        {groupMediaList.length} foto{groupMediaList.length !== 1 ? "s" : ""}
                      </p>
                      {g.workDate && <time dateTime={g.workDate} className="block font-mono text-xs text-[var(--ink-muted)]">
                        {formatWorkDate(g.workDate, en ? "en" : "es")}
                      </time>}
                    </button>
                    {g.editHref && <AdminEditLink href={g.editHref} label={`Editar subcategoría: ${g.name}`} />}
                    </div>
                  );
                })}

                {project.media.some((m) => !m.groupId) && (
                  <button
                    onClick={() => selectGroup("all")}
                    data-cursor="magnetic"
                    className="group text-left"
                  >
                    <div className="flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl bg-black/20">
                      <span className="font-mono text-xs text-[var(--ink-muted)]">Ver todo</span>
                    </div>
                    <p className="mt-2 font-mono text-sm">Todas las fotos</p>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="relative min-h-0 flex-1 bg-black">
              {touchSwipe ? <PhotoSwipe key={activeGroupId ?? "all"} ids={media.map((item) => item.id)} index={index}
                onIndex={goTo} render={(position, active) => renderMedia(media[position], active)} /> : <motion.div
                className="absolute inset-0 touch-pan-y bg-black"
                drag={media.length > 1 && current?.type === "image" ? "x" : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.6}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60 || info.velocity.x < -500) {
                    goNext();
                  } else if (info.offset.x > 60 || info.velocity.x > 500) {
                    goPrev();
                  }
                }}
              >
                <AnimatePresence mode="popLayout" custom={direction} initial={false}>
                  <motion.div
                    key={current?.id}
                    custom={direction}
                    variants={{
                      enter: (step: number) => ({ opacity: 0, x: reduceMotion ? 0 : step * 48 }),
                      active: { opacity: 1, x: 0 },
                      exit: (step: number) => ({ opacity: 0, x: reduceMotion ? 0 : step * -48 }),
                    }}
                    initial="enter"
                    animate="active"
                    exit="exit"
                    transition={{
                      x: { type: "spring", stiffness: 340, damping: 32 },
                      opacity: { duration: 0.2 },
                    }}
                    className="absolute inset-0"
                  >
                    {renderMedia(current)}
                  </motion.div>
                </AnimatePresence>
              </motion.div>}

                {media.length > 1 && (
                  <>
                    {current?.type === "image" && (
                      <ViewerSwipeHandle aboveNextArrow onClose={onClose}
                        onHorizontal={(step) => { if (step === 1) goNext(); else goPrev(); }} />
                    )}
                    <button
                      onClick={goPrev}
                      data-cursor="magnetic"
                      aria-label="Anterior"
                      className={`absolute left-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-white hover:bg-black/70 sm:left-4 ${zoomed ? "bg-black/30" : "bg-black/50"}`}
                    >
                      ←
                    </button>
                    <button
                      onClick={goNext}
                      data-cursor="magnetic"
                      aria-label="Siguiente"
                      className={`absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-white hover:bg-black/70 sm:right-4 ${zoomed ? "bg-black/30" : "bg-black/50"}`}
                    >
                      →
                    </button>
                  </>
                )}
              </div>

              {!zoomed && media.length > 1 && (
                <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto p-3">
                  {media.map((m, i) => (
                    <div key={m.id} className="flex shrink-0 items-center gap-1.5">
                      {labelForIndex.has(i) && (
                        <span className="ml-1 whitespace-nowrap font-mono text-[10px] text-[var(--ink-muted)]">
                          {labelForIndex.get(i)}
                        </span>
                      )}
                      <button
                        ref={i === index ? activeThumbnailRef : undefined}
                        onClick={() => goTo(i)}
                        data-cursor="magnetic"
                        aria-label={m.type === "image" ? `${project.title} — ${i + 1}` : `${project.title} — video ${i + 1}`}
                        aria-current={i === index ? "true" : undefined}
                        className="relative h-12 w-16 shrink-0 overflow-hidden rounded-md"
                        style={{ outline: i === index ? "2px solid var(--accent)" : "none" }}
                      >
                        {m.videoVisibility === "locked" ? (
                          <span className="grid h-full w-full place-items-center bg-black/55 text-white"
                            aria-label={en ? "Coming soon" : "Próximamente"}>🔒</span>
                        ) : m.type === "image" ? (
                          <Image
                            src={m.bakedThumbUrl || `/api/media/${m.id}?w=160`}
                            alt=""
                            fill
                            className="object-cover"
                            sizes="64px"
                            loading="lazy"
                            unoptimized
                          />
                        ) : m.videoProvider && m.videoId && getVideoThumbnail(m.videoProvider, m.videoId) ? (
                          <div className="relative h-full w-full bg-black">
                            <Image
                              src={getVideoThumbnail(m.videoProvider, m.videoId)!}
                              alt=""
                              fill
                              className="object-cover"
                              sizes="64px"
                              loading="lazy"
                              unoptimized
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-black/20 font-mono text-[10px] text-white">
                              ▶
                            </span>
                          </div>
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-black/40 font-mono text-[8px] text-white">
                            ▶
                          </div>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {!zoomed && (
            <div className="max-h-[24dvh] shrink-0 space-y-1 overflow-y-auto px-5 pb-5">
              <span className="font-mono text-[11px] text-accent">{project.role ?? "—"}</span>
              {project.dateLabel && (
                <span className="ml-2 font-mono text-[11px] text-[var(--ink-muted)]">{project.dateLabel}</span>
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="font-display text-xl">{project.title}</h2>
                {!showingPicker && project.editHref && <AdminEditLink href={project.editHref} label="Editar proyecto" inline />}
              </div>
              {!showingPicker && current?.type === "image" && (en ? current.photoTitleEn || current.photoTitle : current.photoTitle) &&
                <p className="break-words text-sm">{en ? current.photoTitleEn || current.photoTitle : current.photoTitle}</p>}
              {activeAlbum && <div className="flex flex-wrap items-center gap-2 text-sm">
                {activeAlbum.name !== project.title && <span>{activeAlbum.name}</span>}
                {activeAlbum.workDate && <time dateTime={activeAlbum.workDate} className="font-mono text-xs text-[var(--ink-muted)]">
                  {formatWorkDate(activeAlbum.workDate, en ? "en" : "es")}
                </time>}
                {activeAlbum.editHref && <AdminEditLink href={activeAlbum.editHref} label="Editar subcategoría" inline />}
              </div>}
              {project.description && (
                <p className="text-sm text-[var(--ink-muted)]">{project.description}</p>
              )}
              {project.collaboratorName && (
                <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                  con {project.collaboratorName}
                </p>
              )}
            </div>
          )}
        </motion.div>
      </motion.div>
  );
}
