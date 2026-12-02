"use client";

import { useState } from "react";
import { SubmitButton } from "./submit-button";

type Album = { id: string; title: string };

export function CurrentAlbumsPanel({ albums, initial, saveAction }: {
  albums: Album[]; initial: string[]; saveAction: (data: FormData) => Promise<void>;
}) {
  const [selected, setSelected] = useState(initial);
  const available = albums.filter(({ id }) => !selected.includes(id));
  const titles = new Map(albums.map(({ id, title }) => [id, title]));

  function move(index: number, step: number) {
    setSelected((current) => {
      const next = [...current];
      const target = index + step;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  return <form action={saveAction} className="glass space-y-3 rounded-xl p-4">
    <label className="block text-sm">Agregar álbum maestro
      <select value="" disabled={!available.length} onChange={(event) => {
        const id = event.target.value;
        if (id) setSelected((current) => [...current, id]);
      }} className="mt-1 block w-full rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-3 py-2">
        <option value="">{available.length ? "Elegí un álbum" : "No quedan álbumes disponibles"}</option>
        {available.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
      </select>
    </label>
    <ol className="space-y-2">
      {selected.map((id, index) => <li key={id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--glass-border)] p-2">
        <input type="hidden" name="albums" value={id} />
        <span>{titles.get(id)}</span>
        <div className="flex items-center gap-2 text-sm">
          {selected.length > 1 && <>
            <button type="button" aria-label={`Subir ${titles.get(id)}`} disabled={index === 0} onClick={() => move(index, -1)} className="min-h-11 px-2 disabled:opacity-30">↑</button>
            <button type="button" aria-label={`Bajar ${titles.get(id)}`} disabled={index === selected.length - 1} onClick={() => move(index, 1)} className="min-h-11 px-2 disabled:opacity-30">↓</button>
          </>}
          <button type="button" className="min-h-11 px-2 underline" onClick={() => setSelected((current) => current.filter((item) => item !== id))}>Quitar</button>
        </div>
      </li>)}
    </ol>
    <SubmitButton>Guardar Actualidad</SubmitButton>
  </form>;
}
