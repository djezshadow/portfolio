"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveProjectVideoSpotlight } from "@/app/admin/proyectos/[id]/actions";
import { SubmitButton } from "./admin/submit-button";
import { editPencilClass, PencilIcon } from "./admin-edit-link";
import { PortfolioDialog } from "./portfolio-dialog";

const field = "mt-1 block w-full rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-3 py-2";

export function ProjectVideoSpotlightEdit({ id, size, selected, videos }: {
  id: string; size: string; selected?: string; videos: { id: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const label = "Editar video destacado";

  return <>
    <button type="button" className={editPencilClass} aria-label={label} title={label} aria-haspopup="dialog"
      onClick={() => { setError(""); setOpen(true); }}>
      <PencilIcon />
    </button>
    {open && <PortfolioDialog title={label} quiet onClose={() => setOpen(false)}>
      <form className="space-y-4 text-left" action={async (data) => {
        setError("");
        try {
          await saveProjectVideoSpotlight(id, data);
          setOpen(false);
          router.refresh();
        } catch {
          setError("No se pudo guardar. Revisá que el video siga disponible y volvé a intentar.");
        }
      }}>
        <label className="block text-sm">Video
          <select name="video" className={field} defaultValue={selected ?? ""}>
            <option value="">Automático · el más reciente</option>
            {videos.map((video) => <option key={video.id} value={video.id}>{video.label}</option>)}
          </select>
        </label>
        <label className="block text-sm">Tamaño del reproductor
          <select name="size" className={field} defaultValue={size}>
            <option value="auto">Automático</option>
            <option value="small">Chico</option>
            <option value="medium">Mediano</option>
            <option value="large">Grande</option>
          </select>
        </label>
        {error && <p role="alert" className="text-sm">{error}</p>}
        <SubmitButton>Guardar video destacado</SubmitButton>
      </form>
    </PortfolioDialog>}
  </>;
}
