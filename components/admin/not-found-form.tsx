"use client";

import { PhotoFileInput } from "@/components/admin/photo-file-input";
import { useEffect, useRef, useState } from "react";
import { compressImageForUpload } from "@/lib/compress-image";
import { notFoundImageFormats, readNotFoundImageLayout, defaultNotFoundImageLayout, maintenanceMinImageZoom } from "@/lib/not-found-design";
import { NotFoundContent, notFoundHomeClass } from "../not-found-content";

const textFields = [
  ["notFoundTitle", "Título (ES)"], ["notFoundTitleEn", "Título (EN)"],
  ["notFoundMessage", "Mensaje (ES)"], ["notFoundMessageEn", "Mensaje (EN)"],
] as const;
const imageControls = [
  ["width", "Ancho", 40, 100], ["zoom", "Zoom", 100, 250],
  ["x", "Posición horizontal", 0, 100], ["y", "Posición vertical", 0, 100],
] as const;
const field = "mt-1 block w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2";

type TextFields = Record<(typeof textFields)[number][0], string | null>;

export function NotFoundForm({ action, initial, code = "404" }: {
  action: (formData: FormData) => Promise<{ ok: boolean; error?: string; imageUrl?: string | null }>;
  initial: TextFields & { notFoundImageUrl: string | null; notFoundImageLayout: unknown };
  code?: "404" | "503";
}) {
  const [text, setText] = useState<TextFields>(initial);
  const [layout, setLayout] = useState(() => readNotFoundImageLayout(initial.notFoundImageLayout));
  const [imageUrl, setImageUrl] = useState(initial.notFoundImageUrl);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [locale, setLocale] = useState<"es" | "en">("es");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return <form className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]"
    action={async (data) => {
      setError("");
      setSaved(false);
      setBusy(true);
      try {
        const gif = file?.type === "image/gif" || !!file?.name.match(/\.gif$/i);
        if (file && gif && file.size > 3_500_000) {
          setError("El GIF animado debe pesar hasta 3,5 MB.");
          return;
        }
        if (file && !gif) data.set("image", await compressImageForUpload(file, {
          maxWidth: 1200, maxHeight: 1500, quality: 0.9, requireWebp: true,
        }));
        const result = await action(data);
        if (!result.ok) { setError(result.error ?? "No se pudo guardar."); return; }
        setImageUrl(result.imageUrl ?? null);
        setFile(null);
        setRemove(false);
        if (fileInput.current) {
          fileInput.current.value = "";
          fileInput.current.dispatchEvent(new Event("change", { bubbles: true }));
        }
        setSaved(true);
      } catch {
        setError("No se pudo preparar o guardar la imagen.");
      } finally {
        setBusy(false);
      }
    }}>
    <fieldset disabled={busy} className="glass min-w-0 space-y-4 rounded-2xl p-5 text-sm">
      <div className="grid gap-3 sm:grid-cols-2">
        {textFields.map(([name, label], index) => <label key={name}>
          {label}
          {index < 2
            ? <input name={name} value={text[name] ?? ""} onChange={(event) => setText({ ...text, [name]: event.target.value })} className={field} />
            : <textarea name={name} value={text[name] ?? ""} onChange={(event) => setText({ ...text, [name]: event.target.value })} className={field} rows={3} />}
        </label>)}
      </div>
      <p className="text-xs text-[var(--ink-muted)]">Los campos vacíos usan el texto por defecto del idioma elegido.</p>
      <label className="block">Imagen o GIF animado (opcional)
        <PhotoFileInput ref={fileInput} name="image" accept="image/*" className="mt-2 block w-full text-xs"
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            if (event.target.files?.length) setRemove(false);
          }} />
      </label>
      <p className="text-xs text-[var(--ink-muted)]">Los GIF conservan la animación y admiten hasta 3,5 MB.</p>
      {imageUrl && !file && <label className="flex items-center gap-2">
        <input type="checkbox" name="removeImage" checked={remove} onChange={(event) => setRemove(event.target.checked)} /> Quitar imagen
      </label>}
      <label className="block">Formato del marco
        <select name="imageFormat" value={layout.format} className={field}
          onChange={(event) => setLayout(readNotFoundImageLayout({ ...layout, format: event.target.value }))}>
          {Object.entries(notFoundImageFormats).map(([value, format]) => <option key={value} value={value}>{format.label}</option>)}
        </select>
      </label>
      <p className="text-xs text-[var(--ink-muted)]">Imagen recomendada · {notFoundImageFormats[layout.format].recommended}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {imageControls.map(([name, label, min, max]) => <label key={name} className="text-xs">
          {label} · {layout[name]} %
          <input type="range" name={name} min={code === "503" && name === "zoom" ? maintenanceMinImageZoom : min} max={max} value={layout[name]} className="block w-full accent-[var(--accent)]"
            onChange={(event) => setLayout({ ...layout, [name]: Number(event.target.value) })} />
        </label>)}
      </div>
      {code === "503" && <p className="text-xs text-[var(--ink-muted)]">Por debajo de 100 %, el GIF o la imagen se ajustan completos dentro del marco.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button className="min-h-10 rounded-full bg-[var(--accent)] px-5 text-xs text-[var(--bg)]">{busy ? "Guardando…" : "Guardar"}</button>
        <button type="button" className="min-h-10 text-xs underline" onClick={() => setLayout(defaultNotFoundImageLayout)}>Restablecer imagen</button>
      </div>
      {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
      {saved && <p role="status" className="text-xs">Cambios guardados.</p>}
    </fieldset>
    <section aria-label={`Vista previa de la página ${code}`} className="glass min-w-0 rounded-2xl p-3 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg">Vista previa</h2>
        <div className="flex gap-1 text-xs">
          {[false, true].map((option) => <button key={String(option)} type="button" aria-pressed={mobile === option}
            onClick={() => setMobile(option)} className="rounded-full border border-[var(--glass-border)] px-3 py-2 aria-pressed:bg-[var(--glass-border)]">
            {option ? "Celular" : "Computadora"}
          </button>)}
        </div>
      </div>
      <div className="mb-3 flex gap-1 text-xs" aria-label="Idioma de la vista previa">
        {(["es", "en"] as const).map((language) => <button key={language} type="button" aria-pressed={locale === language}
          onClick={() => setLocale(language)} className="rounded-full border border-[var(--glass-border)] px-3 py-2 aria-pressed:bg-[var(--glass-border)]">
          {language.toUpperCase()}
        </button>)}
      </div>
      <div lang={locale} className={`mx-auto grid min-h-72 w-full place-items-center overflow-hidden rounded-xl bg-[var(--bg)] py-7 ${mobile ? "max-w-[375px]" : ""}`}>
        <NotFoundContent settings={{ ...text, notFoundImageUrl: previewUrl ?? (remove ? null : imageUrl) }}
          imageLayout={layout} locale={locale} code={code}
          home={code === "404" ? <span className={notFoundHomeClass}>{locale === "en" ? "Back home" : "Volver al inicio"}</span> : undefined} />
      </div>
    </section>
  </form>;
}
