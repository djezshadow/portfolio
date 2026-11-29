"use client";

import Link from "next/link";
import { useState } from "react";
import { fillArchiveDates } from "@/app/admin/archivo/actions";

type PendingProject = {
  id: string; title: string; missingDate: boolean; knownMonth?: string;
  videos: { id: string; label: string; group?: string }[];
};

export function ArchiveDatePanel({ projects }: { projects: PendingProject[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const projectKeys = projects.filter(({ missingDate }) => missingDate).map(({ id }) => `project:${id}`);
  const videoKeys = projects.flatMap(({ videos }) => videos.map(({ id }) => `video:${id}`));
  const available = new Set([...projectKeys, ...videoKeys]);
  const selectedCount = selected.filter((key) => available.has(key)).length;

  function toggle(key: string, checked: boolean) {
    setSelected((current) => checked ? [...new Set([...current, key])] : current.filter((item) => item !== key));
  }

  return <div className="space-y-3">
    {message && <p role="status" className="text-sm">{message}</p>}
    {!projects.length ? <p className="text-sm">Todos los proyectos y videos tienen fecha.</p> :
      <form action={async (data) => {
        setBusy(true);
        setMessage("");
        try {
          const result = await fillArchiveDates(data);
          setSelected([]);
          setMessage(`Fechas guardadas en ${result.projects} proyectos y ${result.videos} videos.`);
        } catch {
          setMessage("No se pudo guardar la fecha. Revisá la selección y probá de nuevo.");
        } finally {
          setBusy(false);
        }
      }}>
        <fieldset disabled={busy} className="space-y-4">
          <div className="glass flex flex-wrap items-end gap-3 rounded-xl p-4">
            <label className="grid gap-1 text-sm">Fecha para la selección
              <input name="workDate" type="date" required className="rounded-lg border border-[var(--glass-border)] bg-transparent px-2 py-1" />
            </label>
            <button type="submit" disabled={!selectedCount} className="min-h-10 rounded-full bg-[var(--accent)] px-4 text-sm text-[var(--bg)] disabled:opacity-50">
              {busy ? "Guardando…" : `Asignar fecha (${selectedCount})`}
            </button>
            <div className="flex w-full flex-wrap gap-3 text-xs">
              {!!projectKeys.length && <button type="button" className="underline" onClick={() => setSelected((current) => [...new Set([...current, ...projectKeys])])}>Seleccionar proyectos pendientes</button>}
              {!!videoKeys.length && <button type="button" className="underline" onClick={() => setSelected((current) => [...new Set([...current, ...videoKeys])])}>Seleccionar videos pendientes</button>}
              {!!selectedCount && <button type="button" className="underline" onClick={() => setSelected([])}>Limpiar selección</button>}
            </div>
          </div>
          {projects.map((project) => <section key={project.id} className="glass space-y-3 rounded-xl p-4">
            <Link href={`/admin/proyectos/${project.id}`} className="break-words font-display text-lg hover:underline">{project.title}</Link>
            {project.missingDate && <label className="flex flex-wrap items-center gap-2 text-sm">
              <input type="checkbox" name="projectIds" value={project.id}
                checked={selected.includes(`project:${project.id}`)} onChange={(event) => toggle(`project:${project.id}`, event.target.checked)} />
              Proyecto sin fecha{project.knownMonth && <span className="text-xs text-[var(--ink-muted)]">· Mes registrado en el CV {project.knownMonth}</span>}
            </label>}
            {!!project.videos.length && <ul className="space-y-1 text-sm">
              {project.videos.map((video) => <li key={video.id}>
                <label className="flex items-start gap-2">
                  <input type="checkbox" name="videoIds" value={video.id} className="mt-1"
                    checked={selected.includes(`video:${video.id}`)} onChange={(event) => toggle(`video:${video.id}`, event.target.checked)} />
                  <span className="min-w-0 break-words">Video · {video.label}{video.group && ` · ${video.group}`}</span>
                </label>
              </li>)}
            </ul>}
          </section>)}
        </fieldset>
      </form>}
  </div>;
}
