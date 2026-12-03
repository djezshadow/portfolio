"use client";

import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { getVideoThumbnail } from "@/lib/video-url";
import { ProjectLightbox } from "./project-lightbox";
import { VideoEmbed } from "./video-embed";
import { ProtectedCover } from "./protected-cover";
import { MediaTitleEdit } from "./media-title-edit";
import { ProjectVideoSpotlightEdit } from "./project-video-spotlight-edit";
import { LockedProjectVideo } from "./locked-project-video";
import { RelatedWorkNotice } from "./related-work-notice";
import type { RelatedNotice } from "@/lib/related-work";

type ViewerProject = React.ComponentProps<typeof ProjectLightbox>["project"];
type Project = Omit<ViewerProject, "media"> & {
  media: (ViewerProject["media"][number] & {
    isThumbnail?: boolean;
    workDate?: Date | string | null;
    videoTitle?: string | null;
    videoTitleEn?: string | null;
  })[];
};

function dateKey(date: Date | string | null | undefined) {
  return date instanceof Date ? date.toISOString().slice(0, 10) : date?.slice(0, 10) ?? "";
}

export function ProjectMedia({ project, en, directMediaId, directGroupId, spotlight, notices = {}, noticeTrack, noticeWorkDate }: {
  project: Project; en: boolean; directMediaId?: string; directGroupId?: string;
  spotlight?: { videoId: string | null; size: string; editId?: string };
  notices?: Record<string, RelatedNotice>;
  noticeTrack?: "fotos" | "videos";
  noticeWorkDate?: string;
}) {
  const [selectedVideoId, setSelectedVideoId] = useState<string | undefined>(directMediaId);
  const direct = project.media.find((item) => item.id === selectedVideoId);
  const [selectedGroupId, setSelectedGroupId] = useState(directGroupId);
  const directAlbum = project.groups?.find(({ id }) => id === selectedGroupId);
  const [viewer, setViewer] = useState<"direct" | "gallery" | null>(direct || directGroupId && !directAlbum?.locked ? "direct" : null);
  const videos = project.media.filter((media) => media.type === "video");
  const images = project.media.filter((media) => media.type === "image");
  const groupNames = new Map(project.groups?.map(({ id, name }) => [id, name]));
  const ordered = [...videos].sort((a, b) => dateKey(b.workDate).localeCompare(dateKey(a.workDate)));
  const playable = ordered.filter((item) => item.videoProvider && item.videoId);
  const selectedVideo = playable.find(({ id }) => id === spotlight?.videoId);
  const video = selectedVideo ?? playable[0];
  const size = spotlight?.size ?? "auto";
  const width = size === "small" ? "max-w-48 has-[>.aspect-video]:max-w-xl has-[iframe]:max-w-[clamp(16rem,42dvh,28rem)] has-[>.aspect-video:has(iframe)]:max-w-5xl motion-safe:transition-[max-width] motion-safe:duration-200"
    : size === "medium" ? "max-w-72 has-[>.aspect-video]:max-w-3xl"
    : size === "large" ? "max-w-md has-[>.aspect-video]:max-w-none"
    : "max-w-[45dvh] has-[>.aspect-video]:max-w-none";
  const albums = [...(project.groups ?? [])].filter((group) => group.locked || images.some((item) => item.groupId === group.id))
    .sort((a, b) => dateKey(b.workDate).localeCompare(dateKey(a.workDate)));
  const hasLockedGroups = project.groups?.some((group) => group.locked);
  const viewAlbumLabel = en ? "View album" : "Ver álbum";
  const viewVideoLabel = en ? "Watch video" : "Ver video";
  const rootSource = noticeTrack ?? (images.length ? "fotos" : "videos");
  function matchingNotice(track: "fotos" | "videos", sourceId?: string | null, workDate?: string) {
    const specific = sourceId ? `${track}:${sourceId}` : "";
    const daily = workDate ? `${track}:fecha:${workDate}` : "";
    return [specific, daily, track].find((key) => Boolean(notices[key])) ?? track;
  }
  const rootKey = rootSource === "videos" && video
    ? matchingNotice("videos", video.id, dateKey(video.workDate) || noticeWorkDate) : rootSource;
  const rootNotice = notices[rootKey];
  const projectWithNotice: ViewerProject = {
    ...project,
    relatedNotice: (item, albumId) => {
      const track = item.type === "image" ? "fotos" : "videos";
      const sourceId = track === "fotos" ? albumId ?? item.groupId : item.id;
      const albumDate = track === "fotos" ? project.groups?.find(({ id }) => id === sourceId)?.workDate : undefined;
      const itemDate = dateKey(project.media.find(({ id }) => id === item.id)?.workDate);
      const key = matchingNotice(track, sourceId, albumDate || itemDate || noticeWorkDate);
      const notice = notices[key];
      return notice ? <RelatedWorkNotice key={key} notice={notice} en={en} /> : null;
    },
  };

  function openVideo(id: string) {
    setSelectedVideoId(id);
    setSelectedGroupId(undefined);
    setViewer("direct");
  }

  function openAlbum(id: string) {
    setSelectedVideoId(undefined);
    setSelectedGroupId(id);
    setViewer("direct");
  }

  if (!project.media.length && !viewer && !hasLockedGroups) return null;
  return <section className="space-y-5">
    {rootNotice && <RelatedWorkNotice key={rootKey} notice={rootNotice} en={en} />}
    {video?.videoProvider && video.videoId && <div className={`relative mx-auto w-full ${width} ${size !== "auto" ? "[&>div]:w-full" : ""}`}>
      <VideoEmbed key={video.id} provider={video.videoProvider} videoId={video.videoId} vertical={video.videoVertical}
        title={(en ? video.videoTitleEn || video.videoTitle : video.videoTitle) || project.title} />
      {spotlight?.editId && <ProjectVideoSpotlightEdit id={spotlight.editId} size={size} selected={selectedVideo?.id}
        videos={playable.map((item, index) => ({
          id: item.id, label: [item.videoTitle || item.videoTitleEn || `Video ${index + 1}`, dateKey(item.workDate)].filter(Boolean).join(" · "),
        }))} />}
    </div>}
    {ordered.length > 0 && <div className="space-y-3">
      <h2 className="font-display text-2xl">{en ? "Videos by date" : "Videos por fecha"}</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {ordered.map((item, index) => {
          const locked = item.videoVisibility === "locked";
          const thumbnail = !locked && item.videoProvider && item.videoId ? getVideoThumbnail(item.videoProvider, item.videoId) : null;
          const title = (en ? item.videoTitleEn || item.videoTitle : item.videoTitle) || `Video ${index + 1}`;
          const Preview = locked ? "div" : "button";
          return <li key={item.id} className="glass flex items-start gap-3 rounded-xl p-4 sm:gap-4">
            <Preview {...(locked ? { "aria-hidden": true } : { type: "button" as const, "aria-label": `${viewVideoLabel}: ${title}`, onClick: () => openVideo(item.id) })}
              className={`relative grid aspect-video w-28 shrink-0 place-items-center overflow-hidden rounded-lg sm:w-36 ${locked ? "bg-[radial-gradient(ellipse_at_top,var(--glass-border),transparent)] bg-black/40" : "cursor-pointer bg-black/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"}`}>
              {locked ? <span className="text-xl">🔒</span> : <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-5 text-[var(--ink-muted)]"><path d="M8 5v14l11-7z" /></svg>}
              {thumbnail && <img src={thumbnail} alt="" loading="lazy" decoding="async"
                className="absolute inset-0 h-full w-full object-contain"
                onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />}
            </Preview>
            <div className="min-w-0 flex-1 space-y-2">
              {item.workDate && <time className="font-mono text-xs text-[var(--ink-muted)]" dateTime={dateKey(item.workDate)}>{new Intl.DateTimeFormat(en ? "en-US" : "es-AR", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(dateKey(item.workDate) + "T00:00:00Z"))}</time>}
              <div className="flex flex-wrap items-center gap-x-2">
                <p className="break-words">{[item.groupId && groupNames.get(item.groupId), title].filter(Boolean).join(" · ")}</p>
                {project.editHref && <MediaTitleEdit id={item.id} type="video" title={item.videoTitle} titleEn={item.videoTitleEn} />}
              </div>
              {locked ? <span className="inline-flex min-h-11 items-center text-sm text-[var(--ink-muted)]">{en ? "Coming soon" : "Próximamente"}</span> : <button type="button" className="glass min-h-11 rounded-full px-4 text-sm"
                onClick={() => openVideo(item.id)}>{viewVideoLabel}</button>}
            </div>
          </li>;
        })}
      </ul>
    </div>}
    {albums.length > 0 && <div className="space-y-3">
      <h2 className="font-display text-2xl">{en ? "Albums by date" : "Álbumes por fecha"}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {albums.map((album) => <li key={album.id} className="glass space-y-2 rounded-xl p-4">
          {!album.locked && album.coverToken && <button type="button" aria-label={`${viewAlbumLabel}: ${album.name}`}
            onClick={() => openAlbum(album.id)} className="relative block aspect-video w-full cursor-pointer overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
            <ProtectedCover token={album.coverToken} className="absolute inset-0 h-full w-full object-cover" />
          </button>}
          <p>{album.name}</p>
          {album.workDate && <time className="block font-mono text-xs text-[var(--ink-muted)]" dateTime={album.workDate}>{new Intl.DateTimeFormat(en ? "en-US" : "es-AR", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(album.workDate + "T00:00:00Z"))}</time>}
          {album.locked ? <LockedProjectVideo en={en} kind="album" /> : <button type="button" className="glass min-h-11 rounded-full px-4 text-sm"
            onClick={() => openAlbum(album.id)}>{viewAlbumLabel}</button>}
        </li>)}
      </ul>
    </div>}
    {directAlbum?.locked && <LockedProjectVideo en={en} kind="album" />}
    {(images.length > 0 || hasLockedGroups) && <button type="button" onClick={() => setViewer("gallery")} className="glass min-h-11 rounded-full px-5">
      {en ? "Browse gallery" : "Abrir galería"}
    </button>}
    {!images.length && project.media.length > 1 && <button type="button" onClick={() => setViewer("gallery")} className="glass min-h-11 rounded-full px-5">
      {en ? "Browse all videos" : "Ver todos los videos"}
    </button>}
    <AnimatePresence>{viewer && <ProjectLightbox key={viewer} en={en}
      project={viewer === "direct" ? { ...projectWithNotice, title: directAlbum?.name ?? project.title, activeAlbum: directAlbum, groups: [],
        media: direct?.type === "image" ? [direct, ...images.filter((item) => item.id !== direct.id && item.groupId === direct.groupId)] : direct ? [direct] : images.filter((item) => selectedGroupId === "ungrouped" ? !item.groupId : item.groupId === selectedGroupId) } : projectWithNotice}
      onClose={() => setViewer(null)} />}</AnimatePresence>
  </section>;
}
