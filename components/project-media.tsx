"use client";

import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ProjectLightbox } from "./project-lightbox";
import { VideoEmbed } from "./video-embed";
import { LockedProjectVideo } from "./locked-project-video";

type Project = React.ComponentProps<typeof ProjectLightbox>["project"];

export function ProjectMedia({ project, en, directMediaId, directGroupId }: {
  project: Project; en: boolean; directMediaId?: string; directGroupId?: string;
}) {
  const direct = project.media.find((item) => item.id === directMediaId);
  const directAlbum = project.groups?.find(({ id }) => id === directGroupId);
  const [viewer, setViewer] = useState<"direct" | "gallery" | null>(direct || directGroupId && !directAlbum?.locked ? "direct" : null);
  const video = project.media.find((media) => media.type === "video" && media.videoProvider && media.videoId);
  const images = project.media.filter((media) => media.type === "image");
  const locked = project.media.filter((media) => media.type === "video" && media.videoVisibility === "locked");
  const hasLockedGroups = project.groups?.some((group) => group.locked);
  if (!project.media.length && !viewer && !hasLockedGroups) return null;
  return <section className="space-y-5">
    {video?.videoProvider && video.videoId && <VideoEmbed key={video.id} provider={video.videoProvider}
      videoId={video.videoId} vertical={video.videoVertical} title={project.title} />}
    {locked.map((item) => <LockedProjectVideo key={item.id} en={en} />)}
    {directAlbum?.locked && <LockedProjectVideo en={en} kind="album" />}
    {(images.length > 0 || hasLockedGroups) && <button type="button" onClick={() => setViewer("gallery")} className="glass min-h-11 rounded-full px-5">
      {en ? "Browse gallery" : "Abrir galería"}
    </button>}
    {!images.length && project.media.length > 1 && <button type="button" onClick={() => setViewer("gallery")} className="glass min-h-11 rounded-full px-5">
      {en ? "Browse all videos" : "Ver todos los videos"}
    </button>}
    <AnimatePresence>{viewer && <ProjectLightbox key={viewer} en={en}
      project={viewer === "direct" ? { ...project, title: directAlbum?.name ?? project.title, activeAlbum: directAlbum, groups: [],
        media: direct ? [direct] : images.filter((item) => directGroupId === "ungrouped" ? !item.groupId : item.groupId === directGroupId) } : project}
      onClose={() => setViewer(null)} />}</AnimatePresence>
  </section>;
}
