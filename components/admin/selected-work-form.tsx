"use client";

import { useState } from "react";
import { saveSelectedEntries } from "@/app/admin/configuracion/selected-work-actions";
import type { SelectedEntry } from "@/lib/selected-entries";
import { SubmitButton } from "./submit-button";

type Option = { id: string; label: string };
const field = "block w-full min-w-0 rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-3 py-2 text-sm";

export function SelectedWorkForm({ entries, projects, instagram }: {
  entries: SelectedEntry[]; projects: Option[]; instagram: Option[];
}) {
  const [kinds, setKinds] = useState<string[]>(() => Array.from({ length: 3 }, (_, i) => entries[i]?.kind ?? ""));
  const [message, setMessage] = useState("");
  return <form action={async (data) => {
    setMessage("");
    try {
      const result = await saveSelectedEntries(data);
      setMessage(result.error ?? "Selección guardada.");
    } catch {
      setMessage("No se pudo guardar la selección.");
    }
  }} className="glass space-y-4 rounded-xl p-5">
    <p className="text-sm text-[var(--ink-muted)]">
      La primera pieza ocupa la portada grande. Si dejás las tres posiciones vacías, se usa la selección automática de proyectos destacados.
    </p>
    {kinds.map((kind, index) => <fieldset key={index} className="space-y-2 rounded-lg border border-[var(--glass-border)] p-3">
      <legend className="px-2 text-sm">{index === 0 ? "Portada principal" : `Trabajo ${index + 1}`}</legend>
      <label className="block text-sm">Origen
        <select name={`kind-${index}`} value={kind} className={field} onChange={(event) => {
          const value = event.target.value;
          setKinds((current) => current.map((entry, position) => position === index ? value : entry));
        }}>
          <option value="">Sin seleccionar</option>
          <option value="project">Proyecto del portfolio</option>
          <option value="instagram">Post o reel de Instagram</option>
          <option value="youtube">Video de YouTube</option>
        </select>
      </label>
      {kind && <div key={kind} className="space-y-2">
        {kind === "youtube" ? <label className="block text-sm">Enlace de YouTube
          <input name={`value-${index}`} required defaultValue={entries[index]?.kind === kind ? entries[index].value : ""} placeholder="https://youtu.be/…" className={field} />
        </label> : <label className="block text-sm">{kind === "instagram" ? "Post o reel" : "Proyecto"}
          <select name={`value-${index}`} required defaultValue={entries[index]?.kind === kind ? entries[index].value : ""} className={field}>
            <option value="">Elegí una opción</option>
            {(kind === "instagram" ? instagram : projects).map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>}
        <label className="block text-sm">Título público (opcional)
          <input name={`title-${index}`} maxLength={100} defaultValue={entries[index]?.title ?? ""} className={field} />
        </label>
      </div>}
    </fieldset>)}
    <SubmitButton>Guardar trabajos seleccionados</SubmitButton>
    {message && <p role="status" className="text-sm">{message}</p>}
  </form>;
}
