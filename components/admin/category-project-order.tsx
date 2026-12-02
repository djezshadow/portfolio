"use client";

import type { PortfolioTrack } from "@/lib/portfolio-track";
import Link from "next/link";
import { useState } from "react";

type ProjectRow = { id: string; title: string; status: { label: string; color: string } };

export function CategoryProjectOrder({ projects, saveAction, track }: {
  projects: ProjectRow[];
  track?: PortfolioTrack;
  saveAction: (ids: string[]) => Promise<{ error: string | null }>;
}) {
  const [draft, setDraft] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const projectsById = new Map(projects.map((project) => [project.id, project]));
  const originalOrder = projects.map(({ id }) => id);
  const ids = draft ?? originalOrder;
  const changed = draft !== null && draft.some((id, index) => id !== originalOrder[index]);

  function move(from: number, to: number) {
    const next = [...ids];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setDraft(next);
    setMessage("");
  }

  async function save() {
    setSaving(true);
    setMessage("");
    try {
      const result = await saveAction(ids);
      if (result.error) setMessage(result.error);
      else {
        setDraft(null);
        setMessage("Orden guardado.");
      }
    } catch {
      setMessage("No se pudo guardar el orden. Probá de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="space-y-2">
    {projects.length > 1 && <p className="text-xs text-[var(--ink-muted)]">Elegí la posición de cada proyecto y guardá el orden.</p>}
    <ol className="space-y-2">
      {ids.map((id, index) => {
        const project = projectsById.get(id);
        if (!project) return null;
        return <li key={id} className="glass flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-4 py-2">
          {ids.length > 1 && <select aria-label={`Posición de ${project.title}`}
            value={index} disabled={saving} onChange={(event) => move(index, Number(event.target.value))}
            className="min-h-10 rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-2 font-mono text-xs">
            {ids.map((key, position) => <option key={key} value={position}>{position + 1}</option>)}
          </select>}
          <Link href={`/admin/proyectos/${id}${track ? `?recorrido=${track}` : ""}`} className="min-w-0 flex-1 break-words py-1 hover:underline">
            {project.title}
          </Link>
          <span className="font-mono text-[11px]" style={{ color: project.status.color }}>{project.status.label}</span>
        </li>;
      })}
    </ol>
    {projects.length > 1 && <div className="flex flex-wrap items-center gap-3 pt-1">
      <button type="button" disabled={saving || !changed} onClick={() => void save()}
        className="min-h-10 rounded-full bg-[var(--accent)] px-4 text-xs text-[var(--bg)] disabled:opacity-45">
        {saving ? "Guardando…" : "Guardar orden"}
      </button>
      {message && <p role="status" className="text-xs">{message}</p>}
    </div>}
  </div>;
}
