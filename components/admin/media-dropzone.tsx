"use client";

import { useEffect, useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import { discardProjectUpload } from "@/app/admin/proyectos/upload-actions";
import clsx from "clsx";
import { getVideoThumbnail, parseVideoUrl } from "@/lib/video-url";
import { compressImageForUpload } from "@/lib/compress-image";
import { projectVideoVisibilities } from "@/lib/project-video-visibility";
import { isWorkDate } from "@/lib/work-date";

type UploadItem = {
  id: string;
  file: File;
  previewUrl: string;
  status: "uploading" | "done" | "error";
  progress?: number;
  blobUrl?: string;
  errorMessage?: string;
  groupId?: string;
};

export function MediaDropzone({ applyVideo, groups = [] }: {
  applyVideo?: (url: string, visibility: string, date: string) => Promise<{ error?: string; added?: boolean }>;
  groups?: { id: string; name: string }[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const previewUrls = useRef(new Set<string>());
  const discarding = useRef(new Set<string>());
  const [discardError, setDiscardError] = useState("");
  const [items, setItems] = useState<UploadItem[]>([]);
  const [destination, setDestination] = useState("");
  const [dragging, setDragging] = useState(false);
  const [watermarkEnabled, setWatermarkEnabled] = useState(true);
  const [videoUrls, setVideoUrls] = useState<string[]>([""]);
  const [videoVisibilities, setVideoVisibilities] = useState<string[]>(["public"]);
  const [videoDates, setVideoDates] = useState<string[]>([""]);
  const [batchVideoDate, setBatchVideoDate] = useState("");
  const [applyingVideo, setApplyingVideo] = useState<number | null>(null);
  const [confirmedVideos, setConfirmedVideos] = useState<string[]>([]);
  const [videoMessage, setVideoMessage] = useState("");

  const uploadingCount = items.filter((it) => it.status === "uploading").length;
  const failedCount = items.filter((it) => it.status === "error").length;
  const invalidVideos = videoUrls.some((url) => url.trim() && !parseVideoUrl(url));
  const undatedLinks = videoUrls.some((url, index) => url.trim() && !isWorkDate(videoDates[index]));

  useEffect(() => {
    const urls = previewUrls.current;
    return () => { urls.forEach((url) => URL.revokeObjectURL(url)); };
  }, []);

  // Si todavía hay fotos subiendo, no dejamos mandar el formulario —
  // evita guardar el proyecto sin todas las fotos asociadas.
  useEffect(() => {
    const form = wrapperRef.current?.closest("form");
    if (!form) return;
    const guard = (e: SubmitEvent) => {
      if (e.target !== form) return;
      if (uploadingCount > 0 || discarding.current.size) {
        e.preventDefault();
        alert("Esperá a que terminen las operaciones pendientes con las fotos.");
      } else if (failedCount > 0) {
        e.preventDefault();
        alert("Reintentá o quitá las fotos que fallaron antes de guardar.");
      } else if (applyingVideo !== null) {
        e.preventDefault();
        alert("Esperá a que termine de aplicarse el enlace del video.");
      } else if (invalidVideos) {
        e.preventDefault();
        alert("Revisá los enlaces de video marcados como no reconocidos.");
      } else {
        const data = new FormData(form);
        const selected = new Set(data.getAll("batchMedia"));
        const removed = new Set(data.getAll("deleteMedia"));
        const bulkDate = data.get("batchWorkDate");
        const undatedExisting = Array.from(form.querySelectorAll<HTMLInputElement>("[data-video-work-date]")).some((input) => {
          const id = input.name.slice("workDate:".length);
          return !isWorkDate(input.value) && !removed.has(id) && !(selected.has(id) && isWorkDate(bulkDate));
        });
        if ((undatedLinks || undatedExisting) && !window.confirm("Hay videos sin fecha. ¿Querés guardar igual? Podés completar sus fechas más adelante desde Archivo.")) e.preventDefault();
      }
    };
    form.addEventListener("submit", guard);
    return () => form.removeEventListener("submit", guard);
  }, [uploadingCount, failedCount, invalidVideos, applyingVideo, undatedLinks]);

  async function applyVideoLink(url: string, index: number) {
    const date = videoDates[index] ?? "";
    if (!parseVideoUrl(url) || applyingVideo !== null || (date && !isWorkDate(date))) return;
    if (!applyVideo) {
      setConfirmedVideos((current) => [...current, url]);
      setVideoMessage("Enlace listo. Se agregará al crear el proyecto.");
      return;
    }
    setApplyingVideo(index);
    setVideoMessage("");
    try {
      const result = await applyVideo(url, videoVisibilities[index] ?? "public", date);
      if (result.error) {
        setVideoMessage(result.error);
        return;
      }
      setVideoUrls((current) => current.length === 1 ? [""] : current.filter((_, position) => position !== index));
      setVideoVisibilities((current) => current.length === 1 ? ["public"] : current.filter((_, position) => position !== index));
      setVideoDates((current) => current.length === 1 ? [batchVideoDate] : current.filter((_, position) => position !== index));
      setVideoMessage(result.added ? "Video agregado a Media actual." : "El video ya está en Media actual.");
    } catch {
      setVideoMessage("No se pudo aplicar el enlace. Probá de nuevo.");
    } finally {
      setApplyingVideo(null);
    }
  }

  async function uploadOne(item: UploadItem) {
    try {
      const photo = await compressImageForUpload(item.file, { maxWidth: 2400, maxHeight: 2400, requireWebp: true });
      const blob = await upload(`media/uploads/${crypto.randomUUID()}.webp`, photo, {
        access: "public",
        handleUploadUrl: "/api/admin/upload-token",
        onUploadProgress: ({ percentage }) => {
          setItems((prev) =>
            prev.map((it) => (it.id === item.id ? { ...it, progress: percentage } : it))
          );
        },
      });
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, status: "done", progress: 100, blobUrl: blob.url } : it))
      );
    } catch (err) {
      console.error("Error subiendo", item.file.name, err);
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? { ...it, status: "error", errorMessage: err instanceof Error ? err.message : String(err) }
            : it
        )
      );
    }
  }

  function retryItem(id: string) {
    const item = items.find((it) => it.id === id);
    if (!item) return;
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, status: "uploading" } : it)));
    uploadOne({ ...item, status: "uploading" });
  }

  async function uploadFiles(files: FileList) {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith("image/"));

    const newItems: UploadItem[] = imageFiles.map((file) => ({
      id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
      file,
      previewUrl: URL.createObjectURL(file),
      status: "uploading",
      groupId: destination,
    }));

    newItems.forEach((item) => previewUrls.current.add(item.previewUrl));
    setItems((prev) => [...prev, ...newItems]);

    for (let i = 0; i < newItems.length; i += 2) {
      await Promise.all(newItems.slice(i, i + 2).map(uploadOne));
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) uploadFiles(e.dataTransfer.files);
  }

  async function removeItem(id: string) {
    const item = items.find((entry) => entry.id === id);
    if (!item || item.status === "uploading" || discarding.current.has(id)) return;
    setDiscardError("");
    if (item.blobUrl) {
      discarding.current.add(id);
      try {
        await discardProjectUpload(item.blobUrl);
      } catch {
        setDiscardError("No se pudo quitar la foto del almacenamiento. Volvé a intentar.");
        return;
      } finally {
        discarding.current.delete(id);
      }
    }
    URL.revokeObjectURL(item.previewUrl);
    previewUrls.current.delete(item.previewUrl);
    setItems((prev) => prev.filter((it) => it.id !== id));
  }

  return (
    <div className="glass space-y-4 rounded-2xl p-4" ref={wrapperRef}>
      {discardError && <p role="alert" className="text-sm text-red-500">{discardError}</p>}
      <p className="font-mono text-xs text-[var(--ink-muted)]">Media (fotos y videos)</p>
      {!!groups.length && <label className="flex flex-wrap items-center gap-2 text-sm">
        Álbum para las próximas fotos
        <select value={destination} onChange={(event) => setDestination(event.target.value)}
          className="rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-3 py-2">
          <option value="">Sin subcategoría</option>
          {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
        </select>
      </label>}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={clsx(
          "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors",
          dragging ? "border-[var(--accent)]" : "border-[var(--glass-border)]"
        )}
        data-cursor="magnetic"
      >
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--bg)] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
          <span aria-hidden="true">↑</span> Elegir fotos
        </button>
        <p className="mt-2 font-mono text-sm text-[var(--ink-muted)]">También podés arrastrarlas acá</p>
        <p className="mt-1 font-mono text-[10px] text-[var(--ink-muted)]">
          Se suben solas apenas las soltás — no hace falta nada más antes de guardar
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onClick={(event) => event.stopPropagation()}
          onChange={(e) => e.target.files && uploadFiles(e.target.files)}
        />
      </div>

      {items.length > 0 && (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {items.map((item) => (
            <div key={item.id} className="min-w-0 space-y-1">
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.previewUrl}
                alt=""
                className={clsx(
                  "aspect-square rounded-xl object-cover transition-opacity",
                  item.status === "uploading" && "opacity-50"
                )}
              />
              {item.status === "uploading" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-2">
                  <span className="font-mono text-[10px] text-white">{Math.round(item.progress ?? 0)}%</span>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-black/40">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-all"
                      style={{ width: `${item.progress ?? 0}%` }}
                    />
                  </div>
                </div>
              )}
              {item.status === "done" && (
                <span className="absolute bottom-1 right-1 rounded-full bg-[var(--accent)] px-2 py-0.5 font-mono text-[9px] text-[var(--bg)]">
                  ✓ listo
                </span>
              )}
              {item.status === "error" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-xl bg-red-950/90 p-1 text-center">
                  <span className="font-mono text-[9px] text-white">Error</span>
                  <span className="line-clamp-3 font-mono text-[8px] text-red-200">
                    {item.errorMessage}
                  </span>
                  <button
                    type="button"
                    onClick={() => retryItem(item.id)}
                    data-cursor="magnetic"
                    className="rounded-full bg-white/20 px-2 py-0.5 font-mono text-[8px] text-white"
                  >
                    Reintentar
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                disabled={item.status === "uploading"}
                data-cursor="magnetic"
                className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-xs text-white disabled:opacity-35"
                aria-label="Quitar"
              >
                ×
              </button>
              {/* Cada foto ya subida manda su URL final — el guardado
                  del proyecto solo asocia estas URLs, no vuelve a subir nada. */}
              {item.status === "done" && item.blobUrl && (
                <>
                  <input type="hidden" name="uploadedImageUrls" value={item.blobUrl} />
                  <input type="hidden" name={`uploadedImageGroup:${item.blobUrl}`} value={item.groupId ?? ""} />
                </>
              )}
            </div>
            {!!groups.length && <select aria-label={`Álbum para ${item.file.name}`} value={item.groupId ?? ""}
              onChange={(event) => {
                const groupId = event.target.value;
                setItems((current) => current.map((photo) => photo.id === item.id ? { ...photo, groupId } : photo));
              }}
              className="w-full rounded border border-[var(--glass-border)] bg-[var(--bg)] px-1 py-1 text-xs">
              <option value="">Sin subcategoría</option>
              {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
            </select>}
            </div>
          ))}
        </div>
      )}

      {uploadingCount > 0 && (
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] text-accent">
            Subiendo {uploadingCount} foto{uploadingCount > 1 ? "s" : ""}… esperá a que termine antes de guardar.
          </p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/20">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all"
              style={{
                width: `${
                  items.filter((it) => it.status === "uploading").reduce((sum, it) => sum + (it.progress ?? 0), 0) /
                  uploadingCount
                }%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Links de video — mismo contenedor que las fotos, se pueden agregar varios */}
      <div className="space-y-2 border-t border-[var(--glass-border)] pt-4">
        <p className="font-mono text-[11px] text-[var(--ink-muted)]">Links de YouTube o Vimeo (opcional)</p>
        {videoUrls.length > 1 && <div className="flex flex-wrap items-end gap-2 text-xs">
          <label className="grid gap-1">Fecha para todos los enlaces de esta lista
            <input type="date" value={batchVideoDate} disabled={applyingVideo !== null}
              onChange={(event) => setBatchVideoDate(event.target.value)}
              className="rounded-lg border border-[var(--glass-border)] bg-transparent px-2 py-1" />
          </label>
          <button type="button" disabled={!isWorkDate(batchVideoDate) || applyingVideo !== null}
            onClick={() => setVideoDates(videoUrls.map(() => batchVideoDate))}
            className="min-h-9 text-accent underline disabled:opacity-45">Aplicar fecha a todos</button>
        </div>}
        {videoUrls.map((url, i) => {
          const parsed = url ? parseVideoUrl(url) : null;
          const missingDate = !!parsed && !videoDates[i];
          const confirmed = !applyVideo && confirmedVideos.includes(url);
          const thumbnail = confirmed && parsed ? getVideoThumbnail(parsed.provider, parsed.videoId) : null;
          return (
            <div key={i} className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
              <input
                name="videoUrls"
                aria-invalid={!!url.trim() && !parsed}
                value={url}
                disabled={applyingVideo !== null}
                onChange={(e) => {
                  const next = [...videoUrls];
                  next[i] = e.target.value;
                  setVideoUrls(next);
                }}
                placeholder="https://youtube.com/watch?v=... o https://vimeo.com/..."
                className="min-w-0 flex-1 basis-40 rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2 font-mono text-sm"
              />
              <span
                className="w-16 shrink-0 font-mono text-[10px]"
                style={{ color: parsed ? "var(--accent)" : "var(--ink-muted)" }}
              >
                {url ? (parsed ? parsed.provider.toUpperCase() : "no reconocido") : ""}
              </span>
              <button type="button" disabled={!parsed || (!!videoDates[i] && !isWorkDate(videoDates[i])) || applyingVideo !== null || confirmed}
                onClick={() => void applyVideoLink(url, i)}
                className="min-h-9 rounded-full border border-[var(--glass-border)] px-3 text-xs disabled:opacity-45">
                {applyingVideo === i ? "Aplicando…" : confirmed ? "Listo" : missingDate ? "Aplicar sin fecha" : "Aplicar"}
              </button>
              {videoUrls.length > 1 && (
                <button
                  type="button"
                  disabled={applyingVideo !== null}
                  onClick={() => {
                    setVideoUrls(videoUrls.filter((_, idx) => idx !== i));
                    setVideoVisibilities(videoVisibilities.filter((_, idx) => idx !== i));
                    setVideoDates(videoDates.filter((_, idx) => idx !== i));
                  }}
                  data-cursor="magnetic"
                  className="shrink-0 font-mono text-xs text-[var(--accent-contrast)]"
                >
                  Quitar
                </button>
              )}
              </div>
              <label className="flex flex-wrap items-center gap-2 text-xs">
                Visibilidad
                <select name="newVideoVisibility" value={videoVisibilities[i] ?? "public"}
                  disabled={applyingVideo !== null}
                  onChange={(event) => setVideoVisibilities(videoVisibilities.map((value, index) => index === i ? event.target.value : value))}
                  className="rounded-lg border border-[var(--glass-border)] bg-transparent px-2 py-1">
                  {Object.entries(projectVideoVisibilities).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="flex flex-wrap items-center gap-2 text-xs">
                Fecha del video (opcional)
                <input type="date" name="newVideoWorkDate" value={videoDates[i] ?? ""}
                  disabled={applyingVideo !== null}
                  onChange={(event) => setVideoDates(videoDates.map((value, index) => index === i ? event.target.value : value))}
                  className="rounded-lg border border-[var(--glass-border)] bg-transparent px-2 py-1" />
              </label>
              {missingDate && <p className="text-xs text-[var(--ink-muted)]">Falta la fecha para el archivo. Podés completarla más adelante.</p>}
              {thumbnail && <img src={thumbnail} alt="Miniatura del video de YouTube" loading="lazy"
                className="aspect-video w-32 rounded-lg object-cover" />}
            </div>
          );
        })}
        <button
          type="button"
          disabled={applyingVideo !== null}
          onClick={() => {
            setVideoUrls([...videoUrls, ""]);
            setVideoVisibilities([...videoVisibilities, "public"]);
            setVideoDates([...videoDates, batchVideoDate]);
          }}
          data-cursor="magnetic"
          className="font-mono text-xs text-accent underline"
        >
          + agregar otro link
        </button>
        {videoMessage && <p role="status" className="text-xs text-[var(--ink-muted)]">{videoMessage}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-[var(--glass-border)] pt-4 font-mono text-xs">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="watermarkEnabled"
            checked={watermarkEnabled}
            onChange={(e) => setWatermarkEnabled(e.target.checked)}
          />
          Marca de agua en estas fotos
        </label>
        {watermarkEnabled && <label className="flex items-center gap-2">
          <input type="checkbox" name="discardUploadedOriginals" onChange={(event) => {
            if (event.target.checked && !window.confirm("¿Borrar los originales de las fotos nuevas después de guardar las copias con marca de agua? La marca quedará permanente.")) {
              event.target.checked = false;
            }
          }} />
          Guardar WebP con marca y borrar originales de las fotos nuevas
        </label>}
        <span className="text-[var(--ink-muted)]">
          El logo, opacidad, posición y escala se configuran en{" "}
          <a href="/admin/configuracion" className="underline">
            Configuración
          </a>{" "}
          . Si cambiás la marca global más adelante, usá «Actualizar marcas de agua» para renovar las versiones preparadas.
        </span>
      </div>
    </div>
  );
}
