"use client";

import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ProjectLightbox } from "./project-lightbox";
import { VideoEmbed } from "./video-embed";
import { LockedProjectVideo } from "./locked-project-video";

type Project = React.ComponentProps<typeof ProjectLightbox>["project"];

export function ProjectMedia({ project, en, directMediaId }: { project: Project; en: boolean; directMediaId?: string }) {
  const direct = project.media.find((item) => item.id === directMediaId);
  const [viewer, setViewer] = useState<"direct" | "gallery" | null>(direct ? "direct" : null);
  const video = project.media.find((media) => media.type === "video" && media.videoProvider && media.videoId);
  const images = project.media.filter((media) => media.type === "image");
  const locked = project.media.filter((media) => media.type === "video" && media.videoVisibility === "locked");
  if (!project.media.length) return null;
  return <section className="space-y-5">
    {video?.videoProvider && video.videoId && <VideoEmbed key={video.id} provider={video.videoProvider}
      videoId={video.videoId} vertical={video.videoVertical} title={project.title} />}
    {locked.map((item) => <LockedProjectVideo key={item.id} en={en} />)}
    {!!images.length && <button type="button" onClick={() => setViewer("gallery")} className="glass min-h-11 rounded-full px-5">
      {en ? "Browse gallery" : "Abrir galería"}
    </button>}
    {!images.length && project.media.length > 1 && <button type="button" onClick={() => setViewer("gallery")} className="glass min-h-11 rounded-full px-5">
      {en ? "Browse all videos" : "Ver todos los videos"}
    </button>}
    <AnimatePresence>{viewer && <ProjectLightbox key={viewer} en={en}
      project={viewer === "direct" && direct ? { ...project, media: [direct], groups: [] } : project}
      onClose={() => setViewer(null)} />}</AnimatePresence>
  </section>;
}
