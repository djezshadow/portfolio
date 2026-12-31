"use client";

import { useState } from "react";
import { FestiveBanner } from "@/components/festive-banner";
import { festivePresets, festiveTitle, readFestiveDesign, readFestivePreset, readFestiveSchedule, type FestiveDesign } from "@/lib/festive-title";
import { SubmitButton } from "./submit-button";

const field = "w-full rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-3 py-2";

function BannerColors({ design, onChange }: { design: FestiveDesign; onChange: (design: FestiveDesign) => void }) {
  return <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
    {([["start", "Fondo inicial"], ["end", "Fondo final"], ["ink", "Texto"]] as const).map(([key, label]) =>
      <label key={key} className="grid gap-1">{label}
        <input type="color" value={design[key]} onChange={event => onChange({ ...design, [key]: event.target.value })} />
      </label>)}
    <label className="grid gap-1">Símbolo
      <input className={field} maxLength={24} value={design.decoration}
        onChange={event => onChange({ ...design, decoration: event.target.value })} />
    </label>
  </div>;
}

export function FestiveSettingsForm({ settings, action, previewAction, previewScheduledAction }: {
  settings: { festiveEnabled: boolean; festivePreset: string | null; festiveTitle: string | null; festiveTitleEn: string | null;
    festiveAutomatic: boolean; festiveDesign: unknown; festiveSchedule: unknown };
  action: (data: FormData) => Promise<void>;
  previewAction: (data: FormData) => Promise<void>;
  previewScheduledAction: (index: number, data: FormData) => Promise<void>;
}) {
  const [preset, setPreset] = useState(readFestivePreset(settings.festivePreset));
  const [title, setTitle] = useState(settings.festiveTitle ?? "");
  const [titleEn, setTitleEn] = useState(settings.festiveTitleEn ?? "");
  const [design, setDesign] = useState(() => readFestiveDesign(settings.festiveDesign));
  const [schedule, setSchedule] = useState(() => readFestiveSchedule(settings.festiveSchedule).map((item, index) => ({ ...item, id: String(index) })));
  function updateScheduled(id: string, change: Partial<(typeof schedule)[number]>) {
    setSchedule(current => current.map(item => item.id === id ? { ...item, ...change } : item));
  }
  const preview = festiveTitle("es", { festiveEnabled: true, festivePreset: preset, festiveTitle: title });

  return <form action={action} className="glass space-y-4 rounded-2xl p-5">
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name="festiveAutomatic" defaultChecked={settings.festiveAutomatic} />
      Activar el calendario festivo anual
    </label>
    <p className="text-xs text-[var(--ink-muted)]">24/12 Nochebuena · 25/12 Navidad · 31/12 Año Viejo · 1/1 al 7/1 Año Nuevo (con el año) · 31/10 Halloween. Cada visitante lo ve según su hora local.</p>
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name="festiveEnabled" defaultChecked={settings.festiveEnabled} />
      Mostrar el saludo manual en días sin un saludo programado
    </label>
    <label className="block space-y-1 text-sm">
      <span>Diseño festivo</span>
      <select name="festivePreset" value={preset} onChange={event => setPreset(readFestivePreset(event.target.value))} className={field}>
        {Object.entries(festivePresets).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
      </select>
    </label>
    {preset === "personalizado" && <>
      {Object.entries(design).map(([key, value]) => <input key={key} type="hidden" name={`festive-${key}`} value={value} />)}
      <BannerColors design={design} onChange={setDesign} />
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
    {preview && <FestiveBanner title={preview} preset={preset} design={design} />}
    <button type="submit" formAction={previewAction} formNoValidate className="glass min-h-11 rounded-full px-4 text-sm">
      Ver en el portfolio
    </button>
    <div className="space-y-3 border-t border-[var(--glass-border)] pt-4">
      <h3 className="font-medium">Saludos personalizados por fecha</h3>
      <p className="text-xs text-[var(--ink-muted)]">Cada saludo se muestra en la fecha elegida y tiene prioridad sobre el calendario anual.</p>
      <input type="hidden" name="festiveSchedule" value={JSON.stringify(schedule.map(({ date, title, titleEn, design }) => ({ date, title, titleEn, design })))} />
      {schedule.map((item, index) => <fieldset key={item.id} className="space-y-3 rounded-xl border border-[var(--glass-border)] p-3">
        <label className="grid gap-1 text-sm">Fecha
          <input type="date" required className={field} value={item.date} onChange={event => updateScheduled(item.id, { date: event.target.value })}
            ref={input => {
              input?.setCustomValidity(item.date && schedule.some(other => other.id !== item.id && other.date === item.date)
                ? "Ya hay un saludo para esta fecha." : "");
            }} />
        </label>
        <label className="grid gap-1 text-sm">Saludo (ES)
          <textarea required maxLength={160} className={field} value={item.title} onChange={event => updateScheduled(item.id, { title: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm">Saludo (EN, opcional)
          <textarea maxLength={160} className={field} value={item.titleEn} onChange={event => updateScheduled(item.id, { titleEn: event.target.value })} />
        </label>
        <BannerColors design={item.design} onChange={design => updateScheduled(item.id, { design })} />
        {item.title.trim() && <FestiveBanner title={item.title} design={item.design} />}
        <button type="submit" formAction={previewScheduledAction.bind(null, index)} formNoValidate disabled={!item.date || !item.title.trim()}
          className="glass mr-3 min-h-11 rounded-full px-4 text-sm disabled:opacity-50">
          Ver en el portfolio
        </button>
        <button type="button" className="min-h-10 text-sm underline"
          onClick={() => setSchedule(current => current.filter(entry => entry.id !== item.id))}>Quitar saludo</button>
      </fieldset>)}
      <button type="button" disabled={schedule.length >= 40} className="glass min-h-11 rounded-full px-4 text-sm disabled:opacity-50"
        onClick={() => setSchedule(current => [...current, { id: crypto.randomUUID(), date: "", title: "", titleEn: "", design: readFestiveDesign(null) }])}>
        Agregar saludo programado
      </button>
    </div>
    <SubmitButton>Guardar modo festivo</SubmitButton>
  </form>;
}
