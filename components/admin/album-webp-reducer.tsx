"use client";

import { useState } from "react";
import { reduceAlbumWebps } from "@/app/admin/configuracion/optimize-actions";

const emptyStats = { processed: 0, changed: 0, skipped: 0, bytesSaved: 0, errors: 0 };

export function AlbumWebpReducer(props: { albumId: string } | { projectId: string; groups: { id: string; name: string }[] }) {
  const privateAlbum = "albumId" in props;
  const [album, setAlbum] = useState("");
  const [quality, setQuality] = useState(70);
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState<typeof emptyStats | null>(null);
  const [error, setError] = useState("");
  const inputClass = "rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-2 py-1.5";

  async function run() {
    if (busy || !window.confirm("¿Reducir la calidad de los WebP de este álbum? Se conservarán los archivos más livianos. La pérdida de calidad es irreversible.")) return;
    setBusy(true);
    setError("");
    let totals = { ...emptyStats };
    setStats(totals);
    try {
      let cursor: string | null = null;
      do {
        const batch: Awaited<ReturnType<typeof reduceAlbumWebps>> = await reduceAlbumWebps(
          privateAlbum ? { kind: "private", albumId: props.albumId }
            : { kind: "public", projectId: props.projectId, groupId: album === "" ? undefined : album === "ungrouped" ? null : album },
          quality, cursor,
        );
        totals = {
          processed: totals.processed + batch.processed,
          changed: totals.changed + batch.changed,
          skipped: totals.skipped + batch.skipped,
          bytesSaved: totals.bytesSaved + batch.bytesSaved,
          errors: totals.errors + batch.errors,
        };
        setStats(totals);
        cursor = batch.cursor;
      } while (cursor);
    } catch {
      setError("El proceso se interrumpió. Podés repetirlo para seguir con las fotos pendientes.");
    } finally {
      setBusy(false);
    }
  }

  return <details className="glass space-y-3 rounded-xl p-4 text-sm">
    <summary className="cursor-pointer font-medium">Reducir peso de los WebP</summary>
    <p className="text-xs text-[var(--ink-muted)]">
      {privateAlbum ? "Reduce el peso de las fotos de este álbum en la base de datos." : "Reduce el peso de las fotos y sus copias con marca de agua en Vercel Blob."}
      {" "}Mantiene las dimensiones y solo reemplaza archivos cuando la nueva versión pesa menos.
    </p>
    <div className="flex flex-wrap items-end gap-3">
      {!privateAlbum && <label className="grid gap-1 text-xs">Álbum
        <select value={album} onChange={(event) => setAlbum(event.target.value)} disabled={busy} className={inputClass}>
          <option value="">Todo el proyecto</option>
          <option value="ungrouped">Sin subcategoría</option>
          {props.groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
        </select>
      </label>}
      <label className="grid gap-1 text-xs">Calidad WebP
        <select value={quality} onChange={(event) => setQuality(Number(event.target.value))} disabled={busy} className={inputClass}>
          <option value={78}>78 · Compresión leve</option>
          <option value={70}>70 · Equilibrada</option>
          <option value={60}>60 · Mayor ahorro</option>
        </select>
      </label>
      <button type="button" disabled={busy} onClick={() => void run()}
        className="min-h-10 rounded-full bg-[var(--accent)] px-4 text-xs text-[var(--bg)] disabled:opacity-60">
        {busy ? "Reduciendo…" : "Reducir WebP"}
      </button>
    </div>
    {stats && <p role="status" className="text-xs">
      {stats.processed} revisadas · {stats.changed} reducidas · {stats.skipped} sin cambios · {(stats.bytesSaved / 1_000_000).toLocaleString("es-AR", { maximumFractionDigits: 3 })} MB ahorrados
      {stats.errors > 0 && ` · ${stats.errors} operaciones con errores o limpieza pendiente`}
    </p>}
    {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
  </details>;
}
