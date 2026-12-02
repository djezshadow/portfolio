"use client";

import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ProjectLightbox } from "./project-lightbox";
import { VideoEmbed } from "./video-embed";
import { ProtectedCover } from "./protected-cover";
import { ProjectVideoSpotlightEdit } from "./project-video-spotlight-edit";
import { LockedProjectVideo } from "./locked-project-video";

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

export function ProjectMedia({ project, en, directMediaId, directGroupId, spotlight }: {
  project: Project; en: boolean; directMediaId?: string; directGroupId?: string;
  spotlight?: { videoId: string | null; size: string; editId?: string };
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
  const width = size === "small" ? "max-w-48 has-[>.aspect-video]:max-w-xl"
    : size === "medium" ? "max-w-72 has-[>.aspect-video]:max-w-3xl"
    : size === "large" ? "max-w-md has-[>.aspect-video]:max-w-none"
    : "max-w-[45dvh] has-[>.aspect-video]:max-w-none";
  const albums = [...(project.groups ?? [])].filter((group) => group.locked || images.some((item) => item.groupId === group.id))
    .sort((a, b) => dateKey(b.workDate).localeCompare(dateKey(a.workDate)));
  const hasLockedGroups = project.groups?.some((group) => group.locked);
  if (!project.media.length && !viewer && !hasLockedGroups) return null;
  return <section className="space-y-5">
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
        {ordered.map((item, index) => <li key={item.id} className="glass space-y-2 rounded-xl p-4">
          {item.workDate && <time className="font-mono text-xs text-[var(--ink-muted)]" dateTime={dateKey(item.workDate)}>{new Intl.DateTimeFormat(en ? "en-US" : "es-AR", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(dateKey(item.workDate) + "T00:00:00Z"))}</time>}
          <p>{[item.groupId && groupNames.get(item.groupId), (en ? item.videoTitleEn || item.videoTitle : item.videoTitle) || `Video ${index + 1}`].filter(Boolean).join(" · ")}</p>
          {item.videoVisibility === "locked" ? <LockedProjectVideo en={en} /> : <button type="button" className="glass min-h-11 rounded-full px-4 text-sm" onClick={() => {
            setSelectedVideoId(item.id);
            setSelectedGroupId(undefined);
            setViewer("direct");
          }}>{en ? "Watch video" : "Ver video"}</button>}
        </li>)}
      </ul>
    </div>}
    {albums.length > 0 && <div className="space-y-3">
      <h2 className="font-display text-2xl">{en ? "Albums by date" : "Álbumes por fecha"}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {albums.map((album) => <li key={album.id} className="glass space-y-2 rounded-xl p-4">
          {album.coverToken && <div className="relative aspect-video overflow-hidden rounded-lg"><ProtectedCover token={album.coverToken} className="absolute inset-0 h-full w-full object-cover" /></div>}
          <p>{album.name}</p>
          {album.workDate && <time className="block font-mono text-xs text-[var(--ink-muted)]" dateTime={album.workDate}>{new Intl.DateTimeFormat(en ? "en-US" : "es-AR", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(album.workDate + "T00:00:00Z"))}</time>}
          {album.locked ? <LockedProjectVideo en={en} kind="album" /> : <button type="button" className="glass min-h-11 rounded-full px-4 text-sm" onClick={() => {
            setSelectedVideoId(undefined);
            setSelectedGroupId(album.id);
            setViewer("direct");
          }}>{en ? "View album" : "Ver álbum"}</button>}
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
      project={viewer === "direct" ? { ...project, title: directAlbum?.name ?? project.title, activeAlbum: directAlbum, groups: [],
        media: direct?.type === "image" ? [direct, ...images.filter((item) => item.id !== direct.id && item.groupId === direct.groupId)] : direct ? [direct] : images.filter((item) => selectedGroupId === "ungrouped" ? !item.groupId : item.groupId === selectedGroupId) } : project}
      onClose={() => setViewer(null)} />}</AnimatePresence>
  </section>;
}
