"use client";

import { useState, useTransition } from "react";
import { deleteAdminProjectPhoto, setAdminPhotoHidden } from "@/app/admin/moderadores/actions";

export function LightboxPhotoActions({ id, fullscreen, onDone }: {
  id: string; fullscreen: boolean; onDone: (id: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function changePhoto(remove: boolean) {
    if (remove && !window.confirm("¿Borrar esta foto definitivamente?")) return;
    setError("");
    startTransition(async () => {
      try {
        if (remove) await deleteAdminProjectPhoto(id);
        else await setAdminPhotoHidden(id, true);
        onDone(id);
      } catch {
        setError("No se pudo cambiar esta foto. Probá de nuevo.");
      }
    });
  }

  return <div className="flex flex-wrap items-center gap-2 text-xs" aria-busy={pending}>
    <button type="button" disabled={pending} onClick={() => changePhoto(false)}
      className={`min-h-11 rounded-full px-3 disabled:opacity-50 ${fullscreen ? "bg-black/35 text-white hover:bg-black/65" : "glass"}`}>Ocultar foto</button>
    <button type="button" disabled={pending} onClick={() => changePhoto(true)}
      className={`min-h-11 rounded-full px-3 text-white disabled:opacity-50 ${fullscreen ? "bg-red-800/55 hover:bg-red-800/85" : "bg-red-800"}`}>Borrar foto</button>
    {pending && <span role="status">Aplicando…</span>}
    {error && <span role="alert">{error}</span>}
  </div>;
}
