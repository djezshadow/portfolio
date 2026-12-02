"use client";

import { useState } from "react";
import { updateMediaTitle } from "@/app/admin/proyectos/[id]/actions";
import { PencilIcon } from "./admin-edit-link";
import { SubmitButton } from "./admin/submit-button";
import { PortfolioDialog } from "./portfolio-dialog";

const field = "mt-1 block w-full rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-3 py-2";

export function MediaTitleEdit({ id, type, title, titleEn }: {
  id: string; type: "image" | "video"; title?: string | null; titleEn?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const label = type === "video" ? "Editar nombre del video" : "Editar nombre de la foto";
  return <>
    <button type="button" aria-label={label} title={label} aria-haspopup="dialog"
      className="glass inline-grid size-10 shrink-0 place-items-center rounded-full hover:text-accent"
      onClick={() => { setError(""); setOpen(true); }}>
      <PencilIcon />
    </button>
    {open && <PortfolioDialog title={label} quiet onClose={() => setOpen(false)}>
      <form className="space-y-3 text-left" action={async (data) => {
        setError("");
        try {
          await updateMediaTitle(id, data);
          setOpen(false);
        } catch {
          setError("No se pudo guardar el nombre. Volvé a intentar.");
        }
      }}>
        <label className="block text-sm">Nombre (ES)
          <input name="title" defaultValue={title ?? ""} maxLength={120} className={field} />
        </label>
        <label className="block text-sm">Nombre (EN)
          <input name="titleEn" defaultValue={titleEn ?? ""} maxLength={120} className={field} />
        </label>
        {error && <p role="alert" className="text-sm">{error}</p>}
        <SubmitButton>Guardar nombre</SubmitButton>
      </form>
    </PortfolioDialog>}
  </>;
}
