"use client";

import { PhotoFileInput } from "@/components/admin/photo-file-input";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { quickEditProject } from "@/app/admin/proyectos/quick-edit-actions";
import { compressImageForUpload } from "@/lib/compress-image";
import { editPencilClass, PencilIcon } from "./admin-edit-link";
import { PortfolioDialog } from "./portfolio-dialog";
import { CoverVariantsEditor } from "./admin/cover-variants-editor";

type Fields = Record<"title" | "titleEn" | "role" | "roleEn" | "description" | "descriptionEn" | "behindScenes" | "behindScenesEn", string | null>;
const fieldClass = "mt-1 block w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2";

export function ProjectQuickEdit({ id, fields, photos, initiallyOpen = false, cover = false }: {
  id: string;
  fields: Fields;
  photos: { id: string; label: string; src: string; selected: boolean }[];
  initiallyOpen?: boolean;
  cover?: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const label = cover ? "Editar portada del proyecto" : "Editar ficha";
  return <>
    <button type="button" aria-label={label} title={label} aria-haspopup="dialog"
      onClick={() => { setError(""); setOpen(true); }}
      className={cover ? editPencilClass : "glass inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm hover:text-accent"}>
      <PencilIcon />{!cover && label}
    </button>
    {open && <PortfolioDialog title="Editar ficha y portada" wide quiet onClose={() => { if (!pending) setOpen(false); }}>
      <form className="space-y-5 text-left" action={async (data) => {
        setPending(true);
        setError("");
        try {
          const file = data.get("image");
          if (file instanceof File && file.size) data.set("image", await compressImageForUpload(file, {
            maxWidth: 1920, maxHeight: 1920, quality: 0.89, requireWebp: true,
          }));
          const result = await quickEditProject(id, data);
          if (result.error) setError(result.error);
          else {
            setOpen(false);
            router.refresh();
          }
        } catch {
          setError("No se pudo editar la ficha.");
        } finally {
          setPending(false);
        }
      }}>
        <fieldset className="space-y-3" disabled={pending}>
          <legend className="font-medium">Portada</legend>
          {!!photos.length && <div className="flex max-h-44 flex-wrap gap-2 overflow-auto rounded-lg border border-[var(--glass-border)] p-2">
            {photos.map((photo) => <label key={photo.id} className="flex w-20 cursor-pointer flex-col gap-1 text-center text-xs">
              <img src={photo.src} alt="" loading="lazy" className="aspect-video w-full rounded object-cover" />
              <span><input name="cover" type="radio" value={photo.id} defaultChecked={photo.selected} /> {photo.label}</span>
            </label>)}
          </div>}
          <label className="block text-sm">O subí una portada nueva
            <PhotoFileInput name="image" accept="image/jpeg,image/png,image/webp" className="mt-1 block w-full text-sm" />
          </label>
          <p className="text-xs text-[var(--ink-muted)]">Recomendado 1920 × 1440 px para esta portada 4:3.</p>
          <CoverVariantsEditor owner={`project:${id}`} />
        </fieldset>
        <fieldset className="grid gap-3 sm:grid-cols-2" disabled={pending}>
          {(["title", "titleEn", "role", "roleEn", "description", "descriptionEn", "behindScenes", "behindScenesEn"] as const).map((name, i) => {
            const label = ["Título", "Título (EN)", "Rol", "Rol (EN)", "Descripción", "Descripción (EN)", "Detrás de cámara", "Detrás de cámara (EN)"][i];
            return <label key={name} className="block text-sm">{label}
              {i < 4 ? <input name={name} defaultValue={fields[name] ?? ""} maxLength={160} required={name === "title"} className={fieldClass} />
                : <textarea name={name} defaultValue={fields[name] ?? ""} rows={3} maxLength={i < 6 ? 8000 : 6000} className={fieldClass} />}
            </label>;
          })}
        </fieldset>
        {error && <p role="alert" className="text-sm">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={pending} className="min-h-11 rounded-full bg-[var(--accent)] px-5 text-[var(--bg)] disabled:opacity-50">{pending ? "Guardando…" : "Guardar cambios"}</button>
          <Link href={`/admin/proyectos/${id}`} className="text-sm text-accent underline">Abrir editor completo</Link>
        </div>
      </form>
    </PortfolioDialog>}
  </>;
}
