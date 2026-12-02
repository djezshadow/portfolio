"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { PortfolioDialog } from "./portfolio-dialog";

const storageKey = "djz-portfolio-accessibility";
const palettes = ["original", "red-green", "blue-yellow", "neutral"] as const;
const sizes = [100, 115, 130, 150, 200] as const;
type Preferences = { palette: typeof palettes[number]; strong: boolean; size: typeof sizes[number] };
const defaults: Preferences = { palette: "original", strong: false, size: 100 };
const AccessibilityContext = createContext<{ preferences: Preferences; update: (next: Preferences) => void } | null>(null);

function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null") as Partial<Preferences> | null;
    return {
      palette: saved?.palette && palettes.includes(saved.palette) ? saved.palette : defaults.palette,
      strong: saved?.strong === true,
      size: saved?.size && sizes.includes(saved.size) ? saved.size : defaults.size,
    };
  } catch {
    return defaults;
  }
}

export function PortfolioAccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [saved, setSaved] = useState<Preferences>();
  const preferences = saved ?? defaults;

  useEffect(() => { setSaved(readPreferences()); }, []);
  useEffect(() => {
    if (!saved) return;
    const root = document.documentElement;
    root.dataset.portfolioPalette = saved.palette;
    root.dataset.portfolioContrast = saved.strong ? "strong" : "normal";
    root.dataset.portfolioText = String(saved.size);
    return () => {
      delete root.dataset.portfolioPalette;
      delete root.dataset.portfolioContrast;
      delete root.dataset.portfolioText;
    };
  }, [saved]);

  function update(next: Preferences) {
    setSaved(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* preference still applies */ }
  }

  return <AccessibilityContext.Provider value={{ preferences, update }}>{children}</AccessibilityContext.Provider>;
}

export function PortfolioAccessibility({ en }: { en: boolean }) {
  const [open, setOpen] = useState(false);
  const context = useContext(AccessibilityContext);
  if (!context) return null;
  const { preferences, update } = context;
  const label = en ? "Accessibility" : "Accesibilidad";
  const field = "mt-1 block w-full max-w-full rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-2 py-2";
  const names = en ? ["Original", "Red–green", "Blue–yellow", "Neutral"] : ["Original", "Rojo–verde", "Azul–amarillo", "Neutra"];

  return <>
    <button type="button" aria-label={label} title={label} aria-haspopup="dialog" aria-expanded={open}
      className="nav-surface inline-grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      onClick={() => setOpen(true)}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5">
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="7" r="1.25" fill="currentColor" stroke="none" />
        <path d="m7.5 10 4.5 1 4.5-1M12 11v3m0 0-2.5 3.5M12 14l2.5 3.5" />
      </svg>
    </button>
    {open && <PortfolioDialog title={label} quiet closeLabel={en ? "Close" : "Cerrar"} onClose={() => setOpen(false)}>
      <div className="space-y-4 text-left text-sm">
        <label className="block">{en ? "Color vision palette" : "Paleta para daltonismo"}
          <select className={field} value={preferences.palette} onChange={(event) =>
            update({ ...preferences, palette: event.target.value as Preferences["palette"] })}>
            {palettes.map((palette, index) => <option key={palette} value={palette}>{names[index]}</option>)}
          </select>
        </label>
        <label className="block">{en ? "Contrast level" : "Nivel de contraste"}
          <select className={field} value={preferences.strong ? "strong" : "normal"} onChange={(event) =>
            update({ ...preferences, strong: event.target.value === "strong" })}>
            <option value="normal">{en ? "Standard" : "Normal"}</option>
            <option value="strong">{en ? "Enhanced" : "Reforzado"}</option>
          </select>
        </label>
        <label className="block">{en ? "Text size" : "Tamaño del texto"}
          <select className={field} value={preferences.size} onChange={(event) =>
            update({ ...preferences, size: Number(event.target.value) as Preferences["size"] })}>
            {sizes.map((size) => <option key={size} value={size}>{size}%</option>)}
          </select>
        </label>
        <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => update(defaults)}>
          {en ? "Reset preferences" : "Restablecer ajustes"}
        </button>
      </div>
    </PortfolioDialog>}
  </>;
}
