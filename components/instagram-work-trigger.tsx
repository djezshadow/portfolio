"use client";

import { useState } from "react";
import { PortfolioDialog } from "./portfolio-dialog";
import { InstagramEmbedItem } from "./instagram-embed";

export function InstagramWorkTrigger({ url, title, en }: { url: string; title: string; en: boolean }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
      className="absolute inset-0 z-10 cursor-pointer rounded-[inherit] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white">
      <span className="sr-only">{en ? "View Instagram post" : "Ver publicación"}</span>
    </button>
    {open && <PortfolioDialog swipeToClose title={title} closeLabel={en ? "Close" : "Cerrar"} onClose={() => setOpen(false)}>
      <InstagramEmbedItem url={url} en={en} />
    </PortfolioDialog>}
  </>;
}
