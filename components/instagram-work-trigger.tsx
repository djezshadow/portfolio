"use client";

import { useState } from "react";
import { PortfolioDialog } from "./portfolio-dialog";
import { InstagramEmbedItem } from "./instagram-embed";

export function InstagramWorkTrigger({ url, title, en }: { url: string; title: string; en: boolean }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
      className="inline-flex min-h-11 items-center rounded-full border border-white/55 bg-black/35 px-5 text-white hover:bg-black/70">
      {en ? "View Instagram post" : "Ver publicación"}
    </button>
    {open && <PortfolioDialog title={title} closeLabel={en ? "Close" : "Cerrar"} onClose={() => setOpen(false)}>
      <InstagramEmbedItem url={url} en={en} />
    </PortfolioDialog>}
  </>;
}
