"use client";

import { useState } from "react";
import { FestiveBanner } from "@/components/festive-banner";
import { festivePresets, festiveTitle, readFestivePreset } from "@/lib/festive-title";
import { SubmitButton } from "./submit-button";

const field = "w-full rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-3 py-2";

export function FestiveSettingsForm({ settings, action }: {
  settings: { festiveEnabled: boolean; festivePreset: string | null; festiveTitle: string | null; festiveTitleEn: string | null };
  action: (data: FormData) => Promise<void>;
}) {
  const [preset, setPreset] = useState(readFestivePreset(settings.festivePreset));
  const [title, setTitle] = useState(settings.festiveTitle ?? "");
  const [titleEn, setTitleEn] = useState(settings.festiveTitleEn ?? "");
  const preview = festiveTitle("es", { festiveEnabled: true, festivePreset: preset, festiveTitle: title });

  return <form action={action} className="glass space-y-4 rounded-2xl p-5">
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name="festiveEnabled" defaultChecked={settings.festiveEnabled} />
      Mostrar el saludo festivo al principio de Inicio
    </label>
    <label className="block space-y-1 text-sm">
      <span>Diseño festivo</span>
      <select name="festivePreset" value={preset} onChange={event => setPreset(readFestivePreset(event.target.value))} className={field}>
        {Object.entries(festivePresets).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
      </select>
    </label>
    {preset === "personalizado" && <>
      <label className="block space-y-1 text-sm">
        <span>Saludo (ES)</span>
        <textarea name="festiveTitle" rows={2} maxLength={160} value={title}
          onChange={event => setTitle(event.target.value)} className={field} />
      </label>
      <label className="block space-y-1 text-sm">
        <span>Saludo (EN, opcional)</span>
        <textarea name="festiveTitleEn" rows={2} maxLength={160} value={titleEn}
          onChange={event => setTitleEn(event.target.value)} className={field} />
      </label>
    </>}
    <p className="text-sm text-[var(--ink-muted)]">Vista previa</p>
    {preview && <FestiveBanner title={preview} preset={preset} />}
    <SubmitButton>Guardar modo festivo</SubmitButton>
  </form>;
}
