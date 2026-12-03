"use client";

import { useState, useTransition } from "react";
import type { RelatedDestination } from "@/lib/related-work";

export function RelatedWorkForm({ value, options, action }: {
  value: string; options: RelatedDestination[]; action: (data: FormData) => Promise<void>;
}) {
  const isInstagram = value.startsWith("https://");
  const [target, setTarget] = useState(isInstagram ? "instagram" : value);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const field = "block min-h-11 w-full rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-3";
  const byDate = options.filter((option) => option.byDate);
  return <form className="space-y-3 py-3" action={(data) => {
    setMessage("");
    startTransition(async () => {
      try { await action(data); setFailed(false); setMessage("Aviso guardado."); }
      catch { setFailed(true); setMessage("No se pudo guardar. Revisá que el destino esté publicado o que el enlace sea de Instagram."); }
    });
  }}>
    <fieldset disabled={pending} className="space-y-3">
      <label className="block text-sm">Destino del aviso
        <select className={field} name="target" value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">Sin aviso</option>
          {target && target !== "instagram" && !options.some(({ value }) => value === target) &&
            <option value={target}>Destino guardado no disponible</option>}
          {byDate.length > 0 && <optgroup label="Trabajos por fecha">
            {byDate.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </optgroup>}
          {options.filter((option) => !option.byDate).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          <option value="instagram">Publicación o reel de Instagram</option>
        </select>
      </label>
      {target === "instagram" && <label className="block text-sm">Enlace de Instagram
        <input className={field} type="url" name="instagram" defaultValue={isInstagram ? value : ""} required />
      </label>}
      <button type="submit" className="glass min-h-11 rounded-full px-4 text-sm">{pending ? "Guardando…" : "Guardar aviso"}</button>
    </fieldset>
    {message && <p role={failed ? "alert" : "status"} className="text-sm">{message}</p>}
  </form>;
}
